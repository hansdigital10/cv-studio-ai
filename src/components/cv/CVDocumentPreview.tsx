"use client";

import React from "react";
import { CVData, TemplateConfig, TemplateSlug } from "@/types/cv";
import { renderCVToHTML } from "@/lib/cv/html-renderer";

interface CVDocumentPreviewProps {
  cvData: CVData;
  templateSlug: TemplateSlug;
  templateConfig?: Partial<TemplateConfig>;
}

export function CVDocumentPreview({
  cvData,
  templateSlug,
  templateConfig,
}: CVDocumentPreviewProps) {
  const html = React.useMemo(
    () => renderCVToHTML(cvData, templateSlug, templateConfig),
    [cvData, templateSlug, templateConfig]
  );

  return (
    <div className="w-full flex justify-center bg-slate-200/70 p-4 md:p-6 rounded-lg border border-slate-200 overflow-auto">
      <div className="bg-white shadow-lg w-[210mm] min-h-[297mm] origin-top">
        <iframe
          title="CV Live Preview"
          srcDoc={html}
          className="w-full h-[1120px] border-0 bg-white"
        />
      </div>
    </div>
  );
}
