import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureDatabaseSeeded } from "@/lib/seed";

export async function GET() {
  try {
    await ensureDatabaseSeeded();
    const templates = await prisma.template.findMany({
      orderBy: { isDefault: "desc" },
    });
    return NextResponse.json({ templates });
  } catch (error) {
    console.error("GET /api/templates error:", error);
    return NextResponse.json({ error: "Failed to fetch templates" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    if (!body.slug) {
      return NextResponse.json({ error: "Template slug is required" }, { status: 400 });
    }
    if (body.setAsDefault) {
      await prisma.template.updateMany({ data: { isDefault: false } });
    }
    const updated = await prisma.template.update({
      where: { slug: body.slug },
      data: {
        configJson: body.configJson
          ? typeof body.configJson === "string"
            ? body.configJson
            : JSON.stringify(body.configJson)
          : undefined,
        isDefault: body.setAsDefault ? true : undefined,
      },
    });
    return NextResponse.json({ template: updated });
  } catch (error) {
    console.error("PUT /api/templates error:", error);
    return NextResponse.json({ error: "Failed to update template" }, { status: 500 });
  }
}
