"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  FilePlus2,
  CheckCircle2,
  Clock,
  AlertTriangle,
  FileText,
  Sparkles,
  ArrowRight,
  Cpu,
} from "lucide-react";

interface DashboardResponse {
  stats: {
    totalOrders: number;
    completedOrders: number;
    processingOrders: number;
    pendingReview: number;
    totalCvGenerated: number;
  };
  recentOrders: {
    id: string;
    orderNumber: string;
    status: string;
    targetPosition: string | null;
    language: string;
    createdAt: string;
    customer: {
      id: string;
      customerCode: string;
      fullName: string;
      targetPosition: string | null;
      preferredLanguage: string;
    };
  }[];
  latestCvs: {
    id: string;
    title: string;
    templateSlug: string;
    language: string;
    status: string;
    currentVersion: number;
    updatedAt: string;
    customer: { id: string; fullName: string };
  }[];
  aiStatus: {
    provider: string;
    model: string;
  };
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/dashboard")
      .then((r) => r.json())
      .then((d) => setData(d))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-8 w-64 bg-slate-200 rounded" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-24 bg-slate-200 rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  const stats = data?.stats || {
    totalOrders: 0,
    completedOrders: 0,
    processingOrders: 0,
    pendingReview: 0,
    totalCvGenerated: 0,
  };

  const statCards = [
    { label: "Total Orders", value: stats.totalOrders, icon: FileText, color: "text-slate-700" },
    { label: "Completed Orders", value: stats.completedOrders, icon: CheckCircle2, color: "text-emerald-600" },
    { label: "Processing Orders", value: stats.processingOrders, icon: Clock, color: "text-blue-600" },
    { label: "Pending Review", value: stats.pendingReview, icon: AlertTriangle, color: "text-amber-600" },
    { label: "Total CV Generated", value: stats.totalCvGenerated, icon: Sparkles, color: "text-indigo-600" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Production Dashboard</h1>
          <p className="text-sm text-slate-500">
            Manage customer CV orders, AI generation, quality checks, and exports.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Link
            href="/generator"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Sparkles className="w-4 h-4" />
            AI CV Generator
          </Link>
          <Link
            href="/orders/new"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-950 text-white text-sm font-medium hover:bg-slate-800"
          >
            <FilePlus2 className="w-4 h-4" />
            New CV Order
          </Link>
        </div>
      </div>

      {/* AI Provider Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-slate-100 text-slate-700">
            <Cpu className="w-4 h-4" />
          </div>
          <div className="text-sm">
            <span className="font-semibold text-slate-900">AI Engine: </span>
            {data?.aiStatus.provider === "demo" ? (
              <span className="text-amber-700 font-medium">
                Demo / Deterministic Mode (No API key configured)
              </span>
            ) : (
              <span className="text-emerald-700 font-medium">
                {data?.aiStatus.provider.toUpperCase()} ({data?.aiStatus.model})
              </span>
            )}
          </div>
        </div>
        <Link
          href="/settings"
          className="text-xs font-semibold text-slate-700 hover:text-slate-950 underline"
        >
          Configure AI Provider
        </Link>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">
                  {card.label}
                </span>
                <Icon className={`w-4 h-4 ${card.color}`} />
              </div>
              <div className="mt-2 text-2xl font-bold text-slate-900">{card.value}</div>
            </div>
          );
        })}
      </div>

      {/* Recent Orders & Latest CVs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <h2 className="font-semibold text-slate-900">Recent Orders</h2>
            <Link
              href="/customers"
              className="text-xs font-medium text-slate-600 hover:text-slate-900 inline-flex items-center gap-1"
            >
              View all <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {!data?.recentOrders.length ? (
              <div className="p-8 text-center text-sm text-slate-500">
                No orders yet. Click <strong>New CV Order</strong> to start.
              </div>
            ) : (
              data.recentOrders.map((ord) => (
                <Link
                  key={ord.id}
                  href={`/customers/${ord.customer.id}`}
                  className="flex items-center justify-between px-5 py-3.5 hover:bg-slate-50 transition-colors"
                >
                  <div>
                    <div className="text-sm font-semibold text-slate-900">
                      {ord.customer.fullName}
                    </div>
                    <div className="text-xs text-slate-500">
                      {ord.orderNumber} • {ord.targetPosition || ord.customer.targetPosition || "No target role"} •{" "}
                      {ord.language.toUpperCase()}
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-slate-100 text-slate-700">
                    {ord.status}
                  </span>
                </Link>
              ))
            )}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
            <h2 className="font-semibold text-slate-900">Latest Generated CVs</h2>
            <Link
              href="/history"
              className="text-xs font-medium text-slate-600 hover:text-slate-900 inline-flex items-center gap-1"
            >
              CV History <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {!data?.latestCvs.length ? (
              <div className="p-8 text-center text-sm text-slate-500">
                No CVs generated yet. Use <strong>AI CV Generator</strong> after adding a customer.
              </div>
            ) : (
              data.latestCvs.map((cv) => (
                <Link
                  key={cv.id}
                  href={`/generator?cvId=${cv.id}`}
                  className="flex items-center justify-between px-5 py-3.5 hover:bg-slate-50 transition-colors"
                >
                  <div>
                    <div className="text-sm font-semibold text-slate-900">{cv.title}</div>
                    <div className="text-xs text-slate-500">
                      {cv.customer.fullName} • {cv.templateSlug} • v{cv.currentVersion} •{" "}
                      {cv.language.toUpperCase()}
                    </div>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full text-xs font-medium ${
                      cv.status === "Completed"
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {cv.status}
                  </span>
                </Link>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
