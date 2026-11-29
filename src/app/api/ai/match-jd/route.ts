import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { callAIStructuredJSON } from "@/lib/ai/provider";
import { CVData, JDMatchResult } from "@/types/cv";

function deterministicMatchJD(cv: CVData, jdText: string): JDMatchResult {
  const cvLower = JSON.stringify(cv).toLowerCase();
  const stopWords = new Set([
    "with", "that", "this", "from", "have", "will", "your", "team", "work", "able",
    "experience", "years", "strong", "skills", "required", "preferred", "responsibilities",
    "requirements", "qualifications", "company", "role", "position", "including", "such",
    "dans", "yang", "untuk", "dengan", "pada", "dalam", "atau", "adalah", "memiliki",
  ]);

  const tokens = Array.from(
    new Set(
      jdText
        .toLowerCase()
        .replace(/[^a-z0-9\s+#.-]/g, " ")
        .split(/\s+/)
        .filter((w) => w.length >= 4 && !stopWords.has(w))
    )
  ).slice(0, 30);

  const matchingSkills: string[] = [];
  const missingKeywords: string[] = [];

  for (const token of tokens) {
    if (cvLower.includes(token)) {
      matchingSkills.push(token);
    } else {
      missingKeywords.push(token);
    }
  }

  const candidateSkills = cv.skillCategories.flatMap((c) => c.items);
  const matchedCandidateSkills = candidateSkills.filter((s) =>
    jdText.toLowerCase().includes(s.toLowerCase())
  );

  const matchPercentage =
    tokens.length > 0
      ? Math.min(96, Math.max(25, Math.round((matchingSkills.length / tokens.length) * 100)))
      : 50;

  return {
    matchPercentage,
    requiredQualifications: tokens.slice(0, 6),
    requiredTechnicalSkills: tokens.slice(0, 8),
    requiredSoftSkills: ["Communication", "Team Collaboration", "Problem Solving"].filter((s) =>
      jdText.toLowerCase().includes(s.toLowerCase())
    ),
    importantKeywords: tokens.slice(0, 12),
    matchingSkills: Array.from(new Set([...matchedCandidateSkills, ...matchingSkills])).slice(0, 12),
    matchingExperience: cv.workExperience
      .filter((w) =>
        tokens.some((t) => `${w.jobTitle} ${w.bullets.join(" ")}`.toLowerCase().includes(t))
      )
      .map((w) => `${w.companyName} — ${w.jobTitle}`),
    missingKeywords: missingKeywords.slice(0, 12),
    unsupportedSkills: missingKeywords.slice(0, 6),
    recommendations: [
      "Only incorporate missing keywords if the candidate genuinely has experience with them.",
      "Align the Professional Summary headline and opening sentence with the target role's terminology.",
    ],
  };
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const customerId = String(body.customerId || "");
    const generatedCvId = body.generatedCvId ? String(body.generatedCvId) : "";
    const jobTitle = String(body.jobTitle || "Target Position");
    const company = String(body.company || "");
    const descriptionText = String(body.descriptionText || "");

    if (!descriptionText.trim()) {
      return NextResponse.json(
        { error: "Job description text is required" },
        { status: 400 }
      );
    }

    let cvData: CVData | null = null;
    if (generatedCvId) {
      const cvRec = await prisma.generatedCV.findUnique({ where: { id: generatedCvId } });
      if (cvRec) cvData = JSON.parse(cvRec.cvDataJson) as CVData;
    } else if (customerId) {
      const latestCv = await prisma.generatedCV.findFirst({
        where: { customerId },
        orderBy: { updatedAt: "desc" },
      });
      if (latestCv) cvData = JSON.parse(latestCv.cvDataJson) as CVData;
    }

    if (!cvData && customerId) {
      const cust = await prisma.customer.findUnique({
        where: { id: customerId },
        include: { profile: true, workExperiences: true, skills: true, educations: true, certifications: true, languages: true },
      });
      if (cust) {
        cvData = {
          personal: {
            fullName: cust.fullName,
            headline: cust.profile?.headline || cust.targetPosition || "",
            phone: cust.whatsappNumber || "",
            email: cust.email || "",
            city: cust.city || "",
          },
          summary: cust.profile?.existingSummary || "",
          workExperience: cust.workExperiences.map((w) => ({
            companyName: w.companyName,
            jobTitle: w.jobTitle,
            startDate: w.startDate,
            endDate: w.endDate || "",
            bullets: w.responsibilities.split(/\r?\n/).filter(Boolean),
          })),
          education: cust.educations.map((e) => ({
            institution: e.institution,
            degree: e.degree || "",
            major: e.major || "",
          })),
          certifications: cust.certifications.map((c) => ({ name: c.name })),
          skillCategories: [{ category: "Skills", items: cust.skills.map((s) => s.name) }],
          languages: cust.languages.map((l) => ({ name: l.name, proficiency: l.proficiency })),
        };
      }
    }

    if (!cvData) {
      return NextResponse.json(
        { error: "No CV data found for this customer. Please generate or enter customer data first." },
        { status: 404 }
      );
    }

    const aiRes = await callAIStructuredJSON<JDMatchResult>({
      customerId: customerId || undefined,
      action: "match_jd",
      systemPrompt: `You are an expert recruitment & ATS matching analyst.
Compare the candidate CV strictly against the job description.
CRITICAL RULE: Never claim the candidate possesses a skill or experience that is not present in the CV. List missing skills clearly under "missingKeywords" and "unsupportedSkills".
Return valid JSON:
{
  "matchPercentage": number,
  "requiredQualifications": string[],
  "requiredTechnicalSkills": string[],
  "requiredSoftSkills": string[],
  "importantKeywords": string[],
  "matchingSkills": string[],
  "matchingExperience": string[],
  "missingKeywords": string[],
  "unsupportedSkills": string[],
  "recommendations": string[]
}`,
      userPrompt: `Job Title: ${jobTitle}\nCompany: ${company}\n\nJob Description:\n${descriptionText}\n\nCandidate CV:\n${JSON.stringify(cvData)}`,
      fallback: () => deterministicMatchJD(cvData!, descriptionText),
    });

    let savedJd = null;
    if (customerId) {
      savedJd = await prisma.jobDescription.create({
        data: {
          customerId,
          title: jobTitle,
          company,
          descriptionText,
          analysisJson: JSON.stringify(aiRes.data),
        },
      });
    }

    return NextResponse.json({
      jobDescriptionId: savedJd?.id || null,
      matchResult: aiRes.data,
      isDemo: aiRes.isDemo,
    });
  } catch (error) {
    console.error("POST /api/ai/match-jd error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "JD match failed" },
      { status: 500 }
    );
  }
}
