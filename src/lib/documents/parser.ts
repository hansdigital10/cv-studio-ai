import mammoth from "mammoth";

export async function extractTextFromFile(
  buffer: Buffer,
  fileName: string
): Promise<{ text: string; fileType: "pdf" | "docx" | "text" | "other"; warning?: string }> {
  const lower = fileName.toLowerCase();

  if (lower.endsWith(".pdf")) {
    try {
      // Import core implementation directly to bypass pdf-parse index.js self-test bug
      // @ts-expect-error pdf-parse/lib/pdf-parse.js has no bundled type declarations
      const pdfParseMod = await import("pdf-parse/lib/pdf-parse.js");
      const pdfParse = pdfParseMod.default || pdfParseMod;
      const result = await pdfParse(buffer);
      const text = (result.text || "").trim();
      if (text.length < 40) {
        return {
          text,
          fileType: "pdf",
          warning:
            "Minimal text extracted from PDF. This may be a scanned/image-based PDF; please verify or complete fields manually.",
        };
      }
      return { text, fileType: "pdf" };
    } catch (err) {
      return {
        text: "",
        fileType: "pdf",
        warning: `PDF parsing failed: ${err instanceof Error ? err.message : "Unknown error"}`,
      };
    }
  }

  if (lower.endsWith(".docx")) {
    try {
      const result = await mammoth.extractRawText({ buffer });
      return { text: (result.value || "").trim(), fileType: "docx" };
    } catch (err) {
      return {
        text: "",
        fileType: "docx",
        warning: `DOCX parsing failed: ${err instanceof Error ? err.message : "Unknown error"}`,
      };
    }
  }

  if (lower.endsWith(".txt") || lower.endsWith(".md")) {
    return { text: buffer.toString("utf-8").trim(), fileType: "text" };
  }

  return {
    text: "",
    fileType: "other",
    warning: "Unsupported file format for automatic text extraction. Supported: PDF, DOCX, TXT.",
  };
}

export interface ExtractedCustomerValidation {
  missingFields: string[];
  duplicateWarnings: string[];
  dateWarnings: string[];
  conflictWarnings: string[];
}

export function validateExtractedCVData(extracted: {
  fullName?: string;
  email?: string;
  phone?: string;
  workExperiences?: { companyName: string; jobTitle: string; startDate: string; endDate?: string }[];
  educations?: { institution: string; startDate?: string; graduationDate?: string }[];
}): ExtractedCustomerValidation {
  const missingFields: string[] = [];
  const duplicateWarnings: string[] = [];
  const dateWarnings: string[] = [];
  const conflictWarnings: string[] = [];

  if (!extracted.fullName?.trim()) missingFields.push("Full Name");
  if (!extracted.email?.trim()) missingFields.push("Email Address");
  if (!extracted.phone?.trim()) missingFields.push("Phone Number");

  const seenRoles = new Set<string>();
  for (const w of extracted.workExperiences || []) {
    const key = `${w.companyName?.toLowerCase()}-${w.jobTitle?.toLowerCase()}-${w.startDate?.toLowerCase()}`;
    if (seenRoles.has(key)) {
      duplicateWarnings.push(`Possible duplicate experience: ${w.companyName} — ${w.jobTitle}`);
    }
    seenRoles.add(key);

    if (!w.startDate?.trim()) {
      dateWarnings.push(`Missing start date for ${w.companyName || "Unknown Company"}`);
    }
  }

  for (const e of extracted.educations || []) {
    if (!e.institution?.trim()) {
      missingFields.push("Education Institution Name");
    }
  }

  return {
    missingFields,
    duplicateWarnings,
    dateWarnings,
    conflictWarnings,
  };
}
