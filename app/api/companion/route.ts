import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";

const requestSchema = z.object({
  mode: z.enum(["listen", "advice", "understand", "explore"]),
  messages: z.array(z.object({
    role: z.enum(["user", "assistant"]),
    content: z.string().trim().min(1).max(4000),
  })).min(1).max(12),
});

const crisisPattern = /\b(?:i (?:want|plan|intend|might|will) to (?:kill|hurt) myself|i(?:'m| am) (?:going to|about to) (?:kill|hurt) myself|i (?:want|plan|intend) to (?:end my life|harm myself|self[- ]harm)|i(?:'m| am) (?:going to|about to) (?:end my life|self[- ]harm)|i want to die)\b/i;

const modeInstructions = {
  listen: "Focus on understanding and reflecting what the user shares. Do not jump to advice unless asked.",
  advice: "Offer practical, balanced options only when enough context is available. Be clear that suggestions are not professional advice.",
  understand: "Ask gentle, open-ended questions that help the user explore their own thoughts. Avoid interrogation.",
  explore: "Help the user name possible feelings tentatively. Do not tell them what they feel.",
};

export async function POST(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "The companion is unavailable until account services are configured." }, { status: 503 });
  }
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Please sign in to use the companion." }, { status: 401 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Please send a valid message." }, { status: 400 });
  }
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Your message could not be sent. Please check it and try again." }, { status: 400 });

  const lastUserMessage = [...parsed.data.messages].reverse().find((message) => message.role === "user");
  if (lastUserMessage && crisisPattern.test(lastUserMessage.content)) {
    const resourceUrl = process.env.NEXT_PUBLIC_CRISIS_RESOURCES_URL;
    return NextResponse.json({
      message: "I’m glad you said this directly. If you might act on these thoughts or are in immediate danger, please contact your local emergency services now, or go to the nearest emergency department. If you can, tell someone you trust and ask them to stay with you. You deserve support from a person who can be with you right now.",
      notice: resourceUrl ? `You can also find local crisis support at ${resourceUrl}` : "Local crisis resources have not been configured for this service.",
    });
  }

  const apiKey = process.env.AI_API_KEY?.trim();
  const model = process.env.AI_MODEL?.trim();
  if (!apiKey || !model) {
    return NextResponse.json({
      error: "The AI service isn’t configured yet. Add AI_API_KEY and AI_MODEL to the server environment to enable replies. Your message has not been saved.",
    }, { status: 503 });
  }

  const { data: withinLimit, error: limitError } = await supabase.rpc("consume_companion_request");
  if (limitError) {
    return NextResponse.json({ error: "The companion is temporarily unavailable. Please try again later." }, { status: 503 });
  }
  if (!withinLimit) {
    return NextResponse.json({ error: "You’ve reached the short-term message limit. Please take a moment and try again." }, { status: 429 });
  }

  const mode = parsed.data.mode;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000);
  try {
    const response = await fetch(`${(process.env.AI_BASE_URL ?? "https://api.openai.com/v1").replace(/\/$/, "")}/chat/completions`, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        model,
        temperature: 0.7,
        max_tokens: 500,
        messages: [
          {
            role: "system",
            content: `You are Heartspace, a warm, honest, nonjudgmental emotional companion, not a therapist or medical professional. ${modeInstructions[mode]} Listen carefully, avoid assumptions and repetitive canned sympathy, never diagnose, never encourage dependence, and never validate harm. Encourage trusted human or qualified professional support when appropriate. Do not treat ordinary sadness, past experiences, or non-immediate discussion as an emergency. If safety is ambiguous, ask a gentle, direct question about immediate danger and encourage human support; recommend emergency services when immediate danger is indicated. Do not claim certainty about another person's thoughts. Keep replies conversational and concise.`,
          },
          ...parsed.data.messages.map(({ role, content }) => ({ role, content })),
        ],
      }),
    });
    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        return NextResponse.json({ error: "The AI provider rejected its credentials. Check the server-side AI_API_KEY." }, { status: 502 });
      }
      if (response.status === 404) {
        return NextResponse.json({ error: "The AI provider could not find this model or endpoint. Check AI_MODEL and AI_BASE_URL." }, { status: 502 });
      }
      return NextResponse.json({ error: "The companion couldn’t respond just now. Please try again in a little while." }, { status: 502 });
    }
    const result: unknown = await response.json();
    const message = z.object({
      choices: z.array(z.object({ message: z.object({ content: z.string().nullable() }) })).min(1),
    }).safeParse(result);
    const content = message.success ? message.data.choices[0]?.message.content?.trim() : null;
    if (!content) return NextResponse.json({ error: "The companion returned an empty response. Please try again." }, { status: 502 });
    return NextResponse.json({ message: content });
  } catch {
    return NextResponse.json({ error: "The companion couldn’t be reached. Please try again in a little while." }, { status: 502 });
  } finally {
    clearTimeout(timeout);
  }
}
