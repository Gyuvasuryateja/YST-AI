import { useState, type FormEvent } from 'react';
import type {
  ClauseStatus,
  CollectionInfo,
  DocumentChunk,
  RagWorkspaceResult,
  RetrievalMode,
} from '../types/workspace';
import { AppIcon } from './AppIcon';
import { SourceInspector } from './SourceInspector';
import { PdfContextModal, TraceModal } from './WorkspaceModals';

interface WorkspaceViewProps {
  result: RagWorkspaceResult | null;
  savedBriefs: RagWorkspaceResult[];
  onSelectSavedBrief: (brief: RagWorkspaceResult) => void;
  onDeleteSavedBrief: (briefId: string) => Promise<void>;
  queryInput: string;
  onQueryInputChange: (val: string) => void;
  collections: CollectionInfo[];
  totalChunksCount: number;
  totalDocsCount: number;
  activeScopeIds: string[];
  onRemoveScope: (id: string) => void;
  onAddScope: (id: string) => void;
  retrievalMode: RetrievalMode;
  onCycleRetrievalMode: () => void;
  isLoading: boolean;
  errorMessage: string | null;
  onRunQuery: (queryText: string, deepAudit?: boolean) => void;
  onNavigateToCollections: () => void;
  inspectorOpen: boolean;
  onToggleInspector: (open: boolean) => void;
  selectedChunkId: string;
  onSelectChunk: (chunkId: string) => void;
}

const RETRIEVAL_LABELS: Record<RetrievalMode, string> = {
  hybrid: 'Hybrid Gemini + BM25 (RRF)',
  dense: 'Dense Gemini vector',
  lexical: 'BM25 lexical match',
};

export function WorkspaceView({
  result,
  savedBriefs,
  onSelectSavedBrief,
  onDeleteSavedBrief,
  queryInput,
  onQueryInputChange,
  collections,
  totalChunksCount,
  totalDocsCount,
  activeScopeIds,
  onRemoveScope,
  onAddScope,
  retrievalMode,
  onCycleRetrievalMode,
  isLoading,
  errorMessage,
  onRunQuery,
  onNavigateToCollections,
  inspectorOpen,
  onToggleInspector,
  selectedChunkId,
  onSelectChunk,
}: WorkspaceViewProps) {
  const [traceOpen, setTraceOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [pdfChunk, setPdfChunk] = useState<DocumentChunk | null>(null);
  const [exportToast, setExportToast] = useState<string | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!queryInput.trim() || isLoading) return;
    onRunQuery(queryInput, false);
  };

  const handleCitationClick = (chunkId: string) => {
    onSelectChunk(chunkId);
    if (!inspectorOpen) {
      onToggleInspector(true);
    }
    const el = document.getElementById(chunkId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  };

  const handleExportBrief = () => {
    if (!result) return;
    const bodyLines = result.paragraphs
      .map((p) =>
        p.segments
          .map((s) => (s.type === 'citation' ? s.label : s.content))
          .join(''),
      )
      .join('\n\n');

    const tableLines = [
      '| Agreement | Current term | Status | Source |',
      '| --- | --- | --- | --- |',
      ...result.clauses.map(
        (c) => `| ${c.agreement} | ${c.currentTerm} | ${c.status} | ${c.sourceCode} |`,
      ),
    ].join('\n');

    const markdown = `# ${result.auditTitle}\n\n**Query:** ${result.query}\n**Verification:** ${result.groundedBadge} (${result.scopedDocCount.toLocaleString()} documents)\n\n## ${result.briefHeadline}\n\n${bodyLines}\n\n### Extracted Clause Comparison\n\n${tableLines}\n`;

    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'yst-ai-compliance-brief.md';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setExportToast('Exported brief as yst-ai-compliance-brief.md');
    window.setTimeout(() => setExportToast(null), 3200);
  };

  const statusBadgeClass = (status: ClauseStatus) => {
    if (status === 'Conflict') {
      return 'bg-error-container text-on-error-container';
    }
    if (status === 'Review') {
      return 'bg-warning-container text-on-warning-container';
    }
    return 'bg-success-container text-on-success-container';
  };

  const inactiveCollections = collections.filter(
    (c) => !activeScopeIds.includes(c.id),
  );

  const scopedDocTotal = collections
    .filter((c) => activeScopeIds.includes(c.id))
    .reduce((sum, c) => sum + c.docCount, 0);

  return (
    <div
      className={`min-w-0 grid grid-cols-1 ${
        inspectorOpen ? 'xl:grid-cols-[minmax(0,1fr)_348px]' : 'xl:grid-cols-1'
      }`}
    >
      {/* Central Semantic Search & RAG Synthesis Workspace */}
      <main className="min-w-0 flex flex-col bg-surface">
        {/* Top Context Header */}
        <header className="flex flex-wrap items-center justify-between gap-gutter-md px-gutter-xl py-gutter-lg border-b border-outline-variant bg-surface-container-lowest">
          <div className="flex flex-col gap-gutter-xs">
            <div className="flex flex-wrap items-center gap-gutter-sm">
              <h1 className="font-headline text-[20px] leading-[28px] tracking-[-0.2px] font-semibold text-on-surface">
                {result ? result.auditTitle : 'Semantic Search & RAG Workspace'}
              </h1>
              {result && (
                <span className="inline-flex items-center px-gutter-sm py-gutter-xs rounded-[4px] bg-success-container text-on-success-container font-label text-[12px] leading-[16px] font-medium">
                  {result.groundedBadge}
                </span>
              )}
            </div>
            <p className="font-body text-[13px] leading-[18px] text-on-surface-variant tabular-nums">
              {totalDocsCount.toLocaleString()} indexed document(s) · {totalChunksCount.toLocaleString()} vector chunk(s) ·{' '}
              {result ? result.retrievalLabel : RETRIEVAL_LABELS[retrievalMode]}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-gutter-sm">
            {savedBriefs.length > 0 && (
              <button
                type="button"
                onClick={() => setHistoryOpen((prev) => !prev)}
                className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded-[8px] bg-surface-container-lowest text-on-surface border border-outline-variant font-label text-[13px] leading-[18px] font-medium hover:bg-surface-container-low transition-colors duration-100 whitespace-nowrap"
              >
                <span>History ({savedBriefs.length})</span>
              </button>
            )}

            {!inspectorOpen && (
              <button
                type="button"
                onClick={() => onToggleInspector(true)}
                className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-sm rounded-[8px] bg-surface-container-lowest text-on-surface border border-outline-variant font-label text-[13px] leading-[18px] font-medium hover:bg-surface-container-low transition-colors duration-100 whitespace-nowrap"
              >
                Inspect sources ({result?.chunks.length ?? 0})
              </button>
            )}

            {result && (
              <button
                type="button"
                onClick={handleExportBrief}
                className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded-[8px] bg-surface-container-lowest text-on-surface border border-outline-variant font-label text-[13px] leading-[18px] font-medium hover:bg-surface-container-low transition-colors duration-100 whitespace-nowrap"
              >
                <span>Export brief</span>
              </button>
            )}

            <button
              type="button"
              disabled={isLoading || !queryInput.trim() || totalChunksCount === 0}
              onClick={() => onRunQuery(queryInput, true)}
              className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded-[8px] bg-primary text-on-primary font-label text-[13px] leading-[18px] font-medium hover:bg-primary-container disabled:opacity-50 transition-colors duration-100 whitespace-nowrap"
            >
              <AppIcon name="auto_awesome" className="w-4 h-4" />
              <span>{isLoading ? 'Auditing...' : 'Run deep audit'}</span>
            </button>
          </div>
        </header>

        {/* Main Reading & Query Column */}
        <div className="flex-1 px-gutter-xl py-gutter-xl flex flex-col gap-gutter-lg max-w-4xl w-full mx-auto">
          {exportToast && (
            <div
              role="status"
              className="bg-success-container text-on-success-container border border-outline-variant rounded-[8px] px-gutter-lg py-gutter-sm flex items-center justify-between text-[13px] font-medium"
            >
              <span>{exportToast}</span>
              <button
                type="button"
                onClick={() => setExportToast(null)}
                aria-label="Dismiss notification"
              >
                <AppIcon name="close" className="w-4 h-4" />
              </button>
            </div>
          )}

          {historyOpen && savedBriefs.length > 0 && (
            <section
              aria-label="Saved research briefs"
              className="bg-surface-container-lowest border border-outline-variant rounded-[8px] p-gutter-lg flex flex-col gap-gutter-sm"
            >
              <div className="flex items-center justify-between border-b border-outline-variant pb-gutter-xs">
                <span className="font-title text-[13px] font-semibold text-on-surface">
                  Saved research briefs (Firestore)
                </span>
                <button
                  type="button"
                  onClick={() => setHistoryOpen(false)}
                  className="font-label text-[12px] text-on-surface-variant hover:text-on-surface"
                >
                  Close
                </button>
              </div>
              <ul className="divide-y divide-outline-variant">
                {savedBriefs.map((brief) => (
                  <li
                    key={brief.id ?? brief.query}
                    className="py-2 flex items-center justify-between gap-3"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onSelectSavedBrief(brief);
                        setHistoryOpen(false);
                      }}
                      className="text-left min-w-0 flex-1 hover:text-primary"
                    >
                      <div className="font-title text-[13px] font-semibold text-on-surface truncate">
                        {brief.auditTitle}
                      </div>
                      <div className="font-body text-[12px] text-on-surface-variant truncate">
                        {brief.query}
                      </div>
                    </button>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-mono text-[11px] text-on-surface-variant tabular-nums">
                        {brief.createdAtLabel}
                      </span>
                      {brief.id && (
                        <button
                          type="button"
                          onClick={() => void onDeleteSavedBrief(brief.id!)}
                          className="font-label text-[11px] text-error hover:underline"
                        >
                          Delete
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Semantic Search & Active Scope */}
          <section aria-label="Semantic search query" className="flex flex-col gap-gutter-md">
            <form
              role="search"
              onSubmit={handleSubmit}
              className="flex items-center gap-gutter-sm bg-surface-container-lowest border border-outline-variant rounded-[8px] px-gutter-md py-gutter-sm focus-within:border-primary transition-colors"
            >
              <AppIcon name="search" className="w-4 h-4 text-primary shrink-0" />
              <input
                id="search-input-01"
                type="search"
                aria-label="Semantic search across indexed collections"
                value={queryInput}
                onChange={(e) => onQueryInputChange(e.target.value)}
                placeholder="Ask a question across your indexed documents..."
                className="w-full border-0 bg-transparent p-0 font-body text-[14px] leading-[20px] text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-0"
              />
              <button
                type="submit"
                disabled={isLoading || !queryInput.trim() || totalChunksCount === 0}
                aria-label="Run semantic search"
                className="inline-flex items-center justify-center px-gutter-md py-gutter-xs rounded-[4px] bg-primary text-on-primary font-label text-[12px] leading-[16px] font-medium hover:bg-primary-container disabled:opacity-50 transition-colors duration-100 shrink-0"
              >
                <AppIcon name="arrow_forward" className="w-4 h-4" />
              </button>
            </form>

            {/* Scope & Retrieval Mode Chips */}
            <div className="flex flex-wrap items-center gap-gutter-sm">
              {collections
                .filter((c) => activeScopeIds.includes(c.id))
                .map((col) => (
                  <span
                    key={col.id}
                    className="inline-flex items-center gap-gutter-xs px-gutter-sm py-gutter-xs rounded-[4px] bg-primary-soft text-on-primary-soft border border-outline-variant font-label text-[12px] leading-[16px] font-medium"
                  >
                    <span>{col.name}</span>
                    <button
                      type="button"
                      onClick={() => onRemoveScope(col.id)}
                      aria-label={`Remove ${col.name}`}
                      className="inline-flex items-center justify-center rounded-[4px] hover:bg-surface-container p-0.5"
                    >
                      <AppIcon name="close" className="w-3 h-3" />
                    </button>
                  </span>
                ))}

              {inactiveCollections.length > 0 && (
                <select
                  aria-label="Add collection to search scope"
                  value=""
                  onChange={(e) => {
                    if (e.target.value) onAddScope(e.target.value);
                  }}
                  className="px-gutter-sm py-gutter-xs rounded-[4px] bg-surface-container-lowest border border-outline-variant text-on-surface-variant font-label text-[12px] leading-[16px] font-medium focus:outline-none focus:border-primary"
                >
                  <option value="">+ Add scope</option>
                  {inactiveCollections.map((col) => (
                    <option key={col.id} value={col.id}>
                      {col.name}
                    </option>
                  ))}
                </select>
              )}

              <button
                type="button"
                onClick={onCycleRetrievalMode}
                title="Click to switch retrieval strategy"
                className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-[4px] bg-surface-container-lowest border border-outline-variant text-on-surface font-label text-[12px] leading-[16px] font-medium hover:bg-surface-container-low transition-colors duration-100"
              >
                <AppIcon name="hub" className="w-3.5 h-3.5 text-primary" />
                <span>{RETRIEVAL_LABELS[retrievalMode]}</span>
              </button>
            </div>
          </section>

          {/* AI Research Agent Execution Summary */}
          {(isLoading || result) && (
            <section
              aria-label="AI research agent trace"
              className="bg-surface-container-low border border-outline-variant rounded-[8px] px-gutter-lg py-gutter-md flex flex-wrap items-center justify-between gap-gutter-md"
            >
              <div className="flex items-center gap-gutter-md">
                <AppIcon name="neurology" className="w-5 h-5 text-primary shrink-0" />
                <div className="flex flex-col gap-gutter-xs">
                  <span className="font-title text-[13px] leading-[18px] font-semibold text-on-surface">
                    {isLoading
                      ? 'Compliance Cross-Check Agent · Executing multi-hop vector retrieval...'
                      : result?.agentSummaryTitle}
                  </span>
                  <span className="font-mono text-[12px] leading-[16px] font-medium text-on-surface-variant tabular-nums">
                    {isLoading
                      ? 'Computing Gemini embeddings, RRF fusion & verifying citations'
                      : result?.agentSummaryMetrics}
                  </span>
                </div>
              </div>
              {result && (
                <button
                  type="button"
                  onClick={() => setTraceOpen(true)}
                  className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-gutter-xs rounded-[8px] text-primary font-label text-[12px] leading-[16px] font-medium hover:bg-primary-soft transition-colors duration-100 whitespace-nowrap"
                >
                  <span>View full trace</span>
                </button>
              )}
            </section>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="bg-error-container text-on-error-container border border-outline-variant rounded-[8px] p-gutter-lg flex items-start justify-between gap-4"
            >
              <div className="flex flex-col gap-1">
                <span className="font-title text-[14px] font-semibold">
                  Semantic synthesis request could not complete
                </span>
                <span className="font-body text-[13px]">{errorMessage}</span>
              </div>
              {queryInput.trim() && totalChunksCount > 0 && (
                <button
                  type="button"
                  onClick={() => onRunQuery(queryInput, false)}
                  className="px-gutter-md py-gutter-xs rounded-[4px] bg-surface-container-lowest text-on-surface border border-outline-variant font-label text-[12px] font-medium hover:bg-surface-container-low shrink-0"
                >
                  Retry
                </button>
              )}
            </div>
          )}

          {/* Synthesized RAG Answer Brief or Clean Empty State */}
          {isLoading ? (
            <article className="bg-surface-container-lowest border border-outline-variant rounded-[8px] p-gutter-xl flex flex-col gap-gutter-lg animate-pulse">
              <div className="flex flex-col gap-2 border-b border-outline-variant pb-gutter-lg">
                <div className="h-3 w-40 bg-surface-container rounded" />
                <div className="h-7 w-4/5 bg-surface-container rounded" />
              </div>
              <div className="flex flex-col gap-3">
                <div className="h-4 w-full bg-surface-container rounded" />
                <div className="h-4 w-11/12 bg-surface-container rounded" />
                <div className="h-4 w-3/4 bg-surface-container rounded" />
              </div>
              <div className="h-36 w-full bg-surface-container-low border border-outline-variant rounded-[8px]" />
            </article>
          ) : result ? (
            <article className="bg-surface-container-lowest border border-outline-variant rounded-[8px] p-gutter-xl flex flex-col gap-gutter-xl">
              <header className="flex flex-col gap-gutter-xs border-b border-outline-variant pb-gutter-lg">
                <span className="font-label text-[12px] leading-[16px] font-medium text-tertiary">
                  {result.briefKicker} · {scopedDocTotal || result.scopedDocCount} scoped document(s)
                </span>
                <h2 className="font-headline text-[24px] leading-[32px] tracking-[-0.3px] font-bold text-on-surface text-balance">
                  {result.briefHeadline}
                </h2>
              </header>

              <div className="flex flex-col gap-gutter-lg max-w-prose">
                {result.paragraphs.map((para, pIdx) => (
                  <p
                    key={pIdx}
                    className="font-body text-[15px] leading-[24px] text-on-surface text-pretty"
                  >
                    {para.segments.map((seg, sIdx) => {
                      if (seg.type === 'citation') {
                        const isSelected = selectedChunkId === seg.chunkId;
                        return (
                          <button
                            key={sIdx}
                            type="button"
                            onClick={() => handleCitationClick(seg.chunkId)}
                            className={`inline-flex items-center gap-gutter-xs px-gutter-sm py-0.5 mx-0.5 rounded-[4px] font-mono text-[12px] leading-[16px] font-medium transition-colors duration-100 align-baseline ${
                              isSelected
                                ? 'bg-tertiary text-on-tertiary'
                                : 'bg-tertiary-container text-on-tertiary-container hover:bg-tertiary hover:text-on-tertiary'
                            }`}
                          >
                            <span>{seg.label}</span>
                          </button>
                        );
                      }
                      if (seg.bold) {
                        return <strong key={sIdx}>{seg.content}</strong>;
                      }
                      return <span key={sIdx}>{seg.content}</span>;
                    })}
                  </p>
                ))}
              </div>

              {/* Clause Conflict Matrix */}
              <div className="flex flex-col gap-gutter-md pt-gutter-md border-t border-outline-variant">
                <h3 className="font-title text-[14px] leading-[20px] font-semibold text-on-surface">
                  Extracted clause comparison
                </h3>
                <div className="overflow-x-auto border border-outline-variant rounded-[8px]">
                  <table className="w-full text-left border-collapse">
                    <thead className="bg-surface-container-low border-b border-outline-variant">
                      <tr>
                        <th className="px-gutter-md py-gutter-sm font-label text-[12px] leading-[16px] font-medium text-on-surface-variant">
                          Agreement
                        </th>
                        <th className="px-gutter-md py-gutter-sm font-label text-[12px] leading-[16px] font-medium text-on-surface-variant">
                          Current term
                        </th>
                        <th className="px-gutter-md py-gutter-sm font-label text-[12px] leading-[16px] font-medium text-on-surface-variant">
                          Status
                        </th>
                        <th className="px-gutter-md py-gutter-sm font-label text-[12px] leading-[16px] font-medium text-on-surface-variant">
                          Source
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-outline-variant bg-surface-container-lowest">
                      {result.clauses.map((row, idx) => (
                        <tr
                          key={idx}
                          onClick={() => handleCitationClick(row.targetChunkId)}
                          className="hover:bg-surface-container-low/50 cursor-pointer transition-colors"
                        >
                          <td className="px-gutter-md py-gutter-md font-title text-[13px] leading-[18px] font-semibold text-on-surface">
                            {row.agreement}
                          </td>
                          <td className="px-gutter-md py-gutter-md font-body text-[13px] leading-[18px] text-on-surface">
                            {row.currentTerm}
                          </td>
                          <td className="px-gutter-md py-gutter-md">
                            <span
                              className={`inline-flex items-center px-gutter-sm py-gutter-xs rounded-[4px] font-label text-[12px] leading-[16px] font-medium ${statusBadgeClass(
                                row.status,
                              )}`}
                            >
                              {row.status}
                            </span>
                          </td>
                          <td className="px-gutter-md py-gutter-md font-mono text-[12px] leading-[16px] font-medium text-primary tabular-nums whitespace-nowrap">
                            {row.sourceCode}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </article>
          ) : (
            <section className="bg-surface-container-lowest border border-outline-variant rounded-[8px] p-gutter-xl flex flex-col items-start gap-gutter-md">
              <div className="flex items-center gap-gutter-sm text-primary">
                <AppIcon name="manage_search" className="w-5 h-5" />
                <span className="font-label text-[12px] font-medium uppercase tracking-[0.05em]">
                  {totalChunksCount === 0 ? 'Step 1 · Index Documents' : 'Ready to Query'}
                </span>
              </div>
              <h2 className="font-headline text-[20px] leading-[28px] font-semibold text-on-surface">
                {totalChunksCount === 0
                  ? 'Upload your first document to activate RAG search'
                  : `${totalDocsCount} document(s) and ${totalChunksCount} clause chunk(s) indexed`}
              </h2>
              <p className="font-body text-[14px] leading-[22px] text-on-surface-variant max-w-prose">
                {totalChunksCount === 0
                  ? 'Your workspace starts completely clean with no synthetic sample data. Create a collection and upload a PDF, scanned image, or contract text in Collections to generate Gemini embeddings and run grounded audits.'
                  : 'Enter a compliance, contract, or policy question above to search your indexed documents with hybrid Gemini Embedding 2 + BM25 RRF retrieval and inspect inline citations.'}
              </p>
              {totalChunksCount === 0 && (
                <button
                  type="button"
                  onClick={onNavigateToCollections}
                  className="inline-flex items-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded-[8px] bg-primary text-on-primary font-label text-[13px] font-medium hover:bg-primary-container transition-colors"
                >
                  <AppIcon name="folder_managed" className="w-4 h-4" />
                  <span>Go to Collections &amp; upload document</span>
                </button>
              )}
            </section>
          )}
        </div>
      </main>

      {/* Right-Hand Source Document & Chunk Inspector */}
      {inspectorOpen && (
        <SourceInspector
          chunks={result?.chunks ?? []}
          selectedChunkId={selectedChunkId}
          onSelectChunk={onSelectChunk}
          onOpenPdfContext={(chunk) => setPdfChunk(chunk)}
          onClose={() => onToggleInspector(false)}
        />
      )}

      {result && (
        <TraceModal
          open={traceOpen}
          onClose={() => setTraceOpen(false)}
          title={result.agentSummaryTitle}
          metrics={result.agentSummaryMetrics}
          hops={result.traceHops}
        />
      )}

      <PdfContextModal
        chunk={pdfChunk}
        onClose={() => setPdfChunk(null)}
      />
    </div>
  );
}
