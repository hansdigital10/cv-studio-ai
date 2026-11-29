import puppeteer, { Browser } from "puppeteer-core";
import { existsSync } from "fs";
import { readFile } from "fs/promises";
import path from "path";
import { CVData, TemplateConfig, TemplateSlug } from "@/types/cv";
import { renderCVToHTML } from "@/lib/cv/html-renderer";

const PDF_TIMEOUT_MS = 30_000;

function resolveBrowserExecutable(): string {
  const candidates: (string | undefined)[] = [process.env.PUPPETEER_EXECUTABLE_PATH];

  if (process.platform === "win32") {
    candidates.push(
      "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
      "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
      "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
      "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe"
    );
  } else if (process.platform === "darwin") {
    candidates.push(
      "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
      "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
      "/Applications/Chromium.app/Contents/MacOS/Chromium"
    );
  } else {
    candidates.push(
      "/usr/bin/google-chrome",
      "/usr/bin/google-chrome-stable",
      "/usr/bin/chromium",
      "/usr/bin/chromium-browser",
      "/snap/bin/chromium"
    );
  }

  for (const candidate of candidates) {
    if (candidate && existsSync(candidate)) return candidate;
  }
  throw new Error(
    "No headless browser executable found. Set PUPPETEER_EXECUTABLE_PATH in .env or install Chrome/Chromium/Edge."
  );
}

const globalForPdf = globalThis as unknown as {
  sharedPdfBrowser?: Browser | null;
  launchingPdfBrowser?: Promise<Browser> | null;
  pdfCleanupRegistered?: boolean;
};

async function closeSharedBrowser() {
  const b = globalForPdf.sharedPdfBrowser;
  globalForPdf.sharedPdfBrowser = null;
  if (b) {
    await Promise.race([
      b.close().catch(() => {}),
      new Promise((r) => setTimeout(r, 1500)),
    ]);
  }
}

function registerProcessCleanup() {
  if (globalForPdf.pdfCleanupRegistered) return;
  globalForPdf.pdfCleanupRegistered = true;

  const handleSignal = (code: number) => {
    void closeSharedBrowser().finally(() => {
      process.exit(code);
    });
  };

  process.once("SIGINT", () => handleSignal(130));
  process.once("SIGTERM", () => handleSignal(143));
  process.once("beforeExit", () => void closeSharedBrowser());
}

async function getSharedBrowser(): Promise<Browser> {
  if (globalForPdf.sharedPdfBrowser && globalForPdf.sharedPdfBrowser.connected) {
    return globalForPdf.sharedPdfBrowser;
  }
  if (globalForPdf.launchingPdfBrowser) {
    return globalForPdf.launchingPdfBrowser;
  }

  registerProcessCleanup();
  const executablePath = resolveBrowserExecutable();
  globalForPdf.launchingPdfBrowser = puppeteer
    .launch({
      executablePath,
      headless: true,
      args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage"],
    })
    .then((browser) => {
      globalForPdf.sharedPdfBrowser = browser;
      browser.on("disconnected", () => {
        if (globalForPdf.sharedPdfBrowser === browser) {
          globalForPdf.sharedPdfBrowser = null;
        }
      });
      return browser;
    })
    .finally(() => {
      globalForPdf.launchingPdfBrowser = null;
    });

  return globalForPdf.launchingPdfBrowser;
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
  const photoDataUri = await resolvePhotoDataUri(cv.personal.photoUrl);
  const html = renderCVToHTML(cv, templateSlug, templateConfig, { photoDataUri });

  const browser = await getSharedBrowser();
  const page = await browser.newPage();

  try {
    page.setDefaultTimeout(PDF_TIMEOUT_MS);
    await page.setContent(html, { waitUntil: "load", timeout: PDF_TIMEOUT_MS });
    const pdfUint8 = await page.pdf({
      format: "A4",
      printBackground: true,
      preferCSSPageSize: true,
      timeout: PDF_TIMEOUT_MS,
    });
    return Buffer.from(pdfUint8);
  } finally {
    await page.close().catch(() => {});
  }
}
