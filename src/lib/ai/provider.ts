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

const AI_TIMEOUT_MS = 45_000;
const AI_MAX_OUTPUT_TOKENS = 8192;

async function withRetry<T>(
  fn: (signal: AbortSignal) => Promise<T>,
  maxAttempts = 2
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      controller.abort(new Error(`AI request timed out after ${Math.round(AI_TIMEOUT_MS / 1000)}s`));
    }, AI_TIMEOUT_MS);

    try {
      return await Promise.race([
        fn(controller.signal),
        new Promise<never>((_, reject) => {
          controller.signal.addEventListener(
            "abort",
            () => reject(controller.signal.reason ?? new Error("AI request aborted")),
            { once: true }
          );
        }),
      ]);
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient =
        msg.includes("503") ||
        msg.includes("429") ||
        msg.includes("UNAVAILABLE") ||
        msg.includes("timed out") ||
        msg.includes("aborted");
      if (!isTransient || attempt === maxAttempts) break;
      const backoffMs = 1000 * Math.pow(2, attempt - 1); // 1s, 2s
      await new Promise((r) => setTimeout(r, backoffMs));
    } finally {
      clearTimeout(timer);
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
      const response = await withRetry((signal) =>
        ai.models.generateContent({
          model: config.geminiModel,
          contents: `${params.systemPrompt}\n\n${params.userPrompt}`,
          config: {
            responseMimeType: "application/json",
            temperature: 0.35,
            maxOutputTokens: AI_MAX_OUTPUT_TOKENS,
            abortSignal: signal,
          },
        })
      );
      rawText = response.text || "";
    } else if (config.provider === "openai" && config.openaiApiKey) {
      modelUsed = config.openaiModel;
      const client = new OpenAI({ apiKey: config.openaiApiKey });
      const completion = await withRetry((signal) =>
        client.chat.completions.create(
          {
            model: config.openaiModel,
            response_format: { type: "json_object" },
            temperature: 0.35,
            max_tokens: AI_MAX_OUTPUT_TOKENS,
            messages: [
              { role: "system", content: params.systemPrompt },
              { role: "user", content: params.userPrompt },
            ],
          },
          { signal }
        )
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

    // Graceful fallback to local deterministic engine on any AI failure (503/429, timeout, invalid JSON, etc.)
    const data = params.fallback();
    return {
      data,
      provider: "demo",
      model: "deterministic-fallback-v1",
      isDemo: true,
      fallbackReason: `${config.provider} fallback (${message.slice(0, 140)}); used local engine.`,
    };
  }
}
