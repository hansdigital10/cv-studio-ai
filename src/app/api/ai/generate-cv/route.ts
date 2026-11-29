import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { callAIStructuredJSON } from "@/lib/ai/provider";
import {
  buildHumanWritingSystemPrompt,
  deterministicOptimizeBullet,
  runNaturalLanguageQualityCheck,
} from "@/lib/ai/writing-engine";
import { analyzeCVForATS } from "@/lib/ai/ats-engine";
import { runFinalQualityGate } from "@/lib/ai/quality-gate";
import {
  CVData,
  CVDataSchema,
  DEFAULT_TEMPLATE_CONFIG,
  TemplateSlug,
  WritingStyle,
} from "@/types/cv";

function parseJsonArray<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const customerId = String(body.customerId || "");
    const language = (body.language === "id" ? "id" : "en") as "en" | "id";
    const templateSlug = (body.templateSlug || "reference") as TemplateSlug;
    const writingStyle = (body.writingStyle || "Natural Professional") as WritingStyle;
    const targetPositionOverride = body.targetPosition as string | undefined;
    const targetIndustryOverride = body.targetIndustry as string | undefined;
    const jobDescriptionText = body.jobDescriptionText as string | undefined;

    if (!customerId) {
      return NextResponse.json({ error: "customerId is required" }, { status: 400 });
    }

    const customer = await prisma.customer.findUnique({
      where: { id: customerId },
      include: {
        profile: true,
        workExperiences: { orderBy: { sortOrder: "asc" } },
        educations: { orderBy: { sortOrder: "asc" } },
        certifications: { orderBy: { sortOrder: "asc" } },
        skills: { orderBy: { sortOrder: "asc" } },
        languages: { orderBy: { sortOrder: "asc" } },
        projects: { orderBy: { sortOrder: "asc" } },
      },
    });

    if (!customer) {
      return NextResponse.json({ error: "Customer not found" }, { status: 404 });
    }

    const targetPosition =
      targetPositionOverride ||
      customer.profile?.targetPosition ||
      customer.targetPosition ||
      "";
    const targetIndustry =
      targetIndustryOverride ||
      customer.profile?.targetIndustry ||
      customer.targetIndustry ||
      "";

    const rawInputPayload = {
      personal: {
        fullName: customer.profile?.fullName || customer.fullName,
        headline: customer.profile?.headline || targetPosition,
        phone: customer.profile?.phone || customer.whatsappNumber || "",
        email: customer.profile?.email || customer.email || "",
        city: customer.profile?.city || customer.city || "",
        country: customer.profile?.country || "",
        linkedinUrl: customer.profile?.linkedinUrl || "",
        portfolioUrl: customer.profile?.portfolioUrl || "",
        photoUrl: customer.profile?.photoUrl || "",
      },
      existingSummary: customer.profile?.existingSummary || "",
      careerBackground: customer.profile?.careerBackground || "",
      mainStrengths: customer.profile?.mainStrengths || "",
      careerLevel: customer.profile?.careerLevel || "Mid-Level",
      workExperiences: customer.workExperiences.map((w) => ({
        companyName: w.companyName,
        jobTitle: w.jobTitle,
        employmentType: w.employmentType || "",
        startDate: w.startDate,
        endDate: w.isCurrent ? (language === "id" ? "Sekarang" : "Present") : w.endDate || "",
        responsibilities: parseJsonArray<string[]>(
          w.responsibilities,
          w.responsibilities.split(/\r?\n/).filter(Boolean)
        ),
        achievements: w.achievements || "",
        toolsUsed: w.toolsUsed || "",
      })),
      educations: customer.educations.map((e) => ({
        institution: e.institution,
        degree: e.degree || "",
        major: e.major || "",
        startDate: e.startDate || "",
        graduationDate: e.graduationDate || "",
        gpa: e.gpa || "",
        academicProjects: parseJsonArray(e.academicProjects, []),
      })),
      certifications: customer.certifications.map((c) => ({
        name: c.name,
        issuingOrganization: c.issuingOrganization || "",
        issueDate: c.issueDate || "",
        description: c.description || "",
      })),
      skills: customer.skills.map((s) => ({
        category: s.category,
        name: s.name,
      })),
      languages: customer.languages.map((l) => ({
        name: l.name,
        proficiency: l.proficiency,
      })),
      projects: customer.projects.map((p) => ({
        name: p.name,
        role: p.role || "",
        description: p.description || "",
        achievements: p.achievements || "",
        projectUrl: p.projectUrl || "",
      })),
    };

    const buildFallbackCV = (): CVData => {
      // Group skills by category
      const skillMap = new Map<string, string[]>();
      for (const s of customer.skills) {
        const cat = s.category || (language === "id" ? "Keahlian Utama" : "Core Skills");
        const arr = skillMap.get(cat) || [];
        arr.push(s.name);
        skillMap.set(cat, arr);
      }

      const defaultSummary =
        customer.profile?.existingSummary?.trim() ||
        (language === "id"
          ? `${rawInputPayload.personal.fullName} adalah profesional ${targetPosition || "berpengalaman"} dengan latar belakang di ${targetIndustry || "bidangnya"}, terbiasa mengelola koordinasi kerja, eksekusi program, dan kolaborasi lintas tim secara terstruktur.`
          : `${targetPosition || "Professional"} with hands-on experience in ${targetIndustry || "the industry"}, focused on structured execution, cross-functional coordination, and delivering reliable work outcomes.`);

      return {
        personal: rawInputPayload.personal,
        summary: defaultSummary,
        workExperience: rawInputPayload.workExperiences.map((w) => ({
          companyName: w.companyName,
          jobTitle: w.jobTitle,
          employmentType: w.employmentType,
          startDate: w.startDate,
          endDate: w.endDate,
          originalBullets: w.responsibilities,
          bullets: w.responsibilities.map((b) =>
            deterministicOptimizeBullet(b, language, writingStyle)
          ),
          toolsUsed: w.toolsUsed,
        })),
        education: rawInputPayload.educations,
        certifications: rawInputPayload.certifications,
        skillCategories: Array.from(skillMap.entries()).map(([category, items]) => ({
          category,
          items,
        })),
        languages: rawInputPayload.languages,
        projects: rawInputPayload.projects.map((p) => ({
          name: p.name,
          role: p.role || undefined,
          description: p.description || undefined,
          achievements: p.achievements || undefined,
          projectUrl: p.projectUrl || undefined,
        })),
        sectionTitles:
          language === "id"
            ? {
                summary: "RINGKASAN PROFESIONAL",
                workExperience: "PENGALAMAN KERJA",
                education: "PENDIDIKAN",
                certifications: "SERTIFIKASI",
                skills: "KEAHLIAN UTAMA",
                languages: "Bahasa",
                projects: "PROYEK",
                portfolio: "PORTOFOLIO",
              }
            : {
                summary: "PROFESSIONAL SUMMARY",
                workExperience: "WORK EXPERIENCE",
                education: "EDUCATION",
                certifications: "CERTIFICATIONS",
                skills: "CORE SKILLS",
                languages: "Languages",
                projects: "PROJECTS",
                portfolio: "MY PORTFOLIO",
              },
      };
    };

    const systemPrompt = `${buildHumanWritingSystemPrompt({
      language,
      writingStyle,
      industry: targetIndustry,
      targetPosition,
    })}

Return ONLY valid JSON matching this CVData shape:
{
  "personal": { "fullName": string, "headline": string, "phone": string, "email": string, "city": string, "country": string, "linkedinUrl": string, "portfolioUrl": string, "photoUrl": string },
  "summary": string,
  "workExperience": [{ "companyName": string, "jobTitle": string, "employmentType": string, "startDate": string, "endDate": string, "bullets": string[], "toolsUsed": string }],
  "education": [{ "institution": string, "degree": string, "major": string, "startDate": string, "graduationDate": string, "gpa": string, "academicProjects": [{"title": string, "bullets": string[]}] }],
  "certifications": [{ "name": string, "issuingOrganization": string, "issueDate": string, "description": string }],
  "skillCategories": [{ "category": string, "items": string[] }],
  "languages": [{ "name": string, "proficiency": string }],
  "projects": [{ "name": string, "role": string, "description": string, "achievements": string, "projectUrl": string }],
  "sectionTitles": { "summary": string, "workExperience": string, "education": string, "certifications": string, "skills": string, "languages": string, "projects": string, "portfolio": string }
}`;

    const userPrompt = `Generate a tailored, factual, natural-sounding CV in ${language === "id" ? "Indonesian" : "English"}.
Target Position: ${targetPosition}
Target Industry: ${targetIndustry}
${jobDescriptionText ? `Target Job Description (use ONLY keywords/skills truthfully supported by candidate data):\n${jobDescriptionText}\n` : ""}
Candidate Raw Data:\n${JSON.stringify(rawInputPayload)}`;

    const aiResponse = await callAIStructuredJSON<CVData>({
      customerId,
      action: "generate_cv",
      systemPrompt,
      userPrompt,
      fallback: buildFallbackCV,
    });

    const parsedAI = CVDataSchema.safeParse(aiResponse.data);
    let validationFallbackReason: string | undefined = aiResponse.fallbackReason;
    let usedFallback = aiResponse.isDemo;
    let validatedData: CVData;

    const hasMeaningfulContent = (cv: CVData): { ok: boolean; reason?: string } => {
      if (!cv.personal.fullName.trim()) {
        return { ok: false, reason: "AI output missing candidate fullName" };
      }
      if (rawInputPayload.workExperiences.length > 0 && cv.workExperience.length === 0) {
        return { ok: false, reason: "AI output dropped all workExperience entries" };
      }
      const hasAnyBullet = cv.workExperience.some((w) =>
        w.bullets.some((b) => b.trim().length > 0)
      );
      if (!cv.summary.trim() && !hasAnyBullet) {
        return { ok: false, reason: "AI output has empty summary and no experience bullets" };
      }
      return { ok: true };
    };

    if (!parsedAI.success) {
      validationFallbackReason = `AI output failed CVData validation (${parsedAI.error.issues
        .map((i) => `${i.path.join(".")}: ${i.message}`)
        .join("; ")}); used local fallback.`;
      validatedData = buildFallbackCV();
      usedFallback = true;
    } else {
      const meaningful = hasMeaningfulContent(parsedAI.data);
      if (!meaningful.ok) {
        validationFallbackReason = `${meaningful.reason}; used local fallback.`;
        validatedData = buildFallbackCV();
        usedFallback = true;
      } else {
        validatedData = parsedAI.data;
      }
    }

    // Preserve photoUrl & exact contact links from DB so AI never drops them
    const generatedCV: CVData = {
      ...validatedData,
      personal: {
        ...validatedData.personal,
        fullName: validatedData.personal?.fullName || rawInputPayload.personal.fullName,
        phone: rawInputPayload.personal.phone || validatedData.personal?.phone || "",
        email: rawInputPayload.personal.email || validatedData.personal?.email || "",
        linkedinUrl: rawInputPayload.personal.linkedinUrl || validatedData.personal?.linkedinUrl || "",
        portfolioUrl: rawInputPayload.personal.portfolioUrl || validatedData.personal?.portfolioUrl || "",
        photoUrl: rawInputPayload.personal.photoUrl || validatedData.personal?.photoUrl || "",
      },
    };

    const templateConfig = {
      ...DEFAULT_TEMPLATE_CONFIG,
      showPhoto: templateSlug === "ats-single" ? false : Boolean(generatedCV.personal.photoUrl),
    };

    const nlQuality = runNaturalLanguageQualityCheck(
      generatedCV,
      JSON.stringify(rawInputPayload)
    );
    const atsAnalysis = analyzeCVForATS(generatedCV, {
      templateSlug,
      jobDescriptionText,
    });
    const qualityGate = runFinalQualityGate(generatedCV, templateConfig, language);

    const latestOrder = await prisma.order.findFirst({
      where: { customerId },
      orderBy: { createdAt: "desc" },
    });

    const templateRecord = await prisma.template.findUnique({
      where: { slug: templateSlug },
    });

    const createdCV = await prisma.generatedCV.create({
      data: {
        customerId,
        orderId: latestOrder?.id || null,
        templateId: templateRecord?.id || null,
        title: `${generatedCV.personal.fullName} — ${targetPosition || "CV"}`,
        templateSlug,
        language,
        writingStyle,
        targetPosition,
        status: "Needs Review",
        currentVersion: 1,
        cvDataJson: JSON.stringify(generatedCV),
        templateConfig: JSON.stringify(templateConfig),
        qualityGateJson: JSON.stringify(qualityGate),
        versions: {
          create: {
            versionNumber: 1,
            templateSlug,
            language,
            targetPosition,
            cvDataJson: JSON.stringify(generatedCV),
            templateConfig: JSON.stringify(templateConfig),
            revisionNotes: `Initial AI generation (${aiResponse.provider}, ${writingStyle})`,
          },
        },
        atsAnalyses: {
          create: {
            customerId,
            sourceType: jobDescriptionText ? "jd-match" : "generated",
            overallScore: atsAnalysis.overallScore,
            categoriesJson: JSON.stringify(atsAnalysis.categories),
            issuesJson: JSON.stringify(atsAnalysis.detectedIssues),
            recommendations: JSON.stringify(atsAnalysis.recommendations),
            explanation: atsAnalysis.explanation,
          },
        },
        revisions: {
          create: {
            versionNumber: 1,
            changedBy: "AI Studio",
            changeSummary: `Generated v1 using ${writingStyle} style (${aiResponse.provider})`,
          },
        },
      },
    });

    // Update customer & order status
    await prisma.customer.update({
      where: { id: customerId },
      data: { orderStatus: "AI Generated" },
    });
    if (latestOrder) {
      await prisma.order.update({
        where: { id: latestOrder.id },
        data: { status: "AI Generated" },
      });
    }

    return NextResponse.json({
      generatedCv: createdCV,
      cvData: generatedCV,
      templateConfig,
      nlQuality,
      atsAnalysis,
      qualityGate,
      isDemo: usedFallback,
      provider: usedFallback ? "demo" : aiResponse.provider,
      fallbackReason: validationFallbackReason || null,
    });
  } catch (error) {
    console.error("POST /api/ai/generate-cv error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed to generate CV" },
      { status: 500 }
    );
  }
}
