import {
  AlignmentType,
  BorderStyle,
  Document,
  ExternalHyperlink,
  ImageRun,
  Packer,
  Paragraph,
  TabStopPosition,
  TabStopType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from "docx";
import { existsSync } from "fs";
import { readFile } from "fs/promises";
import path from "path";
import { CVData, DEFAULT_TEMPLATE_CONFIG, TemplateConfig, TemplateSlug } from "@/types/cv";

function normalizeUrl(url?: string): string {
  if (!url) return "";
  const trimmed = url.trim();
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) return trimmed;
  return `https://${trimmed}`;
}

function sectionHeading(title: string, accentHex: string): Paragraph {
  return new Paragraph({
    spacing: { before: 180, after: 90 },
    border: {
      bottom: {
        color: accentHex,
        space: 3,
        style: BorderStyle.SINGLE,
        size: 8,
      },
    },
    children: [
      new TextRun({
        text: title.toUpperCase(),
        bold: true,
        size: 22,
        color: accentHex,
      }),
    ],
  });
}

export async function generateCVDocxBuffer(
  cv: CVData,
  templateSlug: TemplateSlug = "reference",
  configInput?: Partial<TemplateConfig>
): Promise<Buffer> {
  const cfg: TemplateConfig = { ...DEFAULT_TEMPLATE_CONFIG, ...configInput };
  const isATS = templateSlug === "ats-single";
  const accentHex = isATS
    ? "000000"
    : (cfg.accentColor || "#111827").replace("#", "");
  const font = cfg.fontFamily === "Inter" ? "Calibri" : cfg.fontFamily;
  const baseSize = Math.round(cfg.fontSizePt * 2); // half-points

  const titles = {
    summary: cv.sectionTitles?.summary || "PROFESSIONAL SUMMARY",
    workExperience: cv.sectionTitles?.workExperience || "WORK EXPERIENCE",
    education: cv.sectionTitles?.education || "EDUCATION",
    certifications: cv.sectionTitles?.certifications || "CERTIFICATIONS",
    skills: cv.sectionTitles?.skills || "CORE SKILLS",
    languages: cv.sectionTitles?.languages || "Languages",
    portfolio: cv.sectionTitles?.portfolio || "MY PORTFOLIO",
  };

  const children: (Paragraph | Table)[] = [];

  // Optional photo + header info
  let photoBuffer: Buffer | null = null;
  if (!isATS && cfg.showPhoto && cv.personal.photoUrl?.startsWith("/uploads/")) {
    const absPath = path.join(
      process.cwd(),
      "public",
      cv.personal.photoUrl.replace(/^\//, "")
    );
    if (existsSync(absPath)) {
      photoBuffer = await readFile(absPath);
    }
  }

  const contactParts = [cv.personal.city, cv.personal.phone, cv.personal.email]
    .map((s) => s?.trim())
    .filter(Boolean);

  const headerTextParagraphs: Paragraph[] = [
    new Paragraph({
      spacing: { after: 40 },
      children: [
        new TextRun({
          text: (cv.personal.fullName || "").toUpperCase(),
          bold: true,
          size: 38,
          color: accentHex,
        }),
      ],
    }),
  ];

  if (cv.personal.headline) {
    headerTextParagraphs.push(
      new Paragraph({
        spacing: { after: 40 },
        children: [
          new TextRun({
            text: cv.personal.headline,
            bold: true,
            size: baseSize,
          }),
        ],
      })
    );
  }

  if (contactParts.length > 0) {
    headerTextParagraphs.push(
      new Paragraph({
        spacing: { after: 30 },
        children: [
          new TextRun({
            text: contactParts.join(" | "),
            size: baseSize - 1,
          }),
        ],
      })
    );
  }

  if (cv.personal.linkedinUrl) {
    headerTextParagraphs.push(
      new Paragraph({
        spacing: { after: 40 },
        children: [
          new ExternalHyperlink({
            link: normalizeUrl(cv.personal.linkedinUrl),
            children: [
              new TextRun({
                text: cv.personal.linkedinUrl,
                style: "Hyperlink",
                size: baseSize - 1,
              }),
            ],
          }),
        ],
      })
    );
  }

  if (photoBuffer) {
    const noBorder = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
    children.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: {
          top: noBorder,
          left: noBorder,
          right: noBorder,
          insideHorizontal: noBorder,
          insideVertical: noBorder,
          bottom: { style: BorderStyle.SINGLE, size: 14, color: accentHex },
        },
        rows: [
          new TableRow({
            children: [
              new TableCell({
                width: { size: 18, type: WidthType.PERCENTAGE },
                borders: { top: noBorder, left: noBorder, right: noBorder, bottom: noBorder },
                children: [
                  new Paragraph({
                    children: [
                      new ImageRun({
                        data: photoBuffer,
                        transformation: { width: 78, height: 78 },
                        type: "png",
                      }),
                    ],
                  }),
                ],
              }),
              new TableCell({
                width: { size: 82, type: WidthType.PERCENTAGE },
                borders: { top: noBorder, left: noBorder, right: noBorder, bottom: noBorder },
                children: headerTextParagraphs,
              }),
            ],
          }),
        ],
      })
    );
  } else {
    children.push(...headerTextParagraphs);
    children.push(
      new Paragraph({
        spacing: { after: 100 },
        border: {
          bottom: { style: BorderStyle.SINGLE, size: 14, color: accentHex },
        },
        children: [],
      })
    );
  }

  // Summary
  if (cfg.visibleSections.summary && cv.summary?.trim()) {
    children.push(sectionHeading(titles.summary, accentHex));
    children.push(
      new Paragraph({
        alignment: AlignmentType.JUSTIFIED,
        spacing: { after: 80 },
        children: [new TextRun({ text: cv.summary, size: baseSize })],
      })
    );
  }

  // Work Experience
  if (cfg.visibleSections.workExperience && cv.workExperience.length > 0) {
    children.push(sectionHeading(titles.workExperience, accentHex));
    for (const exp of cv.workExperience) {
      const roleLabel =
        exp.employmentType &&
        !exp.jobTitle.toLowerCase().includes(exp.employmentType.toLowerCase())
          ? `${exp.jobTitle} (${exp.employmentType})`
          : exp.jobTitle;

      children.push(
        new Paragraph({
          spacing: { before: 100, after: 40 },
          tabStops: [
            {
              type: TabStopType.RIGHT,
              position: TabStopPosition.MAX,
            },
          ],
          children: [
            new TextRun({
              text: `${exp.companyName} — ${roleLabel}`,
              bold: true,
              size: baseSize,
            }),
            new TextRun({
              text: `\t${exp.startDate} – ${exp.endDate}`,
              bold: true,
              size: baseSize,
            }),
          ],
        })
      );

      for (const bullet of exp.bullets.filter((b) => b.trim())) {
        children.push(
          new Paragraph({
            bullet: { level: 0 },
            spacing: { after: 30 },
            children: [new TextRun({ text: bullet, size: baseSize })],
          })
        );
      }
    }
  }

  // Education
  if (cfg.visibleSections.education && cv.education.length > 0) {
    children.push(sectionHeading(titles.education, accentHex));
    for (const edu of cv.education) {
      const leftTitle = [edu.institution?.toUpperCase(), edu.degree || edu.major]
        .filter(Boolean)
        .join(" - ");
      const dateStr = [edu.startDate, edu.graduationDate].filter(Boolean).join(" – ");
      children.push(
        new Paragraph({
          spacing: { before: 80, after: 40 },
          tabStops: [{ type: TabStopType.RIGHT, position: TabStopPosition.MAX }],
          children: [
            new TextRun({ text: leftTitle, bold: true, size: baseSize }),
            new TextRun({ text: `\t${dateStr}`, bold: true, size: baseSize }),
          ],
        })
      );
      if (edu.gpa) {
        children.push(
          new Paragraph({
            spacing: { after: 30 },
            children: [new TextRun({ text: `GPA: ${edu.gpa}`, size: baseSize - 1 })],
          })
        );
      }
      for (const proj of edu.academicProjects || []) {
        children.push(
          new Paragraph({
            spacing: { before: 40, after: 20 },
            children: [new TextRun({ text: proj.title, bold: true, size: baseSize })],
          })
        );
        for (const b of proj.bullets) {
          children.push(
            new Paragraph({
              bullet: { level: 0 },
              spacing: { after: 20 },
              children: [new TextRun({ text: b, size: baseSize })],
            })
          );
        }
      }
    }
  }

  // Certifications
  if (cfg.visibleSections.certifications && cv.certifications.length > 0) {
    children.push(sectionHeading(titles.certifications, accentHex));
    for (const cert of cv.certifications) {
      const label = [cert.name, cert.issuingOrganization].filter(Boolean).join(" — ");
      children.push(
        new Paragraph({
          bullet: { level: 0 },
          spacing: { after: 30 },
          children: [
            new TextRun({
              text: `${label}${cert.issueDate ? ` (${cert.issueDate})` : ""}`,
              size: baseSize,
            }),
          ],
        })
      );
    }
  }

  // Core Skills + Languages
  if (cfg.visibleSections.skills && (cv.skillCategories.length > 0 || cv.languages.length > 0)) {
    children.push(sectionHeading(titles.skills, accentHex));
    const cats = [...cv.skillCategories];
    if (cv.languages.length > 0) {
      cats.push({
        category: titles.languages,
        items: cv.languages.map((l) => `${l.name} — ${l.proficiency}`),
      });
    }

    if (isATS) {
      for (const cat of cats) {
        children.push(
          new Paragraph({
            spacing: { after: 40 },
            children: [
              new TextRun({ text: `${cat.category}: `, bold: true, size: baseSize }),
              new TextRun({ text: cat.items.join(", "), size: baseSize }),
            ],
          })
        );
      }
    } else {
      const noBorder = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
      const rows: TableRow[] = [];
      for (let i = 0; i < cats.length; i += 3) {
        const slice = cats.slice(i, i + 3);
        while (slice.length < 3) slice.push({ category: "", items: [] });
        rows.push(
          new TableRow({
            children: slice.map(
              (cat) =>
                new TableCell({
                  width: { size: 33, type: WidthType.PERCENTAGE },
                  borders: {
                    top: noBorder,
                    bottom: noBorder,
                    left: noBorder,
                    right: noBorder,
                  },
                  children: cat.category
                    ? [
                        new Paragraph({
                          spacing: { before: 40, after: 30 },
                          children: [
                            new TextRun({
                              text: cat.category,
                              bold: true,
                              size: baseSize,
                            }),
                          ],
                        }),
                        ...cat.items.map(
                          (item) =>
                            new Paragraph({
                              bullet: { level: 0 },
                              spacing: { after: 20 },
                              children: [new TextRun({ text: item, size: baseSize - 1 })],
                            })
                        ),
                      ]
                    : [new Paragraph({ children: [] })],
                })
            ),
          })
        );
      }
      children.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows,
        })
      );
    }
  }

  // Portfolio
  if (cfg.visibleSections.portfolio && cv.personal.portfolioUrl?.trim()) {
    children.push(sectionHeading(titles.portfolio, accentHex));
    children.push(
      new Paragraph({
        spacing: { after: 40 },
        children: [
          new ExternalHyperlink({
            link: normalizeUrl(cv.personal.portfolioUrl),
            children: [
              new TextRun({
                text: cv.personal.portfolioUrl,
                style: "Hyperlink",
                size: baseSize,
              }),
            ],
          }),
        ],
      })
    );
  }

  const doc = new Document({
    styles: {
      default: {
        document: {
          run: {
            font,
            size: baseSize,
            color: "111111",
          },
        },
      },
    },
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: 720,
              bottom: 720,
              left: 850,
              right: 850,
            },
          },
        },
        children,
      },
    ],
  });

  return await Packer.toBuffer(doc);
}
