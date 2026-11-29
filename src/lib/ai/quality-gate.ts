import { CVData, QualityGateCheckItem, QualityGateResult, TemplateConfig } from "@/types/cv";

export function runFinalQualityGate(
  cv: CVData,
  templateConfig: TemplateConfig,
  expectedLanguage: "en" | "id"
): QualityGateResult {
  const checks: QualityGateCheckItem[] = [];

  // 1. Candidate Name
  checks.push({
    id: "candidate_name",
    label: "Candidate Full Name Present",
    passed: Boolean(cv.personal.fullName?.trim()),
    severity: "critical",
    message: cv.personal.fullName?.trim()
      ? `Name verified: ${cv.personal.fullName}`
      : "Candidate full name is missing.",
  });

  // 2. Contact Information
  const hasContact = Boolean(cv.personal.email?.trim() || cv.personal.phone?.trim());
  checks.push({
    id: "contact_info",
    label: "Contact Information Complete",
    passed: hasContact,
    severity: "critical",
    message: hasContact
      ? "Email/phone contact details are present."
      : "Both email and phone are missing.",
  });

  // 3. Work Experience Bullets
  const emptyBulletRoles = cv.workExperience.filter(
    (w) => w.bullets.filter((b) => b.trim().length > 0).length === 0
  );
  checks.push({
    id: "bullet_points",
    label: "Work Experience Bullet Points",
    passed: emptyBulletRoles.length === 0,
    severity: "warning",
    message:
      emptyBulletRoles.length === 0
        ? "All work experience entries have bullet descriptions."
        : `${emptyBulletRoles.length} role(s) have no bullet points.`,
  });

  // 4. Employment Dates & Company Names
  const missingCompany = cv.workExperience.filter(
    (w) => !w.companyName?.trim()
  );
  checks.push({
    id: "company_names",
    label: "Work Experience Company Names",
    passed: missingCompany.length === 0,
    severity: "warning",
    message:
      missingCompany.length === 0
        ? "All roles have a company name."
        : `${missingCompany.length} role(s) are missing a company name. Please verify and complete.`,
  });

  const missingDates = cv.workExperience.filter(
    (w) => !w.startDate?.trim() || !w.endDate?.trim()
  );
  checks.push({
    id: "employment_dates",
    label: "Employment Dates Integrity",
    passed: missingDates.length === 0,
    severity: "warning",
    message:
      missingDates.length === 0
        ? "All roles have start and end dates."
        : `${missingDates.length} role(s) are missing start or end dates.`,
  });

  // 5. Hyperlinks Validation
  const urls = [cv.personal.linkedinUrl, cv.personal.portfolioUrl].filter(
    (u): u is string => Boolean(u && u.trim())
  );
  const invalidUrls = urls.filter(
    (u) => !u.startsWith("http://") && !u.startsWith("https://") && !u.startsWith("www.")
  );
  checks.push({
    id: "hyperlinks",
    label: "Hyperlink Format Check",
    passed: invalidUrls.length === 0,
    severity: "warning",
    message:
      invalidUrls.length === 0
        ? "All profile and portfolio URLs are valid."
        : `Invalid URL format detected: ${invalidUrls.join(", ")}`,
  });

  // 6. Profile Photo Check (when enabled)
  const photoOk = !templateConfig.showPhoto || Boolean(cv.personal.photoUrl?.trim());
  checks.push({
    id: "profile_photo",
    label: "Profile Photo Availability",
    passed: photoOk,
    severity: "warning",
    message: photoOk
      ? templateConfig.showPhoto
        ? "Profile photo is configured."
        : "Profile photo is disabled in template settings."
      : "Profile photo is enabled in template settings but no photo is uploaded (initials placeholder will be shown).",
  });

  // 7. Language Consistency Heuristic
  const sampleText = `${cv.summary} ${cv.workExperience.flatMap((w) => w.bullets).join(" ")}`.toLowerCase();
  const indonesianMarkers = [" dan ", " yang ", " dengan ", " untuk ", " mengelola ", " pada "];
  const idHits = indonesianMarkers.filter((m) => sampleText.includes(m)).length;
  const langOk =
    expectedLanguage === "id"
      ? idHits >= 1 || sampleText.length < 30
      : idHits <= 1;
  checks.push({
    id: "language_consistency",
    label: `CV Language (${expectedLanguage.toUpperCase()})`,
    passed: langOk,
    severity: "warning",
    message: langOk
      ? `Content matches selected CV language (${expectedLanguage === "id" ? "Indonesian" : "English"}).`
      : `Detected mixed language markers for selected language (${expectedLanguage.toUpperCase()}). Review before export.`,
  });

  // 8. Document Readability & No Overflow Risk
  const totalWords = JSON.stringify(cv).split(/\s+/).length;
  checks.push({
    id: "readability_length",
    label: "Document Density & Layout Safety",
    passed: totalWords >= 40 && totalWords <= 2200,
    severity: totalWords < 40 ? "critical" : "warning",
    message: `Estimated content density: ${totalWords} words. Adaptive A4 pagination enabled.`,
  });

  const criticalFailures = checks.filter((c) => !c.passed && c.severity === "critical").length;
  const warnings = checks.filter((c) => !c.passed && c.severity === "warning").length;

  return {
    passed: criticalFailures === 0,
    criticalFailures,
    warnings,
    checks,
    checkedAt: new Date().toISOString(),
  };
}
