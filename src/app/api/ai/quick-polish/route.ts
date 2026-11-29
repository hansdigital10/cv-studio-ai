import { NextRequest, NextResponse } from "next/server";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { prisma } from "@/lib/prisma";
import { ensureDatabaseSeeded } from "@/lib/seed";
import { generateNextCustomerCode } from "@/lib/customers/code";
import { extractTextFromFile } from "@/lib/documents/parser";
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

export async function POST(req: NextRequest) {
  try {
    await ensureDatabaseSeeded();
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const language = ((formData.get("language") as string) === "id" ? "id" : "en") as "en" | "id";
    const writingStyle = ((formData.get("writingStyle") as string) ||
      "Natural Professional") as WritingStyle;
    const templateSlug = ((formData.get("templateSlug") as string) || "reference") as TemplateSlug;
    const targetPositionInput = ((formData.get("targetPosition") as string) || "").trim();

    if (!file) {
      return NextResponse.json({ error: "Please upload a CV file (PDF, DOCX, or TXT)" }, { status: 400 });
    }

    const ext = path.extname(file.name).toLowerCase();
    if (![".pdf", ".docx", ".txt", ".md"].includes(ext)) {
      return NextResponse.json(
        { error: "Unsupported file type. Allowed: PDF, DOCX, TXT" },
        { status: 400 }
      );
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);
    const safeName = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
    const docDir = path.join(process.cwd(), "storage", "uploads");
    await mkdir(docDir, { recursive: true });
    const filePath = path.join(docDir, safeName);
    await writeFile(filePath, buffer);

    const { text, fileType, warning } = await extractTextFromFile(buffer, file.name);
    if (!text.trim()) {
      return NextResponse.json(
        {
          error:
            warning ||
            "Could not extract readable text from this file. If it is a scanned image PDF, please enter data manually.",
        },
        { status: 400 }
      );
    }

    const fallbackCV = (): CVData => {
      const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      const email = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/)?.[0] || "";
      const phone = text.match(/(?:\+62|08|62)[0-9\s-]{7,15}/)?.[0]?.trim() || "";
      const linkedin =
        text.match(/(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/[a-zA-Z0-9_-]+/i)?.[0] || "";
      const fullName =
        lines.find((l) => l.length > 3 && l.length < 60 && !l.includes("@") && !l.includes("http")) ||
        file.name.replace(/\.[^.]+$/, "");
      const bullets = lines
        .filter((l) => l.startsWith("•") || l.startsWith("-") || l.startsWith("*"))
        .map((l) => deterministicOptimizeBullet(l, language, writingStyle))
        .slice(0, 12);

      return {
        personal: {
          fullName,
          headline: targetPositionInput || (lines[1] && lines[1].length < 85 ? lines[1] : ""),
          phone,
          email,
          city: "",
          linkedinUrl: linkedin,
          portfolioUrl: "",
        },
        summary: lines.slice(1, 5).join(" ").slice(0, 450),
        workExperience:
          bullets.length > 0
            ? [
                {
                  companyName: "",
                  jobTitle: targetPositionInput || "",
                  startDate: "",
                  endDate: "",
                  bullets,
                },
              ]
            : [],
        education: [],
        certifications: [],
        skillCategories: [],
        languages: [],
        sectionTitles:
          language === "id"
            ? {
                summary: "RINGKASAN PROFESIONAL",
                workExperience: "PENGALAMAN KERJA",
                education: "PENDIDIKAN",
                certifications: "SERTIFIKASI",
                skills: "KEAHLIAN UTAMA",
                languages: "Bahasa",
                portfolio: "PORTOFOLIO",
              }
            : {
                summary: "PROFESSIONAL SUMMARY",
                workExperience: "WORK EXPERIENCE",
                education: "EDUCATION",
                certifications: "CERTIFICATIONS",
                skills: "CORE SKILLS",
                languages: "Languages",
                portfolio: "MY PORTFOLIO",
              },
      };
    };

    const systemPrompt = `${buildHumanWritingSystemPrompt({
      language,
      writingStyle,
      targetPosition: targetPositionInput || undefined,
    })}

TASK: Read the candidate's old CV text, extract all factual information accurately, and rewrite/polish the summary and work experience bullet points using natural, authentic, human-like professional writing.
NEVER invent companies, job titles, dates, metrics, or skills not present in the source CV.

Return ONLY valid JSON matching this CVData shape:
{
  "personal": { "fullName": string, "headline": string, "phone": string, "email": string, "city": string, "country": string, "linkedinUrl": string, "portfolioUrl": string },
  "summary": string,
  "workExperience": [{ "companyName": string, "jobTitle": string, "employmentType": string, "startDate": string, "endDate": string, "bullets": string[] }],
  "education": [{ "institution": string, "degree": string, "major": string, "startDate": string, "graduationDate": string, "gpa": string }],
  "certifications": [{ "name": string, "issuingOrganization": string, "issueDate": string }],
  "skillCategories": [{ "category": string, "items": string[] }],
  "languages": [{ "name": string, "proficiency": string }],
  "sectionTitles": { "summary": string, "workExperience": string, "education": string, "certifications": string, "skills": string, "languages": string, "portfolio": string }
}`;

    const aiRes = await callAIStructuredJSON<CVData>({
      action: "quick_polish_old_cv",
      systemPrompt,
      userPrompt: `Source CV text (${file.name}):\n\n${text.slice(0, 15000)}`,
      fallback: fallbackCV,
    });

    const parsedAI = CVDataSchema.safeParse(aiRes.data);
    let validationFallbackReason: string | undefined = aiRes.fallbackReason;
    let usedFallback = aiRes.isDemo;
    let polishedCV: CVData;

    const hasMeaningfulContent = (cv: CVData): { ok: boolean; reason?: string } => {
      if (
        !cv.personal.fullName.trim() &&
        cv.workExperience.length === 0 &&
        cv.education.length === 0
      ) {
        return {
          ok: false,
          reason: "AI output missing fullName, workExperience, and education",
        };
      }
      const hasAnyBullet = cv.workExperience.some((w) =>
        w.bullets.some((b) => b.trim().length > 0)
      );
      if (!cv.summary.trim() && !hasAnyBullet) {
        return {
          ok: false,
          reason: "AI output has empty summary and no experience bullets",
        };
      }
      return { ok: true };
    };

    if (!parsedAI.success) {
      validationFallbackReason = `AI output failed CVData validation (${parsedAI.error.issues
        .map((i) => `${i.path.join(".")}: ${i.message}`)
        .join("; ")}); used local fallback.`;
      polishedCV = fallbackCV();
      usedFallback = true;
    } else {
      const meaningful = hasMeaningfulContent(parsedAI.data);
      if (!meaningful.ok) {
        validationFallbackReason = `${meaningful.reason}; used local fallback.`;
        polishedCV = fallbackCV();
        usedFallback = true;
      } else {
        polishedCV = parsedAI.data;
      }
    }
    const candidateName = polishedCV.personal?.fullName?.trim() || "New Candidate";
    const targetPos = targetPositionInput || polishedCV.personal?.headline || "";

    const templateConfig = {
      ...DEFAULT_TEMPLATE_CONFIG,
      showPhoto: false,
    };

    const nlQuality = runNaturalLanguageQualityCheck(polishedCV, text);
    const atsAnalysis = analyzeCVForATS(polishedCV, { templateSlug });
    const qualityGate = runFinalQualityGate(polishedCV, templateConfig, language);

    const { customer, generatedCv } = await prisma.$transaction(async (tx) => {
      const customerCode = await generateNextCustomerCode(tx);
      const orderNumber = `ORD-${Date.now().toString().slice(-6)}-${Math.floor(Math.random() * 90 + 10)}`;

      const createdCustomer = await tx.customer.create({
        data: {
          customerCode,
          fullName: candidateName,
          whatsappNumber: polishedCV.personal?.phone || "",
          email: polishedCV.personal?.email || "",
          city: polishedCV.personal?.city || "",
          targetPosition: targetPos,
          preferredLanguage: language,
          orderStatus: "AI Generated",
          orders: {
            create: {
              orderNumber,
              status: "AI Generated",
              targetPosition: targetPos,
              language,
              notes: `Quick-polished from ${file.name}`,
            },
          },
          profile: {
            create: {
              fullName: candidateName,
              headline: polishedCV.personal?.headline || "",
              phone: polishedCV.personal?.phone || "",
              email: polishedCV.personal?.email || "",
              city: polishedCV.personal?.city || "",
              linkedinUrl: polishedCV.personal?.linkedinUrl || "",
              portfolioUrl: polishedCV.personal?.portfolioUrl || "",
              targetPosition: targetPos,
              preferredLanguage: language,
              preferredTemplate: templateSlug,
              writingStyle,
              existingSummary: polishedCV.summary || "",
            },
          },
          uploadedDocuments: {
            create: {
              fileName: file.name,
              fileType,
              filePath,
              fileSize: buffer.length,
              extractedText: text,
              status: "extracted",
            },
          },
        },
        include: { orders: true },
      });

      if (polishedCV.workExperience?.length) {
        await tx.workExperience.createMany({
          data: polishedCV.workExperience.map((w, idx) => ({
            customerId: createdCustomer.id,
            companyName: w.companyName || "",
            jobTitle: w.jobTitle || "",
            employmentType: w.employmentType || "",
            startDate: w.startDate || "",
            endDate: w.endDate || "",
            responsibilities: JSON.stringify(w.bullets || []),
            sortOrder: idx,
          })),
        });
      }
      if (polishedCV.education?.length) {
        await tx.education.createMany({
          data: polishedCV.education.map((e, idx) => ({
            customerId: createdCustomer.id,
            institution: e.institution || "",
            degree: e.degree || "",
            major: e.major || "",
            startDate: e.startDate || "",
            graduationDate: e.graduationDate || "",
            gpa: e.gpa || "",
            sortOrder: idx,
          })),
        });
      }
      if (polishedCV.certifications?.length) {
        await tx.certification.createMany({
          data: polishedCV.certifications.map((c, idx) => ({
            customerId: createdCustomer.id,
            name: c.name || "",
            issuingOrganization: c.issuingOrganization || "",
            issueDate: c.issueDate || "",
            sortOrder: idx,
          })),
        });
      }
      if (polishedCV.skillCategories?.length) {
        const flatSkills = polishedCV.skillCategories.flatMap((cat) =>
          (cat.items || []).map((name) => ({ category: cat.category || "Core Skills", name }))
        );
        if (flatSkills.length > 0) {
          await tx.skill.createMany({
            data: flatSkills.map((s, idx) => ({
              customerId: createdCustomer.id,
              category: s.category,
              name: s.name,
              sortOrder: idx,
            })),
          });
        }
      }
      if (polishedCV.languages?.length) {
        await tx.language.createMany({
          data: polishedCV.languages.map((l, idx) => ({
            customerId: createdCustomer.id,
            name: l.name,
            proficiency: l.proficiency,
            sortOrder: idx,
          })),
        });
      }

      const templateRecord = await tx.template.findUnique({ where: { slug: templateSlug } });

      const createdCv = await tx.generatedCV.create({
        data: {
          customerId: createdCustomer.id,
          orderId: createdCustomer.orders[0]?.id || null,
          templateId: templateRecord?.id || null,
          title: `${candidateName} — ${targetPos || "Polished CV"}`,
          templateSlug,
          language,
          writingStyle,
          targetPosition: targetPos,
          status: "Needs Review",
          currentVersion: 1,
          cvDataJson: JSON.stringify(polishedCV),
          templateConfig: JSON.stringify(templateConfig),
          qualityGateJson: JSON.stringify(qualityGate),
          versions: {
            create: {
              versionNumber: 1,
              templateSlug,
              language,
              targetPosition: targetPos,
              cvDataJson: JSON.stringify(polishedCV),
              templateConfig: JSON.stringify(templateConfig),
              revisionNotes: `1-Click Polished from ${file.name} (${aiRes.provider}, ${writingStyle})`,
            },
          },
          atsAnalyses: {
            create: {
              customerId: createdCustomer.id,
              sourceType: "generated",
              overallScore: atsAnalysis.overallScore,
              categoriesJson: JSON.stringify(atsAnalysis.categories),
              issuesJson: JSON.stringify(atsAnalysis.detectedIssues),
              recommendations: JSON.stringify(atsAnalysis.recommendations),
              explanation: atsAnalysis.explanation,
            },
          },
        },
      });

      return { customer: createdCustomer, generatedCv: createdCv };
    }, { timeout: 15000, maxWait: 10000 });

    return NextResponse.json({
      customerId: customer.id,
      cvId: generatedCv.id,
      provider: usedFallback ? "demo" : aiRes.provider,
      isDemo: usedFallback,
      fallbackReason: validationFallbackReason || null,
      warning: warning || null,
      nlQuality,
      atsAnalysis,
    });
  } catch (error) {
    console.error("POST /api/ai/quick-polish error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Quick polish failed" },
      { status: 500 }
    );
  }
}
