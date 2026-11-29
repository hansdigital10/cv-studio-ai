"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Download, ExternalLink, History } from "lucide-react";

interface CVHistoryItem {
  id: string;
  title: string;
  templateSlug: string;
  language: string;
  writingStyle: string;
  status: string;
  currentVersion: number;
  updatedAt: string;
  customer: { id: string; customerCode: string; fullName: string };
  versions: {
    id: string;
    versionNumber: number;
    revisionNotes: string | null;
    isApproved: boolean;
    createdAt: string;
  }[];
  atsAnalyses: { overallScore: number }[];
}

export default function HistoryPage() {
  const [cvs, setCvs] = useState<CVHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/cvs")
      .then((r) => r.json())
      .then((d) => setCvs(d.cvs || []))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">CV History & Versions</h1>
        <p className="text-sm text-slate-500">
          Browse all generated CV documents, version history, ATS scores, and exports.
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading CV history...</div>
        ) : cvs.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-500">
            <History className="w-8 h-8 mx-auto mb-2 text-slate-300" />
            No CVs generated yet.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {cvs.map((cv) => (
              <div
                key={cv.id}
                className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-slate-50/70"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900">{cv.title}</span>
                    <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700">
                      v{cv.currentVersion}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                        cv.status === "Completed"
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {cv.status}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500">
                    {cv.customer.fullName} ({cv.customer.customerCode}) • Template:{" "}
                    {cv.templateSlug} • Style: {cv.writingStyle} • Lang:{" "}
                    {cv.language.toUpperCase()}
                    {cv.atsAnalyses[0] ? ` • ATS Score: ${cv.atsAnalyses[0].overallScore}/100` : ""}
                  </div>
                  {cv.versions[0]?.revisionNotes && (
                    <div className="text-xs text-slate-400">
                      Latest note: {cv.versions[0].revisionNotes}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href={`/generator?cvId=${cv.id}`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> Open Studio
                  </Link>
                  <a
                    href={`/api/cvs/${cv.id}/export?format=pdf`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-950 text-white text-xs font-semibold hover:bg-slate-800"
                  >
                    <Download className="w-3.5 h-3.5" /> PDF
                  </a>
                  <a
                    href={`/api/cvs/${cv.id}/export?format=docx`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700"
                  >
                    <Download className="w-3.5 h-3.5" /> DOCX
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
