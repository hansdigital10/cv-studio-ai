import { prisma } from "@/lib/prisma";
import { DEFAULT_TEMPLATE_CONFIG } from "@/types/cv";

let seedPromise: Promise<void> | null = null;

export async function ensureDatabaseSeeded() {
  if (!seedPromise) {
    seedPromise = (async () => {
      const templates = [
        {
          slug: "reference",
          name: "Reference Executive B&W",
          description:
            "Default clean black-and-white CV layout with circular left header photo, bold uppercase section headings, horizontal dividers, and right-aligned dates.",
          configJson: JSON.stringify(DEFAULT_TEMPLATE_CONFIG),
          isDefault: true,
        },
        {
          slug: "ats-single",
          name: "ATS Single Column",
          description:
            "Pure single-column layout without profile photo, optimized for maximum ATS text extraction accuracy.",
          configJson: JSON.stringify({
            ...DEFAULT_TEMPLATE_CONFIG,
            showPhoto: false,
            accentColor: "#000000",
          }),
          isDefault: false,
        },
        {
          slug: "modern-corporate",
          name: "Modern Corporate",
          description:
            "Refined corporate layout with subtle slate-navy accent headings and balanced visual hierarchy.",
          configJson: JSON.stringify({
            ...DEFAULT_TEMPLATE_CONFIG,
            accentColor: "#1e3a5f",
            fontFamily: "Inter",
          }),
          isDefault: false,
        },
      ];

      for (const t of templates) {
        await prisma.template
          .upsert({
            where: { slug: t.slug },
            create: t,
            update: {},
          })
          .catch(() => {});
      }

      const defaultSettings = [
        {
          key: "AI_PROVIDER",
          value: process.env.AI_PROVIDER || "demo",
          isSecret: false,
        },
        {
          key: "GEMINI_MODEL",
          value: process.env.GEMINI_MODEL || "gemini-3.8-flash",
          isSecret: false,
        },
        {
          key: "OPENAI_MODEL",
          value: process.env.OPENAI_MODEL || "gpt-4o-mini",
          isSecret: false,
        },
        {
          key: "BUSINESS_NAME",
          value: "CV Studio AI",
          isSecret: false,
        },
        {
          key: "DEFAULT_LANGUAGE",
          value: "en",
          isSecret: false,
        },
      ];

      for (const s of defaultSettings) {
        await prisma.applicationSetting
          .upsert({
            where: { key: s.key },
            create: s,
            update: {},
          })
          .catch(() => {});
      }
    })();
  }
  return seedPromise;
}
