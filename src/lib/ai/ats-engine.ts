import { ATSAnalysisResult, ATSCategoryScore, CVData } from "@/types/cv";

export function analyzeCVForATS(
  cv: CVData,
  options?: {
    templateSlug?: string;
    jobDescriptionText?: string;
    pdfExtractedTextOk?: boolean;
  }
): ATSAnalysisResult {
  const categories: ATSCategoryScore[] = [];
  const detectedIssues: string[] = [];
  const missingInformation: string[] = [];
  const recommendations: string[] = [];
  const suggestedCorrections: string[] = [];

  // 1. Document Readability (10 pts)
  const summaryWords = (cv.summary || "").trim().split(/\s+/).filter(Boolean).length;
  let readabilityScore = 10;
  if (summaryWords < 15) {
    readabilityScore = 5;
    detectedIssues.push("Professional summary is too brief or missing.");
    recommendations.push("Write a concise 3-5 line professional summary highlighting real background and target role.");
  } else if (summaryWords > 130) {
    readabilityScore = 7;
    detectedIssues.push("Professional summary is overly long (>130 words).");
    recommendations.push("Tighten the summary to 50-95 words for faster recruiter scanning.");
  }
  categories.push({
    name: "Document Readability",
    score: readabilityScore,
    maxScore: 10,
    status: readabilityScore >= 8 ? "pass" : "warning",
    details: `Summary length: ${summaryWords} words. Clear hierarchy and scannable bullet structure.`,
  });

  // 2. Text Extraction Quality (10 pts)
  const extractionOk = options?.pdfExtractedTextOk !== false;
  categories.push({
    name: "Text Extraction Quality",
    score: extractionOk ? 10 : 4,
    maxScore: 10,
    status: extractionOk ? "pass" : "fail",
    details: extractionOk
      ? "HTML-to-PDF and DOCX rendering preserves selectable, machine-readable text."
      : "PDF text extraction returned minimal text.",
  });

  // 3. Section Heading Structure (10 pts)
  const hasSummary = Boolean(cv.summary?.trim());
  const hasWork = cv.workExperience.length > 0;
  const hasEdu = cv.education.length > 0;
  const hasSkills = cv.skillCategories.some((c) => c.items.length > 0);
  const sectionsPresent = [hasSummary, hasWork, hasEdu, hasSkills].filter(Boolean).length;
  const headingScore = Math.round((sectionsPresent / 4) * 10);
  if (!hasSummary) missingInformation.push("Professional Summary");
  if (!hasWork) missingInformation.push("Work Experience");
  if (!hasEdu) missingInformation.push("Education");
  if (!hasSkills) missingInformation.push("Core Skills");
  categories.push({
    name: "Section Heading Structure",
    score: headingScore,
    maxScore: 10,
    status: headingScore >= 8 ? "pass" : headingScore >= 5 ? "warning" : "fail",
    details: `${sectionsPresent}/4 core ATS sections (Summary, Work Experience, Education, Skills) present.`,
  });

  // 4. Contact Information Completeness (10 pts)
  let contactScore = 0;
  if (cv.personal.fullName?.trim()) contactScore += 3;
  else missingInformation.push("Candidate Full Name");
  if (cv.personal.email?.trim()) contactScore += 3;
  else missingInformation.push("Email Address");
  if (cv.personal.phone?.trim()) contactScore += 2;
  else missingInformation.push("Phone / WhatsApp Number");
  if (cv.personal.city?.trim()) contactScore += 1;
  if (cv.personal.linkedinUrl?.trim()) contactScore += 1;
  else recommendations.push("Add LinkedIn profile URL if available.");
  categories.push({
    name: "Contact Information Completeness",
    score: contactScore,
    maxScore: 10,
    status: contactScore >= 8 ? "pass" : contactScore >= 5 ? "warning" : "fail",
    details: "Checks full name, email, phone, city, and LinkedIn URL.",
  });

  // 5. Employment History Completeness (15 pts)
  let empScore = 0;
  if (cv.workExperience.length > 0) {
    empScore += 5;
    const allHaveDates = cv.workExperience.every((w) => w.startDate?.trim() && w.endDate?.trim());
    const allHaveBullets = cv.workExperience.every((w) => w.bullets.filter((b) => b.trim()).length >= 2);
    if (allHaveDates) empScore += 5;
    else {
      detectedIssues.push("One or more work experiences are missing start or end dates.");
      suggestedCorrections.push("Ensure every role has clear Month Year – Month Year (or Present) dates.");
    }
    if (allHaveBullets) empScore += 5;
    else {
      empScore += 2;
      recommendations.push("Include at least 2-4 concrete responsibility/deliverable bullets per role.");
    }
  } else {
    detectedIssues.push("No work experience entries found.");
  }
  categories.push({
    name: "Employment History Completeness",
    score: empScore,
    maxScore: 15,
    status: empScore >= 12 ? "pass" : empScore >= 8 ? "warning" : "fail",
    details: `${cv.workExperience.length} role(s) listed with dates and bullet points.`,
  });

  // 6. Education Information (10 pts)
  let eduScore = 0;
  if (cv.education.length > 0) {
    eduScore = 7;
    if (cv.education.every((e) => e.institution?.trim() && (e.degree?.trim() || e.major?.trim()))) {
      eduScore = 10;
    } else {
      recommendations.push("Include degree/major and graduation dates for all education entries.");
    }
  } else {
    detectedIssues.push("Education section is empty.");
  }
  categories.push({
    name: "Education Information",
    score: eduScore,
    maxScore: 10,
    status: eduScore >= 8 ? "pass" : eduScore >= 5 ? "warning" : "fail",
    details: `${cv.education.length} education entry/entries found.`,
  });

  // 7. Skills Organization (10 pts)
  const totalSkills = cv.skillCategories.reduce((acc, c) => acc + c.items.length, 0);
  const skillsScore = totalSkills >= 8 ? 10 : totalSkills >= 4 ? 7 : totalSkills > 0 ? 4 : 0;
  if (totalSkills < 6) {
    recommendations.push("Group at least 6-12 verified skills into clear categories (e.g., Technical, Soft Skills, Domain Skills).");
  }
  categories.push({
    name: "Skills Organization",
    score: skillsScore,
    maxScore: 10,
    status: skillsScore >= 8 ? "pass" : skillsScore >= 5 ? "warning" : "fail",
    details: `${totalSkills} skills organized across ${cv.skillCategories.length} category/categories.`,
  });

  // 8. Keyword Relevance (15 pts)
  let keywordScore = 12;
  if (options?.jobDescriptionText && options.jobDescriptionText.trim().length > 20) {
    const jdWords = Array.from(
      new Set(
        options.jobDescriptionText
          .toLowerCase()
          .replace(/[^a-z0-9\s]/g, " ")
          .split(/\s+/)
          .filter((w) => w.length > 4)
      )
    ).slice(0, 40);
    const cvText = JSON.stringify(cv).toLowerCase();
    const matched = jdWords.filter((w) => cvText.includes(w));
    const ratio = jdWords.length > 0 ? matched.length / jdWords.length : 0.7;
    keywordScore = Math.min(15, Math.max(4, Math.round(ratio * 15)));
    if (ratio < 0.45) {
      recommendations.push("Review the Job Description Matcher to incorporate relevant, truthful keywords from the target role.");
    }
  } else {
    const hasHeadline = Boolean(cv.personal.headline?.trim());
    keywordScore = hasHeadline && totalSkills >= 6 ? 13 : 10;
  }
  categories.push({
    name: "Keyword Relevance",
    score: keywordScore,
    maxScore: 15,
    status: keywordScore >= 11 ? "pass" : keywordScore >= 7 ? "warning" : "fail",
    details: options?.jobDescriptionText
      ? "Measured against target job description terminology."
      : "Measured against target headline and categorized skills.",
  });

  // 9. Formatting Compatibility (5 pts)
  const isAtsTemplate = options?.templateSlug === "ats-single";
  const formatScore = 5;
  categories.push({
    name: "Formatting Compatibility",
    score: formatScore,
    maxScore: 5,
    status: "pass",
    details: isAtsTemplate
      ? "ATS Single Column template uses pure linear reading order."
      : "Clean semantic HTML structure without nested tables or text-in-image.",
  });

  // 10. Grammar & Spelling Hygiene (5 pts)
  const allBullets = cv.workExperience.flatMap((w) => w.bullets);
  const uncapitalized = allBullets.filter((b) => b.trim() && /^[a-z]/.test(b.trim())).length;
  const grammarScore = uncapitalized === 0 ? 5 : 3;
  if (uncapitalized > 0) {
    suggestedCorrections.push(`${uncapitalized} bullet point(s) start with a lowercase letter. Capitalize each bullet.`);
  }
  categories.push({
    name: "Grammar & Formatting Hygiene",
    score: grammarScore,
    maxScore: 5,
    status: grammarScore >= 4 ? "pass" : "warning",
    details: uncapitalized === 0 ? "Consistent bullet capitalization." : `${uncapitalized} bullet(s) need capitalization.`,
  });

  const overallScore = categories.reduce((acc, c) => acc + c.score, 0);

  return {
    overallScore,
    categories,
    detectedIssues,
    missingInformation,
    recommendations,
    suggestedCorrections,
    explanation:
      "This transparent score (0–100) sums 10 deterministic checks across readability, text extraction, section structure, contact details, work history, education, skills, keyword relevance, formatting, and grammar hygiene. Note: A high ATS score improves machine readability but does not guarantee an interview or job offer.",
  };
}
