import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const customerId = searchParams.get("customerId");

    const cvs = await prisma.generatedCV.findMany({
      where: customerId ? { customerId } : undefined,
      orderBy: { updatedAt: "desc" },
      include: {
        customer: {
          select: { id: true, customerCode: true, fullName: true },
        },
        versions: {
          orderBy: { versionNumber: "desc" },
        },
        atsAnalyses: {
          orderBy: { createdAt: "desc" },
          take: 1,
        },
        revisions: {
          orderBy: { createdAt: "desc" },
          take: 10,
        },
      },
    });

    return NextResponse.json({ cvs });
  } catch (error) {
    console.error("GET /api/cvs error:", error);
    return NextResponse.json({ error: "Failed to fetch CVs" }, { status: 500 });
  }
}
