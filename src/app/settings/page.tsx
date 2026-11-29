"use client";

import React, { useEffect, useState } from "react";
import { Save, Cpu } from "lucide-react";
import { useToast } from "@/components/ui/ToastProvider";

export default function SettingsPage() {
  const { showToast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [aiProvider, setAiProvider] = useState("demo");
  const [geminiKey, setGeminiKey] = useState("");
  const [geminiModel, setGeminiModel] = useState("gemini-3.8-flash");
  const [openaiKey, setOpenaiKey] = useState("");
  const [openaiModel, setOpenaiModel] = useState("gpt-4o-mini");
  const [businessName, setBusinessName] = useState("CV Studio AI");
  const [defaultLanguage, setDefaultLanguage] = useState("en");

  useEffect(() => {
    fetch("/api/settings")
      .then((r) => r.json())
      .then((d) => {
        const s = d.settings || {};
        setAiProvider(s.AI_PROVIDER || "demo");
        setGeminiKey(s.GEMINI_API_KEY || "");
        setGeminiModel(s.GEMINI_MODEL || "gemini-3.8-flash");
        setOpenaiKey(s.OPENAI_API_KEY || "");
        setOpenaiModel(s.OPENAI_MODEL || "gpt-4o-mini");
        setBusinessName(s.BUSINESS_NAME || "CV Studio AI");
        setDefaultLanguage(s.DEFAULT_LANGUAGE || "en");
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          AI_PROVIDER: aiProvider,
          GEMINI_API_KEY: geminiKey,
          GEMINI_MODEL: geminiModel,
          OPENAI_API_KEY: openaiKey,
          OPENAI_MODEL: openaiModel,
          BUSINESS_NAME: businessName,
          DEFAULT_LANGUAGE: defaultLanguage,
        }),
      });
      if (!res.ok) throw new Error("Failed to save settings");
      showToast("Settings saved successfully", "success");
    } catch {
      showToast("Failed to save settings", "error");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="p-8 text-sm text-slate-500">Loading settings...</div>;
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Application Settings</h1>
        <p className="text-sm text-slate-500">
          Configure AI providers (Google Gemini, OpenAI, or Demo Mode) and default production preferences.
        </p>
      </div>

      <form
        onSubmit={handleSave}
        className="bg-white border border-slate-200 rounded-xl p-6 space-y-5 text-sm"
      >
        <div className="flex items-center gap-2 text-base font-bold text-slate-900 pb-2 border-b border-slate-100">
          <Cpu className="w-4 h-4" /> AI Provider Configuration
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-600 mb-1">Active AI Provider</label>
          <select
            value={aiProvider}
            onChange={(e) => setAiProvider(e.target.value)}
            className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
          >
            <option value="demo">Demo / Deterministic Mode (No API Key Required)</option>
            <option value="gemini">Google Gemini API</option>
            <option value="openai">OpenAI API</option>
          </select>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Gemini API Key</label>
            <input
              type="password"
              value={geminiKey}
              onChange={(e) => setGeminiKey(e.target.value)}
              placeholder="AIza..."
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Gemini Model</label>
            <input
              type="text"
              value={geminiModel}
              onChange={(e) => setGeminiModel(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">OpenAI API Key</label>
            <input
              type="password"
              value={openaiKey}
              onChange={(e) => setOpenaiKey(e.target.value)}
              placeholder="sk-..."
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">OpenAI Model</label>
            <input
              type="text"
              value={openaiModel}
              onChange={(e) => setOpenaiModel(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Business Name</label>
            <input
              type="text"
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Default CV Language</label>
            <select
              value={defaultLanguage}
              onChange={(e) => setDefaultLanguage(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
            >
              <option value="en">English (EN)</option>
              <option value="id">Indonesian (ID)</option>
            </select>
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-slate-950 text-white font-semibold hover:bg-slate-800 disabled:opacity-50"
        >
          <Save className="w-4 h-4" />
          {saving ? "Saving..." : "Save Settings"}
        </button>
      </form>
    </div>
  );
}
