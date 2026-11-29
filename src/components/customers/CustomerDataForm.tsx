"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Upload,
  Plus,
  Trash2,
  Save,
  Sparkles,
  AlertTriangle,
  FileUp,
  User,
} from "lucide-react";
import {
  ORDER_STATUSES,
  TEMPLATE_SLUGS,
  WRITING_STYLES,
} from "@/types/cv";
import { SKILL_PRESETS } from "@/lib/skills/presets";
import { useToast } from "@/components/ui/ToastProvider";

export interface WorkExpInput {
  companyName: string;
  jobTitle: string;
  employmentType: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
  responsibilitiesText: string;
  achievements: string;
  toolsUsed: string;
}

export interface EducationInput {
  institution: string;
  degree: string;
  major: string;
  startDate: string;
  graduationDate: string;
  gpa: string;
  academicProjectsText: string;
}

export interface CertificationInput {
  name: string;
  issuingOrganization: string;
  issueDate: string;
  description: string;
}

export interface SkillInput {
  category: string;
  name: string;
}

export interface LanguageInput {
  name: string;
  proficiency: string;
}

export interface ProjectInput {
  name: string;
  role: string;
  description: string;
  achievements: string;
  projectUrl: string;
}

export interface CustomerFormState {
  id?: string;
  fullName: string;
  headline: string;
  whatsappNumber: string;
  email: string;
  city: string;
  country: string;
  linkedinUrl: string;
  portfolioUrl: string;
  photoUrl: string;
  targetPosition: string;
  targetIndustry: string;
  careerLevel: string;
  preferredLanguage: "en" | "id";
  preferredTemplate: string;
  writingStyle: string;
  orderStatus: string;
  notes: string;
  existingSummary: string;
  careerBackground: string;
  mainStrengths: string;
  organizationExperience: string;
  awards: string;
  volunteerExperience: string;
  otherInfo: string;
  workExperiences: WorkExpInput[];
  educations: EducationInput[];
  certifications: CertificationInput[];
  skills: SkillInput[];
  languages: LanguageInput[];
  projects: ProjectInput[];
}

export const EMPTY_CUSTOMER_FORM: CustomerFormState = {
  fullName: "",
  headline: "",
  whatsappNumber: "",
  email: "",
  city: "",
  country: "Indonesia",
  linkedinUrl: "",
  portfolioUrl: "",
  photoUrl: "",
  targetPosition: "",
  targetIndustry: "",
  careerLevel: "Mid-Level",
  preferredLanguage: "en",
  preferredTemplate: "reference",
  writingStyle: "Natural Professional",
  orderStatus: "New Order",
  notes: "",
  existingSummary: "",
  careerBackground: "",
  mainStrengths: "",
  organizationExperience: "",
  awards: "",
  volunteerExperience: "",
  otherInfo: "",
  workExperiences: [
    {
      companyName: "",
      jobTitle: "",
      employmentType: "Full-time",
      startDate: "",
      endDate: "",
      isCurrent: false,
      responsibilitiesText: "",
      achievements: "",
      toolsUsed: "",
    },
  ],
  educations: [
    {
      institution: "",
      degree: "",
      major: "",
      startDate: "",
      graduationDate: "",
      gpa: "",
      academicProjectsText: "",
    },
  ],
  certifications: [],
  skills: [],
  languages: [{ name: "Indonesian", proficiency: "Native" }],
  projects: [],
};

interface Props {
  initialState?: CustomerFormState;
  isNew?: boolean;
}

export function CustomerDataForm({ initialState, isNew = false }: Props) {
  const router = useRouter();
  const { showToast } = useToast();
  const [form, setForm] = useState<CustomerFormState>(initialState || EMPTY_CUSTOMER_FORM);
  const [saving, setSaving] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [polishing, setPolishing] = useState(false);
  const [polishLanguage, setPolishLanguage] = useState<"en" | "id">("en");
  const [polishStyle, setPolishStyle] = useState("Natural Professional");
  const [polishTemplate, setPolishTemplate] = useState("reference");
  const [bulkCategory, setBulkCategory] = useState("Core Skills");
  const [bulkSkillsText, setBulkSkillsText] = useState("");
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [validationWarnings, setValidationWarnings] = useState<{
    missingFields: string[];
    duplicateWarnings: string[];
    dateWarnings: string[];
    extractionWarning?: string | null;
  } | null>(null);

  const handleQuickPolish = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPolishing(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("language", polishLanguage);
      fd.append("writingStyle", polishStyle);
      fd.append("templateSlug", polishTemplate);
      if (form.targetPosition) fd.append("targetPosition", form.targetPosition);

      const res = await fetch("/api/ai/quick-polish", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Quick polish failed");

      showToast(
        `CV berhasil dirapikan dengan Human Writing (${data.provider.toUpperCase()})! Membuka Studio...`,
        "success"
      );
      router.push(`/generator?cvId=${data.cvId}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Quick polish failed", "error");
    } finally {
      setPolishing(false);
      e.target.value = "";
    }
  };

  const applySkillPreset = (presetId: string) => {
    const preset = SKILL_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    const existingKeys = new Set(
      form.skills.map((s) => `${s.category.toLowerCase()}::${s.name.toLowerCase()}`)
    );
    const additions = preset.skills
      .filter((name) => !existingKeys.has(`${preset.category.toLowerCase()}::${name.toLowerCase()}`))
      .map((name) => ({ category: preset.category, name }));

    if (additions.length === 0) {
      showToast(`Skill dari template "${preset.label}" sudah ada semua.`, "info");
      return;
    }
    setForm((prev) => ({ ...prev, skills: [...prev.skills, ...additions] }));
    showToast(`Menambahkan ${additions.length} skill dari template "${preset.label}"`, "success");
  };

  const handleBulkAddSkills = () => {
    const items = bulkSkillsText
      .split(/[,\n]/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (items.length === 0) return;
    const cat = bulkCategory.trim() || "Core Skills";
    const existingKeys = new Set(
      form.skills.map((s) => `${s.category.toLowerCase()}::${s.name.toLowerCase()}`)
    );
    const additions = items
      .filter((name) => !existingKeys.has(`${cat.toLowerCase()}::${name.toLowerCase()}`))
      .map((name) => ({ category: cat, name }));
    setForm((prev) => ({ ...prev, skills: [...prev.skills, ...additions] }));
    setBulkSkillsText("");
    showToast(`Menambahkan ${additions.length} skill ke "${cat}"`, "success");
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("type", "photo");
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Photo upload failed");
      setForm((prev) => ({ ...prev, photoUrl: data.url }));
      showToast("Profile photo uploaded", "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Photo upload failed", "error");
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleDocumentExtract = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setExtracting(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("type", "document");
      if (form.id) fd.append("customerId", form.id);

      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Extraction failed");

      const ext = data.extracted;
      setValidationWarnings({
        missingFields: data.validation?.missingFields || [],
        duplicateWarnings: data.validation?.duplicateWarnings || [],
        dateWarnings: data.validation?.dateWarnings || [],
        extractionWarning: data.extractionWarning,
      });

      setForm((prev) => ({
        ...prev,
        fullName: ext.fullName || prev.fullName,
        headline: ext.headline || prev.headline,
        email: ext.email || prev.email,
        whatsappNumber: ext.phone || prev.whatsappNumber,
        city: ext.city || prev.city,
        linkedinUrl: ext.linkedinUrl || prev.linkedinUrl,
        portfolioUrl: ext.portfolioUrl || prev.portfolioUrl,
        existingSummary: ext.existingSummary || prev.existingSummary,
        workExperiences:
          Array.isArray(ext.workExperiences) && ext.workExperiences.length > 0
            ? ext.workExperiences.map((w: { companyName?: string; jobTitle?: string; employmentType?: string; startDate?: string; endDate?: string; responsibilities?: string[] }) => ({
                companyName: w.companyName || "",
                jobTitle: w.jobTitle || "",
                employmentType: w.employmentType || "Full-time",
                startDate: w.startDate || "",
                endDate: w.endDate || "",
                isCurrent: (w.endDate || "").toLowerCase().includes("present"),
                responsibilitiesText: (w.responsibilities || []).join("\n"),
                achievements: "",
                toolsUsed: "",
              }))
            : prev.workExperiences,
        educations:
          Array.isArray(ext.educations) && ext.educations.length > 0
            ? ext.educations.map((ed: { institution?: string; degree?: string; major?: string; startDate?: string; graduationDate?: string; gpa?: string }) => ({
                institution: ed.institution || "",
                degree: ed.degree || "",
                major: ed.major || "",
                startDate: ed.startDate || "",
                graduationDate: ed.graduationDate || "",
                gpa: ed.gpa || "",
                academicProjectsText: "",
              }))
            : prev.educations,
        certifications:
          Array.isArray(ext.certifications) && ext.certifications.length > 0
            ? ext.certifications.map((c: { name?: string; issuingOrganization?: string; issueDate?: string }) => ({
                name: c.name || "",
                issuingOrganization: c.issuingOrganization || "",
                issueDate: c.issueDate || "",
                description: "",
              }))
            : prev.certifications,
        skills:
          Array.isArray(ext.skills) && ext.skills.length > 0
            ? ext.skills
            : prev.skills,
        languages:
          Array.isArray(ext.languages) && ext.languages.length > 0
            ? ext.languages
            : prev.languages,
      }));

      showToast(
        `Document extracted${data.isDemo ? " (Demo parser)" : ""}. Please review fields below before saving.`,
        "info"
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to extract document", "error");
    } finally {
      setExtracting(false);
    }
  };

  const saveCustomer = async (andGenerate: boolean) => {
    if (!form.fullName.trim()) {
      showToast("Full Name is required", "error");
      return;
    }
    setSaving(true);
    try {
      let customerId = form.id;
      if (isNew || !customerId) {
        const createRes = await fetch("/api/customers", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            fullName: form.fullName,
            whatsappNumber: form.whatsappNumber,
            email: form.email,
            city: form.city,
            targetPosition: form.targetPosition,
            targetIndustry: form.targetIndustry,
            preferredLanguage: form.preferredLanguage,
            orderStatus: form.orderStatus,
            notes: form.notes,
          }),
        });
        const created = await createRes.json();
        if (!createRes.ok) throw new Error(created.error || "Failed to create customer");
        customerId = created.customer.id;
      }

      const payload = {
        fullName: form.fullName,
        whatsappNumber: form.whatsappNumber,
        email: form.email,
        city: form.city,
        targetPosition: form.targetPosition,
        targetIndustry: form.targetIndustry,
        preferredLanguage: form.preferredLanguage,
        orderStatus: form.orderStatus,
        notes: form.notes,
        profile: {
          fullName: form.fullName,
          headline: form.headline,
          phone: form.whatsappNumber,
          email: form.email,
          city: form.city,
          country: form.country,
          linkedinUrl: form.linkedinUrl,
          portfolioUrl: form.portfolioUrl,
          photoUrl: form.photoUrl,
          targetPosition: form.targetPosition,
          targetIndustry: form.targetIndustry,
          careerLevel: form.careerLevel,
          preferredLanguage: form.preferredLanguage,
          preferredTemplate: form.preferredTemplate,
          writingStyle: form.writingStyle,
          existingSummary: form.existingSummary,
          careerBackground: form.careerBackground,
          mainStrengths: form.mainStrengths,
          organizationExperience: form.organizationExperience,
          awards: form.awards,
          volunteerExperience: form.volunteerExperience,
          otherInfo: form.otherInfo,
        },
        workExperiences: form.workExperiences
          .filter((w) => w.companyName.trim() || w.jobTitle.trim())
          .map((w) => ({
            companyName: w.companyName,
            jobTitle: w.jobTitle,
            employmentType: w.employmentType,
            startDate: w.startDate,
            endDate: w.isCurrent ? "Present" : w.endDate,
            isCurrent: w.isCurrent,
            responsibilities: w.responsibilitiesText
              .split(/\r?\n/)
              .map((l) => l.trim().replace(/^[•\-*]\s*/, ""))
              .filter(Boolean),
            achievements: w.achievements,
            toolsUsed: w.toolsUsed,
          })),
        educations: form.educations
          .filter((e) => e.institution.trim())
          .map((e) => ({
            institution: e.institution,
            degree: e.degree,
            major: e.major,
            startDate: e.startDate,
            graduationDate: e.graduationDate,
            gpa: e.gpa,
            academicProjects: e.academicProjectsText.trim()
              ? [
                  {
                    title: "Academic Projects",
                    bullets: e.academicProjectsText
                      .split(/\r?\n/)
                      .map((l) => l.trim())
                      .filter(Boolean),
                  },
                ]
              : [],
          })),
        certifications: form.certifications.filter((c) => c.name.trim()),
        skills: form.skills.filter((s) => s.name.trim()),
        languages: form.languages.filter((l) => l.name.trim()),
        projects: form.projects.filter((p) => p.name.trim()),
      };

      const updateRes = await fetch(`/api/customers/${customerId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!updateRes.ok) throw new Error("Failed to save customer details");

      showToast("Customer data saved successfully", "success");
      if (andGenerate) {
        router.push(`/generator?customerId=${customerId}`);
      } else if (isNew) {
        router.push(`/customers/${customerId}`);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to save", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* 1-Click Upload Old CV -> Auto-Clean & Human Writing */}
      <div className="bg-slate-950 text-white rounded-xl p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-emerald-300 mb-1">
              <Sparkles className="w-3.5 h-3.5" /> 1-Click Fast Mode
            </div>
            <h2 className="text-base font-bold">
              Upload CV Lama → AI Langsung Rapikan (Human Writing)
            </h2>
            <p className="text-xs text-slate-300 mt-0.5">
              Punya CV lama (PDF / DOCX)? Upload di sini, AI otomatis ekstrak, rapikan dengan bahasa natural human writing, dan langsung buka A4 Preview siap export.
            </p>
          </div>
          <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-white text-slate-950 text-sm font-bold cursor-pointer hover:bg-slate-100 shrink-0">
            <FileUp className="w-4 h-4" />
            {polishing ? "Memproses & Merapikan..." : "Upload CV Lama & Rapikan"}
            <input
              type="file"
              accept=".pdf,.docx,.txt,.md"
              onChange={handleQuickPolish}
              disabled={polishing}
              className="hidden"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div>
            <label className="block text-slate-400 mb-1">Bahasa Output CV</label>
            <select
              value={polishLanguage}
              onChange={(e) => setPolishLanguage(e.target.value as "en" | "id")}
              className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-white"
            >
              <option value="en">English (Natural Professional)</option>
              <option value="id">Indonesian (Profesional Natural)</option>
            </select>
          </div>
          <div>
            <label className="block text-slate-400 mb-1">Gaya Penulisan (Human Writing)</label>
            <select
              value={polishStyle}
              onChange={(e) => setPolishStyle(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-white"
            >
              {WRITING_STYLES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-slate-400 mb-1">Layout Template</label>
            <select
              value={polishTemplate}
              onChange={(e) => setPolishTemplate(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-white"
            >
              {TEMPLATE_SLUGS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Document Upload & AI Extraction Card */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <FileUp className="w-4 h-4 text-indigo-600" />
              Smart Document Upload & AI Extraction
            </h2>
            <p className="text-xs text-slate-500">
              Upload an existing CV (PDF / DOCX / TXT) to auto-populate fields, then review and edit manually.
            </p>
          </div>
          <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200 text-sm font-semibold cursor-pointer hover:bg-indigo-100">
            <Upload className="w-4 h-4" />
            {extracting ? "Extracting..." : "Upload CV (PDF / DOCX)"}
            <input
              type="file"
              accept=".pdf,.docx,.txt,.md"
              onChange={handleDocumentExtract}
              disabled={extracting}
              className="hidden"
            />
          </label>
        </div>

        {validationWarnings && (
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-3.5 text-xs text-amber-900 space-y-1">
            <div className="font-semibold flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              Extraction Review Warnings (Please verify before generating CV)
            </div>
            {validationWarnings.extractionWarning && (
              <div>• {validationWarnings.extractionWarning}</div>
            )}
            {validationWarnings.missingFields.length > 0 && (
              <div>• Missing fields: {validationWarnings.missingFields.join(", ")}</div>
            )}
            {validationWarnings.duplicateWarnings.map((w, i) => (
              <div key={i}>• {w}</div>
            ))}
            {validationWarnings.dateWarnings.map((w, i) => (
              <div key={i}>• {w}</div>
            ))}
          </div>
        )}
      </div>

      {/* Personal Info & Photo */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <h2 className="text-base font-bold text-slate-900">1. Personal Information</h2>
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 pb-2">
          <div className="w-20 h-20 rounded-full bg-slate-100 border border-slate-300 overflow-hidden flex items-center justify-center shrink-0">
            {form.photoUrl ? (
              <img src={form.photoUrl} alt="Profile" className="w-full h-full object-cover" />
            ) : (
              <User className="w-8 h-8 text-slate-400" />
            )}
          </div>
          <div>
            <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 cursor-pointer hover:bg-slate-50">
              <Upload className="w-3.5 h-3.5" />
              {uploadingPhoto ? "Uploading..." : "Upload Profile Photo"}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handlePhotoUpload}
                className="hidden"
              />
            </label>
            <p className="text-[11px] text-slate-500 mt-1">
              Used for Reference & Modern Corporate templates (circular left header).
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Full Name *</label>
            <input
              type="text"
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              placeholder="e.g. Farhan Taufikurrahman"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Professional Headline</label>
            <input
              type="text"
              value={form.headline}
              onChange={(e) => setForm({ ...form, headline: e.target.value })}
              placeholder="e.g. Marketing Communication | Digital Marketing"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">WhatsApp / Phone</label>
            <input
              type="text"
              value={form.whatsappNumber}
              onChange={(e) => setForm({ ...form, whatsappNumber: e.target.value })}
              placeholder="085877528342"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Email</label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="name@email.com"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">City</label>
            <input
              type="text"
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
              placeholder="Tangerang City"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">LinkedIn URL</label>
            <input
              type="text"
              value={form.linkedinUrl}
              onChange={(e) => setForm({ ...form, linkedinUrl: e.target.value })}
              placeholder="www.linkedin.com/in/..."
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-slate-600 mb-1">Portfolio URL</label>
            <input
              type="text"
              value={form.portfolioUrl}
              onChange={(e) => setForm({ ...form, portfolioUrl: e.target.value })}
              placeholder="https://drive.google.com/..."
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
        </div>
      </div>

      {/* Professional Target & Order Metadata */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <h2 className="text-base font-bold text-slate-900">2. Professional Target & Order</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Target Position</label>
            <input
              type="text"
              value={form.targetPosition}
              onChange={(e) => setForm({ ...form, targetPosition: e.target.value })}
              placeholder="e.g. Marketing Communication"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Target Industry</label>
            <input
              type="text"
              value={form.targetIndustry}
              onChange={(e) => setForm({ ...form, targetIndustry: e.target.value })}
              placeholder="e.g. Banking / Marketing / IT"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Career Level</label>
            <select
              value={form.careerLevel}
              onChange={(e) => setForm({ ...form, careerLevel: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
            >
              <option>Entry-Level</option>
              <option>Junior</option>
              <option>Mid-Level</option>
              <option>Senior</option>
              <option>Executive</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">CV Output Language</label>
            <select
              value={form.preferredLanguage}
              onChange={(e) =>
                setForm({ ...form, preferredLanguage: e.target.value as "en" | "id" })
              }
              className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
            >
              <option value="en">English (EN)</option>
              <option value="id">Indonesian (ID)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Preferred Template</label>
            <select
              value={form.preferredTemplate}
              onChange={(e) => setForm({ ...form, preferredTemplate: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
            >
              {TEMPLATE_SLUGS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Writing Style</label>
            <select
              value={form.writingStyle}
              onChange={(e) => setForm({ ...form, writingStyle: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
            >
              {WRITING_STYLES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Order Status</label>
            <select
              value={form.orderStatus}
              onChange={(e) => setForm({ ...form, orderStatus: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
            >
              {ORDER_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-slate-600 mb-1">Admin Notes</label>
            <input
              type="text"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Internal notes about customer request or deadline"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
        </div>
      </div>

      {/* Summary */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
        <h2 className="text-base font-bold text-slate-900">3. Professional Summary & Background</h2>
        <textarea
          rows={3}
          value={form.existingSummary}
          onChange={(e) => setForm({ ...form, existingSummary: e.target.value })}
          placeholder="Existing summary or career overview from customer..."
          className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
        />
      </div>

      {/* Work Experience */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900">4. Work Experience</h2>
          <button
            type="button"
            onClick={() =>
              setForm({
                ...form,
                workExperiences: [
                  ...form.workExperiences,
                  {
                    companyName: "",
                    jobTitle: "",
                    employmentType: "Full-time",
                    startDate: "",
                    endDate: "",
                    isCurrent: false,
                    responsibilitiesText: "",
                    achievements: "",
                    toolsUsed: "",
                  },
                ],
              })
            }
            className="inline-flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800"
          >
            <Plus className="w-3.5 h-3.5" /> Add Experience
          </button>
        </div>

        {form.workExperiences.map((exp, idx) => (
          <div key={idx} className="p-4 border border-slate-200 rounded-lg space-y-3 bg-slate-50/50">
            <div className="flex justify-between items-center">
              <span className="text-xs font-bold text-slate-500 uppercase">Role #{idx + 1}</span>
              <button
                type="button"
                onClick={() =>
                  setForm({
                    ...form,
                    workExperiences: form.workExperiences.filter((_, i) => i !== idx),
                  })
                }
                className="text-red-600 hover:text-red-700 text-xs inline-flex items-center gap-1"
              >
                <Trash2 className="w-3.5 h-3.5" /> Remove
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-sm">
              <input
                type="text"
                placeholder="Company Name"
                value={exp.companyName}
                onChange={(e) => {
                  const next = [...form.workExperiences];
                  next[idx].companyName = e.target.value;
                  setForm({ ...form, workExperiences: next });
                }}
                className="px-3 py-2 border border-slate-300 rounded-lg bg-white"
              />
              <input
                type="text"
                placeholder="Job Title"
                value={exp.jobTitle}
                onChange={(e) => {
                  const next = [...form.workExperiences];
                  next[idx].jobTitle = e.target.value;
                  setForm({ ...form, workExperiences: next });
                }}
                className="px-3 py-2 border border-slate-300 rounded-lg bg-white"
              />
              <input
                type="text"
                placeholder="Type (Full-time / Contract / Intern)"
                value={exp.employmentType}
                onChange={(e) => {
                  const next = [...form.workExperiences];
                  next[idx].employmentType = e.target.value;
                  setForm({ ...form, workExperiences: next });
                }}
                className="px-3 py-2 border border-slate-300 rounded-lg bg-white"
              />
              <input
                type="text"
                placeholder="Start Date (e.g. Feb 2025)"
                value={exp.startDate}
                onChange={(e) => {
                  const next = [...form.workExperiences];
                  next[idx].startDate = e.target.value;
                  setForm({ ...form, workExperiences: next });
                }}
                className="px-3 py-2 border border-slate-300 rounded-lg bg-white"
              />
              <input
                type="text"
                placeholder="End Date (e.g. Nov 2025)"
                value={exp.endDate}
                disabled={exp.isCurrent}
                onChange={(e) => {
                  const next = [...form.workExperiences];
                  next[idx].endDate = e.target.value;
                  setForm({ ...form, workExperiences: next });
                }}
                className="px-3 py-2 border border-slate-300 rounded-lg bg-white disabled:bg-slate-100"
              />
              <label className="flex items-center gap-2 text-xs font-medium text-slate-700 px-2">
                <input
                  type="checkbox"
                  checked={exp.isCurrent}
                  onChange={(e) => {
                    const next = [...form.workExperiences];
                    next[idx].isCurrent = e.target.checked;
                    setForm({ ...form, workExperiences: next });
                  }}
                />
                Currently working here
              </label>
            </div>
            <textarea
              rows={4}
              placeholder="Responsibilities & achievements (one bullet per line)..."
              value={exp.responsibilitiesText}
              onChange={(e) => {
                const next = [...form.workExperiences];
                next[idx].responsibilitiesText = e.target.value;
                setForm({ ...form, workExperiences: next });
              }}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-sm"
            />
          </div>
        ))}
      </div>

      {/* Education */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900">5. Education</h2>
          <button
            type="button"
            onClick={() =>
              setForm({
                ...form,
                educations: [
                  ...form.educations,
                  {
                    institution: "",
                    degree: "",
                    major: "",
                    startDate: "",
                    graduationDate: "",
                    gpa: "",
                    academicProjectsText: "",
                  },
                ],
              })
            }
            className="inline-flex items-center gap-1 text-xs font-semibold px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800"
          >
            <Plus className="w-3.5 h-3.5" /> Add Education
          </button>
        </div>

        {form.educations.map((edu, idx) => (
          <div key={idx} className="p-4 border border-slate-200 rounded-lg space-y-3 bg-slate-50/50">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-sm">
              <input
                type="text"
                placeholder="Institution (e.g. POLITEKNIK APP JAKARTA)"
                value={edu.institution}
                onChange={(e) => {
                  const next = [...form.educations];
                  next[idx].institution = e.target.value;
                  setForm({ ...form, educations: next });
                }}
                className="px-3 py-2 border border-slate-300 rounded-lg bg-white"
              />
              <input
                type="text"
                placeholder="Degree / Major (e.g. Marketing Management)"
                value={edu.degree}
                onChange={(e) => {
                  const next = [...form.educations];
                  next[idx].degree = e.target.value;
                  setForm({ ...form, educations: next });
                }}
                className="px-3 py-2 border border-slate-300 rounded-lg bg-white"
              />
              <input
                type="text"
                placeholder="GPA (optional)"
                value={edu.gpa}
                onChange={(e) => {
                  const next = [...form.educations];
                  next[idx].gpa = e.target.value;
                  setForm({ ...form, educations: next });
                }}
                className="px-3 py-2 border border-slate-300 rounded-lg bg-white"
              />
              <input
                type="text"
                placeholder="Start Date (e.g. Sep 2021)"
                value={edu.startDate}
                onChange={(e) => {
                  const next = [...form.educations];
                  next[idx].startDate = e.target.value;
                  setForm({ ...form, educations: next });
                }}
                className="px-3 py-2 border border-slate-300 rounded-lg bg-white"
              />
              <input
                type="text"
                placeholder="Graduation Date (e.g. Dec 2024)"
                value={edu.graduationDate}
                onChange={(e) => {
                  const next = [...form.educations];
                  next[idx].graduationDate = e.target.value;
                  setForm({ ...form, educations: next });
                }}
                className="px-3 py-2 border border-slate-300 rounded-lg bg-white"
              />
            </div>
            <textarea
              rows={2}
              placeholder="Academic projects (optional, one per line)"
              value={edu.academicProjectsText}
              onChange={(e) => {
                const next = [...form.educations];
                next[idx].academicProjectsText = e.target.value;
                setForm({ ...form, educations: next });
              }}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-sm"
            />
          </div>
        ))}
      </div>

      {/* Certifications, Skills, Languages */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Certifications */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">6. Certifications</h2>
            <button
              type="button"
              onClick={() =>
                setForm({
                  ...form,
                  certifications: [
                    ...form.certifications,
                    { name: "", issuingOrganization: "", issueDate: "", description: "" },
                  ],
                })
              }
              className="text-xs font-semibold px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200"
            >
              + Add
            </button>
          </div>
          {form.certifications.map((c, idx) => (
            <div key={idx} className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-sm">
              <input
                type="text"
                placeholder="Certification Name"
                value={c.name}
                onChange={(e) => {
                  const next = [...form.certifications];
                  next[idx].name = e.target.value;
                  setForm({ ...form, certifications: next });
                }}
                className="px-2.5 py-1.5 border border-slate-300 rounded-lg sm:col-span-2"
              />
              <div className="flex gap-1">
                <input
                  type="text"
                  placeholder="Issuer"
                  value={c.issuingOrganization}
                  onChange={(e) => {
                    const next = [...form.certifications];
                    next[idx].issuingOrganization = e.target.value;
                    setForm({ ...form, certifications: next });
                  }}
                  className="w-full px-2.5 py-1.5 border border-slate-300 rounded-lg"
                />
                <button
                  type="button"
                  onClick={() =>
                    setForm({
                      ...form,
                      certifications: form.certifications.filter((_, i) => i !== idx),
                    })
                  }
                  className="text-red-500 px-1"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Languages */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">7. Languages</h2>
            <button
              type="button"
              onClick={() =>
                setForm({
                  ...form,
                  languages: [
                    ...form.languages,
                    { name: "", proficiency: "Professional Working Proficiency" },
                  ],
                })
              }
              className="text-xs font-semibold px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200"
            >
              + Add
            </button>
          </div>
          {form.languages.map((l, idx) => (
            <div key={idx} className="flex gap-2 text-sm">
              <input
                type="text"
                placeholder="Language"
                value={l.name}
                onChange={(e) => {
                  const next = [...form.languages];
                  next[idx].name = e.target.value;
                  setForm({ ...form, languages: next });
                }}
                className="flex-1 px-2.5 py-1.5 border border-slate-300 rounded-lg"
              />
              <input
                type="text"
                placeholder="Proficiency"
                value={l.proficiency}
                onChange={(e) => {
                  const next = [...form.languages];
                  next[idx].proficiency = e.target.value;
                  setForm({ ...form, languages: next });
                }}
                className="flex-1 px-2.5 py-1.5 border border-slate-300 rounded-lg"
              />
              <button
                type="button"
                onClick={() =>
                  setForm({
                    ...form,
                    languages: form.languages.filter((_, i) => i !== idx),
                  })
                }
                className="text-red-500 px-1"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Skills */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900">8. Categorized Skills &amp; Skill Templates</h2>
            <p className="text-xs text-slate-500">
              Pilih template skill di bawah untuk langsung mengisi banyak skill sekaligus, atau paste daftar skill dipisah koma.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {form.skills.length > 0 && (
              <button
                type="button"
                onClick={() => setForm({ ...form, skills: [] })}
                className="text-xs font-semibold px-2.5 py-1 rounded bg-red-50 text-red-600 hover:bg-red-100"
              >
                Clear All
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                setForm({
                  ...form,
                  skills: [...form.skills, { category: "Core Skills", name: "" }],
                })
              }
              className="text-xs font-semibold px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200"
            >
              + Add Single
            </button>
          </div>
        </div>

        {/* 1-Click Skill Presets */}
        <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
          <div className="text-xs font-semibold text-slate-700">Template Skills (Klik untuk tambah otomatis):</div>
          <div className="flex flex-wrap gap-1.5">
            {SKILL_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => applySkillPreset(preset.id)}
                className="px-2.5 py-1 rounded-md bg-white border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-950 hover:text-white hover:border-slate-950 transition-colors"
              >
                + {preset.label} ({preset.skills.length})
              </button>
            ))}
          </div>
        </div>

        {/* Bulk Paste Skills */}
        <div className="flex flex-col sm:flex-row gap-2 text-xs">
          <input
            type="text"
            value={bulkCategory}
            onChange={(e) => setBulkCategory(e.target.value)}
            placeholder="Category name"
            className="sm:w-48 px-2.5 py-1.5 border border-slate-300 rounded-lg"
          />
          <input
            type="text"
            value={bulkSkillsText}
            onChange={(e) => setBulkSkillsText(e.target.value)}
            placeholder="Paste skills separated by comma: Canva, CapCut, Excel, PowerPoint"
            className="flex-1 px-2.5 py-1.5 border border-slate-300 rounded-lg"
          />
          <button
            type="button"
            onClick={handleBulkAddSkills}
            className="px-3 py-1.5 rounded-lg bg-slate-800 text-white font-semibold hover:bg-slate-700"
          >
            Add Bulk
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {form.skills.map((s, idx) => (
            <div key={idx} className="flex gap-2 text-sm">
              <input
                type="text"
                placeholder="Category (e.g. Soft Skills)"
                value={s.category}
                onChange={(e) => {
                  const next = [...form.skills];
                  next[idx].category = e.target.value;
                  setForm({ ...form, skills: next });
                }}
                className="w-44 px-2.5 py-1.5 border border-slate-300 rounded-lg"
              />
              <input
                type="text"
                placeholder="Skill name"
                value={s.name}
                onChange={(e) => {
                  const next = [...form.skills];
                  next[idx].name = e.target.value;
                  setForm({ ...form, skills: next });
                }}
                className="flex-1 px-2.5 py-1.5 border border-slate-300 rounded-lg"
              />
              <button
                type="button"
                onClick={() =>
                  setForm({
                    ...form,
                    skills: form.skills.filter((_, i) => i !== idx),
                  })
                }
                className="text-red-500 px-1"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Action Bar */}
      <div className="flex flex-wrap justify-end gap-3 pt-2">
        <button
          type="button"
          onClick={() => saveCustomer(false)}
          disabled={saving}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-slate-300 bg-white text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50"
        >
          <Save className="w-4 h-4" />
          {saving ? "Saving..." : "Save Customer Data"}
        </button>
        <button
          type="button"
          onClick={() => saveCustomer(true)}
          disabled={saving}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-slate-950 text-white text-sm font-semibold hover:bg-slate-800 disabled:opacity-50"
        >
          <Sparkles className="w-4 h-4" />
          Save & Open in AI CV Generator
        </button>
      </div>
    </div>
  );
}
