import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-razorpay-signature, x-razorpay-event-id",
};

const RAZORPAY_WEBHOOK_SECRET = Deno.env.get("RAZORPAY_WEBHOOK_SECRET") || "";
const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(message));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let out = 0;
  for (let i = 0; i < a.length; i++) out |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return out === 0;
}

/**
 * Reconcile booking + payment_transactions from a Razorpay webhook payload.
 * Idempotent: safe to run twice for the same order/payment.
 */
async function reconcile(
  supabase: ReturnType<typeof createClient>,
  eventType: string,
  payload: any,
): Promise<{ bookingId?: string; orderId?: string; paymentId?: string }> {
  const paymentEntity = payload?.payload?.payment?.entity;
  const orderEntity = payload?.payload?.order?.entity;
  const refundEntity = payload?.payload?.refund?.entity;

  const orderId: string | undefined =
    paymentEntity?.order_id || orderEntity?.id || refundEntity?.notes?.orderId;
  const paymentId: string | undefined =
    paymentEntity?.id || refundEntity?.payment_id;
  const bookingId: string | undefined =
    paymentEntity?.notes?.bookingId ||
    orderEntity?.notes?.bookingId ||
    refundEntity?.notes?.bookingId;

  // Find existing transaction (if verify-payment already recorded it client-side)
  let txn: any = null;
  if (orderId) {
    const { data } = await supabase
      .from("payment_transactions")
      .select("*")
      .eq("razorpay_order_id", orderId)
      .maybeSingle();
    txn = data;
  }
  if (!txn && paymentId) {
    const { data } = await supabase
      .from("payment_transactions")
      .select("*")
      .eq("razorpay_payment_id", paymentId)
      .maybeSingle();
    txn = data;
  }

  const resolvedBookingId = txn?.booking_id || bookingId;

  switch (eventType) {
    case "payment.captured":
    case "order.paid": {
      if (txn) {
        // Ensure completed + payment id filled in (in case handler ran before signature)
        await supabase
          .from("payment_transactions")
          .update({
            status: "completed",
            razorpay_payment_id: paymentId ?? txn.razorpay_payment_id,
          })
          .eq("id", txn.id);
      }
      if (resolvedBookingId) {
        const { data: bk } = await supabase
          .from("bookings")
          .select("payment_status, status")
          .eq("id", resolvedBookingId)
          .maybeSingle();
        // Only promote forward; never downgrade a 'paid' booking
        if (bk && bk.payment_status !== "paid" && bk.payment_status !== "refunded") {
          const paymentType = txn?.payment_type || paymentEntity?.notes?.paymentType;
          await supabase
            .from("bookings")
            .update({
              status: "confirmed",
              payment_status: paymentType === "advance" ? "partial" : "paid",
            })
            .eq("id", resolvedBookingId);
        }
      }
      break;
    }

    case "payment.failed": {
      if (txn) {
        await supabase
          .from("payment_transactions")
          .update({
            status: "failed",
            razorpay_payment_id: paymentId ?? txn.razorpay_payment_id,
          })
          .eq("id", txn.id);
      } else if (orderId) {
        // Record the failure even when no client-side row exists
        await supabase.from("payment_transactions").insert({
          booking_id: resolvedBookingId ?? "00000000-0000-0000-0000-000000000000",
          customer_id:
            paymentEntity?.notes?.customerId ??
            "00000000-0000-0000-0000-000000000000",
          vendor_id:
            paymentEntity?.notes?.vendorId ??
            "00000000-0000-0000-0000-000000000000",
          razorpay_order_id: orderId,
          razorpay_payment_id: paymentId,
          amount: (paymentEntity?.amount ?? 0) / 100,
          payment_method: "razorpay",
          payment_type: paymentEntity?.notes?.paymentType ?? "advance",
          status: "failed",
        });
      }
      if (resolvedBookingId) {
        const { data: bk } = await supabase
          .from("bookings")
          .select("payment_status")
          .eq("id", resolvedBookingId)
          .maybeSingle();
        if (bk && bk.payment_status !== "paid" && bk.payment_status !== "partial") {
          await supabase
            .from("bookings")
            .update({ payment_status: "unpaid" })
            .eq("id", resolvedBookingId);
        }
        // Notify customer of failure (best-effort)
        if (paymentEntity?.notes?.customerId) {
          await supabase.from("notifications").insert({
            user_id: paymentEntity.notes.customerId,
            title: "Payment Failed",
            message:
              "Your payment could not be completed. You can retry from your bookings dashboard.",
            type: "payment",
            booking_id: resolvedBookingId,
          });
        }
      }
      break;
    }

    case "refund.processed":
    case "refund.created": {
      if (txn) {
        await supabase
          .from("payment_transactions")
          .update({
            is_refunded: true,
            refund_amount: (refundEntity?.amount ?? 0) / 100,
            status: "refunded",
          })
          .eq("id", txn.id);
      }
      if (resolvedBookingId) {
        await supabase
          .from("bookings")
          .update({ payment_status: "refunded" })
          .eq("id", resolvedBookingId);
      }
      break;
    }

    case "payout.processed":
    case "payout.failed":
    case "payout.rejected":
    case "payout.reversed": {
      const payoutEntity = payload?.payload?.payout?.entity;
      const refId: string | undefined = payoutEntity?.reference_id;
      if (refId) {
        const { data: pr } = await supabase
          .from("payout_requests")
          .select("*")
          .eq("id", refId)
          .maybeSingle();
        if (pr && pr.status === "processing") {
          if (eventType === "payout.processed") {
            await supabase
              .from("payout_requests")
              .update({
                status: "completed",
                admin_notes: "Paid to vendor bank via RazorpayX",
                processed_at: new Date().toISOString(),
              })
              .eq("id", refId);
          } else {
            const outcome = eventType.split(".")[1];
            await supabase
              .from("payout_requests")
              .update({
                status: "failed",
                admin_notes: `Razorpay payout ${outcome}`,
                processed_at: new Date().toISOString(),
              })
              .eq("id", refId);
            // Return funds to vendor wallet
            const { data: wallet } = await supabase
              .from("vendor_wallets")
              .select("*")
              .eq("vendor_id", pr.vendor_id)
              .single();
            await supabase
              .from("vendor_wallets")
              .update({
                balance: (wallet?.balance || 0) + pr.amount,
                total_withdrawn: Math.max(0, (wallet?.total_withdrawn || 0) - pr.amount),
                updated_at: new Date().toISOString(),
              })
              .eq("vendor_id", pr.vendor_id);
            await supabase.from("wallet_transactions").insert({
              vendor_id: pr.vendor_id,
              type: "refund",
              amount: pr.amount,
              description: `Payout ${outcome} - amount returned to wallet`,
              status: "completed",
            });
          }
        }
      }
      break;
    }

    default:
      // Log-only for unhandled types
      break;
  }

  return { bookingId: resolvedBookingId, orderId, paymentId };
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  // Read raw body for signature verification
  const rawBody = await req.text();
  const signature = req.headers.get("x-razorpay-signature") || "";
  const supabase = createClient(supabaseUrl, supabaseServiceKey);

  // Verify signature FIRST
  if (!RAZORPAY_WEBHOOK_SECRET) {
    console.error("RAZORPAY_WEBHOOK_SECRET is not configured");
    return new Response(JSON.stringify({ error: "Webhook secret not configured" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const expected = await hmacSha256Hex(RAZORPAY_WEBHOOK_SECRET, rawBody);
  if (!timingSafeEqual(expected, signature)) {
    console.warn("Razorpay webhook signature mismatch");
    return new Response(JSON.stringify({ error: "Invalid signature" }), {
      status: 401,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  let payload: any;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return new Response(JSON.stringify({ error: "Invalid JSON" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  const eventType: string = payload?.event || "unknown";
  // Prefer Razorpay's own event id header for idempotency; fall back to a stable hash of the body.
  const eventId: string =
    req.headers.get("x-razorpay-event-id") ||
    `${eventType}:${expected.slice(0, 32)}`;

  // Idempotency: insert first; if duplicate, ack and stop
  const { data: inserted, error: insertErr } = await supabase
    .from("webhook_events")
    .insert({
      provider: "razorpay",
      event_id: eventId,
      event_type: eventType,
      payload,
      status: "received",
    })
    .select("id")
    .maybeSingle();

  if (insertErr) {
    // Unique-violation => already processed
    const code = (insertErr as any).code;
    if (code === "23505") {
      return new Response(JSON.stringify({ ok: true, duplicate: true }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    console.error("Failed to record webhook event:", insertErr);
    return new Response(JSON.stringify({ error: "Log failure" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const { bookingId, orderId, paymentId } = await reconcile(
      supabase,
      eventType,
      payload,
    );
    await supabase
      .from("webhook_events")
      .update({
        status: "processed",
        processed_at: new Date().toISOString(),
        booking_id: bookingId ?? null,
        razorpay_order_id: orderId ?? null,
        razorpay_payment_id: paymentId ?? null,
      })
      .eq("id", inserted!.id);

    return new Response(JSON.stringify({ ok: true }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    console.error("Webhook reconcile error:", message);
    await supabase
      .from("webhook_events")
      .update({ status: "failed", error_message: message })
      .eq("id", inserted!.id);
    // Return 500 so Razorpay retries
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
