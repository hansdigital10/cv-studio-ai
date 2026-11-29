import {
  CVData,
  NaturalLanguageCheckResult,
  NaturalLanguageIssue,
  WritingStyle,
} from "@/types/cv";

const GENERIC_AI_PHRASES = [
  "proven track record",
  "results-driven",
  "dynamic professional",
  "seasoned professional",
  "passionate about",
  "detail-oriented self-starter",
  "think outside the box",
  "synergize",
  "synergistic",
  "best-in-class",
  "world-class",
  "leverage cutting-edge",
  "spearheaded",
  "demonstrated expertise in",
  "go-getter",
  "highly motivated individual",
  "mampu bekerja di bawah tekanan",
  "pekerja keras dan jujur",
];

const REPETITIVE_STARTERS = [
  "successfully managed",
  "responsible for",
  "spearheaded",
  "demonstrated expertise in",
  "proven track record of",
  "bertanggung jawab",
  "mengelola berbagai",
];

const CORPORATE_JARGON = [
  "paradigm shift",
  "holistic approach",
  "thought leader",
  "value-add",
  "circle back",
  "move the needle",
  "ecosystem synergy",
];

const INDUSTRY_TERMINOLOGY: Record<string, string[]> = {
  marketing: [
    "campaign management",
    "audience engagement",
    "content strategy",
    "media planning",
    "brand identity",
    "key visuals",
    "vendor coordination",
  ],
  finance: [
    "financial reporting",
    "reconciliation",
    "budgeting",
    "variance analysis",
    "audit compliance",
    "cash flow management",
  ],
  it: [
    "software development",
    "system maintenance",
    "technical implementation",
    "API integration",
    "code review",
    "automated testing",
  ],
  hr: [
    "recruitment",
    "employee relations",
    "workforce administration",
    "onboarding",
    "performance evaluation",
    "training coordination",
  ],
  operations: [
    "workflow management",
    "process improvement",
    "operational coordination",
    "SOP compliance",
    "vendor sourcing",
    "logistics",
  ],
};

export function getIndustryContextPrompt(industry?: string): string {
  if (!industry) return "Use terminology appropriate to the candidate's actual role and industry.";
  const key = industry.toLowerCase();
  for (const [domain, terms] of Object.entries(INDUSTRY_TERMINOLOGY)) {
    if (key.includes(domain)) {
      return `Use natural ${domain} terminology where supported by candidate data (e.g., ${terms.join(", ")}). Only use terms that match actual experience.`;
    }
  }
  return `Use natural, accurate terminology for the ${industry} industry, grounded strictly in the candidate's real tasks.`;
}

export function getWritingStyleGuidance(style: WritingStyle): string {
  switch (style) {
    case "Corporate Professional":
      return "Formal, structured, and clear corporate tone suitable for established enterprises and banking/multinational firms.";
    case "Achievement-Oriented":
      return "Highlight concrete outcomes, deliverables, and measurable contributions only when backed by real numbers provided by the candidate.";
    case "Executive Professional":
      return "Strategic, leadership-focused, concise language emphasizing cross-functional alignment, decision-making, and organizational impact.";
    case "Entry-Level Professional":
      return "Clear, grounded, and constructive tone suitable for fresh graduates or early-career candidates, emphasizing internships, academic projects, and practical execution.";
    case "Technical Professional":
      return "Precise, tool- and system-accurate terminology for engineering, IT, and technical roles without fluff.";
    case "Natural Professional":
    default:
      return "Clear, natural, authentic professional language. Sounds like a real person describing real work without robotic phrasing or buzzwords.";
  }
}

export function buildHumanWritingSystemPrompt(params: {
  language: "en" | "id";
  writingStyle: WritingStyle;
  industry?: string;
  targetPosition?: string;
}): string {
  const langRule =
    params.language === "id"
      ? "Write in natural, professional Indonesian (Bahasa Indonesia). Avoid literal translations from English and avoid overly bureaucratic phrasing."
      : "Write in natural, professional English. Avoid awkward literal translations from Indonesian, maintain consistent past tense for past roles and present tense for current roles.";

  return `You are an experienced professional CV writer.
OBJECTIVE: Write natural, authentic, contextual CV content that reads like a real professional describing real work.

MANDATORY RULES:
1. ${langRule}
2. Style: ${params.writingStyle} — ${getWritingStyleGuidance(params.writingStyle)}
3. Industry Context: ${getIndustryContextPrompt(params.industry)}
4. Target Position: ${params.targetPosition || "General Professional"}
5. NEVER fabricate achievements, revenue figures, percentages, team sizes, job titles, companies, dates, or skills.
6. If quantitative results are missing, write an accurate responsibility- and deliverable-focused description.
7. Vary sentence structure and action verbs. Do NOT start multiple bullets with "Successfully managed...", "Responsible for...", "Spearheaded...", "Demonstrated expertise in...", or "Proven track record of...".
8. Avoid generic AI buzzwords (synergize, results-driven, dynamic professional, best-in-class, etc.).
9. Do NOT include any fake AI detector claims.`;
}

export function runNaturalLanguageQualityCheck(
  cv: CVData,
  originalSourceText?: string
): NaturalLanguageCheckResult {
  const issues: NaturalLanguageIssue[] = [];
  const factualWarnings: string[] = [];

  const allTexts: { location: string; text: string }[] = [];
  if (cv.summary) {
    allTexts.push({ location: "Professional Summary", text: cv.summary });
  }
  (cv.workExperience ?? []).forEach((exp) => {
    (exp.bullets ?? []).forEach((b, bIdx) => {
      allTexts.push({
        location: `${exp.companyName} (${exp.jobTitle}) - Bullet ${bIdx + 1}`,
        text: b,
      });
    });
  });

  // 1. Check generic phrases & jargon
  for (const item of allTexts) {
    const lower = item.text.toLowerCase();
    for (const phrase of GENERIC_AI_PHRASES) {
      if (lower.includes(phrase)) {
        issues.push({
          type: "generic_phrase",
          severity: "warning",
          location: item.location,
          excerpt: phrase,
          suggestion: `Replace generic phrase "${phrase}" with a concrete description of the actual work performed.`,
        });
      }
    }
    for (const jargon of CORPORATE_JARGON) {
      if (lower.includes(jargon)) {
        issues.push({
          type: "jargon",
          severity: "info",
          location: item.location,
          excerpt: jargon,
          suggestion: `Replace corporate jargon "${jargon}" with plain, direct professional language.`,
        });
      }
    }

    // 2. Overly long sentence check (>35 words)
    const wordCount = item.text.trim().split(/\s+/).length;
    if (wordCount > 35 && item.location !== "Professional Summary") {
      issues.push({
        type: "long_sentence",
        severity: "info",
        location: item.location,
        excerpt: `${wordCount} words`,
        suggestion: "Consider tightening this bullet point to 15-28 words for better recruiter readability.",
      });
    }
  }

  // 3. Repetitive bullet starters
  const starterCounts = new Map<string, number>();
  (cv.workExperience ?? []).forEach((exp) => {
    (exp.bullets ?? []).forEach((b) => {
      const clean = b.trim().toLowerCase();
      for (const starter of REPETITIVE_STARTERS) {
        if (clean.startsWith(starter)) {
          issues.push({
            type: "repetitive_starter",
            severity: "warning",
            location: `${exp.companyName} - "${b.slice(0, 40)}..."`,
            excerpt: starter,
            suggestion: `Avoid starting bullets with "${starter}". Start directly with a specific action verb matching the task.`,
          });
        }
      }
      const firstWord = clean.split(/\s+/)[0]?.replace(/[^a-z]/g, "") || "";
      if (firstWord.length > 2) {
        starterCounts.set(firstWord, (starterCounts.get(firstWord) || 0) + 1);
      }
    });
  });

  for (const [word, count] of starterCounts.entries()) {
    if (count >= 4) {
      issues.push({
        type: "repetitive_word",
        severity: "warning",
        location: "Work Experience Bullets",
        excerpt: `"${word}" used ${count} times as bullet starter`,
        suggestion: `Vary action verbs instead of starting ${count} bullets with "${word}".`,
      });
    }
  }

  // 4. Factual accuracy check against original source text (if provided)
  if (originalSourceText && originalSourceText.trim().length > 0) {
    const pctRegex = /(?<!\d)\d+(?:[.,]\d+)?%(?!\w)/g;
    const origPercentages = new Set(
      (originalSourceText.match(pctRegex) || []).map((n) => n.trim())
    );
    for (const item of allTexts) {
      const genPercentages = item.text.match(pctRegex) || [];
      for (const num of genPercentages) {
        if (!origPercentages.has(num.trim())) {
          factualWarnings.push(
            `Potential unverified percentage "${num}" in ${item.location}. Verify this number came from the customer.`
          );
        }
      }
    }
  }

  const penalty = issues.reduce(
    (acc, i) => acc + (i.severity === "warning" ? 7 : 3),
    0
  ) + factualWarnings.length * 12;
  const score = Math.max(35, Math.min(100, 100 - penalty));

  return {
    score,
    issues,
    factualWarnings,
    summary:
      issues.length === 0 && factualWarnings.length === 0
        ? "Content reads naturally with varied action verbs and no detected generic AI phrasing."
        : `Detected ${issues.length} style/readability note(s) and ${factualWarnings.length} factual check warning(s).`,
  };
}

// Deterministic human-like optimizer for Demo Mode / offline fallback
export function deterministicOptimizeBullet(
  raw: string,
  language: "en" | "id",
  style: WritingStyle
): string {
  const trimmed = raw.trim().replace(/^[-•*]\s*/, "");
  if (!trimmed) return "";

  const lower = trimmed.toLowerCase();

  // Common Indonesian informal -> natural English / Indonesian mappings
  if (language === "en") {
    if (lower.includes("bertanggung jawab mengelola media sosial")) {
      return "Managed social media content planning and execution to support brand awareness and audience engagement.";
    }
    if (lower.startsWith("bertanggung jawab ")) {
      const rest = trimmed.slice(18).trim();
      return `Managed ${rest.charAt(0).toLowerCase()}${rest.slice(1)}${rest.endsWith(".") ? "" : "."}`;
    }
    if (lower.startsWith("responsible for ")) {
      const rest = trimmed.slice(16).trim();
      const capitalized = rest.charAt(0).toUpperCase() + rest.slice(1);
      return `${capitalized}${capitalized.endsWith(".") ? "" : "."}`;
    }
    if (lower.startsWith("membantu ")) {
      const rest = trimmed.slice(9).trim();
      return `Supported ${rest}${rest.endsWith(".") ? "" : "."}`;
    }
  } else {
    if (lower.startsWith("bertanggung jawab ")) {
      const rest = trimmed.slice(18).trim();
      return `Mengelola ${rest}${rest.endsWith(".") ? "" : "."}`;
    }
  }

  // Ensure proper capitalization & trailing period
  const prefix =
    style === "Executive Professional" && !lower.startsWith("led") && !lower.startsWith("directed")
      ? ""
      : "";
  const formatted = `${prefix}${trimmed.charAt(0).toUpperCase()}${trimmed.slice(1)}`;
  return formatted.endsWith(".") ? formatted : `${formatted}.`;
}
