"use client";

import React, { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Sparkles,
  Download,
  Save,
  CheckCircle2,
  AlertTriangle,
  Sliders,
  ShieldCheck,
  FileText,
  Wand2,
} from "lucide-react";
import {
  ATSAnalysisResult,
  CVData,
  DEFAULT_TEMPLATE_CONFIG,
  NaturalLanguageCheckResult,
  QualityGateResult,
  TEMPLATE_SLUGS,
  TemplateConfig,
  TemplateSlug,
  WRITING_STYLES,
  WritingStyle,
} from "@/types/cv";
import { CVDocumentPreview } from "@/components/cv/CVDocumentPreview";
import { SKILL_PRESETS } from "@/lib/skills/presets";
import { useToast } from "@/components/ui/ToastProvider";

interface CustomerOption {
  id: string;
  customerCode: string;
  fullName: string;
  targetPosition: string | null;
  targetIndustry: string | null;
  preferredLanguage: string;
}

function GeneratorStudioInner() {
  const searchParams = useSearchParams();
  const initialCustomerId = searchParams.get("customerId") || "";
  const initialCvId = searchParams.get("cvId") || "";
  const { showToast } = useToast();

  const [customers, setCustomers] = useState<CustomerOption[]>([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState(initialCustomerId);
  const [cvId, setCvId] = useState(initialCvId);
  const [targetPosition, setTargetPosition] = useState("");
  const [targetIndustry, setTargetIndustry] = useState("");
  const [language, setLanguage] = useState<"en" | "id">("en");
  const [writingStyle, setWritingStyle] = useState<WritingStyle>("Natural Professional");
  const [templateSlug, setTemplateSlug] = useState<TemplateSlug>("reference");
  const [jobDescriptionText, setJobDescriptionText] = useState("");

  const [cvData, setCvData] = useState<CVData | null>(null);
  const [templateConfig, setTemplateConfig] = useState<TemplateConfig>(DEFAULT_TEMPLATE_CONFIG);
  const [nlQuality, setNlQuality] = useState<NaturalLanguageCheckResult | null>(null);
  const [atsAnalysis, setAtsAnalysis] = useState<ATSAnalysisResult | null>(null);
  const [qualityGate, setQualityGate] = useState<QualityGateResult | null>(null);
  const [cvStatus, setCvStatus] = useState("Draft");
  const [currentVersion, setCurrentVersion] = useState(1);

  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<"edit" | "style" | "quality" | "gate">("edit");
  const initializedCustomerRef = useRef(false);

  useEffect(() => {
    fetch("/api/customers")
      .then((r) => r.json())
      .then((d) => setCustomers(d.customers || []))
      .catch(console.error);
  }, []);

  useEffect(() => {
    if (initializedCustomerRef.current) return;
    if (initialCustomerId && customers.length > 0) {
      const c = customers.find((x) => x.id === initialCustomerId);
      if (c) {
        initializedCustomerRef.current = true;
        setTargetPosition(c.targetPosition || "");
        setTargetIndustry(c.targetIndustry || "");
        setLanguage((c.preferredLanguage as "en" | "id") || "en");
      }
    }
  }, [initialCustomerId, customers]);

  useEffect(() => {
    if (!initialCvId) return;
    fetch(`/api/cvs/${initialCvId}`)
      .then((r) => r.json())
      .then((d) => {
        if (!d.cv) return;
        setCvId(d.cv.id);
        setSelectedCustomerId(d.cv.customerId);
        setTemplateSlug((d.cv.templateSlug || "reference") as TemplateSlug);
        setLanguage((d.cv.language || "en") as "en" | "id");
        setWritingStyle((d.cv.writingStyle || "Natural Professional") as WritingStyle);
        setTargetPosition(d.cv.targetPosition || "");
        setCvStatus(d.cv.status);
        setCurrentVersion(d.cv.currentVersion);
        setCvData(d.cvData);
        setTemplateConfig(d.templateConfig || DEFAULT_TEMPLATE_CONFIG);
        setNlQuality(d.nlQuality || null);
        if (d.cv.qualityGateJson) {
          setQualityGate(JSON.parse(d.cv.qualityGateJson));
        }
      })
      .catch(console.error);
  }, [initialCvId]);

  const handleGenerate = async () => {
    if (!selectedCustomerId) {
      showToast("Please select a customer first", "error");
      return;
    }
    setGenerating(true);
    try {
      const res = await fetch("/api/ai/generate-cv", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerId: selectedCustomerId,
          language,
          templateSlug,
          writingStyle,
          targetPosition,
          targetIndustry,
          jobDescriptionText,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Generation failed");

      setCvId(data.generatedCv.id);
      setCvData(data.cvData);
      setTemplateConfig(data.templateConfig);
      setNlQuality(data.nlQuality);
      setAtsAnalysis(data.atsAnalysis);
      setQualityGate(data.qualityGate);
      setCvStatus(data.generatedCv.status);
      setCurrentVersion(data.generatedCv.currentVersion);

      if (data.fallbackReason) {
        showToast(
          `CV generated via local fallback: ${data.fallbackReason}`,
          "info"
        );
      } else {
        showToast(
          `CV generated (${data.provider.toUpperCase()} • ${writingStyle})`,
          "success"
        );
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to generate CV", "error");
    } finally {
      setGenerating(false);
    }
  };

  const handleSave = async (options?: { saveNewVersion?: boolean; approve?: boolean }) => {
    if (!cvId || !cvData) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/cvs/${cvId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cvData,
          templateConfig,
          templateSlug,
          language,
          targetPosition,
          status: options?.approve ? "Completed" : cvStatus,
          saveNewVersion: Boolean(options?.saveNewVersion),
          revisionNotes: options?.approve
            ? "Approved by Admin via Quality Gate"
            : options?.saveNewVersion
            ? `Saved new version v${currentVersion + 1}`
            : "Updated draft",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.qualityGate) setQualityGate(data.qualityGate);
        throw new Error(data.error || "Save failed");
      }
      setQualityGate(data.qualityGate);
      setAtsAnalysis(data.atsAnalysis);
      setNlQuality(data.nlQuality);
      setCvStatus(data.cv.status);
      setCurrentVersion(data.cv.currentVersion);
      showToast(
        options?.approve
          ? "CV Approved & Marked Completed!"
          : options?.saveNewVersion
          ? `Saved Version v${data.cv.currentVersion}`
          : "Changes saved",
        "success"
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed to save CV", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">AI CV Generator & Studio</h1>
          <p className="text-sm text-slate-500">
            Generate natural, factual CVs with live A4 preview, quality checks, and PDF/DOCX export.
          </p>
        </div>
        {cvId && cvData && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => handleSave()}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Save className="w-3.5 h-3.5" /> Save Draft
            </button>
            <button
              onClick={() => handleSave({ saveNewVersion: true })}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Save v{currentVersion + 1}
            </button>
            <button
              onClick={() => handleSave({ approve: true, saveNewVersion: true })}
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
            >
              <CheckCircle2 className="w-3.5 h-3.5" /> Approve & Complete
            </button>
            <a
              href={`/api/cvs/${cvId}/export?format=pdf`}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-950 text-white text-xs font-semibold hover:bg-slate-800"
            >
              <Download className="w-3.5 h-3.5" /> PDF
            </a>
            <a
              href={`/api/cvs/${cvId}/export?format=docx`}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700"
            >
              <Download className="w-3.5 h-3.5" /> DOCX
            </a>
          </div>
        )}
      </div>

      {/* Generation Controls */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-3 text-sm">
          <div className="lg:col-span-2">
            <label className="block text-xs font-semibold text-slate-600 mb-1">Customer *</label>
            <select
              value={selectedCustomerId}
              onChange={(e) => {
                const id = e.target.value;
                setSelectedCustomerId(id);
                const c = customers.find((x) => x.id === id);
                if (c) {
                  setTargetPosition(c.targetPosition || "");
                  setTargetIndustry(c.targetIndustry || "");
                  setLanguage((c.preferredLanguage as "en" | "id") || "en");
                }
              }}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
            >
              <option value="">-- Select Customer --</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.fullName} ({c.customerCode})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Language</label>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as "en" | "id")}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
            >
              <option value="en">English (EN)</option>
              <option value="id">Indonesian (ID)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Template</label>
            <select
              value={templateSlug}
              onChange={(e) => setTemplateSlug(e.target.value as TemplateSlug)}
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
              value={writingStyle}
              onChange={(e) => setWritingStyle(e.target.value as WritingStyle)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
            >
              {WRITING_STYLES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-end">
            <button
              onClick={handleGenerate}
              disabled={generating || !selectedCustomerId}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-slate-950 text-white font-semibold hover:bg-slate-800 disabled:opacity-50"
            >
              <Sparkles className="w-4 h-4" />
              {generating ? "Generating..." : "Generate CV"}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-sm">
          <input
            type="text"
            placeholder="Target Position (override)"
            value={targetPosition}
            onChange={(e) => setTargetPosition(e.target.value)}
            className="px-3 py-2 border border-slate-300 rounded-lg"
          />
          <input
            type="text"
            placeholder="Target Industry (e.g. Banking, Marketing, IT)"
            value={targetIndustry}
            onChange={(e) => setTargetIndustry(e.target.value)}
            className="px-3 py-2 border border-slate-300 rounded-lg"
          />
          <input
            type="text"
            placeholder="Optional Job Description snippet for keyword alignment..."
            value={jobDescriptionText}
            onChange={(e) => setJobDescriptionText(e.target.value)}
            className="px-3 py-2 border border-slate-300 rounded-lg"
          />
        </div>
      </div>

      {/* Split Workspace: Editor / Quality / Gate on Left, Live A4 Preview on Right */}
      {cvData ? (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Left Panel */}
          <div className="xl:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="flex border-b border-slate-200 bg-slate-50 text-xs font-semibold">
              <button
                onClick={() => setActiveTab("edit")}
                className={`flex-1 py-3 px-2 flex items-center justify-center gap-1.5 border-b-2 ${
                  activeTab === "edit"
                    ? "border-slate-950 text-slate-950 bg-white"
                    : "border-transparent text-slate-500"
                }`}
              >
                <FileText className="w-3.5 h-3.5" /> Content
              </button>
              <button
                onClick={() => setActiveTab("style")}
                className={`flex-1 py-3 px-2 flex items-center justify-center gap-1.5 border-b-2 ${
                  activeTab === "style"
                    ? "border-slate-950 text-slate-950 bg-white"
                    : "border-transparent text-slate-500"
                }`}
              >
                <Sliders className="w-3.5 h-3.5" /> Layout
              </button>
              <button
                onClick={() => setActiveTab("quality")}
                className={`flex-1 py-3 px-2 flex items-center justify-center gap-1.5 border-b-2 ${
                  activeTab === "quality"
                    ? "border-slate-950 text-slate-950 bg-white"
                    : "border-transparent text-slate-500"
                }`}
              >
                <Wand2 className="w-3.5 h-3.5" /> Writing
              </button>
              <button
                onClick={() => setActiveTab("gate")}
                className={`flex-1 py-3 px-2 flex items-center justify-center gap-1.5 border-b-2 ${
                  activeTab === "gate"
                    ? "border-slate-950 text-slate-950 bg-white"
                    : "border-transparent text-slate-500"
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" /> Gate
              </button>
            </div>

            <div className="p-4 space-y-4 max-h-[1060px] overflow-y-auto text-sm">
              {activeTab === "edit" && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">
                      Full Name
                    </label>
                    <input
                      type="text"
                      value={cvData.personal.fullName}
                      onChange={(e) =>
                        setCvData({
                          ...cvData,
                          personal: { ...cvData.personal, fullName: e.target.value },
                        })
                      }
                      className="w-full px-3 py-1.5 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">
                      Professional Headline
                    </label>
                    <input
                      type="text"
                      value={cvData.personal.headline}
                      onChange={(e) =>
                        setCvData({
                          ...cvData,
                          personal: { ...cvData.personal, headline: e.target.value },
                        })
                      }
                      className="w-full px-3 py-1.5 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">
                      Professional Summary
                    </label>
                    <textarea
                      rows={4}
                      value={cvData.summary}
                      onChange={(e) => setCvData({ ...cvData, summary: e.target.value })}
                      className="w-full px-3 py-1.5 border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div className="space-y-3">
                    <div className="text-xs font-bold text-slate-600 uppercase">
                      Work Experience Bullets
                    </div>
                    {cvData.workExperience.map((exp, idx) => (
                      <div key={idx} className="p-3 border border-slate-200 rounded-lg space-y-2">
                        <div className="font-semibold text-xs text-slate-800">
                          {exp.companyName} — {exp.jobTitle} ({exp.startDate} – {exp.endDate})
                        </div>
                        <textarea
                          rows={4}
                          value={exp.bullets.join("\n")}
                          onChange={(e) => {
                            const next = [...cvData.workExperience];
                            next[idx] = {
                              ...next[idx],
                              bullets: e.target.value.split(/\r?\n/),
                            };
                            setCvData({ ...cvData, workExperience: next });
                          }}
                          className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-xs"
                        />
                      </div>
                    ))}
                  </div>
                  <div className="space-y-2 pt-2 border-t border-slate-200">
                    <div className="text-xs font-bold text-slate-600 uppercase">
                      Quick Skill Templates (1-Click Add)
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {SKILL_PRESETS.map((preset) => (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => {
                            const existing = cvData.skillCategories || [];
                            const idx = existing.findIndex(
                              (c) => c.category.toLowerCase() === preset.category.toLowerCase()
                            );
                            const next = [...existing];
                            if (idx >= 0) {
                              const merged = Array.from(
                                new Set([...next[idx].items, ...preset.skills])
                              );
                              next[idx] = { ...next[idx], items: merged };
                            } else {
                              next.push({ category: preset.category, items: [...preset.skills] });
                            }
                            setCvData({ ...cvData, skillCategories: next });
                            showToast(`Added "${preset.label}" skills to CV`, "success");
                          }}
                          className="px-2 py-1 rounded border border-slate-300 text-[11px] font-medium hover:bg-slate-950 hover:text-white transition-colors"
                        >
                          + {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">
                      Portfolio URL
                    </label>
                    <input
                      type="text"
                      value={cvData.personal.portfolioUrl || ""}
                      onChange={(e) =>
                        setCvData({
                          ...cvData,
                          personal: { ...cvData.personal, portfolioUrl: e.target.value },
                        })
                      }
                      className="w-full px-3 py-1.5 border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>
              )}

              {activeTab === "style" && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">
                      Font Family
                    </label>
                    <select
                      value={templateConfig.fontFamily}
                      onChange={(e) =>
                        setTemplateConfig({
                          ...templateConfig,
                          fontFamily: e.target.value as TemplateConfig["fontFamily"],
                        })
                      }
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="Calibri">Calibri (Reference)</option>
                      <option value="Inter">Inter</option>
                      <option value="Arial">Arial</option>
                      <option value="Georgia">Georgia</option>
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">
                        Font Size (pt)
                      </label>
                      <input
                        type="number"
                        step="0.5"
                        min="8.5"
                        max="12"
                        value={templateConfig.fontSizePt}
                        onChange={(e) =>
                          setTemplateConfig({
                            ...templateConfig,
                            fontSizePt: Number(e.target.value) || 10,
                          })
                        }
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-600 mb-1">
                        Page Margin (mm)
                      </label>
                      <input
                        type="number"
                        min="10"
                        max="25"
                        value={templateConfig.marginMm}
                        onChange={(e) =>
                          setTemplateConfig({
                            ...templateConfig,
                            marginMm: Number(e.target.value) || 15,
                          })
                        }
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                      />
                    </div>
                  </div>
                  <label className="flex items-center gap-2 text-sm font-medium">
                    <input
                      type="checkbox"
                      checked={templateConfig.showPhoto}
                      onChange={(e) =>
                        setTemplateConfig({
                          ...templateConfig,
                          showPhoto: e.target.checked,
                        })
                      }
                    />
                    Show Circular Profile Photo
                  </label>
                  <div className="space-y-2 pt-2 border-t border-slate-200">
                    <div className="text-xs font-bold text-slate-600 uppercase">
                      Visible Sections
                    </div>
                    {Object.entries(templateConfig.visibleSections).map(([k, val]) => (
                      <label key={k} className="flex items-center gap-2 text-xs capitalize">
                        <input
                          type="checkbox"
                          checked={val}
                          onChange={(e) =>
                            setTemplateConfig({
                              ...templateConfig,
                              visibleSections: {
                                ...templateConfig.visibleSections,
                                [k]: e.target.checked,
                              },
                            })
                          }
                        />
                        {k}
                      </label>
                    ))}
                  </div>
                </div>
              )}

              {activeTab === "quality" && (
                <div className="space-y-3">
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                    <div className="text-xs font-semibold text-slate-500">
                      Natural Language Quality Score
                    </div>
                    <div className="text-2xl font-bold text-slate-900">
                      {nlQuality?.score ?? 100}/100
                    </div>
                    <p className="text-xs text-slate-600 mt-1">{nlQuality?.summary}</p>
                  </div>
                  {nlQuality?.factualWarnings.map((w, i) => (
                    <div
                      key={i}
                      className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800"
                    >
                      {w}
                    </div>
                  ))}
                  {nlQuality?.issues.map((issue, i) => (
                    <div
                      key={i}
                      className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs space-y-1"
                    >
                      <div className="font-semibold text-amber-900">{issue.location}</div>
                      <div className="text-amber-800">{issue.suggestion}</div>
                    </div>
                  ))}
                  {atsAnalysis && (
                    <div className="p-3 rounded-lg bg-indigo-50 border border-indigo-200 text-xs">
                      <div className="font-bold text-indigo-900">
                        ATS Compatibility Score: {atsAnalysis.overallScore}/100
                      </div>
                      <div className="text-indigo-800 mt-1">{atsAnalysis.explanation}</div>
                    </div>
                  )}
                </div>
              )}

              {activeTab === "gate" && (
                <div className="space-y-3">
                  <div className="text-xs font-bold text-slate-600 uppercase">
                    Final CV Quality Gate ({cvStatus})
                  </div>
                  {qualityGate?.checks.map((chk) => (
                    <div
                      key={chk.id}
                      className={`p-2.5 rounded-lg border text-xs flex items-start gap-2 ${
                        chk.passed
                          ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                          : chk.severity === "critical"
                          ? "bg-red-50 border-red-200 text-red-900"
                          : "bg-amber-50 border-amber-200 text-amber-900"
                      }`}
                    >
                      {chk.passed ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      ) : (
                        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                      )}
                      <div>
                        <div className="font-semibold">{chk.label}</div>
                        <div>{chk.message}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right Panel: Live A4 Preview */}
          <div className="xl:col-span-7">
            <CVDocumentPreview
              cvData={cvData}
              templateSlug={templateSlug}
              templateConfig={templateConfig}
            />
          </div>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center text-slate-500 text-sm">
          Select a customer above and click <strong>Generate CV</strong> to open the live A4 CV studio.
        </div>
      )}
    </div>
  );
}

export default function GeneratorPage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-slate-500">Loading studio...</div>}>
      <GeneratorStudioInner />
    </Suspense>
  );
}
