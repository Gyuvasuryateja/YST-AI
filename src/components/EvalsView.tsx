import { useState, type FormEvent } from 'react';
import type { DocumentChunk, EvalCase } from '../types/workspace';
import { AppIcon } from './AppIcon';

interface EvalsViewProps {
  evalCases: EvalCase[];
  chunks: DocumentChunk[];
  onCreateAndRunEval: (evalCase: EvalCase) => Promise<void>;
  onUpdateEvalCase: (id: string, patch: Partial<EvalCase>) => Promise<void>;
  onDeleteEvalCase: (id: string) => Promise<void>;
}

export function EvalsView({
  evalCases,
  chunks,
  onCreateAndRunEval,
  onUpdateEvalCase,
  onDeleteEvalCase,
}: EvalsViewProps) {
  const [runningId, setRunningId] = useState<string | null>(null);
  const [evalError, setEvalError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [newQuery, setNewQuery] = useState('');
  const [newExpected, setNewExpected] = useState('');
  const [isCreating, setIsCreating] = useState(false);

  const avgFaithfulness =
    evalCases.length > 0
      ? (
          evalCases.reduce((sum, c) => sum + c.faithfulness, 0) /
          evalCases.length
        ).toFixed(1)
      : '—';

  const avgRecall =
    evalCases.length > 0
      ? (
          evalCases.reduce((sum, c) => sum + c.contextRecall, 0) /
          evalCases.length
        ).toFixed(1)
      : '—';

  const avgChunkOcr = (() => {
    const nums = chunks
      .map((c) => Number.parseFloat(c.ocrConfidence.replace('%', '')))
      .filter((n) => Number.isFinite(n));
    if (nums.length === 0) return '—';
    return `${(nums.reduce((a, b) => a + b, 0) / nums.length).toFixed(1)}%`;
  })();

  const runSingleEval = async (item: EvalCase) => {
    setRunningId(item.id);
    setEvalError(null);
    try {
      const res = await fetch('/api/rag/eval', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: item.query,
          expectedCitation: item.expectedCitation,
          customChunks: chunks,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Evaluation request failed.');
      }
      await onUpdateEvalCase(item.id, {
        faithfulness: Number(data.faithfulness.toFixed(1)),
        contextRecall: Number(data.contextRecall.toFixed(1)),
        precisionAt4: Number(data.precisionAt4.toFixed(0)),
        status: data.status,
      });
    } catch (err) {
      setEvalError(err instanceof Error ? err.message : 'Evaluation failed.');
    } finally {
      setRunningId(null);
    }
  };

  const handleDeleteClick = async (evalId: string) => {
    setEvalError(null);
    try {
      await onDeleteEvalCase(evalId);
    } catch (err) {
      setEvalError(
        err instanceof Error ? err.message : 'Failed to delete evaluation case.',
      );
    }
  };

  const handleCreateEval = async (e: FormEvent) => {
    e.preventDefault();
    if (!newQuery.trim()) return;
    setIsCreating(true);
    setEvalError(null);
    try {
      const res = await fetch('/api/rag/eval', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: newQuery.trim(),
          expectedCitation: newExpected.trim() || 'Any matching clause',
          customChunks: chunks,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Evaluation run failed.');
      }

      const ocrVal =
        avgChunkOcr === '—' ? 0 : Number.parseFloat(avgChunkOcr.replace('%', ''));

      await onCreateAndRunEval({
        id: `eval_${Date.now()}`,
        query: newQuery.trim(),
        expectedCitation: newExpected.trim() || 'Any matching clause',
        faithfulness: Number(data.faithfulness.toFixed(1)),
        contextRecall: Number(data.contextRecall.toFixed(1)),
        precisionAt4: Number(data.precisionAt4.toFixed(0)),
        ocrConfidence: ocrVal,
        status: data.status,
      });
      setNewQuery('');
      setNewExpected('');
      setModalOpen(false);
    } catch (err) {
      setEvalError(err instanceof Error ? err.message : 'Evaluation failed.');
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <main className="min-w-0 flex flex-col bg-surface">
      <header className="flex flex-wrap items-center justify-between gap-gutter-md px-gutter-xl py-gutter-lg border-b border-outline-variant bg-surface-container-lowest">
        <div className="flex flex-col gap-gutter-xs">
          <div className="flex items-center gap-gutter-sm">
            <h1 className="font-headline text-[20px] leading-[28px] tracking-[-0.2px] font-semibold text-on-surface">
              Index Quality &amp; Groundedness Evals
            </h1>
            {avgFaithfulness !== '—' && (
              <span className="inline-flex items-center px-gutter-sm py-gutter-xs rounded-[4px] bg-success-container text-on-success-container font-label text-[12px] leading-[16px] font-medium tabular-nums">
                {avgFaithfulness}% avg faithfulness
              </span>
            )}
          </div>
          <p className="font-body text-[13px] leading-[18px] text-on-surface-variant">
            Run real RAG evaluations against your indexed documents using Gemini Embedding 2 and Gemini 4 Hydrogen
          </p>
        </div>

        <button
          type="button"
          disabled={chunks.length === 0}
          title={
            chunks.length === 0
              ? 'Upload at least one document in Collections first'
              : 'Create and run a RAG evaluation'
          }
          onClick={() => {
            setEvalError(null);
            setModalOpen(true);
          }}
          className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded-[8px] bg-primary text-on-primary font-label text-[13px] leading-[18px] font-medium hover:bg-primary-container disabled:opacity-50 transition-colors whitespace-nowrap"
        >
          <AppIcon name="add" className="w-4 h-4" />
          <span>New evaluation case</span>
        </button>
      </header>

      <div className="flex-1 px-gutter-xl py-gutter-xl flex flex-col gap-gutter-xl max-w-6xl w-full mx-auto">
        {evalError && (
          <div
            role="alert"
            className="bg-error-container text-on-error-container border border-outline-variant rounded-[8px] p-gutter-md text-[13px]"
          >
            {evalError}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-lg">
          <div className="bg-surface-container-lowest border border-outline-variant rounded-[8px] p-gutter-lg flex flex-col gap-1">
            <span className="font-label text-[12px] text-on-surface-variant">
              Mean citation faithfulness
            </span>
            <span className="font-mono text-[24px] font-semibold text-on-surface tabular-nums">
              {avgFaithfulness === '—' ? '—' : `${avgFaithfulness}%`}
            </span>
          </div>
          <div className="bg-surface-container-lowest border border-outline-variant rounded-[8px] p-gutter-lg flex flex-col gap-1">
            <span className="font-label text-[12px] text-on-surface-variant">
              Mean context recall
            </span>
            <span className="font-mono text-[24px] font-semibold text-on-surface tabular-nums">
              {avgRecall === '—' ? '—' : `${avgRecall}%`}
            </span>
          </div>
          <div className="bg-surface-container-lowest border border-outline-variant rounded-[8px] p-gutter-lg flex flex-col gap-1">
            <span className="font-label text-[12px] text-on-surface-variant">
              Indexed extraction confidence
            </span>
            <span className="font-mono text-[24px] font-semibold text-tertiary tabular-nums">
              {avgChunkOcr}
            </span>
          </div>
        </div>

        {evalCases.length === 0 ? (
          <section className="bg-surface-container-lowest border border-outline-variant rounded-[8px] p-gutter-xl text-center flex flex-col items-center gap-3">
            <div className="w-10 h-10 rounded-[8px] bg-primary-soft text-primary flex items-center justify-center">
              <AppIcon name="fact_check" className="w-5 h-5" />
            </div>
            <h2 className="font-title text-[16px] font-semibold text-on-surface">
              No evaluation cases recorded yet
            </h2>
            <p className="font-body text-[13px] leading-[19px] text-on-surface-variant max-w-md">
              {chunks.length === 0
                ? 'First upload a document in Collections, then come back here to benchmark retrieval accuracy and faithfulness on your real indexed data.'
                : 'Add a benchmark question and expected clause/code to measure real Gemini retrieval recall and groundedness.'}
            </p>
            {chunks.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setEvalError(null);
                  setModalOpen(true);
                }}
                className="inline-flex items-center gap-2 px-gutter-lg py-gutter-sm rounded-[8px] bg-primary text-on-primary font-label text-[13px] font-medium hover:bg-primary-container"
              >
                <AppIcon name="add" className="w-4 h-4" />
                <span>Run first evaluation</span>
              </button>
            )}
          </section>
        ) : (
          <div className="bg-surface-container-lowest border border-outline-variant rounded-[8px] overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-surface-container-low border-b border-outline-variant">
                <tr>
                  <th className="px-gutter-md py-gutter-sm font-label text-[12px] font-medium text-on-surface-variant">
                    Benchmark query
                  </th>
                  <th className="px-gutter-md py-gutter-sm font-label text-[12px] font-medium text-on-surface-variant text-right">
                    Faithfulness
                  </th>
                  <th className="px-gutter-md py-gutter-sm font-label text-[12px] font-medium text-on-surface-variant text-right">
                    Recall
                  </th>
                  <th className="px-gutter-md py-gutter-sm font-label text-[12px] font-medium text-on-surface-variant">
                    Status
                  </th>
                  <th className="px-gutter-md py-gutter-sm font-label text-[12px] font-medium text-on-surface-variant text-right">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant">
                {evalCases.map((item) => (
                  <tr key={item.id} className="hover:bg-surface-container-low/40">
                    <td className="px-gutter-md py-gutter-md">
                      <div className="font-body text-[13px] text-on-surface">
                        {item.query}
                      </div>
                      <div className="font-mono text-[11px] text-on-surface-variant mt-0.5">
                        Expected: {item.expectedCitation}
                      </div>
                    </td>
                    <td className="px-gutter-md py-gutter-md font-mono text-[13px] text-on-surface text-right tabular-nums">
                      {item.faithfulness.toFixed(1)}%
                    </td>
                    <td className="px-gutter-md py-gutter-md font-mono text-[13px] text-on-surface text-right tabular-nums">
                      {item.contextRecall.toFixed(1)}%
                    </td>
                    <td className="px-gutter-md py-gutter-md">
                      <span
                        className={`inline-flex items-center px-gutter-sm py-0.5 rounded-[4px] font-label text-[12px] font-medium ${
                          item.status === 'Passed'
                            ? 'bg-success-container text-on-success-container'
                            : 'bg-warning-container text-on-warning-container'
                        }`}
                      >
                        {item.status}
                      </span>
                    </td>
                    <td className="px-gutter-md py-gutter-md text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          disabled={runningId === item.id || chunks.length === 0}
                          onClick={() => runSingleEval(item)}
                          className="inline-flex items-center gap-1 px-gutter-sm py-gutter-xs rounded-[4px] border border-outline-variant bg-surface-container-lowest text-primary font-label text-[12px] font-medium hover:bg-primary-soft disabled:opacity-60 whitespace-nowrap"
                        >
                          <AppIcon name="fact_check" className="w-3.5 h-3.5" />
                          <span>{runningId === item.id ? 'Evaluating...' : 'Re-run'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteClick(item.id)}
                          className="font-label text-[12px] text-error hover:underline"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create & Run Eval Modal */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-rail/60 p-4"
          onClick={() => setModalOpen(false)}
        >
          <form
            onSubmit={handleCreateEval}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-surface-container-lowest border border-outline-variant rounded-[8px] shadow-lg overflow-hidden flex flex-col"
          >
            <header className="flex items-center justify-between px-gutter-xl py-gutter-lg border-b border-outline-variant bg-surface-container-low">
              <h2 className="font-title text-[16px] font-semibold text-on-surface">
                New RAG evaluation case
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
                className="w-8 h-8 rounded-[6px] flex items-center justify-center text-on-surface-variant hover:bg-surface-container"
              >
                <AppIcon name="close" className="w-4 h-4" />
              </button>
            </header>

            <div className="p-gutter-xl flex flex-col gap-gutter-md">
              <label className="flex flex-col gap-1">
                <span className="font-label text-[12px] font-medium text-on-surface">
                  Benchmark query
                </span>
                <textarea
                  required
                  rows={3}
                  placeholder="e.g. What is the vendor breach notification deadline in our indexed DPA?"
                  value={newQuery}
                  onChange={(e) => setNewQuery(e.target.value)}
                  className="px-gutter-md py-gutter-sm rounded-[6px] border border-outline-variant bg-surface-container-lowest font-body text-[13px] text-on-surface focus:outline-none focus:border-primary"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-[12px] font-medium text-on-surface">
                  Expected clause / chunk code
                </span>
                <input
                  type="text"
                  placeholder="e.g. Sec 4.1 or CHK-9438"
                  value={newExpected}
                  onChange={(e) => setNewExpected(e.target.value)}
                  className="px-gutter-md py-gutter-sm rounded-[6px] border border-outline-variant bg-surface-container-lowest font-mono text-[12px] text-on-surface focus:outline-none focus:border-primary"
                />
              </label>
            </div>

            <footer className="px-gutter-xl py-gutter-md border-t border-outline-variant bg-surface-container-low flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-gutter-md py-gutter-sm rounded-[6px] bg-surface-container-lowest border border-outline-variant text-on-surface font-label text-[13px] font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isCreating}
                className="px-gutter-lg py-gutter-sm rounded-[6px] bg-primary text-on-primary font-label text-[13px] font-medium hover:bg-primary-container disabled:opacity-60"
              >
                {isCreating ? 'Running eval...' : 'Run & save eval'}
              </button>
            </footer>
          </form>
        </div>
      )}
    </main>
  );
}
