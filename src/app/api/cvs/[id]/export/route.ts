import { NextRequest, NextResponse } from "next/server";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { prisma } from "@/lib/prisma";
import { generateCVPdfBuffer } from "@/lib/cv/pdf-exporter";
import { generateCVDocxBuffer } from "@/lib/cv/docx-exporter";
import { CVData, DEFAULT_TEMPLATE_CONFIG, TemplateConfig, TemplateSlug } from "@/types/cv";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const { searchParams } = new URL(req.url);
    const format = (searchParams.get("format") || "pdf").toLowerCase();

    const cvRecord = await prisma.generatedCV.findUnique({
      where: { id },
      include: {
        versions: { orderBy: { versionNumber: "desc" }, take: 1 },
      },
    });

    if (!cvRecord) {
      return NextResponse.json({ error: "CV not found" }, { status: 404 });
    }

    const cvData = JSON.parse(cvRecord.cvDataJson) as CVData;
    const templateConfig = cvRecord.templateConfig
      ? (JSON.parse(cvRecord.templateConfig) as TemplateConfig)
      : DEFAULT_TEMPLATE_CONFIG;
    const templateSlug = (cvRecord.templateSlug || "reference") as TemplateSlug;

    const safeBase = (cvData.personal.fullName || "CV")
      .replace(/[^a-zA-Z0-9_-]+/g, "_")
      .toUpperCase();
    const fileName = `CV_${safeBase}_v${cvRecord.currentVersion}.${format === "docx" ? "docx" : "pdf"}`;

    const exportDir = path.join(process.cwd(), "storage", "exports");
    await mkdir(exportDir, { recursive: true });
    const outPath = path.join(exportDir, `${id}_v${cvRecord.currentVersion}_${fileName}`);

    if (format === "docx") {
      const buffer = await generateCVDocxBuffer(cvData, templateSlug, templateConfig);
      await writeFile(outPath, buffer);
      if (cvRecord.versions[0]) {
        await prisma.cVVersion.update({
          where: { id: cvRecord.versions[0].id },
          data: { docxPath: outPath },
        });
      }
      return new NextResponse(new Uint8Array(buffer), {
        status: 200,
        headers: {
          "Content-Type":
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          "Content-Disposition": `attachment; filename="${fileName}"`,
        },
      });
    }

    const pdfBuffer = await generateCVPdfBuffer(cvData, templateSlug, templateConfig);
    await writeFile(outPath, pdfBuffer);
    if (cvRecord.versions[0]) {
      await prisma.cVVersion.update({
        where: { id: cvRecord.versions[0].id },
        data: { pdfPath: outPath },
      });
    }

    return new NextResponse(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${fileName}"`,
      },
    });
  } catch (error) {
    console.error("GET /api/cvs/[id]/export error:", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Export failed" },
      { status: 500 }
    );
  }
}
