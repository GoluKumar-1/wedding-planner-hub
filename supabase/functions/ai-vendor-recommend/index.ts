import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { budget, city, category, preferences } = await req.json();
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY is not configured");

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Fetch matching vendors
    let query = supabase.from("vendors").select(`
      id, business_name, slug, description, rating, review_count, min_price, max_price,
      category:categories(name), city:cities(name)
    `).eq("is_active", true).eq("is_approved", true).order("rating", { ascending: false }).limit(20);

    if (city) query = query.eq("city_id", city);
    if (category) query = query.eq("category_id", category);

    const { data: vendors } = await query;

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-3-flash-preview",
        messages: [
          {
            role: "system",
            content: `You are an AI vendor recommendation engine for an Indian wedding platform. Analyze vendors and return recommendations.`
          },
          {
            role: "user",
            content: `Given these preferences:
- Budget: ₹${budget || 'Not specified'}
- City preference: ${city || 'Any'}
- Category: ${category || 'All'}
- Additional preferences: ${preferences || 'None'}

Available vendors: ${JSON.stringify(vendors?.slice(0, 15))}

Return a JSON array of recommended vendor IDs with reasons. Format:
{"recommendations": [{"vendor_id": "...", "reason": "...", "match_score": 85}]}`
          }
        ],
        tools: [{
          type: "function",
          function: {
            name: "recommend_vendors",
            description: "Return vendor recommendations with scores",
            parameters: {
              type: "object",
              properties: {
                recommendations: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      vendor_id: { type: "string" },
                      reason: { type: "string" },
                      match_score: { type: "number" }
                    },
                    required: ["vendor_id", "reason", "match_score"],
                    additionalProperties: false
                  }
                }
              },
              required: ["recommendations"],
              additionalProperties: false
            }
          }
        }],
        tool_choice: { type: "function", function: { name: "recommend_vendors" } }
      }),
    });

    if (!response.ok) {
      console.error("AI error:", response.status);
      return new Response(JSON.stringify({ recommendations: vendors?.slice(0, 5).map(v => ({ vendor_id: v.id, reason: "Top rated vendor", match_score: 80 })) || [] }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const aiResult = await response.json();
    const toolCall = aiResult.choices?.[0]?.message?.tool_calls?.[0];
    let recommendations = [];

    if (toolCall?.function?.arguments) {
      try {
        const parsed = JSON.parse(toolCall.function.arguments);
        recommendations = parsed.recommendations || [];
      } catch { recommendations = []; }
    }

    // Enrich with full vendor data
    const enriched = recommendations.map((rec: any) => {
      const vendor = vendors?.find(v => v.id === rec.vendor_id);
      return { ...rec, vendor };
    }).filter((r: any) => r.vendor);

    return new Response(JSON.stringify({ recommendations: enriched }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("recommend error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
