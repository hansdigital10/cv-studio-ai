import React, { Suspense } from "react";
import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { SidebarLayout } from "@/components/layout/SidebarLayout";
import { ToastProvider } from "@/components/ui/ToastProvider";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "CV Studio AI — Internal CV Production System",
  description:
    "AI-powered internal CV production system with Human-Like Writing Engine, ATS Checker, JD Matcher, and PDF/DOCX Export.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full">
        <ToastProvider>
          <Suspense fallback={<div className="min-h-screen bg-slate-50" />}>
            <SidebarLayout>{children}</SidebarLayout>
          </Suspense>
        </ToastProvider>
      </body>
    </html>
  );
}
