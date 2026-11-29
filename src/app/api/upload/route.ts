import { NextRequest, NextResponse } from "next/server";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { prisma } from "@/lib/prisma";
import {
  extractTextFromFile,
  validateExtractedCVData,
} from "@/lib/documents/parser";
import { callAIStructuredJSON } from "@/lib/ai/provider";

interface ExtractedCVPayload {
  fullName: string;
  headline: string;
  email: string;
  phone: string;
  city: string;
  linkedinUrl: string;
  portfolioUrl: string;
  existingSummary: string;
  workExperiences: {
    companyName: string;
    jobTitle: string;
    employmentType: string;
    startDate: string;
    endDate: string;
    responsibilities: string[];
  }[];
  educations: {
    institution: string;
    degree: string;
    major: string;
    startDate: string;
    graduationDate: string;
    gpa: string;
  }[];
  certifications: {
    name: string;
    issuingOrganization: string;
    issueDate: string;
  }[];
  skills: { category: string; name: string }[];
  languages: { name: string; proficiency: string }[];
}

function deterministicParseRawText(text: string): ExtractedCVPayload {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const emailMatch = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  const phoneMatch = text.match(/(?:\+62|08|62)[0-9\s-]{7,15}/);
  const linkedinMatch = text.match(/(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/[a-zA-Z0-9_-]+/i);
  const portfolioMatch = text.match(/https?:\/\/(?:drive\.google\.com|github\.com|behance\.net|[^\s]+)/i);

  const fullName =
    lines.find((l) => l.length > 3 && l.length < 60 && !l.includes("@") && !l.includes("http")) ||
    "";

  const bullets = lines
    .filter((l) => l.startsWith("•") || l.startsWith("-") || l.startsWith("*"))
    .map((l) => l.replace(/^[•\-*]\s*/, ""));

  return {
    fullName,
    headline: lines[1] && lines[1].length < 90 && !lines[1].includes("@") ? lines[1] : "",
    email: emailMatch ? emailMatch[0] : "",
    phone: phoneMatch ? phoneMatch[0].trim() : "",
    city: "",
    linkedinUrl: linkedinMatch ? linkedinMatch[0] : "",
    portfolioUrl: portfolioMatch && !portfolioMatch[0].includes("linkedin") ? portfolioMatch[0] : "",
    existingSummary: lines.slice(2, 6).join(" ").slice(0, 500),
    workExperiences:
      bullets.length > 0
        ? [
            {
              companyName: "Extracted Company (Please Verify)",
              jobTitle: "Extracted Role (Please Verify)",
              employmentType: "Full-time",
              startDate: "",
              endDate: "",
              responsibilities: bullets.slice(0, 8),
            },
          ]
        : [],
    educations: [],
    certifications: [],
    skills: [],
    languages: [],
  };
}

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const customerId = (formData.get("customerId") as string | null) || "";
    const uploadType = (formData.get("type") as string | null) || "document";

    if (!file) {
      return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);
    const safeName = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;

    if (uploadType === "photo") {
      const allowedImages = [".jpg", ".jpeg", ".png", ".webp"];
      const ext = path.extname(file.name).toLowerCase();
      if (!allowedImages.includes(ext)) {
        return NextResponse.json(
          { error: "Invalid image format. Allowed: JPG, PNG, WEBP" },
          { status: 400 }
        );
      }
      const photoDir = path.join(process.cwd(), "public", "uploads", "photos");
      await mkdir(photoDir, { recursive: true });
      await writeFile(path.join(photoDir, safeName), buffer);
      return NextResponse.json({
        url: `/uploads/photos/${safeName}`,
        fileName: file.name,
      });
    }

    // Document upload (PDF / DOCX / TXT)
    const allowedDocs = [".pdf", ".docx", ".txt", ".md"];
    const ext = path.extname(file.name).toLowerCase();
    if (!allowedDocs.includes(ext)) {
      return NextResponse.json(
        { error: "Unsupported document type. Allowed: PDF, DOCX, TXT" },
        { status: 400 }
      );
    }

    const docDir = path.join(process.cwd(), "storage", "uploads");
    await mkdir(docDir, { recursive: true });
    const filePath = path.join(docDir, safeName);
    await writeFile(filePath, buffer);

    const { text, fileType, warning } = await extractTextFromFile(buffer, file.name);

    const aiResult = await callAIStructuredJSON<ExtractedCVPayload>({
      customerId: customerId || undefined,
      action: "extract",
      systemPrompt: `You are a precise CV data extraction engine. Extract ONLY facts explicitly present in the provided CV text. Never invent missing dates, companies, metrics, or skills. Return valid JSON matching the exact schema:
{
  "fullName": string,
  "headline": string,
  "email": string,
  "phone": string,
  "city": string,
  "linkedinUrl": string,
  "portfolioUrl": string,
  "existingSummary": string,
  "workExperiences": [{"companyName": string, "jobTitle": string, "employmentType": string, "startDate": string, "endDate": string, "responsibilities": string[]}],
  "educations": [{"institution": string, "degree": string, "major": string, "startDate": string, "graduationDate": string, "gpa": string}],
  "certifications": [{"name": string, "issuingOrganization": string, "issueDate": string}],
  "skills": [{"category": string, "name": string}],
  "languages": [{"name": string, "proficiency": string}]
}`,
      userPrompt: `Extract structured CV data from this document:\n\n${text.slice(0, 14000)}`,
      fallback: () => deterministicParseRawText(text),
    });

    const validation = validateExtractedCVData(aiResult.data);

    let savedDoc = null;
    if (customerId) {
      savedDoc = await prisma.uploadedDocument.create({
        data: {
          customerId,
          fileName: file.name,
          fileType,
          filePath,
          fileSize: buffer.length,
          extractedText: text,
          extractedJson: JSON.stringify(aiResult.data),
          validationNotes: JSON.stringify(validation),
          status: "extracted",
        },
      });
    }

    return NextResponse.json({
      documentId: savedDoc?.id || null,
      fileName: file.name,
      fileType,
      extractionWarning: warning || null,
      rawText: text,
      extracted: aiResult.data,
      validation,
      isDemo: aiResult.isDemo,
    });
  } catch (error) {
    console.error("POST /api/upload error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Upload failed" },
      { status: 500 }
    );
  }
}
