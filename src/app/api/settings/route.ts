import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureDatabaseSeeded } from "@/lib/seed";

export async function GET() {
  try {
    await ensureDatabaseSeeded();
    const settings = await prisma.applicationSetting.findMany();
    const safe: Record<string, string> = {};
    for (const s of settings) {
      if (s.isSecret && s.value) {
        safe[s.key] = s.value.length > 8 ? `${s.value.slice(0, 4)}••••${s.value.slice(-4)}` : "••••";
      } else {
        safe[s.key] = s.value;
      }
    }
    return NextResponse.json({
      settings: safe,
      hasGeminiKey: Boolean(
        settings.find((s) => s.key === "GEMINI_API_KEY")?.value || process.env.GEMINI_API_KEY
      ),
      hasOpenAIKey: Boolean(
        settings.find((s) => s.key === "OPENAI_API_KEY")?.value || process.env.OPENAI_API_KEY
      ),
    });
  } catch (error) {
    console.error("GET /api/settings error:", error);
    return NextResponse.json({ error: "Failed to load settings" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    await ensureDatabaseSeeded();
    const body = await req.json();
    const entries: { key: string; value: string; isSecret: boolean }[] = [];

    const secretKeys = new Set(["GEMINI_API_KEY", "OPENAI_API_KEY"]);
    for (const [key, val] of Object.entries(body)) {
      if (typeof val !== "string") continue;
      // Do not overwrite secret if masked value was sent back unchanged
      if (secretKeys.has(key) && val.includes("••••")) continue;
      entries.push({
        key,
        value: val.trim(),
        isSecret: secretKeys.has(key),
      });
    }

    for (const entry of entries) {
      await prisma.applicationSetting.upsert({
        where: { key: entry.key },
        create: entry,
        update: { value: entry.value, isSecret: entry.isSecret },
      });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("PUT /api/settings error:", error);
    return NextResponse.json({ error: "Failed to save settings" }, { status: 500 });
  }
}
