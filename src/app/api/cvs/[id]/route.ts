import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { runFinalQualityGate } from "@/lib/ai/quality-gate";
import { analyzeCVForATS } from "@/lib/ai/ats-engine";
import { runNaturalLanguageQualityCheck } from "@/lib/ai/writing-engine";
import { CVData, DEFAULT_TEMPLATE_CONFIG, TemplateConfig } from "@/types/cv";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const cv = await prisma.generatedCV.findUnique({
      where: { id },
      include: {
        customer: true,
        versions: { orderBy: { versionNumber: "desc" } },
        atsAnalyses: { orderBy: { createdAt: "desc" }, take: 3 },
        revisions: { orderBy: { createdAt: "desc" } },
      },
    });

    if (!cv) {
      return NextResponse.json({ error: "CV not found" }, { status: 404 });
    }

    const cvData = JSON.parse(cv.cvDataJson) as CVData;
    const templateConfig = cv.templateConfig
      ? (JSON.parse(cv.templateConfig) as TemplateConfig)
      : DEFAULT_TEMPLATE_CONFIG;
    const nlQuality = runNaturalLanguageQualityCheck(cvData);

    return NextResponse.json({
      cv,
      cvData,
      templateConfig,
      nlQuality,
    });
  } catch (error) {
    console.error("GET /api/cvs/[id] error:", error);
    return NextResponse.json({ error: "Failed to load CV" }, { status: 500 });
  }
}

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json();

    const existing = await prisma.generatedCV.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "CV not found" }, { status: 404 });
    }

    const cvData: CVData = body.cvData ?? JSON.parse(existing.cvDataJson);
    const templateConfig: TemplateConfig =
      body.templateConfig ??
      (existing.templateConfig
        ? JSON.parse(existing.templateConfig)
        : DEFAULT_TEMPLATE_CONFIG);
    const templateSlug = body.templateSlug ?? existing.templateSlug;
    const language = (body.language ?? existing.language) as "en" | "id";
    const status = body.status ?? existing.status;

    const qualityGate = runFinalQualityGate(cvData, templateConfig, language);
    const atsAnalysis = analyzeCVForATS(cvData, { templateSlug });
    const nlQuality = runNaturalLanguageQualityCheck(cvData);

    const createNewVersion = Boolean(body.saveNewVersion);
    const nextVersion = createNewVersion
      ? existing.currentVersion + 1
      : existing.currentVersion;

    const isApproving = status === "Completed" || status === "Approved";
    if (isApproving && !qualityGate.passed) {
      return NextResponse.json(
        {
          error: "Final Quality Gate failed critical checks. Resolve critical issues before approving.",
          qualityGate,
        },
        { status: 400 }
      );
    }

    const updated = await prisma.generatedCV.update({
      where: { id },
      data: {
        title: body.title ?? existing.title,
        templateSlug,
        language,
        targetPosition: body.targetPosition ?? existing.targetPosition,
        status,
        currentVersion: nextVersion,
        cvDataJson: JSON.stringify(cvData),
        templateConfig: JSON.stringify(templateConfig),
        qualityGateJson: JSON.stringify(qualityGate),
        approvedAt: isApproving ? new Date() : existing.approvedAt,
      },
    });

    if (createNewVersion) {
      await prisma.cVVersion.create({
        data: {
          generatedCvId: id,
          versionNumber: nextVersion,
          templateSlug,
          language,
          targetPosition: updated.targetPosition,
          cvDataJson: JSON.stringify(cvData),
          templateConfig: JSON.stringify(templateConfig),
          revisionNotes: body.revisionNotes || `Saved version v${nextVersion}`,
          isApproved: isApproving,
        },
      });
      await prisma.revisionHistory.create({
        data: {
          generatedCvId: id,
          versionNumber: nextVersion,
          changedBy: "Admin",
          changeSummary: body.revisionNotes || `Updated CV and created version v${nextVersion}`,
        },
      });
    }

    if (status === "Completed") {
      await prisma.customer.update({
        where: { id: existing.customerId },
        data: { orderStatus: "Completed" },
      });
      if (existing.orderId) {
        await prisma.order.update({
          where: { id: existing.orderId },
          data: { status: "Completed" },
        });
      }
    }

    return NextResponse.json({
      cv: updated,
      cvData,
      templateConfig,
      qualityGate,
      atsAnalysis,
      nlQuality,
    });
  } catch (error) {
    console.error("PUT /api/cvs/[id] error:", error);
    return NextResponse.json({ error: "Failed to update CV" }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    await prisma.generatedCV.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/cvs/[id] error:", error);
    return NextResponse.json({ error: "Failed to delete CV" }, { status: 500 });
  }
}
