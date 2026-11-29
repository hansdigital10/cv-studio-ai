"use client";

import React, { useState } from "react";
import { Wand2, Copy, AlertTriangle, CheckCircle2 } from "lucide-react";
import { NaturalLanguageCheckResult, WRITING_STYLES, WritingStyle } from "@/types/cv";
import { useToast } from "@/components/ui/ToastProvider";

export default function ExperienceOptimizerPage() {
  const { showToast } = useToast();
  const [mode, setMode] = useState<"bullets" | "summary" | "translate">("bullets");
  const [language, setLanguage] = useState<"en" | "id">("en");
  const [writingStyle, setWritingStyle] = useState<WritingStyle>("Natural Professional");
  const [industry, setIndustry] = useState("");
  const [targetPosition, setTargetPosition] = useState("");
  const [inputText, setInputText] = useState(
    "Bertanggung jawab mengelola media sosial.\nMembantu koordinasi event dan vendor."
  );

  const [optimizedItems, setOptimizedItems] = useState<string[]>([]);
  const [missingQuestions, setMissingQuestions] = useState<string[]>([]);
  const [qualityCheck, setQualityCheck] = useState<NaturalLanguageCheckResult | null>(null);
  const [loading, setLoading] = useState(false);

  const handleOptimize = async () => {
    const items =
      mode === "summary"
        ? [inputText.trim()]
        : inputText
            .split(/\r?\n/)
            .map((l) => l.trim())
            .filter(Boolean);

    if (items.length === 0) {
      showToast("Enter text to optimize", "error");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/ai/optimize-experience", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          items,
          language,
          writingStyle,
          industry,
          targetPosition,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Optimization failed");
      setOptimizedItems(data.optimizedItems || []);
      setMissingQuestions(data.missingMetricQuestions || []);
      setQualityCheck(data.qualityCheck || null);
      showToast("Content optimized with Human-Like Writing Engine", "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed", "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">AI Experience Optimizer</h1>
        <p className="text-sm text-slate-500">
          Human-Like Professional Writing Engine — natural phrasing, zero fabricated metrics, before/after comparison.
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 text-sm">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Mode</label>
            <select
              value={mode}
              onChange={(e) => setMode(e.target.value as "bullets" | "summary" | "translate")}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
            >
              <option value="bullets">Optimize Experience Bullets</option>
              <option value="summary">Rewrite Professional Summary</option>
              <option value="translate">Translate & Adapt (ID ↔ EN)</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Output Language</label>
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
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Target Role / Industry</label>
            <input
              type="text"
              value={targetPosition}
              onChange={(e) => {
                setTargetPosition(e.target.value);
                setIndustry(e.target.value);
              }}
              placeholder="e.g. Marketing Communication"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">
              Original Input (one bullet per line)
            </label>
            <textarea
              rows={7}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-bold text-slate-600">
                Optimized Output (Editable)
              </label>
              {optimizedItems.length > 0 && (
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(optimizedItems.join("\n"));
                    showToast("Copied to clipboard", "success");
                  }}
                  className="text-xs font-semibold text-indigo-600 inline-flex items-center gap-1"
                >
                  <Copy className="w-3.5 h-3.5" /> Copy
                </button>
              )}
            </div>
            <textarea
              rows={7}
              value={optimizedItems.join("\n")}
              onChange={(e) => setOptimizedItems(e.target.value.split(/\r?\n/))}
              placeholder="Optimized natural professional text will appear here..."
              className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-slate-50"
            />
          </div>
        </div>

        <button
          onClick={handleOptimize}
          disabled={loading}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-slate-950 text-white font-semibold hover:bg-slate-800 disabled:opacity-50"
        >
          <Wand2 className="w-4 h-4" />
          {loading ? "Optimizing..." : "Optimize Writing"}
        </button>
      </div>

      {qualityCheck && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3 text-sm">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-slate-900 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              Natural Language Quality Check: {qualityCheck.score}/100
            </h3>
          </div>
          <p className="text-xs text-slate-600">{qualityCheck.summary}</p>
          {missingQuestions.map((q, i) => (
            <div
              key={i}
              className="p-2.5 rounded-lg bg-indigo-50 border border-indigo-200 text-xs text-indigo-900"
            >
              {q}
            </div>
          ))}
          {qualityCheck.issues.map((iss, i) => (
            <div
              key={i}
              className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2"
            >
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              <div>
                <strong>{iss.location}:</strong> {iss.suggestion}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
