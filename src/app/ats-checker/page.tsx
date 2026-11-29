"use client";

import React, { useEffect, useState } from "react";
import { ShieldCheck, CheckCircle2, AlertTriangle, XCircle } from "lucide-react";
import { ATSAnalysisResult } from "@/types/cv";
import { useToast } from "@/components/ui/ToastProvider";

interface CVOption {
  id: string;
  title: string;
  templateSlug: string;
  currentVersion: number;
}

export default function ATSCheckerPage() {
  const { showToast } = useToast();
  const [cvs, setCvs] = useState<CVOption[]>([]);
  const [selectedCvId, setSelectedCvId] = useState("");
  const [rawText, setRawText] = useState("");
  const [jdText, setJdText] = useState("");
  const [result, setResult] = useState<ATSAnalysisResult | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch("/api/cvs")
      .then((r) => r.json())
      .then((d) => setCvs(d.cvs || []))
      .catch(console.error);
  }, []);

  const runCheck = async () => {
    if (!selectedCvId && !rawText.trim()) {
      showToast("Select a Generated CV or paste CV text", "error");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/ai/ats-check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          generatedCvId: selectedCvId || undefined,
          rawText: selectedCvId ? undefined : rawText,
          jobDescriptionText: jdText || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "ATS check failed");
      setResult(data.analysis);
      showToast("ATS analysis completed", "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Failed", "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">ATS Score Checker</h1>
        <p className="text-sm text-slate-500">
          Transparent 10-category ATS compatibility analysis for generated or uploaded CVs.
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Analyze Generated CV
            </label>
            <select
              value={selectedCvId}
              onChange={(e) => setSelectedCvId(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
            >
              <option value="">-- Or paste raw CV text below --</option>
              {cvs.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title} (v{c.currentVersion} • {c.templateSlug})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Optional Target Job Description
            </label>
            <input
              type="text"
              value={jdText}
              onChange={(e) => setJdText(e.target.value)}
              placeholder="Paste job requirements to check keyword relevance..."
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
        </div>

        {!selectedCvId && (
          <textarea
            rows={5}
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            placeholder="Paste raw CV text here if not selecting a generated CV..."
            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
          />
        )}

        <button
          onClick={runCheck}
          disabled={loading}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-slate-950 text-white text-sm font-semibold hover:bg-slate-800 disabled:opacity-50"
        >
          <ShieldCheck className="w-4 h-4" />
          {loading ? "Analyzing..." : "Run ATS Analysis"}
        </button>
      </div>

      {result && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="text-xs font-bold uppercase text-slate-500">
                Overall ATS Compatibility Score
              </div>
              <div className="text-4xl font-extrabold text-slate-900 mt-1">
                {result.overallScore} / 100
              </div>
              <p className="text-xs text-slate-600 mt-2 max-w-2xl">{result.explanation}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {result.categories.map((cat) => (
              <div
                key={cat.name}
                className="bg-white border border-slate-200 rounded-xl p-4 space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-sm text-slate-900 flex items-center gap-2">
                    {cat.status === "pass" && (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    )}
                    {cat.status === "warning" && (
                      <AlertTriangle className="w-4 h-4 text-amber-600" />
                    )}
                    {cat.status === "fail" && <XCircle className="w-4 h-4 text-red-600" />}
                    {cat.name}
                  </span>
                  <span className="text-sm font-bold text-slate-800">
                    {cat.score}/{cat.maxScore}
                  </span>
                </div>
                <p className="text-xs text-slate-600">{cat.details}</p>
              </div>
            ))}
          </div>

          {(result.detectedIssues.length > 0 || result.recommendations.length > 0) && (
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3 text-sm">
              {result.detectedIssues.length > 0 && (
                <div>
                  <h3 className="font-bold text-slate-900 mb-1">Detected Issues</h3>
                  <ul className="list-disc pl-5 text-xs text-red-700 space-y-1">
                    {result.detectedIssues.map((iss, i) => (
                      <li key={i}>{iss}</li>
                    ))}
                  </ul>
                </div>
              )}
              {result.recommendations.length > 0 && (
                <div>
                  <h3 className="font-bold text-slate-900 mb-1">Recommendations</h3>
                  <ul className="list-disc pl-5 text-xs text-slate-700 space-y-1">
                    {result.recommendations.map((rec, i) => (
                      <li key={i}>{rec}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
