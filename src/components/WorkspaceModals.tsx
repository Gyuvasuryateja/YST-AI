import type { DocumentChunk, TraceHop } from '../types/workspace';
import { AppIcon } from './AppIcon';

interface TraceModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  metrics: string;
  hops: TraceHop[];
}

export function TraceModal({ open, onClose, title, metrics, hops }: TraceModalProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="trace-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-rail/60 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-surface-container-lowest border border-outline-variant rounded-[8px] shadow-lg overflow-hidden flex flex-col max-h-[85vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-center justify-between gap-4 px-gutter-xl py-gutter-lg border-b border-outline-variant bg-surface-container-low">
          <div className="flex items-center gap-gutter-sm">
            <AppIcon name="neurology" className="w-5 h-5 text-primary" />
            <div>
              <h2 id="trace-modal-title" className="font-title text-[16px] font-semibold text-on-surface">
                Retrieval &amp; Synthesis Execution Trace
              </h2>
              <p className="font-mono text-[12px] text-on-surface-variant tabular-nums">
                {title} · {metrics}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close trace dialog"
            className="w-8 h-8 rounded-[6px] flex items-center justify-center text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
          >
            <AppIcon name="close" className="w-4 h-4" />
          </button>
        </header>

        <div className="p-gutter-xl overflow-y-auto flex flex-col gap-gutter-md">
          {hops.map((hop) => (
            <div
              key={hop.step}
              className="border border-outline-variant rounded-[8px] p-gutter-lg bg-surface-container-lowest flex flex-col gap-gutter-sm"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-title text-[14px] font-semibold text-on-surface">
                  Hop {hop.step}: {hop.phase}
                </span>
                <span className="font-mono text-[12px] text-primary tabular-nums">
                  {hop.candidatesIn.toLocaleString()} → {hop.candidatesOut.toLocaleString()} · {hop.durationMs}ms
                </span>
              </div>
              <p className="font-body text-[13px] leading-[18px] text-on-surface-variant">
                {hop.detail}
              </p>
            </div>
          ))}
        </div>

        <footer className="px-gutter-xl py-gutter-md border-t border-outline-variant bg-surface-container-low flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-gutter-lg py-gutter-sm rounded-[8px] bg-primary text-on-primary font-label text-[13px] font-medium hover:bg-primary-container transition-colors"
          >
            Close trace
          </button>
        </footer>
      </div>
    </div>
  );
}

interface PdfContextModalProps {
  chunk: DocumentChunk | null;
  onClose: () => void;
}

export function PdfContextModal({ chunk, onClose }: PdfContextModalProps) {
  if (!chunk) return null;

  const renderHighlightedExcerpt = () => {
    const term = chunk.highlightTerm;
    if (!term) return chunk.excerpt;
    const idx = chunk.excerpt.toLowerCase().indexOf(term.toLowerCase());
    if (idx === -1) return chunk.excerpt;
    const before = chunk.excerpt.slice(0, idx);
    const match = chunk.excerpt.slice(idx, idx + term.length);
    const after = chunk.excerpt.slice(idx + term.length);
    return (
      <>
        {before}
        <mark className="bg-warning-container text-on-warning-container px-1 rounded-[4px] font-medium">
          {match}
        </mark>
        {after}
      </>
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdf-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-rail/60 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-surface-container-lowest border border-outline-variant rounded-[8px] shadow-lg overflow-hidden flex flex-col max-h-[85vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-center justify-between gap-4 px-gutter-xl py-gutter-lg border-b border-outline-variant bg-surface-container-low">
          <div className="flex flex-col gap-0.5 min-w-0">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded-[4px] bg-tertiary text-on-tertiary font-mono text-[12px] font-medium">
                {chunk.label}
              </span>
              <span className="font-mono text-[12px] text-on-surface-variant tabular-nums">
                {chunk.chunkCode} · Page {chunk.page}
              </span>
            </div>
            <h2 id="pdf-modal-title" className="font-title text-[15px] font-semibold text-on-surface truncate">
              {chunk.documentTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close document preview"
            className="w-8 h-8 rounded-[6px] flex items-center justify-center text-on-surface-variant hover:bg-surface-container hover:text-on-surface shrink-0"
          >
            <AppIcon name="close" className="w-4 h-4" />
          </button>
        </header>

        <div className="p-gutter-xl overflow-y-auto bg-surface flex flex-col gap-gutter-lg">
          <div className="bg-surface-container-lowest border border-outline-variant rounded-[8px] p-gutter-xl flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between border-b border-outline-variant pb-gutter-sm">
              <span className="font-mono text-[12px] text-on-surface-variant">
                OCR Extracted Page Layout · Confidence {chunk.ocrConfidence}
              </span>
              <span className="font-mono text-[12px] text-primary tabular-nums">
                ACL: {chunk.aclGroup}
              </span>
            </div>

            <p className="font-body text-[14px] leading-[22px] text-on-surface-variant">
              {chunk.fullContextBefore}
            </p>
            <blockquote className="p-gutter-md rounded-[6px] bg-primary-soft/60 border border-outline-variant font-body text-[14px] leading-[22px] text-on-surface">
              “{renderHighlightedExcerpt()}”
            </blockquote>
            <p className="font-body text-[14px] leading-[22px] text-on-surface-variant">
              {chunk.fullContextAfter}
            </p>
          </div>
        </div>

        <footer className="px-gutter-xl py-gutter-md border-t border-outline-variant bg-surface-container-low flex items-center justify-between">
          <span className="font-mono text-[12px] text-on-surface-variant">
            {chunk.embeddingModel} · {chunk.chunkingRule} · Indexed {chunk.indexedAgo}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-gutter-lg py-gutter-sm rounded-[8px] bg-primary text-on-primary font-label text-[13px] font-medium hover:bg-primary-container transition-colors"
          >
            Done
          </button>
        </footer>
      </div>
    </div>
  );
}
