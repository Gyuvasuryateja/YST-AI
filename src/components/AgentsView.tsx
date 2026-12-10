import { useState, type FormEvent } from 'react';
import type {
  CollectionInfo,
  ResearchAgentConfig,
  RetrievalMode,
} from '../types/workspace';
import { AppIcon } from './AppIcon';

interface AgentsViewProps {
  agents: ResearchAgentConfig[];
  collections: CollectionInfo[];
  hasIndexedDocs: boolean;
  onCreateAgent: (agent: Omit<ResearchAgentConfig, 'id'>) => Promise<void>;
  onRunAgent: (agent: ResearchAgentConfig) => void;
  onUpdateAgent: (agent: ResearchAgentConfig) => Promise<void>;
  onDeleteAgent: (agentId: string) => Promise<void>;
}

export function AgentsView({
  agents,
  collections,
  hasIndexedDocs,
  onCreateAgent,
  onRunAgent,
  onUpdateAgent,
  onDeleteAgent,
}: AgentsViewProps) {
  const [editingAgent, setEditingAgent] = useState<ResearchAgentConfig | null>(
    null,
  );
  const [createOpen, setCreateOpen] = useState(false);

  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState('Compliance & Clause Verification');
  const [newDesc, setNewDesc] = useState('');
  const [newQuery, setNewQuery] = useState('');
  const [newScopes, setNewScopes] = useState<string[]>(
    collections.map((c) => c.id),
  );
  const [newMode, setNewMode] = useState<RetrievalMode>('hybrid');
  const [newHopDepth, setNewHopDepth] = useState(3);
  const [isSaving, setIsSaving] = useState(false);
  const [agentError, setAgentError] = useState<string | null>(null);

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingAgent || !editingAgent.defaultQuery.trim()) return;
    setIsSaving(true);
    setAgentError(null);
    try {
      await onUpdateAgent({
        ...editingAgent,
        defaultQuery: editingAgent.defaultQuery.trim(),
      });
      setEditingAgent(null);
    } catch (err) {
      setAgentError(
        err instanceof Error ? err.message : 'Failed to update research agent.',
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newQuery.trim()) return;
    setIsSaving(true);
    setAgentError(null);
    try {
      await onCreateAgent({
        name: newName.trim(),
        role: newRole.trim() || 'Compliance & Clause Verification',
        description:
          newDesc.trim() ||
          'Runs scoped retrieval and citation-grounded clause verification across selected collections.',
        defaultQuery: newQuery.trim(),
        scopes:
          newScopes.length > 0 ? newScopes : collections.map((c) => c.id),
        retrievalMode: newMode,
        hopDepth: Math.max(1, Math.min(6, newHopDepth)),
        lastRun: 'Not yet run',
        avgLatency: '—',
      });
      setNewName('');
      setNewDesc('');
      setNewQuery('');
      setCreateOpen(false);
    } catch (err) {
      setAgentError(
        err instanceof Error ? err.message : 'Failed to create research agent.',
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteClick = async (agentId: string) => {
    setAgentError(null);
    try {
      await onDeleteAgent(agentId);
    } catch (err) {
      setAgentError(
        err instanceof Error ? err.message : 'Failed to delete research agent.',
      );
    }
  };

  const toggleNewScope = (id: string) => {
    setNewScopes((prev) =>
      prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id],
    );
  };

  const toggleEditScope = (id: string) => {
    if (!editingAgent) return;
    const exists = editingAgent.scopes.includes(id);
    setEditingAgent({
      ...editingAgent,
      scopes: exists
        ? editingAgent.scopes.filter((s) => s !== id)
        : [...editingAgent.scopes, id],
    });
  };

  return (
    <main className="min-w-0 flex flex-col bg-surface">
      <header className="flex flex-wrap items-center justify-between gap-gutter-md px-gutter-xl py-gutter-lg border-b border-outline-variant bg-surface-container-lowest">
        <div className="flex flex-col gap-gutter-xs">
          <div className="flex items-center gap-gutter-sm">
            <h1 className="font-headline text-[20px] leading-[28px] tracking-[-0.2px] font-semibold text-on-surface">
              Compliance Research Agents
            </h1>
            <span className="inline-flex items-center px-gutter-sm py-gutter-xs rounded-[4px] bg-primary-soft text-on-primary-soft font-label text-[12px] leading-[16px] font-medium tabular-nums">
              {agents.length} saved playbook(s)
            </span>
          </div>
          <p className="font-body text-[13px] leading-[18px] text-on-surface-variant">
            Create reusable verification playbooks that run against your indexed collections in Workspace
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setNewScopes(collections.map((c) => c.id));
            setCreateOpen(true);
          }}
          className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded-[8px] bg-primary text-on-primary font-label text-[13px] leading-[18px] font-medium hover:bg-primary-container transition-colors whitespace-nowrap"
        >
          <AppIcon name="add" className="w-4 h-4" />
          <span>New research agent</span>
        </button>
      </header>

      <div className="flex-1 px-gutter-xl py-gutter-xl flex flex-col gap-gutter-lg max-w-5xl w-full mx-auto">
        {agentError && (
          <div
            role="alert"
            className="bg-error-container text-on-error-container border border-outline-variant rounded-[8px] p-gutter-md text-[13px]"
          >
            {agentError}
          </div>
        )}
        {agents.length === 0 ? (
          <section className="bg-surface-container-lowest border border-outline-variant rounded-[8px] p-gutter-xl text-center flex flex-col items-center gap-3">
            <div className="w-10 h-10 rounded-[8px] bg-primary-soft text-primary flex items-center justify-center">
              <AppIcon name="account_tree" className="w-5 h-5" />
            </div>
            <h2 className="font-title text-[16px] font-semibold text-on-surface">
              No research agents configured yet
            </h2>
            <p className="font-body text-[13px] leading-[19px] text-on-surface-variant max-w-md">
              Create a custom compliance or contract verification agent to save your repeatable audit prompts, target collections, and retrieval strategy in Firestore.
            </p>
            <button
              type="button"
              onClick={() => {
                setNewScopes(collections.map((c) => c.id));
                setCreateOpen(true);
              }}
              className="inline-flex items-center gap-2 px-gutter-lg py-gutter-sm rounded-[8px] bg-primary text-on-primary font-label text-[13px] font-medium hover:bg-primary-container"
            >
              <AppIcon name="add" className="w-4 h-4" />
              <span>Create first agent</span>
            </button>
          </section>
        ) : (
          agents.map((agent) => (
            <article
              key={agent.id}
              className="bg-surface-container-lowest border border-outline-variant rounded-[8px] p-gutter-xl flex flex-col gap-gutter-md"
            >
              <div className="flex flex-wrap items-start justify-between gap-gutter-md">
                <div className="flex items-start gap-gutter-md">
                  <div className="w-10 h-10 rounded-[8px] bg-primary-soft text-primary flex items-center justify-center shrink-0">
                    <AppIcon name="neurology" className="w-5 h-5" />
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <h2 className="font-title text-[16px] font-semibold text-on-surface">
                      {agent.name}
                    </h2>
                    <span className="font-label text-[12px] text-tertiary font-medium">
                      {agent.role}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-gutter-sm">
                  <button
                    type="button"
                    onClick={() => void handleDeleteClick(agent.id)}
                    className="px-gutter-sm py-gutter-sm rounded-[8px] text-error font-label text-[12px] font-medium hover:bg-error-container transition-colors whitespace-nowrap"
                  >
                    Delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingAgent({ ...agent })}
                    className="px-gutter-md py-gutter-sm rounded-[8px] bg-surface-container-lowest text-on-surface border border-outline-variant font-label text-[13px] font-medium hover:bg-surface-container-low transition-colors whitespace-nowrap"
                  >
                    Edit playbook
                  </button>
                  <button
                    type="button"
                    disabled={!hasIndexedDocs}
                    title={
                      hasIndexedDocs
                        ? 'Run this agent in Workspace'
                        : 'Upload at least one document in Collections first'
                    }
                    onClick={() => onRunAgent(agent)}
                    className="inline-flex items-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded-[8px] bg-primary text-on-primary font-label text-[13px] font-medium hover:bg-primary-container disabled:opacity-50 transition-colors whitespace-nowrap"
                  >
                    <AppIcon name="auto_awesome" className="w-4 h-4" />
                    <span>Run in workspace</span>
                  </button>
                </div>
              </div>

              <p className="font-body text-[14px] leading-[20px] text-on-surface-variant">
                {agent.description}
              </p>

              <div className="bg-surface-container-low border border-outline-variant rounded-[6px] p-gutter-md flex flex-col gap-1">
                <span className="font-label text-[12px] font-medium text-on-surface-variant">
                  Verification prompt
                </span>
                <p className="font-mono text-[12px] leading-[18px] text-on-surface">
                  “{agent.defaultQuery}”
                </p>
              </div>

              <footer className="flex flex-wrap items-center justify-between gap-2 pt-gutter-sm border-t border-outline-variant font-mono text-[12px] text-on-surface-variant tabular-nums">
                <span>
                  {agent.hopDepth} retrieval hops · {agent.retrievalMode} mode · {agent.scopes.length} collection(s)
                </span>
                <span>
                  Last run: {agent.lastRun} · Latency: {agent.avgLatency}
                </span>
              </footer>
            </article>
          ))
        )}
      </div>

      {/* Create Agent Modal */}
      {createOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-rail/60 p-4"
          onClick={() => setCreateOpen(false)}
        >
          <form
            onSubmit={handleCreate}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-surface-container-lowest border border-outline-variant rounded-[8px] shadow-lg overflow-hidden flex flex-col"
          >
            <header className="flex items-center justify-between px-gutter-xl py-gutter-lg border-b border-outline-variant bg-surface-container-low">
              <h2 className="font-title text-[16px] font-semibold text-on-surface">
                Create research agent
              </h2>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                aria-label="Close modal"
                className="w-8 h-8 rounded-[6px] flex items-center justify-center text-on-surface-variant hover:bg-surface-container"
              >
                <AppIcon name="close" className="w-4 h-4" />
              </button>
            </header>

            <div className="p-gutter-xl flex flex-col gap-gutter-md max-h-[70vh] overflow-y-auto">
              <label className="flex flex-col gap-1">
                <span className="font-label text-[12px] font-medium text-on-surface">
                  Agent name
                </span>
                <input
                  required
                  type="text"
                  placeholder="e.g. Breach SLA Conflict Auditor"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="px-gutter-md py-gutter-sm rounded-[6px] border border-outline-variant bg-surface-container-lowest font-body text-[13px] text-on-surface focus:outline-none focus:border-primary"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-[12px] font-medium text-on-surface">
                  Role / focus
                </span>
                <input
                  type="text"
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value)}
                  className="px-gutter-md py-gutter-sm rounded-[6px] border border-outline-variant bg-surface-container-lowest font-body text-[13px] text-on-surface focus:outline-none focus:border-primary"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-[12px] font-medium text-on-surface">
                  Verification prompt
                </span>
                <textarea
                  required
                  rows={3}
                  placeholder="e.g. Identify all breach notification windows and highlight clauses exceeding 72 hours."
                  value={newQuery}
                  onChange={(e) => setNewQuery(e.target.value)}
                  className="px-gutter-md py-gutter-sm rounded-[6px] border border-outline-variant bg-surface-container-lowest font-body text-[13px] text-on-surface focus:outline-none focus:border-primary"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-[12px] font-medium text-on-surface">
                  Description
                </span>
                <textarea
                  rows={2}
                  placeholder="What this playbook verifies..."
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  className="px-gutter-md py-gutter-sm rounded-[6px] border border-outline-variant bg-surface-container-lowest font-body text-[13px] text-on-surface focus:outline-none focus:border-primary"
                />
              </label>

              {collections.length > 0 && (
                <div className="flex flex-col gap-1.5">
                  <span className="font-label text-[12px] font-medium text-on-surface">
                    Target collections
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {collections.map((c) => {
                      const active = newScopes.includes(c.id);
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => toggleNewScope(c.id)}
                          className={`px-2.5 py-1 rounded-[4px] border text-[12px] font-label font-medium ${
                            active
                              ? 'bg-primary-soft text-on-primary-soft border-primary'
                              : 'bg-surface-container-lowest text-on-surface-variant border-outline-variant'
                          }`}
                        >
                          {c.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-gutter-md">
                <label className="flex flex-col gap-1">
                  <span className="font-label text-[12px] font-medium text-on-surface">
                    Retrieval mode
                  </span>
                  <select
                    value={newMode}
                    onChange={(e) => setNewMode(e.target.value as RetrievalMode)}
                    className="px-gutter-md py-gutter-sm rounded-[6px] border border-outline-variant bg-surface-container-lowest font-body text-[13px] text-on-surface focus:outline-none focus:border-primary"
                  >
                    <option value="hybrid">Hybrid vector + BM25</option>
                    <option value="dense">Dense vector only</option>
                    <option value="lexical">BM25 lexical match</option>
                  </select>
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-[12px] font-medium text-on-surface">
                    Retrieval hop depth
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={6}
                    value={newHopDepth}
                    onChange={(e) =>
                      setNewHopDepth(Math.max(1, Math.min(6, Number(e.target.value) || 3)))
                    }
                    className="px-gutter-md py-gutter-sm rounded-[6px] border border-outline-variant bg-surface-container-lowest font-mono text-[13px] text-on-surface focus:outline-none focus:border-primary"
                  />
                </label>
              </div>
            </div>

            <footer className="px-gutter-xl py-gutter-md border-t border-outline-variant bg-surface-container-low flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="px-gutter-md py-gutter-sm rounded-[6px] bg-surface-container-lowest border border-outline-variant text-on-surface font-label text-[13px] font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="px-gutter-lg py-gutter-sm rounded-[6px] bg-primary text-on-primary font-label text-[13px] font-medium hover:bg-primary-container disabled:opacity-60"
              >
                {isSaving ? 'Saving...' : 'Create agent'}
              </button>
            </footer>
          </form>
        </div>
      )}

      {/* Edit Agent Modal */}
      {editingAgent && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-rail/60 p-4"
          onClick={() => setEditingAgent(null)}
        >
          <form
            onSubmit={handleSaveEdit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-surface-container-lowest border border-outline-variant rounded-[8px] shadow-lg overflow-hidden flex flex-col"
          >
            <header className="flex items-center justify-between px-gutter-xl py-gutter-lg border-b border-outline-variant bg-surface-container-low">
              <h2 className="font-title text-[16px] font-semibold text-on-surface">
                Configure {editingAgent.name}
              </h2>
              <button
                type="button"
                onClick={() => setEditingAgent(null)}
                aria-label="Close modal"
                className="w-8 h-8 rounded-[6px] flex items-center justify-center text-on-surface-variant hover:bg-surface-container"
              >
                <AppIcon name="close" className="w-4 h-4" />
              </button>
            </header>

            <div className="p-gutter-xl flex flex-col gap-gutter-md">
              <label className="flex flex-col gap-1">
                <span className="font-label text-[12px] font-medium text-on-surface">
                  Verification prompt
                </span>
                <textarea
                  required
                  rows={3}
                  value={editingAgent.defaultQuery}
                  onChange={(e) =>
                    setEditingAgent({ ...editingAgent, defaultQuery: e.target.value })
                  }
                  className="px-gutter-md py-gutter-sm rounded-[6px] border border-outline-variant bg-surface-container-lowest font-body text-[13px] text-on-surface focus:outline-none focus:border-primary"
                />
              </label>

              {collections.length > 0 && (
                <div className="flex flex-col gap-1.5">
                  <span className="font-label text-[12px] font-medium text-on-surface">
                    Target collections
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {collections.map((c) => {
                      const active = editingAgent.scopes.includes(c.id);
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => toggleEditScope(c.id)}
                          className={`px-2.5 py-1 rounded-[4px] border text-[12px] font-label font-medium ${
                            active
                              ? 'bg-primary-soft text-on-primary-soft border-primary'
                              : 'bg-surface-container-lowest text-on-surface-variant border-outline-variant'
                          }`}
                        >
                          {c.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-gutter-md">
                <label className="flex flex-col gap-1">
                  <span className="font-label text-[12px] font-medium text-on-surface">
                    Retrieval mode
                  </span>
                  <select
                    value={editingAgent.retrievalMode}
                    onChange={(e) =>
                      setEditingAgent({
                        ...editingAgent,
                        retrievalMode: e.target.value as RetrievalMode,
                      })
                    }
                    className="px-gutter-md py-gutter-sm rounded-[6px] border border-outline-variant bg-surface-container-lowest font-body text-[13px] text-on-surface focus:outline-none focus:border-primary"
                  >
                    <option value="hybrid">Hybrid vector + BM25</option>
                    <option value="dense">Dense vector only</option>
                    <option value="lexical">BM25 lexical match</option>
                  </select>
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-[12px] font-medium text-on-surface">
                    Retrieval hop depth
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={6}
                    value={editingAgent.hopDepth}
                    onChange={(e) =>
                      setEditingAgent({
                        ...editingAgent,
                        hopDepth: Math.max(1, Math.min(6, Number(e.target.value) || 3)),
                      })
                    }
                    className="px-gutter-md py-gutter-sm rounded-[6px] border border-outline-variant bg-surface-container-lowest font-mono text-[13px] text-on-surface focus:outline-none focus:border-primary"
                  />
                </label>
              </div>
            </div>

            <footer className="px-gutter-xl py-gutter-md border-t border-outline-variant bg-surface-container-low flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingAgent(null)}
                className="px-gutter-md py-gutter-sm rounded-[6px] bg-surface-container-lowest border border-outline-variant text-on-surface font-label text-[13px] font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="px-gutter-lg py-gutter-sm rounded-[6px] bg-primary text-on-primary font-label text-[13px] font-medium hover:bg-primary-container disabled:opacity-60"
              >
                {isSaving ? 'Saving...' : 'Save playbook'}
              </button>
            </footer>
          </form>
        </div>
      )}
    </main>
  );
}
