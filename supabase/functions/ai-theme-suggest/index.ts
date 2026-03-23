import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { preferences, season, budget, style } = await req.json();
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY is not configured");

    // Step 1: Generate theme suggestions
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
            content: "You are an AI wedding theme consultant specializing in Indian weddings. Suggest creative, culturally rich wedding themes."
          },
          {
            role: "user",
            content: `Suggest wedding themes based on:
- Style preference: ${style || 'Not specified'}
- Season: ${season || 'Not specified'}
- Budget range: ${budget || 'Not specified'}
- Additional preferences: ${preferences || 'None'}

Provide 4 unique wedding theme suggestions with details.`
          }
        ],
        tools: [{
          type: "function",
          function: {
            name: "suggest_themes",
            description: "Return wedding theme suggestions",
            parameters: {
              type: "object",
              properties: {
                themes: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      name: { type: "string" },
                      description: { type: "string" },
                      color_palette: { type: "array", items: { type: "string" } },
                      decoration_ideas: { type: "array", items: { type: "string" } },
                      outfit_suggestions: { type: "string" },
                      estimated_budget: { type: "string" },
                      best_season: { type: "string" },
                      image_prompt: { type: "string", description: "A vivid, detailed prompt to generate a beautiful wedding theme image. Describe the venue, decorations, lighting, colors, and atmosphere." }
                    },
                    required: ["name", "description", "color_palette", "decoration_ideas", "outfit_suggestions", "estimated_budget", "best_season", "image_prompt"],
                    additionalProperties: false
                  }
                }
              },
              required: ["themes"],
              additionalProperties: false
            }
          }
        }],
        tool_choice: { type: "function", function: { name: "suggest_themes" } }
      }),
    });

    if (!response.ok) {
      console.error("AI error:", response.status);
      return new Response(JSON.stringify({ themes: [] }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const aiResult = await response.json();
    const toolCall = aiResult.choices?.[0]?.message?.tool_calls?.[0];
    let result = { themes: [] as any[] };

    if (toolCall?.function?.arguments) {
      try {
        result = JSON.parse(toolCall.function.arguments);
      } catch { /* use default */ }
    }

    // Step 2: Generate images for each theme in parallel
    const themesWithImages = await Promise.all(
      result.themes.map(async (theme: any) => {
        try {
          const imgResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
            method: "POST",
            headers: {
              Authorization: `Bearer ${LOVABLE_API_KEY}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              model: "google/gemini-3.1-flash-image-preview",
              messages: [
                {
                  role: "user",
                  content: `Generate a beautiful, photorealistic wedding venue image for: ${theme.image_prompt}. Indian wedding style, luxurious, vibrant colors, professional photography quality.`
                }
              ],
              modalities: ["image", "text"]
            }),
          });

          if (imgResponse.ok) {
            const imgData = await imgResponse.json();
            const imageUrl = imgData.choices?.[0]?.message?.images?.[0]?.image_url?.url;
            return { ...theme, image_url: imageUrl || null };
          }
        } catch (e) {
          console.error("Image generation error for", theme.name, e);
        }
        return { ...theme, image_url: null };
      })
    );

    return new Response(JSON.stringify({ themes: themesWithImages }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("theme suggest error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
