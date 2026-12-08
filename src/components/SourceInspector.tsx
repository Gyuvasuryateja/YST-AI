import { useState } from 'react';
import type { DocumentChunk } from '../types/workspace';
import { AppIcon } from './AppIcon';

interface SourceInspectorProps {
  chunks: DocumentChunk[];
  selectedChunkId: string;
  onSelectChunk: (chunkId: string) => void;
  onOpenPdfContext: (chunk: DocumentChunk) => void;
  onClose: () => void;
}

export function SourceInspector({
  chunks,
  selectedChunkId,
  onSelectChunk,
  onOpenPdfContext,
  onClose,
}: SourceInspectorProps) {
  const [activeTab, setActiveTab] = useState<'chunks' | 'metadata'>('chunks');

  const activeChunk =
    chunks.find((c) => c.id === selectedChunkId) ?? chunks[0] ?? null;

  const renderExcerpt = (chunk: DocumentChunk) => {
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
        <mark className="bg-warning-container text-on-warning-container px-1 rounded-[4px]">
          {match}
        </mark>
        {after}
      </>
    );
  };

  return (
    <aside className="lg:min-h-screen bg-surface-container-low border-t lg:border-t-0 lg:border-l border-outline-variant flex flex-col p-gutter-lg gap-gutter-lg">
      <div className="flex items-center justify-between gap-gutter-sm">
        <div className="flex flex-col">
          <h2 className="font-title text-[16px] leading-[24px] font-semibold text-on-surface">
            Source inspector
          </h2>
          <span className="font-body text-[13px] leading-[18px] text-on-surface-variant">
            Click any citation to verify passage
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close inspector"
          className="inline-flex items-center justify-center w-8 h-8 rounded-[8px] text-on-surface-variant hover:bg-surface-container hover:text-on-surface transition-colors duration-100"
        >
          <AppIcon name="close" className="w-4 h-4" />
        </button>
      </div>

      <div className="flex flex-col gap-gutter-md flex-1">
        <div role="tablist" aria-label="Inspector sections" className="flex items-center gap-gutter-lg border-b border-outline-variant">
          <button
            role="tab"
            type="button"
            aria-selected={activeTab === 'chunks'}
            onClick={() => setActiveTab('chunks')}
            className={`pb-gutter-sm border-b-2 font-label text-[13px] leading-[18px] font-medium transition-colors duration-100 whitespace-nowrap ${
              activeTab === 'chunks'
                ? 'border-primary text-primary'
                : 'border-transparent text-on-surface-variant hover:text-on-surface'
            }`}
          >
            Source chunks ({chunks.length})
          </button>
          <button
            role="tab"
            type="button"
            aria-selected={activeTab === 'metadata'}
            onClick={() => setActiveTab('metadata')}
            className={`pb-gutter-sm border-b-2 font-label text-[13px] leading-[18px] font-medium transition-colors duration-100 whitespace-nowrap ${
              activeTab === 'metadata'
                ? 'border-primary text-primary'
                : 'border-transparent text-on-surface-variant hover:text-on-surface'
            }`}
          >
            Metadata
          </button>
        </div>

        {activeTab === 'chunks' ? (
          chunks.length === 0 ? (
            <div
              role="tabpanel"
              className="bg-surface-container-lowest border border-outline-variant rounded-[8px] p-gutter-lg text-center flex flex-col gap-2"
            >
              <span className="font-title text-[13px] font-semibold text-on-surface">
                No source chunks loaded
              </span>
              <p className="font-body text-[12px] leading-[18px] text-on-surface-variant">
                Run a search query across your indexed collections to inspect retrieved passages and citation scores here.
              </p>
            </div>
          ) : (
            <div role="tabpanel" className="flex flex-col gap-gutter-md">
              {chunks.map((chunk) => {
                const isSelected = activeChunk?.id === chunk.id;
                return (
                  <div
                    key={chunk.id}
                    id={chunk.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => onSelectChunk(chunk.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectChunk(chunk.id);
                      }
                    }}
                    className={`bg-surface-container-lowest rounded-[8px] p-gutter-lg flex flex-col gap-gutter-sm cursor-pointer transition-colors duration-100 border ${
                      isSelected
                        ? 'border-primary'
                        : 'border-outline-variant hover:border-primary'
                    }`}
                  >
                    <header className="flex items-center justify-between gap-gutter-sm">
                      <span
                        className={`px-gutter-sm py-0.5 rounded-[4px] font-mono text-[12px] leading-[16px] font-medium ${
                          isSelected
                            ? 'bg-tertiary text-on-tertiary'
                            : 'bg-tertiary-container text-on-tertiary-container'
                        }`}
                      >
                        {chunk.label}
                      </span>
                      <span
                        className={`font-mono text-[12px] leading-[16px] font-medium tabular-nums ${
                          isSelected ? 'text-primary' : 'text-on-surface-variant'
                        }`}
                      >
                        {chunk.score.toFixed(2)} · p. {chunk.page}
                      </span>
                    </header>
                    <p
                      className={`font-body text-[13px] leading-relaxed ${
                        isSelected ? 'text-on-surface' : 'text-on-surface-variant'
                      }`}
                    >
                      “{renderExcerpt(chunk)}”
                    </p>
                    <footer className="flex items-center justify-between pt-gutter-xs border-t border-outline-variant">
                      <span className="font-mono text-[12px] leading-[16px] font-medium text-on-surface-variant tabular-nums">
                        {chunk.chunkCode}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectChunk(chunk.id);
                          onOpenPdfContext(chunk);
                        }}
                        className="font-label text-[12px] leading-[16px] font-medium text-primary hover:underline"
                      >
                        Open PDF context
                      </button>
                    </footer>
                  </div>
                );
              })}
            </div>
          )
        ) : activeChunk ? (
          <div
            role="tabpanel"
            className="bg-surface-container-lowest border border-outline-variant rounded-[8px] p-gutter-lg flex flex-col gap-gutter-md"
          >
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-[12px] leading-[16px] font-medium text-on-surface-variant">
                Active document
              </span>
              <span className="font-title text-[14px] leading-[20px] font-semibold text-on-surface">
                {activeChunk.documentTitle}
              </span>
            </div>
            <dl className="grid grid-cols-2 gap-gutter-md pt-gutter-sm border-t border-outline-variant">
              <div className="flex flex-col gap-gutter-xs">
                <dt className="font-label text-[12px] leading-[16px] font-medium text-on-surface-variant">
                  OCR confidence
                </dt>
                <dd className="font-mono text-[13px] leading-[18px] text-on-surface tabular-nums">
                  {activeChunk.ocrConfidence}
                </dd>
              </div>
              <div className="flex flex-col gap-gutter-xs">
                <dt className="font-label text-[12px] leading-[16px] font-medium text-on-surface-variant">
                  Embedding model
                </dt>
                <dd className="font-mono text-[13px] leading-[18px] text-on-surface">
                  {activeChunk.embeddingModel}
                </dd>
              </div>
              <div className="flex flex-col gap-gutter-xs">
                <dt className="font-label text-[12px] leading-[16px] font-medium text-on-surface-variant">
                  Chunking
                </dt>
                <dd className="font-mono text-[13px] leading-[18px] text-on-surface">
                  {activeChunk.chunkingRule}
                </dd>
              </div>
              <div className="flex flex-col gap-gutter-xs">
                <dt className="font-label text-[12px] leading-[16px] font-medium text-on-surface-variant">
                  Indexed
                </dt>
                <dd className="font-mono text-[13px] leading-[18px] text-on-surface tabular-nums">
                  {activeChunk.indexedAgo}
                </dd>
              </div>
              <div className="flex flex-col gap-gutter-xs col-span-2 pt-gutter-xs border-t border-outline-variant">
                <dt className="font-label text-[12px] leading-[16px] font-medium text-on-surface-variant">
                  Authorized ACL principal
                </dt>
                <dd className="font-mono text-[13px] leading-[18px] text-primary">
                  {activeChunk.aclGroup}
                </dd>
              </div>
            </dl>
          </div>
        ) : null}
      </div>
    </aside>
  );
}
