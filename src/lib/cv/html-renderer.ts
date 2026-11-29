import { CVData, CVSectionKey, DEFAULT_TEMPLATE_CONFIG, TemplateConfig, TemplateSlug } from "@/types/cv";

function esc(str: string | undefined | null): string {
  if (!str) return "";
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function normalizeUrl(url: string | undefined): string {
  if (!url) return "";
  const trimmed = url.trim();
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) return trimmed;
  return `https://${trimmed}`;
}

export function renderCVToHTML(
  cv: CVData,
  templateSlug: TemplateSlug = "reference",
  configInput?: Partial<TemplateConfig>,
  options?: { photoDataUri?: string }
): string {
  const cfg: TemplateConfig = {
    ...DEFAULT_TEMPLATE_CONFIG,
    ...configInput,
    visibleSections: {
      ...DEFAULT_TEMPLATE_CONFIG.visibleSections,
      ...(configInput?.visibleSections || {}),
    },
  };

  const isATS = templateSlug === "ats-single";
  const isModern = templateSlug === "modern-corporate";
  const accent = isATS ? "#000000" : isModern ? (cfg.accentColor || "#1e3a5f") : "#000000";
  const showPhoto = !isATS && cfg.showPhoto && Boolean(options?.photoDataUri || cv.personal.photoUrl);
  const photoSrc = options?.photoDataUri || cv.personal.photoUrl || "";

  const fontMap: Record<string, string> = {
    Calibri: "'Calibri', 'Segoe UI', Arial, sans-serif",
    Inter: "'Inter', 'Segoe UI', Arial, sans-serif",
    Georgia: "'Georgia', 'Times New Roman', serif",
    Arial: "'Arial', 'Helvetica', sans-serif",
  };
  const fontFamily = fontMap[cfg.fontFamily] || fontMap.Calibri;

  const titles = {
    summary: cv.sectionTitles?.summary || "PROFESSIONAL SUMMARY",
    workExperience: cv.sectionTitles?.workExperience || "WORK EXPERIENCE",
    education: cv.sectionTitles?.education || "EDUCATION",
    certifications: cv.sectionTitles?.certifications || "CERTIFICATIONS",
    skills: cv.sectionTitles?.skills || "CORE SKILLS",
    languages: cv.sectionTitles?.languages || "Languages",
    projects: cv.sectionTitles?.projects || "PROJECTS",
    portfolio: cv.sectionTitles?.portfolio || "MY PORTFOLIO",
  };

  const contactParts = [cv.personal.city, cv.personal.phone, cv.personal.email]
    .map((p) => p?.trim())
    .filter(Boolean);

  const renderSection = (key: CVSectionKey): string => {
    if (!cfg.visibleSections[key]) return "";

    switch (key) {
      case "summary": {
        if (!cv.summary?.trim()) return "";
        return `
          <section class="cv-section">
            <h2 class="section-title">${esc(titles.summary)}</h2>
            <p class="summary-text">${esc(cv.summary)}</p>
          </section>
        `;
      }
      case "workExperience": {
        const workList = cv.workExperience ?? [];
        if (workList.length === 0) return "";
        const itemsHtml = workList
          .map((exp) => {
            const roleLabel = exp.employmentType && !exp.jobTitle.toLowerCase().includes(exp.employmentType.toLowerCase())
              ? `${exp.jobTitle} (${exp.employmentType})`
              : exp.jobTitle;
            const bulletsHtml = (exp.bullets ?? [])
              .filter((b) => b.trim())
              .map((b) => `<li>${esc(b)}</li>`)
              .join("");
            const headerTitle = [exp.companyName, roleLabel].filter(Boolean).join(" — ");
            const headerDates = [exp.startDate, exp.endDate].filter(Boolean).join(" – ");
            return `
              <div class="exp-item">
                <div class="exp-header">
                  <div class="exp-title">${esc(headerTitle)}</div>
                  <div class="exp-dates">${esc(headerDates)}</div>
                </div>
                ${bulletsHtml ? `<ul class="cv-list">${bulletsHtml}</ul>` : ""}
              </div>
            `;
          })
          .join("");
        return `
          <section class="cv-section">
            <h2 class="section-title">${esc(titles.workExperience)}</h2>
            ${itemsHtml}
          </section>
        `;
      }
      case "education": {
        const eduList = cv.education ?? [];
        if (eduList.length === 0) return "";
        const eduHtml = eduList
          .map((edu) => {
            const leftTitle = [edu.institution?.toUpperCase(), edu.degree || edu.major]
              .filter(Boolean)
              .join(" - ");
            const dateStr = [edu.startDate, edu.graduationDate].filter(Boolean).join(" – ");
            const projectsHtml = (edu.academicProjects ?? [])
              .map(
                (proj) => `
                  <div class="acad-proj">
                    <div class="acad-proj-title">${esc(proj.title)}</div>
                    <ul class="cv-list">
                      ${(proj.bullets ?? []).map((b) => `<li>${esc(b)}</li>`).join("")}
                    </ul>
                  </div>
                `
              )
              .join("");
            return `
              <div class="edu-item">
                <div class="exp-header">
                  <div class="exp-title">${esc(leftTitle)}</div>
                  <div class="exp-dates">${esc(dateStr)}</div>
                </div>
                ${edu.gpa ? `<div class="edu-gpa">GPA: ${esc(edu.gpa)}</div>` : ""}
                ${projectsHtml}
              </div>
            `;
          })
          .join("");
        return `
          <section class="cv-section">
            <h2 class="section-title">${esc(titles.education)}</h2>
            ${eduHtml}
          </section>
        `;
      }
      case "certifications": {
        const certList = cv.certifications ?? [];
        if (certList.length === 0) return "";
        const certHtml = certList
          .map((c) => {
            const label = [c.name, c.issuingOrganization].filter(Boolean).join(" — ");
            return `<li>${esc(label)}${c.issueDate ? ` (${esc(c.issueDate)})` : ""}</li>`;
          })
          .join("");
        return `
          <section class="cv-section">
            <h2 class="section-title">${esc(titles.certifications)}</h2>
            <ul class="cv-list">${certHtml}</ul>
          </section>
        `;
      }
      case "skills": {
        const skillCats = cv.skillCategories ?? [];
        const langList = cv.languages ?? [];
        const hasSkills = skillCats.length > 0;
        const hasLangs = langList.length > 0;
        if (!hasSkills && !hasLangs) return "";

        const categories = [...skillCats];
        if (hasLangs) {
          categories.push({
            category: titles.languages,
            items: langList.map((l) => `${l.name} — ${l.proficiency}`),
          });
        }

        if (isATS) {
          const atsList = categories
            .map(
              (cat) =>
                `<p class="ats-skill-row"><strong>${esc(cat.category)}:</strong> ${(cat.items ?? []).map(esc).join(", ")}</p>`
            )
            .join("");
          return `
            <section class="cv-section">
              <h2 class="section-title">${esc(titles.skills)}</h2>
              ${atsList}
            </section>
          `;
        }

        const gridCols = categories
          .map(
            (cat) => `
              <div class="skill-col">
                <div class="skill-cat-title">${esc(cat.category)}</div>
                <ul class="cv-list">
                  ${(cat.items ?? []).map((item) => `<li>${esc(item)}</li>`).join("")}
                </ul>
              </div>
            `
          )
          .join("");

        return `
          <section class="cv-section">
            <h2 class="section-title">${esc(titles.skills)}</h2>
            <div class="skills-grid">${gridCols}</div>
          </section>
        `;
      }
      case "projects": {
        const projList = cv.projects ?? [];
        if (projList.length === 0) return "";
        const projHtml = projList
          .map(
            (p) => `
              <div class="exp-item">
                <div class="exp-header">
                  <div class="exp-title">${esc(p.name)}${p.role ? ` — ${esc(p.role)}` : ""}</div>
                </div>
                ${p.description ? `<p class="summary-text">${esc(p.description)}</p>` : ""}
                ${p.achievements ? `<p class="summary-text">${esc(p.achievements)}</p>` : ""}
              </div>
            `
          )
          .join("");
        return `
          <section class="cv-section">
            <h2 class="section-title">${esc(titles.projects)}</h2>
            ${projHtml}
          </section>
        `;
      }
      case "portfolio": {
        if (!cv.personal.portfolioUrl?.trim()) return "";
        const url = cv.personal.portfolioUrl.trim();
        return `
          <section class="cv-section">
            <h2 class="section-title">${esc(titles.portfolio)}</h2>
            <p class="portfolio-link"><a href="${esc(normalizeUrl(url))}" target="_blank" rel="noopener noreferrer">${esc(url)}</a></p>
          </section>
        `;
      }
      default:
        return "";
    }
  };

  const sectionsHtml = cfg.sectionOrder.map(renderSection).join("\n");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>${esc(cv.personal.fullName)} - CV</title>
  <style>
    @page {
      size: A4;
      margin: ${cfg.marginMm}mm ${cfg.marginMm}mm;
    }
    * {
      box-sizing: border-box;
    }
    body {
      margin: 0;
      padding: 0;
      font-family: ${fontFamily};
      font-size: ${cfg.fontSizePt}pt;
      line-height: 1.38;
      color: #111111;
      background: #ffffff;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .cv-page {
      width: 100%;
      max-width: 210mm;
      margin: 0 auto;
      background: #ffffff;
    }
    .cv-header {
      display: flex;
      align-items: center;
      gap: 18px;
      padding-bottom: 12px;
      border-bottom: 2px solid ${accent};
      margin-bottom: ${cfg.sectionSpacingPx}px;
    }
    .cv-photo {
      width: 84px;
      height: 84px;
      border-radius: 50%;
      object-fit: cover;
      flex-shrink: 0;
      border: 1px solid #d1d5db;
    }
    .cv-header-text {
      flex: 1;
      min-width: 0;
    }
    .cv-name {
      margin: 0 0 3px 0;
      font-size: 21pt;
      font-weight: 800;
      letter-spacing: 0.02em;
      text-transform: uppercase;
      color: ${accent};
      line-height: 1.1;
    }
    .cv-headline {
      margin: 0 0 5px 0;
      font-size: ${cfg.fontSizePt}pt;
      font-weight: 700;
      color: #1f2937;
    }
    .cv-contact {
      font-size: ${Math.max(8.5, cfg.fontSizePt - 0.5)}pt;
      color: #111111;
      margin-bottom: 2px;
    }
    .cv-linkedin a {
      font-size: ${Math.max(8.5, cfg.fontSizePt - 0.5)}pt;
      color: #111111;
      text-decoration: underline;
    }
    .cv-section {
      margin-bottom: ${cfg.sectionSpacingPx}px;
    }
    .section-title {
      margin: 0 0 8px 0;
      padding-bottom: 3px;
      font-size: ${cfg.fontSizePt + 1}pt;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.03em;
      color: ${accent};
      border-bottom: 1px solid ${accent};
      page-break-after: avoid;
      break-after: avoid;
    }
    .summary-text {
      margin: 0;
      text-align: justify;
    }
    .exp-item, .edu-item {
      margin-bottom: 10px;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .exp-header {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 12px;
      margin-bottom: 3px;
    }
    .exp-title {
      font-weight: 700;
      color: #111111;
    }
    .exp-dates {
      font-weight: 700;
      white-space: nowrap;
      color: #111111;
      flex-shrink: 0;
    }
    .cv-list {
      margin: 3px 0 0 0;
      padding-left: 18px;
    }
    .cv-list li {
      margin-bottom: 2px;
    }
    .edu-gpa {
      font-size: ${Math.max(8.5, cfg.fontSizePt - 0.5)}pt;
      color: #374151;
      margin-bottom: 3px;
    }
    .acad-proj {
      margin-top: 4px;
    }
    .acad-proj-title {
      font-weight: 600;
    }
    .skills-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 10px 16px;
    }
    .skill-col {
      break-inside: avoid;
    }
    .skill-cat-title {
      font-weight: 700;
      margin-bottom: 3px;
      color: #111111;
    }
    .ats-skill-row {
      margin: 0 0 4px 0;
    }
    .portfolio-link a {
      color: #111111;
      text-decoration: underline;
      word-break: break-all;
    }
  </style>
</head>
<body>
  <div class="cv-page">
    <header class="cv-header">
      ${showPhoto ? `<img class="cv-photo" src="${esc(photoSrc)}" alt="Profile Photo" />` : ""}
      <div class="cv-header-text">
        <h1 class="cv-name">${esc(cv.personal.fullName)}</h1>
        ${cv.personal.headline ? `<p class="cv-headline">${esc(cv.personal.headline)}</p>` : ""}
        ${contactParts.length > 0 ? `<div class="cv-contact">${contactParts.map(esc).join(" | ")}</div>` : ""}
        ${
          cv.personal.linkedinUrl
            ? `<div class="cv-linkedin"><a href="${esc(normalizeUrl(cv.personal.linkedinUrl))}" target="_blank" rel="noopener noreferrer">${esc(cv.personal.linkedinUrl)}</a></div>`
            : ""
        }
      </div>
    </header>
    ${sectionsHtml}
  </div>
</body>
</html>`;
}
