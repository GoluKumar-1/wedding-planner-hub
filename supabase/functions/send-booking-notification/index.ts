import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { Resend } from "resend";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const resend = new Resend(Deno.env.get("RESEND_API_KEY"));

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface BookingNotificationRequest {
  bookingId: string;
  action: "confirmed" | "cancelled" | "completed";
  vendorNote?: string;
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const { bookingId, action, vendorNote }: BookingNotificationRequest = await req.json();

    if (!bookingId || !action) {
      throw new Error("Missing required fields: bookingId and action");
    }

    // Fetch booking details with vendor and customer info
    const { data: booking, error: bookingError } = await supabase
      .from("bookings")
      .select("*, vendor:vendors(business_name, email)")
      .eq("id", bookingId)
      .single();

    if (bookingError || !booking) {
      throw new Error("Booking not found");
    }

    // Fetch customer profile and auth email
    const { data: customerProfile } = await supabase
      .from("profiles")
      .select("full_name, user_id")
      .eq("user_id", booking.customer_id)
      .single();

    const { data: customerAuth } = await supabase.auth.admin.getUserById(
      booking.customer_id
    );

    const customerEmail = customerAuth?.user?.email;
    const customerName = customerProfile?.full_name || "Valued Customer";
    const vendorName = booking.vendor?.business_name || "Vendor";
    const eventDate = new Date(booking.event_date).toLocaleDateString("en-IN", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    });

    if (!customerEmail) {
      throw new Error("Customer email not found");
    }

    let subject: string;
    let statusMessage: string;
    let statusColor: string;

    switch (action) {
      case "confirmed":
        subject = `🎉 Your Booking with ${vendorName} is Confirmed!`;
        statusMessage = "Your booking has been confirmed";
        statusColor = "#22c55e";
        break;
      case "cancelled":
        subject = `Booking Update from ${vendorName}`;
        statusMessage = "Unfortunately, your booking has been declined";
        statusColor = "#ef4444";
        break;
      case "completed":
        subject = `Thank you for choosing ${vendorName}!`;
        statusMessage = "Your service has been completed";
        statusColor = "#3b82f6";
        break;
      default:
        throw new Error("Invalid action");
    }

    const html = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
        </head>
        <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; margin: 0; padding: 0; background-color: #f4f4f5;">
          <div style="max-width: 600px; margin: 0 auto; padding: 20px;">
            <div style="background-color: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px rgba(0,0,0,0.1);">
              
              <!-- Header -->
              <div style="background: linear-gradient(135deg, #7c2d3a, #9c1f33); padding: 32px; text-align: center;">
                <h1 style="color: #ffffff; margin: 0; font-size: 28px;">Sadi Wallah</h1>
                <p style="color: rgba(255,255,255,0.9); margin: 8px 0 0 0;">Your Wedding Planning Partner</p>
              </div>
              
              <!-- Content -->
              <div style="padding: 32px;">
                <h2 style="color: #1f2937; margin: 0 0 16px 0; font-size: 22px;">Hello ${customerName},</h2>
                
                <div style="background-color: ${statusColor}15; border-left: 4px solid ${statusColor}; padding: 16px; margin: 24px 0; border-radius: 0 8px 8px 0;">
                  <p style="margin: 0; color: ${statusColor}; font-weight: 600; font-size: 16px;">
                    ${statusMessage}
                  </p>
                </div>
                
                <div style="background-color: #f9fafb; border-radius: 8px; padding: 20px; margin: 24px 0;">
                  <h3 style="color: #374151; margin: 0 0 16px 0; font-size: 16px;">Booking Details</h3>
                  <table style="width: 100%; border-collapse: collapse;">
                    <tr>
                      <td style="padding: 8px 0; color: #6b7280; font-size: 14px;">Vendor:</td>
                      <td style="padding: 8px 0; color: #1f2937; font-size: 14px; font-weight: 500;">${vendorName}</td>
                    </tr>
                    <tr>
                      <td style="padding: 8px 0; color: #6b7280; font-size: 14px;">Event Type:</td>
                      <td style="padding: 8px 0; color: #1f2937; font-size: 14px; font-weight: 500;">${booking.event_type || "Wedding Event"}</td>
                    </tr>
                    <tr>
                      <td style="padding: 8px 0; color: #6b7280; font-size: 14px;">Event Date:</td>
                      <td style="padding: 8px 0; color: #1f2937; font-size: 14px; font-weight: 500;">${eventDate}</td>
                    </tr>
                    ${booking.guest_count ? `
                    <tr>
                      <td style="padding: 8px 0; color: #6b7280; font-size: 14px;">Guest Count:</td>
                      <td style="padding: 8px 0; color: #1f2937; font-size: 14px; font-weight: 500;">${booking.guest_count} guests</td>
                    </tr>
                    ` : ""}
                    ${booking.total_amount ? `
                    <tr>
                      <td style="padding: 8px 0; color: #6b7280; font-size: 14px;">Total Amount:</td>
                      <td style="padding: 8px 0; color: #1f2937; font-size: 14px; font-weight: 500;">₹${booking.total_amount.toLocaleString()}</td>
                    </tr>
                    ` : ""}
                  </table>
                </div>
                
                ${vendorNote ? `
                <div style="background-color: #fef3c7; border-radius: 8px; padding: 16px; margin: 24px 0;">
                  <p style="margin: 0 0 8px 0; color: #92400e; font-weight: 600; font-size: 14px;">Message from ${vendorName}:</p>
                  <p style="margin: 0; color: #78350f; font-size: 14px;">${vendorNote}</p>
                </div>
                ` : ""}
                
                ${action === "confirmed" ? `
                <p style="color: #4b5563; line-height: 1.6; font-size: 14px;">
                  Great news! ${vendorName} has confirmed your booking. You can now proceed with the payment and 
                  coordinate further details with the vendor through our messaging system.
                </p>
                ` : action === "cancelled" ? `
                <p style="color: #4b5563; line-height: 1.6; font-size: 14px;">
                  We're sorry to inform you that ${vendorName} was unable to accept your booking request. 
                  Don't worry - there are many other amazing vendors on Sadi Wallah ready to make your day special!
                </p>
                ` : `
                <p style="color: #4b5563; line-height: 1.6; font-size: 14px;">
                  Thank you for choosing ${vendorName} for your special occasion. We hope everything went wonderfully! 
                  Please consider leaving a review to help other couples find great vendors.
                </p>
                `}
              </div>
              
              <!-- Footer -->
              <div style="background-color: #f9fafb; padding: 24px; text-align: center; border-top: 1px solid #e5e7eb;">
                <p style="margin: 0 0 8px 0; color: #6b7280; font-size: 14px;">
                  Need help? Contact us at support@sadiwallah.com
                </p>
                <p style="margin: 0; color: #9ca3af; font-size: 12px;">
                  © ${new Date().getFullYear()} Sadi Wallah. All rights reserved.
                </p>
              </div>
            </div>
          </div>
        </body>
      </html>
    `;

    const { error: emailError } = await resend.emails.send({
      from: "Sadi Wallah <noreply@resend.dev>",
      to: [customerEmail],
      subject,
      html,
    });

    if (emailError) {
      console.error("Email send error:", emailError);
      throw new Error(`Failed to send email: ${emailError.message}`);
    }

    console.log(`Booking notification sent successfully for booking ${bookingId}`);

    return new Response(JSON.stringify({ success: true }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error: any) {
    console.error("Error in send-booking-notification:", error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
};

serve(handler);
