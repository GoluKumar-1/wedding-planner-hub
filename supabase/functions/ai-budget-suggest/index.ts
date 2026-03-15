import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { totalBudget, currentItems, guestCount, city } = await req.json();
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY is not configured");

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
            content: "You are an AI budget advisor for Indian weddings. Provide practical budget allocation suggestions in INR."
          },
          {
            role: "user",
            content: `Help plan a wedding budget:
- Total Budget: ₹${totalBudget || 'Not specified'}
- Guest Count: ${guestCount || 'Not specified'}
- City: ${city || 'Not specified'}
- Current items: ${JSON.stringify(currentItems || [])}

Provide budget allocation suggestions for each wedding category with estimated costs. Consider Indian wedding norms and typical pricing.`
          }
        ],
        tools: [{
          type: "function",
          function: {
            name: "suggest_budget",
            description: "Return budget suggestions per category",
            parameters: {
              type: "object",
              properties: {
                suggestions: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      category: { type: "string" },
                      item_name: { type: "string" },
                      estimated_cost: { type: "number" },
                      tip: { type: "string" }
                    },
                    required: ["category", "item_name", "estimated_cost", "tip"],
                    additionalProperties: false
                  }
                },
                overall_tips: {
                  type: "array",
                  items: { type: "string" }
                }
              },
              required: ["suggestions", "overall_tips"],
              additionalProperties: false
            }
          }
        }],
        tool_choice: { type: "function", function: { name: "suggest_budget" } }
      }),
    });

    if (!response.ok) {
      console.error("AI error:", response.status);
      return new Response(JSON.stringify({ suggestions: [], overall_tips: ["Unable to generate suggestions right now. Please try again."] }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const aiResult = await response.json();
    const toolCall = aiResult.choices?.[0]?.message?.tool_calls?.[0];
    let result = { suggestions: [], overall_tips: [] };

    if (toolCall?.function?.arguments) {
      try {
        result = JSON.parse(toolCall.function.arguments);
      } catch { /* use default */ }
    }

    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("budget suggest error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
