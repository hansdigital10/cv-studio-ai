import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureDatabaseSeeded } from "@/lib/seed";
import { getAIConfig } from "@/lib/ai/provider";

export async function GET() {
  try {
    await ensureDatabaseSeeded();
    const [
      totalOrders,
      completedOrders,
      processingOrders,
      pendingReview,
      totalCvGenerated,
      recentOrders,
      latestCvs,
      aiConfig,
    ] = await Promise.all([
      prisma.order.count(),
      prisma.order.count({ where: { status: { in: ["Completed", "Delivered"] } } }),
      prisma.order.count({ where: { status: { in: ["Processing", "AI Generated"] } } }),
      prisma.order.count({ where: { status: { in: ["Needs Review", "Revision"] } } }),
      prisma.generatedCV.count(),
      prisma.order.findMany({
        take: 8,
        orderBy: { createdAt: "desc" },
        include: {
          customer: {
            select: {
              id: true,
              customerCode: true,
              fullName: true,
              targetPosition: true,
              preferredLanguage: true,
            },
          },
        },
      }),
      prisma.generatedCV.findMany({
        take: 6,
        orderBy: { updatedAt: "desc" },
        include: {
          customer: {
            select: {
              id: true,
              fullName: true,
            },
          },
        },
      }),
      getAIConfig(),
    ]);

    return NextResponse.json({
      stats: {
        totalOrders,
        completedOrders,
        processingOrders,
        pendingReview,
        totalCvGenerated,
      },
      recentOrders,
      latestCvs,
      aiStatus: {
        provider: aiConfig.provider,
        model:
          aiConfig.provider === "gemini"
            ? aiConfig.geminiModel
            : aiConfig.provider === "openai"
            ? aiConfig.openaiModel
            : "deterministic-engine-v1",
      },
    });
  } catch (error) {
    console.error("Dashboard API error:", error);
    return NextResponse.json(
      { error: "Failed to load dashboard data" },
      { status: 500 }
    );
  }
}
