"use client";

import { Download, ExternalLink } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { formatBytes } from "@/lib/utils";
import type { PdfWithAuthor } from "@/types/database";

export function PdfViewerModal({
  pdf,
  onClose,
}: {
  pdf: PdfWithAuthor | null;
  onClose: () => void;
}) {
  return (
    <Modal
      open={Boolean(pdf)}
      onClose={onClose}
      title={pdf?.title}
      description={
        pdf
          ? `Shared by ${pdf.author.full_name} • ${formatBytes(pdf.file_size)}`
          : undefined
      }
      maxWidth="4xl"
    >
      {pdf && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-end gap-2">
            <a
              href={pdf.file_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-muted px-3.5 py-1.5 text-xs font-semibold text-text hover:bg-surface-hover transition-colors"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Open in New Tab
            </a>
            <a
              href={`${pdf.file_url}?download=`}
              download={`${pdf.title}.pdf`}
              className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3.5 py-1.5 text-xs font-semibold text-primary-foreground hover:bg-primary-hover transition-colors"
            >
              <Download className="h-3.5 w-3.5" />
              Download PDF
            </a>
          </div>
          <div className="w-full h-[65vh] rounded-xl overflow-hidden border border-border bg-surface-muted">
            <iframe
              src={pdf.file_url}
              title={pdf.title}
              className="w-full h-full border-0"
            />
          </div>
        </div>
      )}
    </Modal>
  );
}
