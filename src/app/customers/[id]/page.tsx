"use client";

import React, { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { Sparkles } from "lucide-react";
import {
  CustomerDataForm,
  CustomerFormState,
  EMPTY_CUSTOMER_FORM,
} from "@/components/customers/CustomerDataForm";

export default function CustomerDetailPage() {
  const params = useParams<{ id: string }>();
  const [initialState, setInitialState] = useState<CustomerFormState | null>(null);
  const [loading, setLoading] = useState(true);
  const [customerCode, setCustomerCode] = useState("");

  useEffect(() => {
    fetch(`/api/customers/${params.id}`)
      .then((r) => r.json())
      .then((data) => {
        const c = data.customer;
        if (!c) return;
        setCustomerCode(c.customerCode);
        const p = c.profile || {};
        setInitialState({
          ...EMPTY_CUSTOMER_FORM,
          id: c.id,
          fullName: c.fullName || "",
          headline: p.headline || "",
          whatsappNumber: c.whatsappNumber || p.phone || "",
          email: c.email || p.email || "",
          city: c.city || p.city || "",
          country: p.country || "Indonesia",
          linkedinUrl: p.linkedinUrl || "",
          portfolioUrl: p.portfolioUrl || "",
          photoUrl: p.photoUrl || "",
          targetPosition: c.targetPosition || p.targetPosition || "",
          targetIndustry: c.targetIndustry || p.targetIndustry || "",
          careerLevel: p.careerLevel || "Mid-Level",
          preferredLanguage: (c.preferredLanguage || "en") as "en" | "id",
          preferredTemplate: p.preferredTemplate || "reference",
          writingStyle: p.writingStyle || "Natural Professional",
          orderStatus: c.orderStatus || "New Order",
          notes: c.notes || "",
          existingSummary: p.existingSummary || "",
          careerBackground: p.careerBackground || "",
          mainStrengths: p.mainStrengths || "",
          organizationExperience: p.organizationExperience || "",
          awards: p.awards || "",
          volunteerExperience: p.volunteerExperience || "",
          otherInfo: p.otherInfo || "",
          workExperiences: (c.workExperiences || []).map((w: { companyName: string; jobTitle: string; employmentType: string; startDate: string; endDate: string; isCurrent: boolean; responsibilities: string; achievements: string; toolsUsed: string }) => {
            let bullets: string[] = [];
            try {
              bullets = JSON.parse(w.responsibilities);
            } catch {
              bullets = (w.responsibilities || "").split(/\r?\n/);
            }
            return {
              companyName: w.companyName,
              jobTitle: w.jobTitle,
              employmentType: w.employmentType || "",
              startDate: w.startDate,
              endDate: w.endDate || "",
              isCurrent: w.isCurrent,
              responsibilitiesText: bullets.join("\n"),
              achievements: w.achievements || "",
              toolsUsed: w.toolsUsed || "",
            };
          }),
          educations: (c.educations || []).map((e: { institution: string; degree: string; major: string; startDate: string; graduationDate: string; gpa: string; academicProjects: string }) => {
            let projText = "";
            try {
              const parsed = JSON.parse(e.academicProjects || "[]");
              if (Array.isArray(parsed)) {
                projText = parsed.flatMap((p: { bullets?: string[] }) => p.bullets || []).join("\n");
              }
            } catch {
              projText = e.academicProjects || "";
            }
            return {
              institution: e.institution,
              degree: e.degree || "",
              major: e.major || "",
              startDate: e.startDate || "",
              graduationDate: e.graduationDate || "",
              gpa: e.gpa || "",
              academicProjectsText: projText,
            };
          }),
          certifications: c.certifications || [],
          skills: c.skills || [],
          languages: c.languages || [],
          projects: c.projects || [],
        });
      })
      .finally(() => setLoading(false));
  }, [params.id]);

  if (loading) {
    return <div className="p-8 text-sm text-slate-500">Loading customer profile...</div>;
  }
  if (!initialState) {
    return <div className="p-8 text-sm text-red-600">Customer not found.</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="text-xs font-semibold text-slate-500">{customerCode}</div>
          <h1 className="text-2xl font-bold text-slate-900">{initialState.fullName}</h1>
        </div>
        <Link
          href={`/generator?customerId=${params.id}`}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-950 text-white text-sm font-medium hover:bg-slate-800"
        >
          <Sparkles className="w-4 h-4" />
          Open in AI CV Generator
        </Link>
      </div>
      <CustomerDataForm initialState={initialState} />
    </div>
  );
}
