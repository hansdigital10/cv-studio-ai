import { NextRequest, NextResponse } from "next/server";
import { callAIStructuredJSON } from "@/lib/ai/provider";
import {
  buildHumanWritingSystemPrompt,
  deterministicOptimizeBullet,
  runNaturalLanguageQualityCheck,
} from "@/lib/ai/writing-engine";
import { CVData, WritingStyle } from "@/types/cv";

interface OptimizeResponse {
  optimizedItems: string[];
  missingMetricQuestions: string[];
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const mode = (body.mode || "bullets") as "single" | "bullets" | "summary" | "translate";
    const items: string[] = Array.isArray(body.items)
      ? body.items
      : body.text
      ? [String(body.text)]
      : [];
    const language = (body.language === "id" ? "id" : "en") as "en" | "id";
    const writingStyle = (body.writingStyle || "Natural Professional") as WritingStyle;
    const industry = String(body.industry || "");
    const targetPosition = String(body.targetPosition || "");
    const customerId = body.customerId ? String(body.customerId) : undefined;

    if (items.length === 0) {
      return NextResponse.json({ error: "No text provided to optimize" }, { status: 400 });
    }

    const systemPrompt = `${buildHumanWritingSystemPrompt({
      language,
      writingStyle,
      industry,
      targetPosition,
    })}

Task mode: ${mode}.
Return valid JSON:
{
  "optimizedItems": string[],
  "missingMetricQuestions": string[]
}
Rules:
- Preserve exact array length of input items.
- Never invent numbers, percentages, or achievements.
- If a bullet would benefit from real metrics that are missing, add a polite question for the administrator to ask the customer in "missingMetricQuestions".`;

    const userPrompt = `Optimize/rewrite the following ${mode} content in ${language === "id" ? "Indonesian" : "English"}:\n${JSON.stringify(items, null, 2)}`;

    const aiRes = await callAIStructuredJSON<OptimizeResponse>({
      customerId,
      action: "optimize_experience",
      systemPrompt,
      userPrompt,
      fallback: () => ({
        optimizedItems: items.map((item) =>
          deterministicOptimizeBullet(item, language, writingStyle)
        ),
        missingMetricQuestions: items.some((i) => !/\d/.test(i))
          ? [
              "Optional: Ask the customer if they have real measurable outcomes (e.g., team size, number of campaigns, volume handled) for these responsibilities.",
            ]
          : [],
      }),
    });

    // Run independent Natural Language Quality Check on the optimized output
    const dummyCV: CVData = {
      personal: { fullName: "Candidate", headline: "", phone: "", email: "", city: "" },
      summary: mode === "summary" ? aiRes.data.optimizedItems.join(" ") : "",
      workExperience:
        mode !== "summary"
          ? [
              {
                companyName: "Role",
                jobTitle: targetPosition || "Position",
                startDate: "2024",
                endDate: "Present",
                bullets: aiRes.data.optimizedItems,
              },
            ]
          : [],
      education: [],
      certifications: [],
      skillCategories: [],
      languages: [],
    };

    const qualityCheck = runNaturalLanguageQualityCheck(dummyCV, items.join(" "));

    return NextResponse.json({
      originalItems: items,
      optimizedItems: aiRes.data.optimizedItems,
      missingMetricQuestions: aiRes.data.missingMetricQuestions || [],
      qualityCheck,
      isDemo: aiRes.isDemo,
      provider: aiRes.provider,
    });
  } catch (error) {
    console.error("POST /api/ai/optimize-experience error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Optimization failed" },
      { status: 500 }
    );
  }
}
