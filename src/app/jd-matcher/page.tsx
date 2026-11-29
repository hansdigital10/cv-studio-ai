"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Target, Sparkles, CheckCircle2, AlertCircle } from "lucide-react";
import { JDMatchResult } from "@/types/cv";
import { useToast } from "@/components/ui/ToastProvider";

interface CustomerOption {
  id: string;
  customerCode: string;
  fullName: string;
}

export default function JDMatcherPage() {
  const router = useRouter();
  const { showToast } = useToast();
  const [customers, setCustomers] = useState<CustomerOption[]>([]);
  const [customerId, setCustomerId] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [company, setCompany] = useState("");
  const [descriptionText, setDescriptionText] = useState("");
  const [matchResult, setMatchResult] = useState<JDMatchResult | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch("/api/customers")
      .then((r) => r.json())
      .then((d) => setCustomers(d.customers || []))
      .catch(console.error);
  }, []);

  const handleMatch = async () => {
    if (!customerId || !descriptionText.trim()) {
      showToast("Select a customer and paste a job description", "error");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/ai/match-jd", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerId,
          jobTitle,
          company,
          descriptionText,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Match failed");
      setMatchResult(data.matchResult);
      showToast("Job description matched against candidate profile", "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Match failed", "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Job Description Matcher</h1>
        <p className="text-sm text-slate-500">
          Compare candidate qualifications against a target job listing without fabricating unsupported skills.
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 text-sm">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Customer *</label>
            <select
              value={customerId}
              onChange={(e) => setCustomerId(e.target.value)}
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
            <label className="block text-xs font-semibold text-slate-600 mb-1">Target Job Title</label>
            <input
              type="text"
              value={jobTitle}
              onChange={(e) => setJobTitle(e.target.value)}
              placeholder="e.g. Digital Marketing Specialist"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Company</label>
            <input
              type="text"
              value={company}
              onChange={(e) => setCompany(e.target.value)}
              placeholder="e.g. PT Bank..."
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
        </div>

        <textarea
          rows={6}
          value={descriptionText}
          onChange={(e) => setDescriptionText(e.target.value)}
          placeholder="Paste the full job description / requirements here..."
          className="w-full px-3 py-2 border border-slate-300 rounded-lg"
        />

        <button
          onClick={handleMatch}
          disabled={loading}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-slate-950 text-white font-semibold hover:bg-slate-800 disabled:opacity-50"
        >
          <Target className="w-4 h-4" />
          {loading ? "Analyzing Match..." : "Analyze Job Match"}
        </button>
      </div>

      {matchResult && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="text-xs font-bold uppercase text-slate-500">
                Estimated Profile Match
              </div>
              <div className="text-4xl font-extrabold text-slate-900 mt-1">
                {matchResult.matchPercentage}%
              </div>
            </div>
            <button
              onClick={() => router.push(`/generator?customerId=${customerId}`)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700"
            >
              <Sparkles className="w-4 h-4" />
              Open Generator to Create Tailored Version
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
              <h3 className="font-bold text-emerald-800 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" /> Matching Skills & Keywords
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {matchResult.matchingSkills.map((s, i) => (
                  <span
                    key={i}
                    className="px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium"
                  >
                    {s}
                  </span>
                ))}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
              <h3 className="font-bold text-amber-800 flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4" /> Missing / Unsupported Keywords
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {matchResult.missingKeywords.map((s, i) => (
                  <span
                    key={i}
                    className="px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-900 text-xs font-medium"
                  >
                    {s}
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-2 text-sm">
            <h3 className="font-bold text-slate-900">Recommendations</h3>
            <ul className="list-disc pl-5 text-xs text-slate-700 space-y-1">
              {matchResult.recommendations.map((r, i) => (
                <li key={i}>{r}</li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
