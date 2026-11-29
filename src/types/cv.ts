import { z } from "zod";

export const ORDER_STATUSES = [
  "New Order",
  "Waiting for Data",
  "Data Received",
  "Processing",
  "AI Generated",
  "Needs Review",
  "Revision",
  "Completed",
  "Delivered",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const WRITING_STYLES = [
  "Natural Professional",
  "Corporate Professional",
  "Achievement-Oriented",
  "Executive Professional",
  "Entry-Level Professional",
  "Technical Professional",
] as const;

export type WritingStyle = (typeof WRITING_STYLES)[number];

export const TEMPLATE_SLUGS = [
  "reference",
  "ats-single",
  "modern-corporate",
] as const;

export type TemplateSlug = (typeof TEMPLATE_SLUGS)[number];

export interface CVWorkExperience {
  id?: string;
  companyName: string;
  jobTitle: string;
  employmentType?: string;
  startDate: string;
  endDate: string;
  bullets: string[];
  originalBullets?: string[];
  toolsUsed?: string;
}

export interface CVAcademicProject {
  title: string;
  bullets: string[];
}

export interface CVEducation {
  id?: string;
  institution: string;
  degree?: string;
  major?: string;
  startDate?: string;
  graduationDate?: string;
  gpa?: string;
  academicProjects?: CVAcademicProject[];
}

export interface CVCertification {
  id?: string;
  name: string;
  issuingOrganization?: string;
  issueDate?: string;
  description?: string;
}

export interface CVSkillCategory {
  category: string;
  items: string[];
}

export interface CVLanguage {
  name: string;
  proficiency: string;
}

export interface CVProject {
  id?: string;
  name: string;
  role?: string;
  description?: string;
  achievements?: string;
  projectUrl?: string;
}

export interface CVData {
  personal: {
    fullName: string;
    headline: string;
    phone: string;
    email: string;
    city: string;
    country?: string;
    linkedinUrl?: string;
    portfolioUrl?: string;
    photoUrl?: string;
  };
  summary: string;
  workExperience: CVWorkExperience[];
  education: CVEducation[];
  certifications: CVCertification[];
  skillCategories: CVSkillCategory[];
  languages: CVLanguage[];
  projects?: CVProject[];
  additionalInfo?: {
    organizationExperience?: string;
    awards?: string;
    volunteerExperience?: string;
    otherInfo?: string;
  };
  sectionTitles?: {
    summary?: string;
    workExperience?: string;
    education?: string;
    certifications?: string;
    skills?: string;
    languages?: string;
    projects?: string;
    portfolio?: string;
  };
}

export type CVSectionKey =
  | "summary"
  | "workExperience"
  | "education"
  | "certifications"
  | "skills"
  | "portfolio"
  | "projects";

export interface TemplateConfig {
  fontFamily: "Calibri" | "Inter" | "Georgia" | "Arial";
  fontSizePt: number; // e.g. 10.5
  sectionSpacingPx: number; // e.g. 14
  marginMm: number; // e.g. 16
  accentColor: string; // "#000000" for reference
  showPhoto: boolean;
  visibleSections: Record<CVSectionKey, boolean>;
  sectionOrder: CVSectionKey[];
}

export const DEFAULT_TEMPLATE_CONFIG: TemplateConfig = {
  fontFamily: "Calibri",
  fontSizePt: 10,
  sectionSpacingPx: 14,
  marginMm: 15,
  accentColor: "#111827",
  showPhoto: true,
  visibleSections: {
    summary: true,
    workExperience: true,
    education: true,
    certifications: true,
    skills: true,
    portfolio: true,
    projects: false,
  },
  sectionOrder: [
    "summary",
    "workExperience",
    "education",
    "certifications",
    "skills",
    "portfolio",
    "projects",
  ],
};

export interface NaturalLanguageIssue {
  type:
    | "generic_phrase"
    | "repetitive_starter"
    | "repetitive_word"
    | "jargon"
    | "long_sentence"
    | "unsupported_claim";
  severity: "warning" | "info";
  location: string;
  excerpt: string;
  suggestion: string;
}

export interface NaturalLanguageCheckResult {
  score: number; // 0-100 readability & naturalness quality
  issues: NaturalLanguageIssue[];
  factualWarnings: string[];
  summary: string;
}

export interface ATSCategoryScore {
  name: string;
  score: number;
  maxScore: number;
  status: "pass" | "warning" | "fail";
  details: string;
}

export interface ATSAnalysisResult {
  overallScore: number;
  categories: ATSCategoryScore[];
  detectedIssues: string[];
  missingInformation: string[];
  recommendations: string[];
  suggestedCorrections: string[];
  explanation: string;
}

export interface JDMatchResult {
  matchPercentage: number;
  requiredQualifications: string[];
  requiredTechnicalSkills: string[];
  requiredSoftSkills: string[];
  importantKeywords: string[];
  matchingSkills: string[];
  matchingExperience: string[];
  missingKeywords: string[];
  unsupportedSkills: string[];
  recommendations: string[];
}

export interface QualityGateCheckItem {
  id: string;
  label: string;
  passed: boolean;
  severity: "critical" | "warning";
  message: string;
}

export interface QualityGateResult {
  passed: boolean;
  criticalFailures: number;
  warnings: number;
  checks: QualityGateCheckItem[];
  checkedAt: string;
}

const safeStr = z
  .string()
  .nullable()
  .optional()
  .transform((v) => v ?? "");

const safeStrArray = z
  .array(safeStr)
  .nullable()
  .optional()
  .transform((v) => v ?? []);

export const CVDataSchema = z.object({
  personal: z
    .object({
      fullName: safeStr,
      headline: safeStr,
      phone: safeStr,
      email: safeStr,
      city: safeStr,
      country: safeStr,
      linkedinUrl: safeStr,
      portfolioUrl: safeStr,
      photoUrl: safeStr,
    })
    .nullable()
    .optional()
    .transform(
      (v) =>
        v ?? {
          fullName: "",
          headline: "",
          phone: "",
          email: "",
          city: "",
          country: "",
          linkedinUrl: "",
          portfolioUrl: "",
          photoUrl: "",
        }
    ),
  summary: safeStr,
  workExperience: z
    .array(
      z.object({
        id: z.string().optional(),
        companyName: safeStr,
        jobTitle: safeStr,
        employmentType: safeStr,
        startDate: safeStr,
        endDate: safeStr,
        bullets: safeStrArray,
        originalBullets: z.array(safeStr).optional(),
        toolsUsed: safeStr,
      })
    )
    .nullable()
    .optional()
    .transform((v) => v ?? []),
  education: z
    .array(
      z.object({
        id: z.string().optional(),
        institution: safeStr,
        degree: safeStr,
        major: safeStr,
        startDate: safeStr,
        graduationDate: safeStr,
        gpa: safeStr,
        academicProjects: z
          .array(
            z.object({
              title: safeStr,
              bullets: safeStrArray,
            })
          )
          .nullable()
          .optional()
          .transform((v) => v ?? []),
      })
    )
    .nullable()
    .optional()
    .transform((v) => v ?? []),
  certifications: z
    .array(
      z.object({
        id: z.string().optional(),
        name: safeStr,
        issuingOrganization: safeStr,
        issueDate: safeStr,
        description: safeStr,
      })
    )
    .nullable()
    .optional()
    .transform((v) => v ?? []),
  skillCategories: z
    .array(
      z.object({
        category: safeStr,
        items: safeStrArray,
      })
    )
    .nullable()
    .optional()
    .transform((v) => v ?? []),
  languages: z
    .array(
      z.object({
        name: safeStr,
        proficiency: safeStr,
      })
    )
    .nullable()
    .optional()
    .transform((v) => v ?? []),
  projects: z
    .array(
      z.object({
        id: z.string().optional(),
        name: safeStr,
        role: safeStr,
        description: safeStr,
        achievements: safeStr,
        projectUrl: safeStr,
      })
    )
    .nullable()
    .optional()
    .transform((v) => v ?? []),
  additionalInfo: z
    .object({
      organizationExperience: safeStr,
      awards: safeStr,
      volunteerExperience: safeStr,
      otherInfo: safeStr,
    })
    .nullable()
    .optional()
    .transform((v) => v ?? undefined),
  sectionTitles: z
    .object({
      summary: safeStr,
      workExperience: safeStr,
      education: safeStr,
      certifications: safeStr,
      skills: safeStr,
      languages: safeStr,
      projects: safeStr,
      portfolio: safeStr,
    })
    .nullable()
    .optional()
    .transform((v) => v ?? undefined),
});
