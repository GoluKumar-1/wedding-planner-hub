import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const RAZORPAY_KEY_ID = Deno.env.get("RAZORPAY_KEY_ID")!;
const RAZORPAY_KEY_SECRET = Deno.env.get("RAZORPAY_KEY_SECRET")!;

const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

function razorpayAuth() {
  return "Basic " + btoa(`${RAZORPAY_KEY_ID}:${RAZORPAY_KEY_SECRET}`);
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabase = createClient(supabaseUrl, supabaseServiceKey);
    const { action, ...body } = await req.json();

    if (action === "create-order") {
      const { bookingId, amount, customerId, vendorId, paymentType } = body;

      // Create Razorpay order
      const orderRes = await fetch("https://api.razorpay.com/v1/orders", {
        method: "POST",
        headers: {
          Authorization: razorpayAuth(),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          amount: Math.round(amount * 100), // paise
          currency: "INR",
          receipt: `bk_${bookingId.substring(0, 36)}`,
          notes: { bookingId, customerId, vendorId, paymentType },
        }),
      });

      const order = await orderRes.json();
      if (order.error) throw new Error(order.error.description);

      return new Response(JSON.stringify({ orderId: order.id, keyId: RAZORPAY_KEY_ID, amount: order.amount }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "verify-payment") {
      const { razorpayOrderId, razorpayPaymentId, razorpaySignature, bookingId, customerId, vendorId, totalServiceAmount, paymentType, paymentMethod } = body;

      // Verify signature
      const crypto = await import("https://deno.land/std@0.168.0/crypto/mod.ts");
      const encoder = new TextEncoder();
      const key = await globalThis.crypto.subtle.importKey(
        "raw", encoder.encode(RAZORPAY_KEY_SECRET),
        { name: "HMAC", hash: "SHA-256" }, false, ["sign"]
      );
      const data = encoder.encode(`${razorpayOrderId}|${razorpayPaymentId}`);
      const sig = await globalThis.crypto.subtle.sign("HMAC", key, data);
      const expectedSig = Array.from(new Uint8Array(sig)).map(b => b.toString(16).padStart(2, "0")).join("");

      if (paymentMethod !== "cod" && expectedSig !== razorpaySignature) {
        throw new Error("Payment verification failed");
      }

      // Fetch fee settings
      const { data: settings } = await supabase.from("platform_settings").select("key, value");
      const getSetting = (k: string) => parseFloat(settings?.find((s: any) => s.key === k)?.value || "0");

      const platformFeePercent = getSetting("platform_fee_percent");
      const gstPercent = getSetting("gst_percent");
      const commissionPercent = getSetting("vendor_commission_percent");
      const markupPercent = getSetting("markup_percent");

      const markupAmount = totalServiceAmount * (markupPercent / 100);
      const displayPrice = totalServiceAmount + markupAmount;
      const platformFee = displayPrice * (platformFeePercent / 100);
      const gstFee = displayPrice * (gstPercent / 100);
      const vendorCommission = totalServiceAmount * (commissionPercent / 100);
      const totalCustomerPays = displayPrice + platformFee + gstFee;

      let payAmount = totalCustomerPays;
      if (paymentType === "advance") {
        const minAdvance = getSetting("min_advance_percent");
        payAmount = totalCustomerPays * (minAdvance / 100);
      }

      const netVendorAmount = totalServiceAmount - vendorCommission;
      const adminEarnings = platformFee + gstFee + vendorCommission + markupAmount;

      // Record transaction
      await supabase.from("payment_transactions").insert({
        booking_id: bookingId,
        customer_id: customerId,
        vendor_id: vendorId,
        razorpay_order_id: razorpayOrderId,
        razorpay_payment_id: razorpayPaymentId,
        razorpay_signature: razorpaySignature,
        payment_method: paymentMethod || "razorpay",
        amount: payAmount,
        platform_fee: platformFee,
        gst_fee: gstFee,
        vendor_commission: vendorCommission,
        markup_amount: markupAmount,
        net_vendor_amount: netVendorAmount,
        admin_earnings: adminEarnings,
        payment_type: paymentType,
        status: paymentMethod === "cod" ? "cod_pending" : "completed",
      });

      // Update booking payment status
      await supabase.from("bookings").update({
        payment_status: paymentMethod === "cod" ? "cod" : (paymentType === "advance" ? "partial" : "paid"),
        status: "confirmed",
      }).eq("id", bookingId);

      // If online payment, hold funds for vendor
      if (paymentMethod !== "cod") {
        // Ensure vendor wallet exists
        const { data: wallet } = await supabase.from("vendor_wallets").select("id, held_amount").eq("vendor_id", vendorId).maybeSingle();
        if (!wallet) {
          await supabase.from("vendor_wallets").insert({ vendor_id: vendorId, held_amount: netVendorAmount });
        } else {
          // Add held amount (accumulate across bookings)
          await supabase.from("vendor_wallets").update({
            held_amount: (wallet.held_amount || 0) + netVendorAmount,
          }).eq("vendor_id", vendorId);
        }

        await supabase.from("wallet_transactions").insert({
          vendor_id: vendorId,
          booking_id: bookingId,
          type: "hold",
          amount: netVendorAmount,
          description: `Payment held for booking #${bookingId.slice(0, 8)}`,
        });
      }

      return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "process-refund") {
      const { bookingId, refundPercent, reason } = body;

      const { data: txn } = await supabase.from("payment_transactions")
        .select("*").eq("booking_id", bookingId).eq("status", "completed").maybeSingle();

      if (!txn) throw new Error("No completed payment found");

      const cancellationFeePercent = (await supabase.from("platform_settings").select("value").eq("key", "cancellation_fee_percent").single()).data?.value || "2";
      const cancellationFee = txn.amount * (parseFloat(cancellationFeePercent) / 100);
      const refundAmount = (txn.amount * (refundPercent / 100)) - cancellationFee;

      if (txn.payment_method !== "cod" && txn.razorpay_payment_id) {
        // Process Razorpay refund
        await fetch(`https://api.razorpay.com/v1/payments/${txn.razorpay_payment_id}/refund`, {
          method: "POST",
          headers: { Authorization: razorpayAuth(), "Content-Type": "application/json" },
          body: JSON.stringify({ amount: Math.round(refundAmount * 100) }),
        });
      }

      await supabase.from("payment_transactions").update({
        is_refunded: true,
        refund_amount: refundAmount,
        cancellation_fee: cancellationFee,
        refund_reason: reason,
        status: "refunded",
      }).eq("id", txn.id);

      // Update vendor wallet
      await supabase.from("vendor_wallets").update({
        held_amount: 0,
      }).eq("vendor_id", txn.vendor_id);

      await supabase.from("wallet_transactions").insert({
        vendor_id: txn.vendor_id,
        booking_id: bookingId,
        type: "refund_deduction",
        amount: -txn.net_vendor_amount,
        description: `Refund processed - ${reason}`,
      });

      await supabase.from("bookings").update({
        status: "cancelled",
        payment_status: "refunded",
      }).eq("id", bookingId);

      return new Response(JSON.stringify({ success: true, refundAmount, cancellationFee }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "release-payment") {
      const { bookingId } = body;

      const { data: txn } = await supabase.from("payment_transactions")
        .select("*").eq("booking_id", bookingId).eq("status", "completed").maybeSingle();

      if (!txn) throw new Error("No completed payment found");

      // Guard against double release
      const { data: existingCredit } = await supabase.from("wallet_transactions")
        .select("id").eq("booking_id", bookingId).eq("type", "credit").maybeSingle();
      if (existingCredit) throw new Error("Payment already released for this booking");

      // Release to vendor wallet
      const { data: wallet } = await supabase.from("vendor_wallets").select("*").eq("vendor_id", txn.vendor_id).single();

      await supabase.from("vendor_wallets").update({
        balance: (wallet?.balance || 0) + txn.net_vendor_amount,
        total_earned: (wallet?.total_earned || 0) + txn.net_vendor_amount,
        held_amount: Math.max(0, (wallet?.held_amount || 0) - txn.net_vendor_amount),
      }).eq("vendor_id", txn.vendor_id);

      await supabase.from("wallet_transactions").insert({
        vendor_id: txn.vendor_id,
        booking_id: bookingId,
        type: "credit",
        amount: txn.net_vendor_amount,
        description: `Payment released for booking #${bookingId.slice(0, 8)}`,
      });

      await supabase.from("bookings").update({ status: "completed" }).eq("id", bookingId);

      return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "calculate-fees") {
      const { serviceAmount, paymentType } = body;

      const { data: settings } = await supabase.from("platform_settings").select("key, value");
      const getSetting = (k: string) => parseFloat(settings?.find((s: any) => s.key === k)?.value || "0");

      const markupPercent = getSetting("markup_percent");
      const platformFeePercent = getSetting("platform_fee_percent");
      const gstPercent = getSetting("gst_percent");
      const minAdvancePercent = getSetting("min_advance_percent");

      const markupAmount = serviceAmount * (markupPercent / 100);
      const displayPrice = serviceAmount + markupAmount;
      const platformFee = displayPrice * (platformFeePercent / 100);
      const gstFee = displayPrice * (gstPercent / 100);
      const totalAmount = displayPrice + platformFee + gstFee;
      const advanceAmount = totalAmount * (minAdvancePercent / 100);

      return new Response(JSON.stringify({
        serviceAmount,
        markupAmount,
        displayPrice,
        platformFee,
        gstFee,
        totalAmount,
        advanceAmount,
        minAdvancePercent,
        payNow: paymentType === "full" ? totalAmount : advanceAmount,
        remainingAmount: paymentType === "full" ? 0 : totalAmount - advanceAmount,
      }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // === SUBSCRIPTION ACTIONS ===

    if (action === "create-subscription-order") {
      const { vendorId, planId, amount } = body;

      const orderRes = await fetch("https://api.razorpay.com/v1/orders", {
        method: "POST",
        headers: {
          Authorization: razorpayAuth(),
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          amount: Math.round(amount * 100),
          currency: "INR",
          receipt: `sub_${vendorId.substring(0, 32)}`,
          notes: { vendorId, planId, type: "subscription" },
        }),
      });

      const order = await orderRes.json();
      if (order.error) throw new Error(order.error.description);

      return new Response(JSON.stringify({ orderId: order.id, keyId: RAZORPAY_KEY_ID, amount: order.amount }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "verify-subscription") {
      const { vendorId, planId, amount, razorpayOrderId, razorpayPaymentId, razorpaySignature } = body;

      // Verify signature
      const encoder = new TextEncoder();
      const key = await globalThis.crypto.subtle.importKey(
        "raw", encoder.encode(RAZORPAY_KEY_SECRET),
        { name: "HMAC", hash: "SHA-256" }, false, ["sign"]
      );
      const data = encoder.encode(`${razorpayOrderId}|${razorpayPaymentId}`);
      const sig = await globalThis.crypto.subtle.sign("HMAC", key, data);
      const expectedSig = Array.from(new Uint8Array(sig)).map(b => b.toString(16).padStart(2, "0")).join("");

      if (expectedSig !== razorpaySignature) {
        throw new Error("Payment verification failed");
      }

      // Calculate expiry (30 days from now)
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + 30);

      // Upsert subscription
      const { data: existing } = await supabase
        .from("vendor_subscriptions")
        .select("id")
        .eq("vendor_id", vendorId)
        .maybeSingle();

      if (existing) {
        await supabase.from("vendor_subscriptions").update({
          plan: planId,
          status: "active",
          razorpay_payment_id: razorpayPaymentId,
          razorpay_order_id: razorpayOrderId,
          amount,
          started_at: new Date().toISOString(),
          expires_at: expiresAt.toISOString(),
        }).eq("vendor_id", vendorId);
      } else {
        await supabase.from("vendor_subscriptions").insert({
          vendor_id: vendorId,
          plan: planId,
          status: "active",
          razorpay_payment_id: razorpayPaymentId,
          razorpay_order_id: razorpayOrderId,
          amount,
          started_at: new Date().toISOString(),
          expires_at: expiresAt.toISOString(),
        });
      }

      // Update vendor featured status based on plan
      const isFeatured = planId === "premium" || planId === "elite";
      await supabase.from("vendors").update({ is_featured: isFeatured }).eq("id", vendorId);

      return new Response(JSON.stringify({ success: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "reconcile-stuck") {
      // Scan bookings/transactions that never reached a terminal payment
      // status and ask Razorpay for the truth, then update our records.
      // Safe to run repeatedly (idempotent).
      const cutoff = new Date(Date.now() - 5 * 60 * 1000).toISOString();

      const { data: stuckTxns } = await supabase
        .from("payment_transactions")
        .select("id, booking_id, razorpay_order_id, razorpay_payment_id, status, payment_type, customer_id, vendor_id, net_vendor_amount")
        .not("razorpay_order_id", "is", null)
        .in("status", ["pending", "processing"])
        .lt("created_at", cutoff)
        .limit(100);

      // Also pull bookings still confirmed+unpaid past cutoff (no txn row yet)
      const { data: stuckBookings } = await supabase
        .from("bookings")
        .select("id, customer_id, vendor_id, payment_status, status")
        .eq("payment_status", "unpaid")
        .in("status", ["pending", "confirmed"])
        .lt("created_at", cutoff)
        .limit(100);

      let updated = 0;
      const scanned = (stuckTxns?.length || 0) + (stuckBookings?.length || 0);

      const reconcileByOrder = async (orderId: string, txn?: any) => {
        const res = await fetch(`https://api.razorpay.com/v1/orders/${orderId}/payments`, {
          headers: { Authorization: razorpayAuth() },
        });
        const json = await res.json();
        const payments: any[] = json.items || [];
        const captured = payments.find((p) => p.status === "captured");
        const failed = payments.find((p) => p.status === "failed");

        if (captured) {
          if (txn) {
            await supabase.from("payment_transactions").update({
              status: "completed",
              razorpay_payment_id: captured.id,
            }).eq("id", txn.id);
          }
          const bookingId = txn?.booking_id || captured.notes?.bookingId;
          if (bookingId) {
            await supabase.from("bookings").update({
              status: "confirmed",
              payment_status: (txn?.payment_type || captured.notes?.paymentType) === "advance" ? "partial" : "paid",
            }).eq("id", bookingId);
          }
          updated++;
        } else if (failed) {
          if (txn) {
            await supabase.from("payment_transactions").update({
              status: "failed",
              razorpay_payment_id: failed.id,
            }).eq("id", txn.id);
            updated++;
          }
        }
      };

      for (const t of stuckTxns || []) {
        try { await reconcileByOrder(t.razorpay_order_id!, t); } catch (e) { console.error("recon txn", t.id, e); }
      }

      return new Response(JSON.stringify({ ok: true, scanned, updated }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    throw new Error("Invalid action");
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return new Response(JSON.stringify({ error: message }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
