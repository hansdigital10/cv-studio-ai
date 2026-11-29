export interface SkillPreset {
  id: string;
  label: string;
  category: string;
  skills: string[];
}

export const SKILL_PRESETS: SkillPreset[] = [
  {
    id: "marketing-comm",
    label: "Marketing & Communication",
    category: "Marketing & Communication",
    skills: [
      "Marketing Communication",
      "Digital Marketing",
      "Marketing Strategy",
      "Advertising & Media Planning",
      "Campaign Coordination",
      "Event & Project Coordination",
      "Vendor Management",
    ],
  },
  {
    id: "creative-tools",
    label: "Creative & Office Tools",
    category: "Creative & Technical",
    skills: [
      "Canva",
      "CapCut",
      "Adobe Photoshop",
      "Microsoft PowerPoint",
      "Microsoft Word",
      "Microsoft Excel",
      "Microsoft Outlook",
    ],
  },
  {
    id: "business-admin",
    label: "Business & Administration",
    category: "Business & Administration",
    skills: [
      "Administrative & Reporting",
      "Cross-functional Coordination",
      "Customer Relationship Management",
      "Document Management",
      "Scheduling & Budgeting",
    ],
  },
  {
    id: "soft-skills",
    label: "Soft Skills (General)",
    category: "Soft Skills",
    skills: [
      "Communication & Public Speaking",
      "Team Collaboration",
      "Critical & Analytical Thinking",
      "Problem Solving",
      "Creativity",
      "Attention to Detail",
    ],
  },
  {
    id: "sales-bd",
    label: "Sales & Business Development",
    category: "Sales & Business Development",
    skills: [
      "Client Prospecting",
      "Lead Generation & Follow-up",
      "Contract Negotiation",
      "Account Management",
      "Sales Pipeline Reporting",
      "Customer Retention",
    ],
  },
  {
    id: "finance-acc",
    label: "Finance & Accounting",
    category: "Finance & Accounting",
    skills: [
      "Financial Reporting",
      "Account Reconciliation",
      "Budgeting & Forecasting",
      "Accounts Payable / Receivable",
      "Tax Compliance",
      "Microsoft Excel (Pivot & VLOOKUP)",
    ],
  },
  {
    id: "it-software",
    label: "IT & Software Engineering",
    category: "Technical Skills",
    skills: [
      "TypeScript / JavaScript",
      "React / Next.js",
      "Node.js & REST APIs",
      "SQL & Database Design",
      "Git & CI/CD",
      "Automated Testing",
    ],
  },
  {
    id: "hr-people",
    label: "Human Resources & L&D",
    category: "Human Resources",
    skills: [
      "End-to-End Recruitment",
      "Onboarding & Training",
      "Employee Relations",
      "HR Administration",
      "Performance Evaluation",
      "Learning Material Development",
    ],
  },
  {
    id: "operations",
    label: "Operations & Event Production",
    category: "Operations & Production",
    skills: [
      "Vendor Sourcing & Negotiation",
      "On-site Supervision",
      "SOP Compliance",
      "Logistics & Procurement",
      "Field Crew Coordination",
      "Budget Monitoring",
    ],
  },
];
