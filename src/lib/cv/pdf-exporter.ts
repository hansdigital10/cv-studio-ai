import puppeteer from "puppeteer-core";
import { existsSync } from "fs";
import { readFile } from "fs/promises";
import path from "path";
import { CVData, TemplateConfig, TemplateSlug } from "@/types/cv";
import { renderCVToHTML } from "@/lib/cv/html-renderer";

function resolveBrowserExecutable(): string {
  const candidates = [
    process.env.PUPPETEER_EXECUTABLE_PATH,
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  ].filter((c): c is string => Boolean(c));

  for (const candidate of candidates) {
    if (existsSync(candidate)) return candidate;
  }
  throw new Error(
    "No headless browser executable found. Set PUPPETEER_EXECUTABLE_PATH in .env or install Microsoft Edge/Chrome."
  );
}

async function resolvePhotoDataUri(photoUrl?: string): Promise<string | undefined> {
  if (!photoUrl) return undefined;
  if (photoUrl.startsWith("data:")) return photoUrl;
  if (photoUrl.startsWith("/uploads/")) {
    const absPath = path.join(process.cwd(), "public", photoUrl.replace(/^\//, ""));
    if (existsSync(absPath)) {
      const buf = await readFile(absPath);
      const ext = path.extname(absPath).toLowerCase().replace(".", "") || "png";
      const mime = ext === "jpg" ? "jpeg" : ext;
      return `data:image/${mime};base64,${buf.toString("base64")}`;
    }
  }
  return photoUrl;
}

export async function generateCVPdfBuffer(
  cv: CVData,
  templateSlug: TemplateSlug,
  templateConfig?: Partial<TemplateConfig>
): Promise<Buffer> {
  const executablePath = resolveBrowserExecutable();
  const photoDataUri = await resolvePhotoDataUri(cv.personal.photoUrl);
  const html = renderCVToHTML(cv, templateSlug, templateConfig, { photoDataUri });

  const browser = await puppeteer.launch({
    executablePath,
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
  });

  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: "load" });
    const pdfUint8 = await page.pdf({
      format: "A4",
      printBackground: true,
      preferCSSPageSize: true,
    });
    return Buffer.from(pdfUint8);
  } finally {
    await browser.close();
  }
}
