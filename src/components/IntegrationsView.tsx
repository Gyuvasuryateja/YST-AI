import { useMemo, useState, type FormEvent } from 'react';
import type {
  IntegrationCategory,
  IntegrationItem,
  UserProfile,
} from '../types/workspace';
import { AppIcon } from './AppIcon';

interface GeminiHealthStatus {
  ok: boolean;
  chatModel: string;
  embedModel: string;
  error?: string;
}

interface IntegrationsViewProps {
  customConnectors: IntegrationItem[];
  geminiHealth: GeminiHealthStatus;
  isCheckingHealth: boolean;
  onRefreshGeminiHealth: () => Promise<void>;
  userProfile: UserProfile;
  collectionCount: number;
  chunkCount: number;
  onUpdateConnector: (updated: IntegrationItem) => Promise<void>;
  onAddConnector: (created: IntegrationItem) => Promise<void>;
  onDeleteConnector: (connectorId: string) => Promise<void>;
}

type FilterTab = 'all' | IntegrationCategory;

export function IntegrationsView({
  customConnectors,
  geminiHealth,
  isCheckingHealth,
  onRefreshGeminiHealth,
  userProfile,
  collectionCount,
  chunkCount,
  onUpdateConnector,
  onAddConnector,
  onDeleteConnector,
}: IntegrationsViewProps) {
  const [activeFilter, setActiveFilter] = useState<FilterTab>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [editingItem, setEditingItem] = useState<IntegrationItem | null>(null);
  const [addModalOpen, setAddModalOpen] = useState(false);

  const [newName, setNewName] = useState('');
  const [newSubtitle, setNewSubtitle] = useState('');
  const [newCategory, setNewCategory] = useState<IntegrationCategory>('knowledge');
  const [newEndpoint, setNewEndpoint] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [connectorError, setConnectorError] = useState<string | null>(null);

  const filteredCustom = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return customConnectors.filter((item) => {
      const catMatch = activeFilter === 'all' || item.category === activeFilter;
      const textMatch =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.subtitle.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q);
      return catMatch && textMatch;
    });
  }, [customConnectors, activeFilter, searchTerm]);

  const handleSaveConfig = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    setIsSaving(true);
    setConnectorError(null);
    try {
      const isNowConnected =
        editingItem.status === 'Available' ? 'Connected' : editingItem.status;
      await onUpdateConnector({
        ...editingItem,
        status: isNowConnected,
        metricText:
          editingItem.status === 'Available'
            ? 'Configured · Active'
            : editingItem.metricText,
      });
      setEditingItem(null);
    } catch (err) {
      setConnectorError(
        err instanceof Error ? err.message : 'Failed to update connector.',
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleDisconnect = async () => {
    if (!editingItem) return;
    setIsSaving(true);
    setConnectorError(null);
    try {
      await onUpdateConnector({
        ...editingItem,
        status: 'Available',
        metricText: 'Paused',
      });
      setEditingItem(null);
    } catch (err) {
      setConnectorError(
        err instanceof Error ? err.message : 'Failed to pause connector.',
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleCreateConnector = async (e: FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setIsSaving(true);
    setConnectorError(null);
    try {
      const groupSection: 'knowledge' | 'vector' | 'llm' =
        newCategory === 'knowledge'
          ? 'knowledge'
          : newCategory === 'vector'
            ? 'vector'
            : 'llm';
      await onAddConnector({
        id: `conn_${Date.now()}`,
        name: newName.trim(),
        subtitle: newSubtitle.trim() || 'Custom connector',
        category: newCategory,
        groupSection,
        status: 'Connected',
        description:
          newDescription.trim() ||
          'Custom user-configured connector stored in your Firestore workspace.',
        metricText: 'Configured',
        iconName:
          newCategory === 'knowledge'
            ? 'database'
            : newCategory === 'vector'
              ? 'hub'
              : 'verified_user',
        endpointUrl: newEndpoint.trim() || 'https://api.example.com/v1',
        syncCadence: 'Manual / Webhook',
        aclMode: 'User-scoped Firestore isolation',
      });
      setNewName('');
      setNewSubtitle('');
      setNewEndpoint('');
      setNewDescription('');
      setAddModalOpen(false);
    } catch (err) {
      setConnectorError(
        err instanceof Error ? err.message : 'Failed to add connector.',
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteConnectorClick = async (connectorId: string) => {
    setConnectorError(null);
    try {
      await onDeleteConnector(connectorId);
    } catch (err) {
      setConnectorError(
        err instanceof Error ? err.message : 'Failed to delete connector.',
      );
    }
  };

  return (
    <main className="min-w-0 flex flex-col bg-surface">
      <header className="flex flex-wrap items-center justify-between gap-gutter-md px-gutter-xl py-gutter-lg border-b border-outline-variant bg-surface-container-lowest">
        <div className="flex flex-col gap-gutter-xs">
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <h1 className="font-headline text-[20px] leading-[28px] tracking-[-0.2px] font-semibold text-on-surface">
              Connected Services &amp; Integrations
            </h1>
            <span
              className={`inline-flex items-center px-gutter-sm py-gutter-xs rounded-[4px] font-label text-[12px] leading-[16px] font-medium ${
                geminiHealth.ok
                  ? 'bg-success-container text-on-success-container'
                  : 'bg-warning-container text-on-warning-container'
              }`}
            >
              {geminiHealth.ok ? 'Gemini & Firebase active' : 'Gemini key check required'}
            </span>
          </div>
          <p className="font-body text-[13px] leading-[18px] text-on-surface-variant">
            Live verification of active AI models, Firebase workspace persistence, and your custom connectors
          </p>
        </div>

        <div className="flex items-center gap-gutter-sm">
          <button
            type="button"
            disabled={isCheckingHealth}
            onClick={() => void onRefreshGeminiHealth()}
            className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded-[8px] bg-surface-container-lowest text-on-surface border border-outline-variant font-label text-[13px] leading-[18px] font-medium hover:bg-surface-container-low disabled:opacity-60 transition-colors duration-100 whitespace-nowrap"
          >
            <span>{isCheckingHealth ? 'Checking...' : 'Verify live status'}</span>
          </button>

          <button
            type="button"
            onClick={() => setAddModalOpen(true)}
            className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded-[8px] bg-primary text-on-primary font-label text-[13px] leading-[18px] font-medium hover:bg-primary-container transition-colors duration-100 whitespace-nowrap"
          >
            <AppIcon name="add" className="w-4 h-4" />
            <span>Add connector</span>
          </button>
        </div>
      </header>

      <div className="flex-1 px-gutter-xl py-gutter-xl flex flex-col gap-gutter-xl max-w-6xl w-full mx-auto">
        {connectorError && (
          <div
            role="alert"
            className="bg-error-container text-on-error-container border border-outline-variant rounded-[8px] p-gutter-md text-[13px]"
          >
            {connectorError}
          </div>
        )}
        {/* Genuine Platform Services */}
        <section className="flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between">
            <h2 className="font-title text-[16px] leading-[24px] font-semibold text-on-surface">
              Active platform runtime
            </h2>
            <span className="font-mono text-[12px] leading-[16px] font-medium text-on-surface-variant">
              Real-time verified status
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg">
            {/* Live Gemini API Card */}
            <article className="bg-surface-container-lowest border border-outline-variant rounded-[6px] p-gutter-lg flex flex-col justify-between gap-gutter-md">
              <div className="flex flex-col gap-gutter-sm">
                <div className="flex items-start justify-between gap-gutter-sm">
                  <div className="flex items-center gap-gutter-sm">
                    <div className="w-9 h-9 rounded-[8px] bg-primary-soft text-primary flex items-center justify-center shrink-0">
                      <AppIcon name="neurology" className="w-4 h-4" />
                    </div>
                    <div className="flex flex-col">
                      <h3 className="font-title text-[14px] leading-[20px] font-semibold text-on-surface">
                        Gemini API Server Gateway
                      </h3>
                      <span className="font-label text-[12px] leading-[16px] font-medium text-on-surface-variant">
                        Google AI Studio · Server-side @google/genai
                      </span>
                    </div>
                  </div>
                  <span
                    className={`px-gutter-sm py-0.5 rounded-[4px] font-label text-[12px] leading-[16px] font-medium shrink-0 ${
                      geminiHealth.ok
                        ? 'bg-success-container text-on-success-container'
                        : 'bg-error-container text-on-error-container'
                    }`}
                  >
                    {geminiHealth.ok ? 'Connected' : 'Unavailable'}
                  </span>
                </div>
                <p className="font-body text-[13px] leading-[18px] text-on-surface-variant">
                  {geminiHealth.ok
                    ? `Active for clause extraction, ${geminiHealth.embedModel} vectors, hybrid RRF synthesis, and RAG evaluations.`
                    : geminiHealth.error ||
                      'Configure GEMINI_API_KEY in Settings > Secrets to enable synthesis and embeddings.'}
                </p>
              </div>
              <footer className="flex items-center justify-between pt-gutter-sm border-t border-outline-variant">
                <span className="font-mono text-[12px] leading-[16px] font-medium text-on-surface-variant">
                  {geminiHealth.chatModel} · {geminiHealth.embedModel}
                </span>
                <button
                  type="button"
                  disabled={isCheckingHealth}
                  onClick={() => void onRefreshGeminiHealth()}
                  className="font-label text-[12px] font-medium text-primary hover:underline disabled:opacity-60"
                >
                  Test now
                </button>
              </footer>
            </article>

            {/* Live Firebase Auth & Firestore Card */}
            <article className="bg-surface-container-lowest border border-outline-variant rounded-[6px] p-gutter-lg flex flex-col justify-between gap-gutter-md">
              <div className="flex flex-col gap-gutter-sm">
                <div className="flex items-start justify-between gap-gutter-sm">
                  <div className="flex items-center gap-gutter-sm">
                    <div className="w-9 h-9 rounded-[8px] bg-tertiary-container text-tertiary flex items-center justify-center shrink-0">
                      <AppIcon name="verified_user" className="w-4 h-4" />
                    </div>
                    <div className="flex flex-col">
                      <h3 className="font-title text-[14px] leading-[20px] font-semibold text-on-surface">
                        Firebase Auth &amp; Cloud Firestore
                      </h3>
                      <span className="font-label text-[12px] leading-[16px] font-medium text-on-surface-variant">
                        Verified Google Account · Per-user rules
                      </span>
                    </div>
                  </div>
                  <span className="px-gutter-sm py-0.5 rounded-[4px] bg-success-container text-on-success-container font-label text-[12px] leading-[16px] font-medium shrink-0">
                    Enforced
                  </span>
                </div>
                <p className="font-body text-[13px] leading-[18px] text-on-surface-variant">
                  Signed in as {userProfile.email}. Stores your collections, document chunk vectors, saved research briefs, agents, and evaluations.
                </p>
              </div>
              <footer className="flex items-center justify-between pt-gutter-sm border-t border-outline-variant">
                <span className="font-mono text-[12px] leading-[16px] font-medium text-on-surface-variant tabular-nums">
                  {collectionCount} collection(s) · {chunkCount} chunk(s) synced
                </span>
                <span className="font-mono text-[12px] text-tertiary">
                  Google Verified
                </span>
              </footer>
            </article>
          </div>
        </section>

        {/* Custom User Connectors */}
        <section className="flex flex-col gap-gutter-md">
          <div className="flex flex-wrap items-center justify-between gap-gutter-md">
            <h2 className="font-title text-[16px] leading-[24px] font-semibold text-on-surface">
              Custom connectors ({customConnectors.length})
            </h2>

            {customConnectors.length > 0 && (
              <div className="flex flex-wrap items-center gap-gutter-sm">
                {(
                  [
                    { id: 'all', label: `All (${customConnectors.length})` },
                    { id: 'knowledge', label: 'Knowledge' },
                    { id: 'vector', label: 'Vector & OCR' },
                    { id: 'llm', label: 'LLM & Agents' },
                    { id: 'governance', label: 'Governance' },
                  ] as Array<{ id: FilterTab; label: string }>
                ).map((tab) => {
                  const selected = activeFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveFilter(tab.id)}
                      className={`px-gutter-md py-gutter-xs rounded-[4px] font-label text-[12px] leading-[16px] font-medium transition-colors duration-100 whitespace-nowrap ${
                        selected
                          ? 'bg-primary text-on-primary'
                          : 'bg-surface-container-lowest border border-outline-variant text-on-surface-variant hover:text-on-surface'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
                <input
                  type="search"
                  aria-label="Filter custom connectors"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Filter..."
                  className="px-gutter-md py-gutter-xs rounded-[6px] border border-outline-variant bg-surface-container-lowest font-body text-[12px] text-on-surface focus:outline-none focus:border-primary"
                />
              </div>
            )}
          </div>

          {filteredCustom.length === 0 ? (
            <div className="bg-surface-container-lowest border border-outline-variant rounded-[8px] p-gutter-xl text-center flex flex-col items-center gap-3">
              <p className="font-body text-[13px] text-on-surface-variant">
                {customConnectors.length === 0
                  ? 'No custom connectors added yet. Add an external API or webhook endpoint if needed.'
                  : `No custom connectors match "${searchTerm}".`}
              </p>
              {customConnectors.length === 0 && (
                <button
                  type="button"
                  onClick={() => setAddModalOpen(true)}
                  className="px-gutter-md py-gutter-xs rounded-[6px] bg-primary text-on-primary font-label text-[12px] font-medium"
                >
                  Add custom connector
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg items-stretch">
              {filteredCustom.map((item) => {
                const isAvailable = item.status === 'Available';
                return (
                  <article
                    key={item.id}
                    className={`border border-outline-variant rounded-[6px] p-gutter-lg flex flex-col justify-between gap-gutter-md h-full ${
                      isAvailable
                        ? 'bg-surface-container-low'
                        : 'bg-surface-container-lowest'
                    }`}
                  >
                    <div className="flex flex-col gap-gutter-sm">
                      <div className="flex items-start justify-between gap-gutter-sm">
                        <div className="flex items-center gap-gutter-sm">
                          <div className="w-9 h-9 rounded-[8px] bg-primary-soft text-primary flex items-center justify-center shrink-0">
                            <AppIcon name={item.iconName} className="w-4 h-4" />
                          </div>
                          <div className="flex flex-col">
                            <h3 className="font-title text-[14px] leading-[20px] font-semibold text-on-surface">
                              {item.name}
                            </h3>
                            <span className="font-label text-[12px] leading-[16px] font-medium text-on-surface-variant">
                              {item.subtitle}
                            </span>
                          </div>
                        </div>
                        <span
                          className={`px-gutter-sm py-0.5 rounded-[4px] font-label text-[12px] leading-[16px] font-medium shrink-0 ${
                            isAvailable
                              ? 'bg-surface-container text-on-surface-variant'
                              : 'bg-success-container text-on-success-container'
                          }`}
                        >
                          {item.status}
                        </span>
                      </div>
                      <p className="font-body text-[13px] leading-[18px] text-on-surface-variant">
                        {item.description}
                      </p>
                    </div>

                    <footer className="flex items-center justify-between pt-gutter-sm border-t border-outline-variant">
                      <span className="font-mono text-[12px] leading-[16px] font-medium text-on-surface-variant truncate max-w-[55%]">
                        {item.endpointUrl}
                      </span>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => void handleDeleteConnectorClick(item.id)}
                          className="font-label text-[12px] font-medium text-error hover:underline"
                        >
                          Delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingItem({ ...item })}
                          className="font-label text-[12px] font-medium text-primary hover:underline"
                        >
                          Configure
                        </button>
                      </div>
                    </footer>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Configure Modal */}
      {editingItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="config-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-rail/60 p-4"
          onClick={() => setEditingItem(null)}
        >
          <form
            onSubmit={handleSaveConfig}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-surface-container-lowest border border-outline-variant rounded-[8px] shadow-lg overflow-hidden flex flex-col"
          >
            <header className="flex items-center justify-between px-gutter-xl py-gutter-lg border-b border-outline-variant bg-surface-container-low">
              <div>
                <h2 id="config-modal-title" className="font-title text-[16px] font-semibold text-on-surface">
                  Configure {editingItem.name}
                </h2>
                <p className="font-label text-[12px] text-on-surface-variant">
                  {editingItem.subtitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                aria-label="Close modal"
                className="w-8 h-8 rounded-[6px] flex items-center justify-center text-on-surface-variant hover:bg-surface-container"
              >
                <AppIcon name="close" className="w-4 h-4" />
              </button>
            </header>

            <div className="p-gutter-xl flex flex-col gap-gutter-md">
              <label className="flex flex-col gap-1">
                <span className="font-label text-[12px] font-medium text-on-surface">
                  Endpoint / Resource URI
                </span>
                <input
                  type="text"
                  value={editingItem.endpointUrl}
                  onChange={(e) =>
                    setEditingItem({ ...editingItem, endpointUrl: e.target.value })
                  }
                  className="px-gutter-md py-gutter-sm rounded-[6px] border border-outline-variant bg-surface-container-lowest font-mono text-[12px] text-on-surface focus:outline-none focus:border-primary"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-[12px] font-medium text-on-surface">
                  Sync cadence
                </span>
                <input
                  type="text"
                  value={editingItem.syncCadence}
                  onChange={(e) =>
                    setEditingItem({ ...editingItem, syncCadence: e.target.value })
                  }
                  className="px-gutter-md py-gutter-sm rounded-[6px] border border-outline-variant bg-surface-container-lowest font-body text-[13px] text-on-surface focus:outline-none focus:border-primary"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-[12px] font-medium text-on-surface">
                  Access control policy
                </span>
                <input
                  type="text"
                  value={editingItem.aclMode}
                  onChange={(e) =>
                    setEditingItem({ ...editingItem, aclMode: e.target.value })
                  }
                  className="px-gutter-md py-gutter-sm rounded-[6px] border border-outline-variant bg-surface-container-lowest font-body text-[13px] text-on-surface focus:outline-none focus:border-primary"
                />
              </label>
            </div>

            <footer className="px-gutter-xl py-gutter-md border-t border-outline-variant bg-surface-container-low flex items-center justify-between gap-2">
              {editingItem.status !== 'Available' ? (
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={handleDisconnect}
                  className="px-gutter-md py-gutter-sm rounded-[6px] text-error font-label text-[12px] font-medium hover:bg-error-container disabled:opacity-60 transition-colors"
                >
                  Pause
                </button>
              ) : (
                <span />
              )}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditingItem(null)}
                  className="px-gutter-md py-gutter-sm rounded-[6px] bg-surface-container-lowest border border-outline-variant text-on-surface font-label text-[13px] font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-gutter-lg py-gutter-sm rounded-[6px] bg-primary text-on-primary font-label text-[13px] font-medium hover:bg-primary-container disabled:opacity-60"
                >
                  {isSaving ? 'Saving...' : 'Save changes'}
                </button>
              </div>
            </footer>
          </form>
        </div>
      )}

      {/* Add Connector Modal */}
      {addModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-connector-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-rail/60 p-4"
          onClick={() => setAddModalOpen(false)}
        >
          <form
            onSubmit={handleCreateConnector}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-surface-container-lowest border border-outline-variant rounded-[8px] shadow-lg overflow-hidden flex flex-col"
          >
            <header className="flex items-center justify-between px-gutter-xl py-gutter-lg border-b border-outline-variant bg-surface-container-low">
              <h2 id="add-connector-title" className="font-title text-[16px] font-semibold text-on-surface">
                Add custom connector
              </h2>
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                aria-label="Close modal"
                className="w-8 h-8 rounded-[6px] flex items-center justify-center text-on-surface-variant hover:bg-surface-container"
              >
                <AppIcon name="close" className="w-4 h-4" />
              </button>
            </header>

            <div className="p-gutter-xl flex flex-col gap-gutter-md">
              <label className="flex flex-col gap-1">
                <span className="font-label text-[12px] font-medium text-on-surface">
                  Connector name
                </span>
                <input
                  required
                  type="text"
                  placeholder="e.g. Internal Policy Webhook"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="px-gutter-md py-gutter-sm rounded-[6px] border border-outline-variant bg-surface-container-lowest font-body text-[13px] text-on-surface focus:outline-none focus:border-primary"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                <label className="flex flex-col gap-1">
                  <span className="font-label text-[12px] font-medium text-on-surface">
                    Category
                  </span>
                  <select
                    value={newCategory}
                    onChange={(e) =>
                      setNewCategory(e.target.value as IntegrationCategory)
                    }
                    className="px-gutter-md py-gutter-sm rounded-[6px] border border-outline-variant bg-surface-container-lowest font-body text-[13px] text-on-surface focus:outline-none focus:border-primary"
                  >
                    <option value="knowledge">Knowledge</option>
                    <option value="vector">Vector &amp; OCR</option>
                    <option value="llm">LLM &amp; Agents</option>
                    <option value="governance">Governance</option>
                  </select>
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-[12px] font-medium text-on-surface">
                    Protocol / Subtitle
                  </span>
                  <input
                    type="text"
                    placeholder="REST · Webhook"
                    value={newSubtitle}
                    onChange={(e) => setNewSubtitle(e.target.value)}
                    className="px-gutter-md py-gutter-sm rounded-[6px] border border-outline-variant bg-surface-container-lowest font-body text-[13px] text-on-surface focus:outline-none focus:border-primary"
                  />
                </label>
              </div>

              <label className="flex flex-col gap-1">
                <span className="font-label text-[12px] font-medium text-on-surface">
                  Endpoint URI
                </span>
                <input
                  type="text"
                  placeholder="https://api.example.com/v1/documents"
                  value={newEndpoint}
                  onChange={(e) => setNewEndpoint(e.target.value)}
                  className="px-gutter-md py-gutter-sm rounded-[6px] border border-outline-variant bg-surface-container-lowest font-mono text-[12px] text-on-surface focus:outline-none focus:border-primary"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-[12px] font-medium text-on-surface">
                  Description
                </span>
                <textarea
                  rows={2}
                  placeholder="Describe what this connector integrates..."
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  className="px-gutter-md py-gutter-sm rounded-[6px] border border-outline-variant bg-surface-container-lowest font-body text-[13px] text-on-surface focus:outline-none focus:border-primary"
                />
              </label>
            </div>

            <footer className="px-gutter-xl py-gutter-md border-t border-outline-variant bg-surface-container-low flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                className="px-gutter-md py-gutter-sm rounded-[6px] bg-surface-container-lowest border border-outline-variant text-on-surface font-label text-[13px] font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="px-gutter-lg py-gutter-sm rounded-[6px] bg-primary text-on-primary font-label text-[13px] font-medium hover:bg-primary-container disabled:opacity-60"
              >
                {isSaving ? 'Creating...' : 'Create connector'}
              </button>
            </footer>
          </form>
        </div>
      )}
    </main>
  );
}
