import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureDatabaseSeeded } from "@/lib/seed";
import { generateNextCustomerCode } from "@/lib/customers/code";
import { z } from "zod";

const CreateCustomerSchema = z.object({
  fullName: z.string().min(1, "Full name is required"),
  whatsappNumber: z.string().optional(),
  email: z.string().optional(),
  city: z.string().optional(),
  targetPosition: z.string().optional(),
  targetIndustry: z.string().optional(),
  preferredLanguage: z.enum(["en", "id"]).default("en"),
  orderStatus: z.string().default("New Order"),
  notes: z.string().optional(),
});

export async function GET(req: NextRequest) {
  try {
    await ensureDatabaseSeeded();
    const { searchParams } = new URL(req.url);
    const q = searchParams.get("q")?.trim() || "";
    const status = searchParams.get("status")?.trim() || "";

    const customers = await prisma.customer.findMany({
      where: {
        AND: [
          q
            ? {
                OR: [
                  { fullName: { contains: q } },
                  { email: { contains: q } },
                  { customerCode: { contains: q } },
                  { targetPosition: { contains: q } },
                ],
              }
            : {},
          status && status !== "ALL" ? { orderStatus: status } : {},
        ],
      },
      orderBy: { createdAt: "desc" },
      include: {
        _count: {
          select: { generatedCvs: true, orders: true },
        },
      },
    });

    return NextResponse.json({ customers });
  } catch (error) {
    console.error("GET /api/customers error:", error);
    return NextResponse.json(
      { error: "Failed to fetch customers" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    await ensureDatabaseSeeded();
    const body = await req.json();
    const parsed = CreateCustomerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid input" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const customer = await prisma.$transaction(async (tx) => {
      const customerCode = await generateNextCustomerCode(tx);
      const orderNumber = `ORD-${Date.now().toString().slice(-6)}-${Math.floor(Math.random() * 90 + 10)}`;

      return tx.customer.create({
        data: {
          customerCode,
          fullName: data.fullName,
          whatsappNumber: data.whatsappNumber || "",
          email: data.email || "",
          city: data.city || "",
          targetPosition: data.targetPosition || "",
          targetIndustry: data.targetIndustry || "",
          preferredLanguage: data.preferredLanguage,
          orderStatus: data.orderStatus,
          notes: data.notes || "",
          orders: {
            create: {
              orderNumber,
              status: data.orderStatus,
              targetPosition: data.targetPosition || "",
              targetIndustry: data.targetIndustry || "",
              language: data.preferredLanguage,
              notes: data.notes || "",
            },
          },
          profile: {
            create: {
              fullName: data.fullName,
              phone: data.whatsappNumber || "",
              email: data.email || "",
              city: data.city || "",
              targetPosition: data.targetPosition || "",
              targetIndustry: data.targetIndustry || "",
              preferredLanguage: data.preferredLanguage,
            },
          },
        },
        include: {
          orders: true,
          profile: true,
        },
      });
    });

    return NextResponse.json({ customer }, { status: 201 });
  } catch (error) {
    console.error("POST /api/customers error:", error);
    return NextResponse.json(
      { error: "Failed to create customer" },
      { status: 500 }
    );
  }
}
