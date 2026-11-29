import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const customer = await prisma.customer.findUnique({
      where: { id },
      include: {
        orders: { orderBy: { createdAt: "desc" } },
        profile: true,
        workExperiences: { orderBy: { sortOrder: "asc" } },
        educations: { orderBy: { sortOrder: "asc" } },
        certifications: { orderBy: { sortOrder: "asc" } },
        skills: { orderBy: { sortOrder: "asc" } },
        languages: { orderBy: { sortOrder: "asc" } },
        projects: { orderBy: { sortOrder: "asc" } },
        uploadedDocuments: { orderBy: { createdAt: "desc" } },
        jobDescriptions: { orderBy: { createdAt: "desc" } },
        generatedCvs: {
          orderBy: { updatedAt: "desc" },
          include: {
            versions: { orderBy: { versionNumber: "desc" } },
            atsAnalyses: { orderBy: { createdAt: "desc" }, take: 1 },
          },
        },
      },
    });

    if (!customer) {
      return NextResponse.json({ error: "Customer not found" }, { status: 404 });
    }

    return NextResponse.json({ customer });
  } catch (error) {
    console.error("GET /api/customers/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to fetch customer details" },
      { status: 500 }
    );
  }
}

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json();

    const existing = await prisma.customer.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Customer not found" }, { status: 404 });
    }

    await prisma.$transaction(async (tx) => {
      // Update core customer record
      await tx.customer.update({
        where: { id },
        data: {
          fullName: body.fullName ?? existing.fullName,
          whatsappNumber: body.whatsappNumber ?? existing.whatsappNumber,
          email: body.email ?? existing.email,
          city: body.city ?? existing.city,
          targetPosition: body.targetPosition ?? existing.targetPosition,
          targetIndustry: body.targetIndustry ?? existing.targetIndustry,
          preferredLanguage: body.preferredLanguage ?? existing.preferredLanguage,
          orderStatus: body.orderStatus ?? existing.orderStatus,
          notes: body.notes ?? existing.notes,
        },
      });

      // Update latest order status if orderStatus changed
      if (body.orderStatus) {
        const latestOrder = await tx.order.findFirst({
          where: { customerId: id },
          orderBy: { createdAt: "desc" },
        });
        if (latestOrder) {
          await tx.order.update({
            where: { id: latestOrder.id },
            data: { status: body.orderStatus },
          });
        }
      }

      // Upsert profile if provided
      if (body.profile) {
        const p = body.profile;
        await tx.customerProfile.upsert({
          where: { customerId: id },
          create: {
            customerId: id,
            fullName: p.fullName || body.fullName || existing.fullName,
            headline: p.headline || "",
            phone: p.phone || "",
            email: p.email || "",
            city: p.city || "",
            country: p.country || "",
            linkedinUrl: p.linkedinUrl || "",
            portfolioUrl: p.portfolioUrl || "",
            photoUrl: p.photoUrl || "",
            targetPosition: p.targetPosition || "",
            targetIndustry: p.targetIndustry || "",
            careerLevel: p.careerLevel || "",
            preferredLanguage: p.preferredLanguage || "en",
            preferredTemplate: p.preferredTemplate || "reference",
            writingStyle: p.writingStyle || "Natural Professional",
            existingSummary: p.existingSummary || "",
            careerBackground: p.careerBackground || "",
            mainStrengths: p.mainStrengths || "",
            organizationExperience: p.organizationExperience || "",
            awards: p.awards || "",
            volunteerExperience: p.volunteerExperience || "",
            otherInfo: p.otherInfo || "",
          },
          update: {
            fullName: p.fullName ?? existing.fullName,
            headline: p.headline ?? "",
            phone: p.phone ?? "",
            email: p.email ?? "",
            city: p.city ?? "",
            country: p.country ?? "",
            linkedinUrl: p.linkedinUrl ?? "",
            portfolioUrl: p.portfolioUrl ?? "",
            photoUrl: p.photoUrl ?? "",
            targetPosition: p.targetPosition ?? "",
            targetIndustry: p.targetIndustry ?? "",
            careerLevel: p.careerLevel ?? "",
            preferredLanguage: p.preferredLanguage ?? "en",
            preferredTemplate: p.preferredTemplate ?? "reference",
            writingStyle: p.writingStyle ?? "Natural Professional",
            existingSummary: p.existingSummary ?? "",
            careerBackground: p.careerBackground ?? "",
            mainStrengths: p.mainStrengths ?? "",
            organizationExperience: p.organizationExperience ?? "",
            awards: p.awards ?? "",
            volunteerExperience: p.volunteerExperience ?? "",
            otherInfo: p.otherInfo ?? "",
          },
        });
      }

      // Replace work experiences if provided
      if (Array.isArray(body.workExperiences)) {
        await tx.workExperience.deleteMany({ where: { customerId: id } });
        if (body.workExperiences.length > 0) {
          await tx.workExperience.createMany({
            data: body.workExperiences.map(
              (w: Record<string, unknown>, idx: number) => ({
                customerId: id,
                companyName: String(w.companyName || ""),
                jobTitle: String(w.jobTitle || ""),
                employmentType: String(w.employmentType || ""),
                startDate: String(w.startDate || ""),
                endDate: String(w.endDate || ""),
                isCurrent: Boolean(w.isCurrent),
                responsibilities:
                  typeof w.responsibilities === "string"
                    ? w.responsibilities
                    : JSON.stringify(w.responsibilities || []),
                achievements: String(w.achievements || ""),
                toolsUsed: String(w.toolsUsed || ""),
                sortOrder: idx,
              })
            ),
          });
        }
      }

      // Replace educations if provided
      if (Array.isArray(body.educations)) {
        await tx.education.deleteMany({ where: { customerId: id } });
        if (body.educations.length > 0) {
          await tx.education.createMany({
            data: body.educations.map((e: Record<string, unknown>, idx: number) => ({
              customerId: id,
              institution: String(e.institution || ""),
              degree: String(e.degree || ""),
              major: String(e.major || ""),
              startDate: String(e.startDate || ""),
              graduationDate: String(e.graduationDate || ""),
              gpa: String(e.gpa || ""),
              academicProjects:
                typeof e.academicProjects === "string"
                  ? e.academicProjects
                  : JSON.stringify(e.academicProjects || []),
              sortOrder: idx,
            })),
          });
        }
      }

      // Replace certifications if provided
      if (Array.isArray(body.certifications)) {
        await tx.certification.deleteMany({ where: { customerId: id } });
        if (body.certifications.length > 0) {
          await tx.certification.createMany({
            data: body.certifications.map(
              (c: Record<string, unknown>, idx: number) => ({
                customerId: id,
                name: String(c.name || ""),
                issuingOrganization: String(c.issuingOrganization || ""),
                issueDate: String(c.issueDate || ""),
                description: String(c.description || ""),
                sortOrder: idx,
              })
            ),
          });
        }
      }

      // Replace skills if provided
      if (Array.isArray(body.skills)) {
        await tx.skill.deleteMany({ where: { customerId: id } });
        if (body.skills.length > 0) {
          await tx.skill.createMany({
            data: body.skills.map((s: Record<string, unknown>, idx: number) => ({
              customerId: id,
              category: String(s.category || "Core Skills"),
              name: String(s.name || ""),
              sortOrder: idx,
            })),
          });
        }
      }

      // Replace languages if provided
      if (Array.isArray(body.languages)) {
        await tx.language.deleteMany({ where: { customerId: id } });
        if (body.languages.length > 0) {
          await tx.language.createMany({
            data: body.languages.map((l: Record<string, unknown>, idx: number) => ({
              customerId: id,
              name: String(l.name || ""),
              proficiency: String(l.proficiency || "Professional Working Proficiency"),
              sortOrder: idx,
            })),
          });
        }
      }

      // Replace projects if provided
      if (Array.isArray(body.projects)) {
        await tx.project.deleteMany({ where: { customerId: id } });
        if (body.projects.length > 0) {
          await tx.project.createMany({
            data: body.projects.map((p: Record<string, unknown>, idx: number) => ({
              customerId: id,
              name: String(p.name || ""),
              description: String(p.description || ""),
              role: String(p.role || ""),
              achievements: String(p.achievements || ""),
              projectUrl: String(p.projectUrl || ""),
              sortOrder: idx,
            })),
          });
        }
      }
    }, { timeout: 15000, maxWait: 10000 });

    const updated = await prisma.customer.findUnique({
      where: { id },
      include: {
        profile: true,
        workExperiences: { orderBy: { sortOrder: "asc" } },
        educations: { orderBy: { sortOrder: "asc" } },
        certifications: { orderBy: { sortOrder: "asc" } },
        skills: { orderBy: { sortOrder: "asc" } },
        languages: { orderBy: { sortOrder: "asc" } },
        projects: { orderBy: { sortOrder: "asc" } },
      },
    });

    return NextResponse.json({ customer: updated });
  } catch (error) {
    console.error("PUT /api/customers/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to update customer" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    await prisma.customer.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("DELETE /api/customers/[id] error:", error);
    return NextResponse.json(
      { error: "Failed to delete customer" },
      { status: 500 }
    );
  }
}
