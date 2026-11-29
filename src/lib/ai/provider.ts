import { GoogleGenAI } from "@google/genai";
import OpenAI from "openai";
import { prisma } from "@/lib/prisma";

export type AIProviderType = "gemini" | "openai" | "demo";

export interface AIConfig {
  provider: AIProviderType;
  geminiApiKey?: string;
  geminiModel: string;
  openaiApiKey?: string;
  openaiModel: string;
}

export async function getAIConfig(): Promise<AIConfig> {
  const settings = await prisma.applicationSetting.findMany();
  const map = new Map(settings.map((s) => [s.key, s.value]));

  const providerRaw = (
    map.get("AI_PROVIDER") ||
    process.env.AI_PROVIDER ||
    "demo"
  ).toLowerCase();

  const geminiApiKey = map.get("GEMINI_API_KEY") || process.env.GEMINI_API_KEY || "";
  const openaiApiKey = map.get("OPENAI_API_KEY") || process.env.OPENAI_API_KEY || "";

  let provider: AIProviderType = "demo";
  if (providerRaw === "gemini" && geminiApiKey) provider = "gemini";
  else if (providerRaw === "openai" && openaiApiKey) provider = "openai";

  return {
    provider,
    geminiApiKey,
    geminiModel: map.get("GEMINI_MODEL") || process.env.GEMINI_MODEL || "gemini-3.8-flash",
    openaiApiKey,
    openaiModel: map.get("OPENAI_MODEL") || process.env.OPENAI_MODEL || "gpt-4o-mini",
  };
}

async function withRetry<T>(fn: () => Promise<T>, maxAttempts = 1): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient = msg.includes("503") || msg.includes("429") || msg.includes("UNAVAILABLE");
      if (!isTransient || attempt === maxAttempts) break;
      await new Promise((r) => setTimeout(r, 1000 * attempt));
    }
  }
  throw lastError;
}

export async function callAIStructuredJSON<T>(params: {
  customerId?: string;
  action: string;
  systemPrompt: string;
  userPrompt: string;
  fallback: () => T;
}): Promise<{ data: T; provider: AIProviderType; model: string; isDemo: boolean; fallbackReason?: string }> {
  const config = await getAIConfig();
  const start = Date.now();

  if (config.provider === "demo") {
    const data = params.fallback();
    await prisma.aIGenerationLog.create({
      data: {
        customerId: params.customerId || null,
        provider: "demo",
        model: "deterministic-engine-v1",
        action: params.action,
        status: "success",
        durationMs: Date.now() - start,
      },
    });
    return {
      data,
      provider: "demo",
      model: "deterministic-engine-v1",
      isDemo: true,
    };
  }

  try {
    let rawText = "";
    let modelUsed = "";

    if (config.provider === "gemini" && config.geminiApiKey) {
      modelUsed = config.geminiModel;
      const ai = new GoogleGenAI({ apiKey: config.geminiApiKey });
      const response = await withRetry(() =>
        ai.models.generateContent({
          model: config.geminiModel,
          contents: `${params.systemPrompt}\n\n${params.userPrompt}`,
          config: {
            responseMimeType: "application/json",
            temperature: 0.35,
          },
        })
      );
      rawText = response.text || "";
    } else if (config.provider === "openai" && config.openaiApiKey) {
      modelUsed = config.openaiModel;
      const client = new OpenAI({ apiKey: config.openaiApiKey });
      const completion = await withRetry(() =>
        client.chat.completions.create({
          model: config.openaiModel,
          response_format: { type: "json_object" },
          temperature: 0.35,
          messages: [
            { role: "system", content: params.systemPrompt },
            { role: "user", content: params.userPrompt },
          ],
        })
      );
      rawText = completion.choices[0]?.message?.content || "";
    }

    const cleaned = rawText
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/```$/i, "")
      .trim();

    const parsed = JSON.parse(cleaned) as T;

    await prisma.aIGenerationLog.create({
      data: {
        customerId: params.customerId || null,
        provider: config.provider,
        model: modelUsed,
        action: params.action,
        status: "success",
        durationMs: Date.now() - start,
      },
    });

    return {
      data: parsed,
      provider: config.provider,
      model: modelUsed,
      isDemo: false,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown AI error";
    await prisma.aIGenerationLog.create({
      data: {
        customerId: params.customerId || null,
        provider: config.provider,
        model:
          config.provider === "gemini" ? config.geminiModel : config.openaiModel,
        action: params.action,
        status: "error",
        errorMessage: message,
        durationMs: Date.now() - start,
      },
    });

    // Graceful fallback to deterministic engine on transient capacity/rate-limit spikes (503/429)
    if (message.includes("503") || message.includes("429") || message.includes("UNAVAILABLE")) {
      const data = params.fallback();
      return {
        data,
        provider: "demo",
        model: "deterministic-fallback-v1",
        isDemo: true,
        fallbackReason: `${config.provider} temporarily unavailable (503/429); used local engine.`,
      };
    }

    throw new Error(`AI provider (${config.provider}) failed: ${message}`);
  }
}
