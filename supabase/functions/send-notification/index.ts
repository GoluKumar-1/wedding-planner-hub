import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { type, booking_id } = await req.json();
    
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);
    const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");

    if (!booking_id) throw new Error("booking_id is required");

    // Fetch booking with related data
    const { data: booking, error: bookingError } = await supabase
      .from("bookings")
      .select(`
        *, 
        vendor:vendors(business_name, email, user_id),
        package:vendor_packages(name, price)
      `)
      .eq("id", booking_id)
      .single();

    if (bookingError || !booking) throw new Error("Booking not found");

    // Get customer profile
    const { data: customerProfile } = await supabase
      .from("profiles")
      .select("full_name")
      .eq("user_id", booking.customer_id)
      .single();

    // Get customer email from auth
    const { data: customerAuth } = await supabase.auth.admin.getUserById(booking.customer_id);
    const customerEmail = customerAuth?.user?.email;

    const vendorEmail = (booking.vendor as any)?.email;
    const vendorName = (booking.vendor as any)?.business_name;
    const customerName = customerProfile?.full_name || "Customer";
    const packageName = (booking.package as any)?.name || "Service";

    // Build notification messages based on type
    let customerSubject = "";
    let customerBody = "";
    let vendorSubject = "";
    let vendorBody = "";

    switch (type) {
      case "booking_created":
        customerSubject = `Booking Confirmation - ${vendorName}`;
        customerBody = `Dear ${customerName},\n\nYour booking with ${vendorName} for "${packageName}" on ${booking.event_date} has been submitted successfully.\n\nBooking Details:\n- Event Date: ${booking.event_date}\n- Event Type: ${booking.event_type || 'Wedding'}\n- Amount: ₹${booking.total_amount || 'TBD'}\n- Status: Pending Confirmation\n\nThe vendor will review and confirm your booking shortly.\n\nBest regards,\nSadi Wallah Team`;
        vendorSubject = `New Booking Request - ${customerName}`;
        vendorBody = `Dear ${vendorName},\n\nYou have received a new booking request!\n\nCustomer: ${customerName}\nPackage: ${packageName}\nEvent Date: ${booking.event_date}\nEvent Type: ${booking.event_type || 'Wedding'}\nGuests: ${booking.guest_count || 'Not specified'}\nAmount: ₹${booking.total_amount || 'TBD'}\n\nPlease log in to your dashboard to confirm or respond to this booking.\n\nBest regards,\nSadi Wallah Team`;
        break;
      case "booking_confirmed":
        customerSubject = `Booking Confirmed! - ${vendorName}`;
        customerBody = `Dear ${customerName},\n\nGreat news! Your booking with ${vendorName} has been confirmed.\n\nEvent Date: ${booking.event_date}\nPackage: ${packageName}\nAmount: ₹${booking.total_amount || 'TBD'}\n\nYou can view your booking details in your dashboard.\n\nBest regards,\nSadi Wallah Team`;
        vendorSubject = `Booking Confirmed - ${customerName}`;
        vendorBody = `Dear ${vendorName},\n\nYou have confirmed the booking for ${customerName} on ${booking.event_date}.\n\nPlease ensure everything is prepared for the event.\n\nBest regards,\nSadi Wallah Team`;
        break;
      case "booking_cancelled":
        customerSubject = `Booking Cancelled - ${vendorName}`;
        customerBody = `Dear ${customerName},\n\nYour booking with ${vendorName} for ${booking.event_date} has been cancelled.\n\nIf you have any questions, please contact us.\n\nBest regards,\nSadi Wallah Team`;
        vendorSubject = `Booking Cancelled - ${customerName}`;
        vendorBody = `Dear ${vendorName},\n\nThe booking by ${customerName} for ${booking.event_date} has been cancelled.\n\nBest regards,\nSadi Wallah Team`;
        break;
      default:
        customerSubject = `Booking Update - ${vendorName}`;
        customerBody = `Dear ${customerName},\n\nThere's an update on your booking with ${vendorName}.\n\nPlease check your dashboard for details.\n\nBest regards,\nSadi Wallah Team`;
        vendorSubject = `Booking Update - ${customerName}`;
        vendorBody = `Dear ${vendorName},\n\nThere's an update on the booking from ${customerName}.\n\nPlease check your dashboard for details.\n\nBest regards,\nSadi Wallah Team`;
    }

    const emailsSent = [];

    if (RESEND_API_KEY) {
      // Send customer email
      if (customerEmail) {
        const res1 = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            from: "Sadi Wallah <notifications@sadiwallah.com>",
            to: [customerEmail],
            subject: customerSubject,
            text: customerBody,
          }),
        });
        emailsSent.push({ to: "customer", status: res1.ok ? "sent" : "failed" });
      }

      // Send vendor email
      if (vendorEmail) {
        const res2 = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            from: "Sadi Wallah <notifications@sadiwallah.com>",
            to: [vendorEmail],
            subject: vendorSubject,
            text: vendorBody,
          }),
        });
        emailsSent.push({ to: "vendor", status: res2.ok ? "sent" : "failed" });
      }
    }

    // Store notification in database
    await supabase.from("notifications" as any).insert([
      { user_id: booking.customer_id, title: customerSubject, message: customerBody, type, booking_id },
      ...(booking.vendor as any)?.user_id ? [{ user_id: (booking.vendor as any).user_id, title: vendorSubject, message: vendorBody, type, booking_id }] : []
    ]);

    return new Response(JSON.stringify({ success: true, emails: emailsSent }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("notification error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
