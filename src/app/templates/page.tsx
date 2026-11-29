"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { CVData, DEFAULT_TEMPLATE_CONFIG, TemplateSlug } from "@/types/cv";
import { CVDocumentPreview } from "@/components/cv/CVDocumentPreview";
import { useToast } from "@/components/ui/ToastProvider";

interface TemplateRow {
  id: string;
  slug: TemplateSlug;
  name: string;
  description: string | null;
  isDefault: boolean;
}

const REFERENCE_PREVIEW_DATA: CVData = {
  personal: {
    fullName: "FARHAN TAUFIKURRAHMAN",
    headline: "Marketing Communication | Digital Marketing | Event & Project Coordination",
    phone: "085877528342",
    email: "farhantaufik763@gmail.com",
    city: "Tangerang City",
    linkedinUrl: "www.linkedin.com/in/farhan-taufikurrahman-864954284",
    portfolioUrl: "https://drive.google.com/file/d/1PDbMGgHvtrD-q5AZRPkdsf-MLUgrPR-r/view?usp=sharing",
  },
  summary:
    "Marketing Communication professional with 1+ year of experience supporting integrated marketing campaigns, media planning, creative development, event production, and vendor coordination. Experienced in managing marketing communication activities across 4 banking product categories, coordinating with internal teams, agencies, media partners, and vendors, and supporting campaign execution from planning through production.",
  workExperience: [
    {
      companyName: "CV Panca Satya Prima",
      jobTitle: "Sales Intern",
      startDate: "Sep 2023",
      endDate: "Dec 2023",
      bullets: [
        "Acquired 10 new customers in November and expanded the customer base to 30 clients within 3 months through targeted prospecting and structured follow-up.",
        "Improved sales conversion through systematic follow-ups with potential customers.",
        "Coordinated with the production team to ensure product specifications and delivery schedules met customer requirements.",
      ],
    },
    {
      companyName: "PT Bank CIMB Niaga Tbk",
      jobTitle: "Marketing Communication (Contract)",
      startDate: "Feb 2025",
      endDate: "Nov 2025",
      bullets: [
        "Supported marketing communication activities across 4 banking product categories: Wealth Management, Insurance, Debit Card, and CIMB Niaga Auto Finance (CNAF).",
        "Planned and coordinated digital and conventional media placements to support product awareness and campaign objectives.",
        "Coordinated the development of campaign Key Visuals (KV), ensuring creative outputs aligned with brand identity and target audiences.",
      ],
    },
  ],
  education: [
    {
      institution: "POLITEKNIK APP JAKARTA",
      degree: "Marketing Management",
      startDate: "Sep 2021",
      graduationDate: "Dec 2024",
    },
  ],
  certifications: [
    { name: "BNSP Operational Marketer in Sales" },
    { name: "Mini Course Digital Marketing — RevoU" },
    { name: "Internship Certificate — Course-Net Indonesia" },
  ],
  skillCategories: [
    {
      category: "Marketing & Communication",
      items: ["Marketing Communication", "Digital Marketing", "Marketing Strategy", "Campaign Coordination"],
    },
    {
      category: "Soft Skills",
      items: ["Communication & Public Speaking", "Team Collaboration", "Critical & Analytical Thinking"],
    },
    {
      category: "Creative & Technical",
      items: ["Canva", "CapCut", "Adobe Photoshop", "Microsoft Office"],
    },
  ],
  languages: [
    { name: "Indonesian", proficiency: "Native" },
    { name: "English", proficiency: "Professional Working Proficiency" },
  ],
};

export default function TemplatesPage() {
  const { showToast } = useToast();
  const [templates, setTemplates] = useState<TemplateRow[]>([]);
  const [selectedSlug, setSelectedSlug] = useState<TemplateSlug>("reference");

  const loadTemplates = () => {
    fetch("/api/templates")
      .then((r) => r.json())
      .then((d) => setTemplates(d.templates || []))
      .catch(console.error);
  };

  useEffect(() => {
    loadTemplates();
  }, []);

  const setDefault = async (slug: TemplateSlug) => {
    try {
      const res = await fetch("/api/templates", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slug, setAsDefault: true }),
      });
      if (!res.ok) throw new Error("Failed");
      showToast(`Set ${slug} as default template`, "success");
      loadTemplates();
    } catch {
      showToast("Failed to update default template", "error");
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Template Manager</h1>
        <p className="text-sm text-slate-500">
          Preview and manage CV layout variants. Reference Executive B&amp;W is the default layout.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {templates.map((t) => (
          <div
            key={t.id}
            onClick={() => setSelectedSlug(t.slug)}
            className={`cursor-pointer bg-white rounded-xl p-5 border-2 transition-all ${
              selectedSlug === t.slug ? "border-slate-950 shadow-sm" : "border-slate-200"
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <h2 className="font-bold text-slate-900 text-sm">{t.name}</h2>
              {t.isDefault && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-semibold">
                  <CheckCircle2 className="w-3 h-3" /> Default
                </span>
              )}
            </div>
            <p className="text-xs text-slate-600 mb-3">{t.description}</p>
            {!t.isDefault && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setDefault(t.slug);
                }}
                className="text-xs font-semibold text-indigo-600 hover:underline"
              >
                Set as Default
              </button>
            )}
          </div>
        ))}
      </div>

      <CVDocumentPreview
        cvData={REFERENCE_PREVIEW_DATA}
        templateSlug={selectedSlug}
        templateConfig={{
          ...DEFAULT_TEMPLATE_CONFIG,
          showPhoto: false,
        }}
      />
    </div>
  );
}
