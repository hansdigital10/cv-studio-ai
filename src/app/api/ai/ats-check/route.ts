import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { analyzeCVForATS } from "@/lib/ai/ats-engine";
import { CVData } from "@/types/cv";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const generatedCvId = body.generatedCvId ? String(body.generatedCvId) : "";
    const jobDescriptionText = body.jobDescriptionText ? String(body.jobDescriptionText) : "";
    const rawText = body.rawText ? String(body.rawText) : "";

    let cvData: CVData | null = null;
    let customerId: string | undefined;
    let templateSlug = "reference";

    if (generatedCvId) {
      const rec = await prisma.generatedCV.findUnique({ where: { id: generatedCvId } });
      if (!rec) {
        return NextResponse.json({ error: "Generated CV not found" }, { status: 404 });
      }
      cvData = JSON.parse(rec.cvDataJson) as CVData;
      customerId = rec.customerId;
      templateSlug = rec.templateSlug;
    } else if (body.cvData) {
      cvData = body.cvData as CVData;
    } else if (rawText.trim()) {
      // Build minimal CVData from raw uploaded text for ATS inspection
      const lines = rawText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      const email = rawText.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/)?.[0] || "";
      const phone = rawText.match(/(?:\+62|08|62)[0-9\s-]{7,15}/)?.[0] || "";
      const bullets = lines
        .filter((l) => l.startsWith("•") || l.startsWith("-") || l.startsWith("*"))
        .map((l) => l.replace(/^[•\-*]\s*/, ""));

      cvData = {
        personal: {
          fullName: lines[0] || "",
          headline: lines[1] || "",
          email,
          phone,
          city: "",
          linkedinUrl: rawText.match(/linkedin\.com\/in\/[a-zA-Z0-9_-]+/i)?.[0] || "",
        },
        summary: lines.slice(1, 5).join(" "),
        workExperience:
          bullets.length > 0
            ? [{ companyName: "Detected Experience", jobTitle: "Detected Role", startDate: "Detected", endDate: "Detected", bullets }]
            : [],
        education: rawText.toLowerCase().includes("university") || rawText.toLowerCase().includes("politeknik") || rawText.toLowerCase().includes("universitas")
          ? [{ institution: "Detected Institution", degree: "Detected" }]
          : [],
        certifications: [],
        skillCategories: [{ category: "Detected", items: lines.filter((l) => l.length < 35).slice(0, 8) }],
        languages: [],
      };
    }

    if (!cvData) {
      return NextResponse.json({ error: "Provide generatedCvId, cvData, or rawText" }, { status: 400 });
    }

    const analysis = analyzeCVForATS(cvData, {
      templateSlug,
      jobDescriptionText,
    });

    if (generatedCvId) {
      await prisma.aTSAnalysis.create({
        data: {
          generatedCvId,
          customerId: customerId || null,
          sourceType: jobDescriptionText ? "jd-match" : "generated",
          overallScore: analysis.overallScore,
          categoriesJson: JSON.stringify(analysis.categories),
          issuesJson: JSON.stringify(analysis.detectedIssues),
          recommendations: JSON.stringify(analysis.recommendations),
          explanation: analysis.explanation,
        },
      });
    }

    return NextResponse.json({ analysis });
  } catch (error) {
    console.error("POST /api/ai/ats-check error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "ATS analysis failed" },
      { status: 500 }
    );
  }
}
