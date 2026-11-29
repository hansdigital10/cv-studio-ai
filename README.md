# CV Studio AI

Internal AI-Powered Professional CV Production System built with Next.js (App Router), TypeScript, Tailwind CSS, Prisma (SQLite), Puppeteer-Core (A4 PDF export), and `docx` (editable Word export).

## Features

- **Admin Production Dashboard**: Order statistics, AI engine status, recent orders, and latest generated CVs.
- **Customer Database & Smart Input**: Manual structured form + PDF/DOCX upload with AI extraction and validation warnings (missing fields, duplicates, date checks).
- **AI CV Generator & Live A4 Studio**: Generates tailored CVs in English or Indonesian with live A4 preview, section editing, and layout customization.
- **Human-Like Professional Writing Engine**: 6 writing styles (`Natural Professional`, `Corporate Professional`, `Achievement-Oriented`, `Executive Professional`, `Entry-Level Professional`, `Technical Professional`), Natural Language Quality Checker, and Factual Accuracy Verification.
- **CV Template Engine**:
  - `reference`: Clean B&W layout with circular left header photo, bold uppercase section headings, horizontal dividers, and right-aligned dates.
  - `ats-single`: Single-column ATS-optimized layout.
  - `modern-corporate`: Corporate accent layout.
- **ATS Score Checker**: Transparent 10-category scoring with explainable breakdowns.
- **Job Description Matcher**: Keyword and skill gap analysis without fabricating unsupported skills.
- **Experience Optimizer**: Before/after rewriting, translation (ID ↔ EN), and quality checks.
- **PDF & DOCX Export + Final Quality Gate**: Browser-exact A4 PDF export and genuine editable `.docx` export with version history.

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy environment variables:
   ```bash
   cp .env.example .env
   ```
3. Initialize database:
   ```bash
   npx prisma db push
   ```
4. Run development server:
   ```bash
   npm run dev
   ```
5. Open `http://localhost:3000` and configure your Gemini or OpenAI API key in **Settings** (or use the built-in Demo/Deterministic mode).
