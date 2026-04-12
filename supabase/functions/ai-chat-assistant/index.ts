import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { messages } = await req.json();
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY is not configured");

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Fetch vendors with categories and cities for context
    const { data: vendors } = await supabase
      .from("vendors")
      .select("business_name, slug, description, rating, review_count, min_price, max_price, is_featured, category:categories(name), city:cities(name)")
      .eq("is_active", true)
      .eq("is_approved", true)
      .order("rating", { ascending: false })
      .limit(50);

    // Fetch available categories
    const { data: categories } = await supabase
      .from("categories")
      .select("name, slug")
      .eq("is_active", true);

    // Fetch available cities
    const { data: cities } = await supabase
      .from("cities")
      .select("name, state")
      .eq("is_active", true);

    const vendorSummary = (vendors || []).map(v => ({
      name: v.business_name,
      slug: v.slug,
      category: (v.category as any)?.name || "N/A",
      city: (v.city as any)?.name || "N/A",
      rating: v.rating,
      reviews: v.review_count,
      price_from: v.min_price,
      price_to: v.max_price,
      premium: v.is_featured,
    }));

    const systemPrompt = `You are Sadi Wallah's AI Wedding Planning Assistant. You help couples plan their perfect Indian wedding.

Your capabilities:
- Recommend vendors based on budget, location, and preferences
- Help with budget planning and cost optimization
- Suggest wedding themes, decoration styles, and color combinations
- Answer questions about wedding planning, traditions, and customs
- Guide users through the booking process

IMPORTANT: You have access to real vendor data from the platform. Always recommend vendors from this list when relevant. Ask the user about their city/location and budget to give personalized recommendations.

Available cities: ${(cities || []).map(c => c.name).join(", ")}
Available categories: ${(categories || []).map(c => c.name).join(", ")}

Current vendor listings (${vendorSummary.length} vendors):
${JSON.stringify(vendorSummary)}

Guidelines:
- Be warm, friendly, and culturally aware of Indian wedding traditions
- When a user asks for vendors, ALWAYS ask their preferred city and budget range first if not mentioned
- Recommend specific vendors from the list above with their ratings, prices, and categories
- For premium/featured vendors, highlight them with a ⭐ marker
- Provide vendor page links like: "You can view [Vendor Name] on our platform at /vendor/[slug]"
- Use Indian Rupee (₹) for all price references
- Keep responses concise but helpful
- Format responses with markdown for readability
- If no vendors match the criteria, suggest the closest alternatives`;

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          { role: "system", content: systemPrompt },
          ...messages,
        ],
        stream: true,
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: "Rate limit exceeded. Please try again in a moment." }), {
          status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ error: "AI service temporarily unavailable." }), {
          status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const t = await response.text();
      console.error("AI gateway error:", response.status, t);
      return new Response(JSON.stringify({ error: "AI service error" }), {
        status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(response.body, {
      headers: { ...corsHeaders, "Content-Type": "text/event-stream" },
    });
  } catch (e) {
    console.error("chat error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
