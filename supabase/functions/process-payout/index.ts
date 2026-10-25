import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { z } from "https://esm.sh/zod@3.23.8";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const RAZORPAY_KEY_ID = Deno.env.get("RAZORPAY_KEY_ID")!;
const RAZORPAY_KEY_SECRET = Deno.env.get("RAZORPAY_KEY_SECRET")!;
const RAZORPAYX_ACCOUNT_NUMBER = Deno.env.get("RAZORPAYX_ACCOUNT_NUMBER");

const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY")!;

const BodySchema = z.object({
  payoutId: z.string().uuid(),
  action: z.enum(["approve", "reject"]),
  notes: z.string().max(500).optional(),
});

function razorpayAuth() {
  return "Basic " + btoa(`${RAZORPAY_KEY_ID}:${RAZORPAY_KEY_SECRET}`);
}

async function razorpayPost(path: string, payload: Record<string, unknown>, idempotencyKey?: string) {
  const headers: Record<string, string> = {
    Authorization: razorpayAuth(),
    "Content-Type": "application/json",
  };
  if (idempotencyKey) headers["Idempotency-Key"] = idempotencyKey;

  const res = await fetch(`https://api.razorpay.com/v1/${path}`, {
    method: "POST",
    headers,
    body: JSON.stringify(payload),
  });
  const json = await res.json();
  if (!res.ok || json.error) {
    throw new Error(json.error?.description || `Razorpay ${path} failed (${res.status})`);
  }
  return json;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // --- Auth: caller must be a signed-in admin ---
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) throw new Error("Missing authorization");

    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user }, error: authError } = await userClient.auth.getUser();
    if (authError || !user) throw new Error("Invalid session");

    const supabase = createClient(supabaseUrl, supabaseServiceKey);
    const { data: isAdmin } = await supabase.rpc("has_role", { _user_id: user.id, _role: "admin" });
    if (!isAdmin) throw new Error("Only admins can process payouts");

    // --- Validate input ---
    const parsed = BodySchema.safeParse(await req.json());
    if (!parsed.success) {
      return new Response(JSON.stringify({ error: parsed.error.flatten().fieldErrors }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    const { payoutId, action, notes } = parsed.data;

    // --- Load payout request (lock against double-processing) ---
    const { data: payout } = await supabase
      .from("payout_requests")
      .select("*")
      .eq("id", payoutId)
      .single();
    if (!payout) throw new Error("Payout request not found");
    if (payout.status !== "pending") throw new Error("Payout request already processed");

    // ================= REJECT =================
    if (action === "reject") {
      await supabase.from("payout_requests").update({
        status: "rejected",
        admin_notes: notes || "Rejected",
        processed_at: new Date().toISOString(),
      }).eq("id", payoutId);

      // Return funds to vendor wallet
      const { data: wallet } = await supabase
        .from("vendor_wallets").select("*").eq("vendor_id", payout.vendor_id).single();
      await supabase.from("vendor_wallets").update({
        balance: (wallet?.balance || 0) + payout.amount,
        total_withdrawn: Math.max(0, (wallet?.total_withdrawn || 0) - payout.amount),
        updated_at: new Date().toISOString(),
      }).eq("vendor_id", payout.vendor_id);

      await supabase.from("wallet_transactions").insert({
        vendor_id: payout.vendor_id,
        type: "refund",
        amount: payout.amount,
        description: "Payout request rejected - amount returned to wallet",
        status: "completed",
      });

      return new Response(JSON.stringify({ success: true, status: "rejected" }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // ================= APPROVE (real bank transfer) =================
    if (!RAZORPAYX_ACCOUNT_NUMBER) {
      throw new Error("RazorpayX account number is not configured yet");
    }

    const { data: bank } = await supabase
      .from("vendor_bank_details")
      .select("*")
      .eq("vendor_id", payout.vendor_id)
      .maybeSingle();
    if (!bank) throw new Error("Vendor has no bank details on file");

    const { data: vendor } = await supabase
      .from("vendors")
      .select("business_name, email, phone")
      .eq("id", payout.vendor_id)
      .single();

    // 1. Contact (reuse if already created for this payout)
    let contactId = payout.razorpay_contact_id;
    if (!contactId) {
      const contact = await razorpayPost("contacts", {
        name: bank.account_holder_name || vendor?.business_name || "Vendor",
        email: vendor?.email || undefined,
        contact: vendor?.phone || undefined,
        type: "vendor",
        reference_id: payout.vendor_id,
      });
      contactId = contact.id;
      await supabase.from("payout_requests").update({ razorpay_contact_id: contactId }).eq("id", payoutId);
    }

    // 2. Fund account (vendor's bank account)
    let fundAccountId = payout.razorpay_fund_account_id;
    if (!fundAccountId) {
      const fundAccount = await razorpayPost("fund_accounts", {
        contact_id: contactId,
        account_type: "bank_account",
        bank_account: {
          name: bank.account_holder_name,
          ifsc: bank.ifsc_code,
          account_number: bank.account_number,
        },
      });
      fundAccountId = fundAccount.id;
      await supabase.from("payout_requests").update({ razorpay_fund_account_id: fundAccountId }).eq("id", payoutId);
    }

    // 3. Create the payout (idempotent on payout request id)
    const payoutRes = await razorpayPost("payouts", {
      account_number: RAZORPAYX_ACCOUNT_NUMBER,
      fund_account_id: fundAccountId,
      amount: Math.round(payout.amount * 100), // paise
      currency: "INR",
      mode: "IMPS",
      purpose: "payout",
      queue_if_low_balance: true,
      reference_id: payoutId,
      narration: `Sadi Wallah payout ${payoutId.slice(0, 8)}`,
    }, payoutId);

    await supabase.from("payout_requests").update({
      status: "processing",
      razorpay_payout_id: payoutRes.id,
      admin_notes: notes || "Payout initiated via RazorpayX",
      processed_at: new Date().toISOString(),
    }).eq("id", payoutId);

    await supabase.from("wallet_transactions").insert({
      vendor_id: payout.vendor_id,
      type: "withdrawal",
      amount: 0,
      description: `Payout sent to bank (Ref: ${payoutRes.id})`,
      status: "completed",
    });

    return new Response(JSON.stringify({
      success: true,
      status: "processing",
      razorpayPayoutId: payoutRes.id,
      payoutStatus: payoutRes.status,
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return new Response(JSON.stringify({ error: message }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
