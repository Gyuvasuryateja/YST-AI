import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { auth, googleProvider } from './firebase';
import {
  createPersistedCollection,
  deleteConnector,
  deleteEvalCase,
  deletePersistedChunk,
  deletePersistedCollection,
  deleteResearchAgent,
  deleteResearchBrief,
  ensureUserProfile,
  loadUserWorkspaceData,
  saveDocumentChunksBatch,
  saveResearchBrief,
  upsertConnector,
  upsertEvalCase,
  upsertResearchAgent,
} from './services/firestoreService';
import type {
  CollectionInfo,
  DocumentChunk,
  EvalCase,
  IntegrationItem,
  NavSection,
  RagWorkspaceResult,
  ResearchAgentConfig,
  RetrievalMode,
  UserProfile,
} from './types/workspace';
import { SidebarRail } from './components/SidebarRail';
import { WorkspaceView } from './components/WorkspaceView';
import { IntegrationsView } from './components/IntegrationsView';
import { CollectionsView } from './components/CollectionsView';
import { AgentsView } from './components/AgentsView';
import { EvalsView } from './components/EvalsView';
import { AuthGate } from './components/AuthGate';

function deduplicateChunkList(list: DocumentChunk[]): DocumentChunk[] {
  const seenIds = new Set<string>();
  const seenFingerprints = new Set<string>();
  const result: DocumentChunk[] = [];
  for (const chunk of list) {
    const fp = `${chunk.collectionId}::${chunk.documentTitle.trim().toLowerCase()}::${chunk.excerpt.trim().toLowerCase()}`;
    if (seenIds.has(chunk.id) || seenFingerprints.has(fp)) continue;
    seenIds.add(chunk.id);
    seenFingerprints.add(fp);
    result.push(chunk);
  }
  return result;
}

export default function App() {
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [activeSection, setActiveSection] = useState<NavSection>('workspace');
  const [collections, setCollections] = useState<CollectionInfo[]>([]);
  const [indexedChunks, setIndexedChunks] = useState<DocumentChunk[]>([]);
  const [activeScopeIds, setActiveScopeIds] = useState<string[]>([]);
  const [retrievalMode, setRetrievalMode] = useState<RetrievalMode>('hybrid');
  const [queryInput, setQueryInput] = useState('');
  const [workspaceResult, setWorkspaceResult] =
    useState<RagWorkspaceResult | null>(null);
  const [savedBriefs, setSavedBriefs] = useState<RagWorkspaceResult[]>([]);
  const [isQuerying, setIsQuerying] = useState(false);
  const [queryError, setQueryError] = useState<string | null>(null);
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [selectedChunkId, setSelectedChunkId] = useState('');

  const [customConnectors, setCustomConnectors] = useState<IntegrationItem[]>(
    [],
  );
  const [geminiHealth, setGeminiHealth] = useState<{
    ok: boolean;
    chatModel: string;
    embedModel: string;
    error?: string;
  }>({
    ok: false,
    chatModel: 'gemini-4-hydrogen',
    embedModel: 'gemini-embedding-2',
  });
  const [isCheckingHealth, setIsCheckingHealth] = useState(false);

  const [agents, setAgents] = useState<ResearchAgentConfig[]>([]);
  const [evalCases, setEvalCases] = useState<EvalCase[]>([]);

  const refreshGeminiHealth = useCallback(async () => {
    setIsCheckingHealth(true);
    try {
      const res = await fetch('/api/gemini/health');
      const data = await res.json();
      setGeminiHealth({
        ok: Boolean(data.ok),
        chatModel: data.chatModel || 'gemini-4-hydrogen',
        embedModel: data.embedModel || 'gemini-embedding-2',
        error: data.error,
      });
    } catch {
      setGeminiHealth({
        ok: false,
        chatModel: 'gemini-4-hydrogen',
        embedModel: 'gemini-embedding-2',
        error: 'Unable to reach /api/gemini/health.',
      });
    } finally {
      setIsCheckingHealth(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!firebaseUser) {
        setUserProfile(null);
        setSavedBriefs([]);
        setIndexedChunks([]);
        setCollections([]);
        setActiveScopeIds([]);
        setWorkspaceResult(null);
        setCustomConnectors([]);
        setAgents([]);
        setEvalCases([]);
        setAuthReady(true);
        return;
      }

      if (!firebaseUser.emailVerified) {
        setAuthError(
          'Your Google account email is not verified. Please sign in with a verified Google account.',
        );
        setUserProfile(null);
        await signOut(auth);
        setAuthReady(true);
        return;
      }

      try {
        setAuthError(null);
        const profile = await ensureUserProfile(firebaseUser);
        setUserProfile(profile);

        const bundle = await loadUserWorkspaceData(firebaseUser.uid);
        const dedupedChunks = deduplicateChunkList(bundle.chunks);
        const syncedCols = bundle.collections.map((col) => {
          const docCount = new Set(
            dedupedChunks
              .filter((c) => c.collectionId === col.id)
              .map((c) => c.documentTitle.trim().toLowerCase()),
          ).size;
          return { ...col, docCount };
        });

        setCollections(syncedCols);
        setIndexedChunks(dedupedChunks);
        setActiveScopeIds(syncedCols.map((c) => c.id));
        setSavedBriefs(bundle.briefs);
        setWorkspaceResult(bundle.briefs[0] ?? null);
        if (bundle.briefs[0]?.chunks?.[0]) {
          setSelectedChunkId(bundle.briefs[0].chunks[0].id);
        }
        setCustomConnectors(bundle.connectors);
        setAgents(bundle.agents);
        setEvalCases(bundle.evalCases);
        void refreshGeminiHealth();
      } catch (err) {
        console.error('Failed to hydrate user workspace:', err);
        setAuthError(
          'Unable to load your verified workspace profile. Please try signing in again.',
        );
        setUserProfile(null);
      } finally {
        setAuthReady(true);
      }
    });

    return unsubscribe;
  }, [refreshGeminiHealth]);

  const handleSignIn = async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Google sign-in could not complete.';
      if (msg.includes('auth/popup-closed-by-user')) {
        setAuthError('Google sign-in popup was closed before finishing.');
      } else if (msg.includes('auth/popup-blocked')) {
        setAuthError(
          'Popup was blocked by your browser. Allow popups for this site and click Continue with Google again.',
        );
      } else if (msg.includes('auth/unauthorized-domain')) {
        setAuthError(
          'This domain is not authorized in Firebase Authentication yet. Check Authorized domains in Firebase Console.',
        );
      } else {
        setAuthError(msg);
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    setAuthError(null);
    await signOut(auth);
  };

  const totalUniqueDocs = useMemo(
    () =>
      new Set(
        indexedChunks.map(
          (c) => `${c.collectionId}::${c.documentTitle.trim().toLowerCase()}`,
        ),
      ).size,
    [indexedChunks],
  );

  const activePlatformCount =
    (geminiHealth.ok ? 1 : 0) +
    1 +
    customConnectors.filter((c) => c.status !== 'Available').length;
  const totalPlatformCount = 2 + customConnectors.length;

  const handleToggleScope = (id: string) => {
    setActiveScopeIds((prev) =>
      prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id],
    );
  };

  const handleAddScope = (id: string) => {
    setActiveScopeIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  };

  const handleCycleRetrievalMode = () => {
    setRetrievalMode((prev) =>
      prev === 'hybrid' ? 'dense' : prev === 'dense' ? 'lexical' : 'hybrid',
    );
  };

  const executeRagQuery = async (
    queryText: string,
    deepAudit = false,
    overrideScopes?: string[],
    overrideMode?: RetrievalMode,
  ): Promise<number | null> => {
    if (!userProfile) return null;
    const scopesToUse = overrideScopes ?? activeScopeIds;
    const modeToUse = overrideMode ?? retrievalMode;
    const scopedChunks =
      scopesToUse.length > 0
        ? indexedChunks.filter((c) => scopesToUse.includes(c.collectionId))
        : indexedChunks;
    const scopedDocCount = new Set(
      scopedChunks.map(
        (c) => `${c.collectionId}::${c.documentTitle.trim().toLowerCase()}`,
      ),
    ).size;

    setIsQuerying(true);
    setQueryError(null);
    const startedAt = Date.now();

    try {
      const response = await fetch('/api/rag/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: queryText,
          scopes: scopesToUse,
          retrievalMode: modeToUse,
          deepAudit,
          customChunks: indexedChunks,
          scopedDocCount,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to synthesize RAG brief.');
      }
      const savedBrief = await saveResearchBrief(
        userProfile.uid,
        data as RagWorkspaceResult,
      );
      setSavedBriefs((prev) => [savedBrief, ...prev].slice(0, 20));
      setWorkspaceResult(savedBrief);
      if (savedBrief.chunks.length > 0) {
        setSelectedChunkId(savedBrief.chunks[0].id);
      }
      return Date.now() - startedAt;
    } catch (err) {
      setQueryError(
        err instanceof Error
          ? err.message
          : 'Unable to complete semantic synthesis.',
      );
      return null;
    } finally {
      setIsQuerying(false);
    }
  };

  const handleIngestChunks = async (
    newChunks: DocumentChunk[],
    collectionId: string,
  ) => {
    if (!userProfile) return;
    const mergedChunks = deduplicateChunkList([...newChunks, ...indexedChunks]);
    const chunksToPersist = mergedChunks.filter((c) =>
      newChunks.some((nc) => nc.id === c.id),
    );
    if (chunksToPersist.length === 0) return;

    const nextDocCount = new Set(
      mergedChunks
        .filter((c) => c.collectionId === collectionId)
        .map((c) => c.documentTitle.trim().toLowerCase()),
    ).size;

    const targetCol = collections.find((c) => c.id === collectionId);
    await saveDocumentChunksBatch(
      userProfile.uid,
      chunksToPersist,
      targetCol,
      nextDocCount,
    );

    setIndexedChunks(mergedChunks);
    setCollections((prev) =>
      prev.map((c) =>
        c.id === collectionId
          ? { ...c, docCount: nextDocCount, lastSynced: 'Just now' }
          : c,
      ),
    );
    if (!activeScopeIds.includes(collectionId)) {
      setActiveScopeIds((prev) => [...prev, collectionId]);
    }
  };

  const handleCreateCollection = async (
    colInput: Omit<CollectionInfo, 'id'>,
  ): Promise<CollectionInfo> => {
    if (!userProfile) {
      throw new Error('Authentication required.');
    }
    const created = await createPersistedCollection(userProfile.uid, colInput);
    setCollections((prev) => [...prev, created]);
    setActiveScopeIds((prev) => [...prev, created.id]);
    return created;
  };

  const handleDeleteCollection = async (collectionId: string) => {
    const chunkIds = indexedChunks
      .filter((c) => c.collectionId === collectionId)
      .map((c) => c.id);
    await deletePersistedCollection(collectionId, chunkIds);
    setIndexedChunks((prev) =>
      prev.filter((c) => c.collectionId !== collectionId),
    );
    setCollections((prev) => prev.filter((c) => c.id !== collectionId));
    setActiveScopeIds((prev) => prev.filter((id) => id !== collectionId));
  };

  const handleDeleteChunk = async (chunkId: string, collectionId: string) => {
    const remaining = indexedChunks.filter((c) => c.id !== chunkId);
    const nextDocCount = new Set(
      remaining
        .filter((c) => c.collectionId === collectionId)
        .map((c) => c.documentTitle.trim().toLowerCase()),
    ).size;
    const targetCol = collections.find((c) => c.id === collectionId);
    await deletePersistedChunk(chunkId, targetCol, nextDocCount);
    setIndexedChunks(remaining);
    setCollections((prev) =>
      prev.map((c) =>
        c.id === collectionId
          ? { ...c, docCount: nextDocCount, lastSynced: 'Just now' }
          : c,
      ),
    );
  };

  const handleDeleteBrief = async (briefId: string) => {
    await deleteResearchBrief(briefId);
    const remaining = savedBriefs.filter((b) => b.id !== briefId);
    setSavedBriefs(remaining);
    if (workspaceResult?.id === briefId) {
      setWorkspaceResult(remaining[0] ?? null);
    }
  };

  const handleCreateAgent = async (
    agentInput: Omit<ResearchAgentConfig, 'id'>,
  ) => {
    if (!userProfile) return;
    const saved = await upsertResearchAgent(userProfile.uid, {
      ...agentInput,
      id: `agent_${Date.now()}`,
    });
    setAgents((prev) => [saved, ...prev]);
  };

  const handleRunAgent = async (agent: ResearchAgentConfig) => {
    const validScopes = agent.scopes.filter((id) =>
      collections.some((c) => c.id === id),
    );
    const effectiveScopes =
      validScopes.length > 0 ? validScopes : collections.map((c) => c.id);
    setActiveScopeIds(effectiveScopes);
    setRetrievalMode(agent.retrievalMode);
    setQueryInput(agent.defaultQuery);
    setActiveSection('workspace');
    const durationMs = await executeRagQuery(
      agent.defaultQuery,
      true,
      effectiveScopes,
      agent.retrievalMode,
    );
    if (durationMs !== null && userProfile) {
      const updatedAgent: ResearchAgentConfig = {
        ...agent,
        lastRun: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
        avgLatency: `${(durationMs / 1000).toFixed(2)}s`,
      };
      await handleUpdateAgent(updatedAgent);
    }
  };

  const handleUpdateAgent = async (updated: ResearchAgentConfig) => {
    if (!userProfile) return;
    const saved = await upsertResearchAgent(userProfile.uid, updated);
    setAgents((prev) => prev.map((a) => (a.id === updated.id ? saved : a)));
  };

  const handleDeleteAgent = async (agentId: string) => {
    await deleteResearchAgent(agentId);
    setAgents((prev) => prev.filter((a) => a.id !== agentId));
  };

  const handleSearchInCollection = (collectionId: string, query: string) => {
    const nextScopes = [collectionId];
    setActiveScopeIds(nextScopes);
    setQueryInput(query);
    setActiveSection('workspace');
    void executeRagQuery(query, false, nextScopes, retrievalMode);
  };

  const handleUpdateConnector = async (updated: IntegrationItem) => {
    if (!userProfile) return;
    const saved = await upsertConnector(userProfile.uid, updated);
    setCustomConnectors((prev) =>
      prev.map((item) => (item.id === updated.id ? saved : item)),
    );
  };

  const handleAddConnector = async (created: IntegrationItem) => {
    if (!userProfile) return;
    const saved = await upsertConnector(userProfile.uid, created);
    setCustomConnectors((prev) => [saved, ...prev]);
  };

  const handleDeleteConnector = async (connectorId: string) => {
    await deleteConnector(connectorId);
    setCustomConnectors((prev) => prev.filter((c) => c.id !== connectorId));
  };

  const handleCreateAndRunEval = async (evalCase: EvalCase) => {
    if (!userProfile) return;
    const saved = await upsertEvalCase(userProfile.uid, evalCase);
    setEvalCases((prev) => [saved, ...prev]);
  };

  const handleUpdateEvalCase = async (id: string, patch: Partial<EvalCase>) => {
    if (!userProfile) return;
    const current = evalCases.find((c) => c.id === id);
    if (!current) return;
    const merged: EvalCase = { ...current, ...patch };
    const saved = await upsertEvalCase(userProfile.uid, merged);
    setEvalCases((prev) => prev.map((c) => (c.id === id ? saved : c)));
  };

  const handleDeleteEvalCase = async (evalId: string) => {
    await deleteEvalCase(evalId);
    setEvalCases((prev) => prev.filter((e) => e.id !== evalId));
  };

  if (!authReady || !userProfile) {
    return (
      <AuthGate
        authReady={authReady}
        authLoading={authLoading}
        authError={authError}
        onContinueWithGoogle={handleSignIn}
      />
    );
  }

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-[240px_minmax(0,1fr)]">
      <SidebarRail
        activeSection={activeSection}
        onNavigate={setActiveSection}
        collections={collections}
        activeScopeIds={activeScopeIds}
        onToggleScope={handleToggleScope}
        activeConnectorCount={activePlatformCount}
        totalConnectorCount={totalPlatformCount}
        indexedDocCount={totalUniqueDocs}
        indexedChunkCount={indexedChunks.length}
        userProfile={userProfile}
        authLoading={authLoading}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
      />

      {activeSection === 'workspace' && (
        <WorkspaceView
          result={workspaceResult}
          savedBriefs={savedBriefs}
          onSelectSavedBrief={(brief) => {
            setWorkspaceResult(brief);
            setQueryInput(brief.query);
            if (brief.chunks.length > 0) {
              setSelectedChunkId(brief.chunks[0].id);
            }
          }}
          onDeleteSavedBrief={handleDeleteBrief}
          queryInput={queryInput}
          onQueryInputChange={setQueryInput}
          collections={collections}
          totalChunksCount={indexedChunks.length}
          totalDocsCount={totalUniqueDocs}
          activeScopeIds={activeScopeIds}
          onRemoveScope={handleToggleScope}
          onAddScope={handleAddScope}
          retrievalMode={retrievalMode}
          onCycleRetrievalMode={handleCycleRetrievalMode}
          isLoading={isQuerying}
          errorMessage={queryError}
          onRunQuery={(q, deep) => void executeRagQuery(q, deep)}
          onNavigateToCollections={() => setActiveSection('collections')}
          inspectorOpen={inspectorOpen}
          onToggleInspector={setInspectorOpen}
          selectedChunkId={selectedChunkId}
          onSelectChunk={setSelectedChunkId}
        />
      )}

      {activeSection === 'integrations' && (
        <IntegrationsView
          customConnectors={customConnectors}
          geminiHealth={geminiHealth}
          isCheckingHealth={isCheckingHealth}
          onRefreshGeminiHealth={refreshGeminiHealth}
          userProfile={userProfile}
          collectionCount={collections.length}
          chunkCount={indexedChunks.length}
          onUpdateConnector={handleUpdateConnector}
          onAddConnector={handleAddConnector}
          onDeleteConnector={handleDeleteConnector}
        />
      )}

      {activeSection === 'collections' && (
        <CollectionsView
          collections={collections}
          chunks={indexedChunks}
          activeScopeIds={activeScopeIds}
          onToggleScope={handleToggleScope}
          onIngestChunks={handleIngestChunks}
          onCreateCollection={handleCreateCollection}
          onDeleteCollection={handleDeleteCollection}
          onDeleteChunk={handleDeleteChunk}
          onSearchInCollection={handleSearchInCollection}
        />
      )}

      {activeSection === 'agents' && (
        <AgentsView
          agents={agents}
          collections={collections}
          hasIndexedDocs={indexedChunks.length > 0}
          onCreateAgent={handleCreateAgent}
          onRunAgent={(agent) => void handleRunAgent(agent)}
          onUpdateAgent={handleUpdateAgent}
          onDeleteAgent={handleDeleteAgent}
        />
      )}

      {activeSection === 'audits' && (
        <EvalsView
          evalCases={evalCases}
          chunks={indexedChunks}
          onCreateAndRunEval={handleCreateAndRunEval}
          onUpdateEvalCase={handleUpdateEvalCase}
          onDeleteEvalCase={handleDeleteEvalCase}
        />
      )}
    </div>
  );
}
