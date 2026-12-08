import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  CollectionInfo,
  DocumentChunk,
  EvalCase,
  IntegrationItem,
  RagWorkspaceResult,
  ResearchAgentConfig,
  UserProfile,
} from '../types/workspace';

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return cleaned || `id_${Date.now()}`;
}

export async function ensureUserProfile(user: User): Promise<UserProfile> {
  const uid = sanitizeId(user.uid);
  const path = `users/${uid}`;
  try {
    const ref = doc(db, 'users', uid);
    const snap = await getDoc(ref);
    const displayName = (user.displayName || user.email || 'Compliance Counsel').slice(0, 120);
    const email = (user.email || 'user@enterprise.local').slice(0, 160);

    if (!snap.exists()) {
      const payload = {
        uid,
        displayName,
        email,
        role: 'Compliance Counsel' as const,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(ref, payload);
      return {
        uid,
        displayName,
        email,
        role: 'Compliance Counsel',
      };
    }

    const existing = snap.data();
    return {
      uid,
      displayName: String(existing.displayName || displayName),
      email: String(existing.email || email),
      role:
        existing.role === 'Research Analyst'
          ? 'Research Analyst'
          : 'Compliance Counsel',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export interface PersistedWorkspaceBundle {
  collections: CollectionInfo[];
  chunks: DocumentChunk[];
  briefs: RagWorkspaceResult[];
  connectors: IntegrationItem[];
  agents: ResearchAgentConfig[];
  evalCases: EvalCase[];
}

export async function loadUserWorkspaceData(
  uid: string,
): Promise<PersistedWorkspaceBundle> {
  const safeUid = sanitizeId(uid);

  let collections: CollectionInfo[] = [];
  let chunks: DocumentChunk[] = [];
  let briefs: RagWorkspaceResult[] = [];
  let connectors: IntegrationItem[] = [];
  let agents: ResearchAgentConfig[] = [];
  let evalCases: EvalCase[] = [];

  try {
    const qCols = query(
      collection(db, 'knowledgeCollections'),
      where('ownerId', '==', safeUid),
      limit(50),
    );
    const snap = await getDocs(qCols);
    collections = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        name: String(data.name),
        docCount: Number(data.docCount ?? 0),
        description: String(data.description),
        aclGroup: String(data.aclGroup),
        lastSynced: String(data.lastSynced),
        embeddingModel: String(data.embeddingModel),
        isPersisted: true,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'knowledgeCollections');
  }

  try {
    const qChunks = query(
      collection(db, 'documentChunks'),
      where('ownerId', '==', safeUid),
      limit(120),
    );
    const snap = await getDocs(qChunks);
    const seenFingerprints = new Set<string>();
    const loadedChunks: DocumentChunk[] = [];
    for (const d of snap.docs) {
      const data = d.data();
      const docTitle = String(data.documentTitle);
      const colId = String(data.collectionId);
      const excerpt = String(data.excerpt);
      const fp = `${colId}::${docTitle.trim().toLowerCase()}::${excerpt.trim().toLowerCase()}`;
      if (seenFingerprints.has(fp)) continue;
      seenFingerprints.add(fp);
      loadedChunks.push({
        id: d.id,
        citationNumber: 1,
        label: String(data.label),
        chunkCode: String(data.chunkCode),
        documentTitle: docTitle,
        collectionId: colId,
        page: Number(data.page ?? 1),
        score: 0.92,
        excerpt,
        highlightTerm: String(data.highlightTerm ?? ''),
        fullContextBefore: String(data.fullContextBefore ?? ''),
        fullContextAfter: String(data.fullContextAfter ?? ''),
        ocrConfidence: String(data.ocrConfidence ?? '99.4%'),
        embeddingModel: String(data.embeddingModel ?? 'gemini-embedding-2'),
        chunkingRule: String(data.chunkingRule ?? 'Clause · 512t'),
        indexedAgo: 'Saved',
        aclGroup: String(data.aclGroup ?? 'Legal-Procurement'),
        embedding: Array.isArray(data.embedding) ? data.embedding : undefined,
      });
    }
    chunks = loadedChunks;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'documentChunks');
  }

  try {
    const qBriefs = query(
      collection(db, 'researchBriefs'),
      where('ownerId', '==', safeUid),
      orderBy('createdAt', 'desc'),
      limit(20),
    );
    const snap = await getDocs(qBriefs);
    briefs = snap.docs.map((d) => {
      const data = d.data();
      const ts = data.createdAt?.toDate ? data.createdAt.toDate() : null;
      return {
        id: d.id,
        createdAtLabel: ts ? ts.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Saved',
        query: String(data.query),
        auditTitle: String(data.auditTitle),
        groundedBadge: String(data.groundedBadge),
        scopedDocCount: Number(data.scopedDocCount ?? 0),
        retrievalLabel: String(data.retrievalLabel),
        agentSummaryTitle: String(data.agentSummaryTitle),
        agentSummaryMetrics: String(data.agentSummaryMetrics),
        briefKicker: String(data.briefKicker),
        briefHeadline: String(data.briefHeadline),
        paragraphs: Array.isArray(data.paragraphs) ? data.paragraphs : [],
        clauses: Array.isArray(data.clauses) ? data.clauses : [],
        chunks: Array.isArray(data.chunksSnapshot) ? data.chunksSnapshot : [],
        traceHops: Array.isArray(data.traceHops) ? data.traceHops : [],
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'researchBriefs');
  }

  try {
    const qConnectors = query(
      collection(db, 'connectors'),
      where('ownerId', '==', safeUid),
      limit(50),
    );
    const snap = await getDocs(qConnectors);
    connectors = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        name: String(data.name),
        subtitle: String(data.subtitle),
        category: data.category,
        groupSection: data.groupSection,
        status: data.status,
        description: String(data.description),
        metricText: String(data.metricText),
        iconName: String(data.iconName),
        endpointUrl: String(data.endpointUrl),
        syncCadence: String(data.syncCadence),
        aclMode: String(data.aclMode),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'connectors');
  }

  try {
    const qAgents = query(
      collection(db, 'researchAgents'),
      where('ownerId', '==', safeUid),
      limit(20),
    );
    const snap = await getDocs(qAgents);
    agents = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        name: String(data.name),
        role: String(data.role),
        description: String(data.description),
        defaultQuery: String(data.defaultQuery),
        scopes: Array.isArray(data.scopes) ? data.scopes : [],
        retrievalMode: data.retrievalMode,
        hopDepth: Number(data.hopDepth ?? 3),
        lastRun: String(data.lastRun),
        avgLatency: String(data.avgLatency),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'researchAgents');
  }

  try {
    const qEvals = query(
      collection(db, 'evalCases'),
      where('ownerId', '==', safeUid),
      limit(25),
    );
    const snap = await getDocs(qEvals);
    evalCases = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        query: String(data.query),
        expectedCitation: String(data.expectedCitation),
        faithfulness: Number(data.faithfulness),
        contextRecall: Number(data.contextRecall),
        precisionAt4: Number(data.precisionAt4),
        ocrConfidence: Number(data.ocrConfidence),
        status: data.status,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'evalCases');
  }

  return { collections, chunks, briefs, connectors, agents, evalCases };
}

export async function createPersistedCollection(
  uid: string,
  col: Omit<CollectionInfo, 'id'>,
): Promise<CollectionInfo> {
  const safeUid = sanitizeId(uid);
  const id = sanitizeId(`col_${Date.now()}`);
  const path = `knowledgeCollections/${id}`;
  try {
    await setDoc(doc(db, 'knowledgeCollections', id), {
      ownerId: safeUid,
      name: col.name.slice(0, 120),
      description: col.description.slice(0, 500),
      aclGroup: col.aclGroup.slice(0, 80),
      embeddingModel: col.embeddingModel.slice(0, 60),
      docCount: Math.max(0, Math.floor(col.docCount)),
      lastSynced: col.lastSynced.slice(0, 60),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { ...col, id, isPersisted: true };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deletePersistedCollection(
  collectionId: string,
  chunkIdsInCollection: string[],
): Promise<void> {
  const id = sanitizeId(collectionId);
  try {
    const batch = writeBatch(db);
    for (const chunkId of chunkIdsInCollection) {
      batch.delete(doc(db, 'documentChunks', sanitizeId(chunkId)));
    }
    batch.delete(doc(db, 'knowledgeCollections', id));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `knowledgeCollections/${id}`);
  }
}

export async function saveDocumentChunksBatch(
  uid: string,
  chunks: DocumentChunk[],
  persistedCollection?: CollectionInfo,
  nextDocCount?: number,
): Promise<void> {
  const safeUid = sanitizeId(uid);
  try {
    const batch = writeBatch(db);
    for (const chunk of chunks) {
      const id = sanitizeId(chunk.id);
      const ref = doc(db, 'documentChunks', id);
      batch.set(ref, {
        ownerId: safeUid,
        collectionId: sanitizeId(chunk.collectionId),
        documentTitle: chunk.documentTitle.slice(0, 200),
        label: chunk.label.slice(0, 80),
        chunkCode: chunk.chunkCode.slice(0, 40),
        page: Math.max(1, Math.min(10000, Math.floor(chunk.page))),
        excerpt: chunk.excerpt.slice(0, 4000),
        highlightTerm: (chunk.highlightTerm || '').slice(0, 200),
        fullContextBefore: (chunk.fullContextBefore || '').slice(0, 2000),
        fullContextAfter: (chunk.fullContextAfter || '').slice(0, 2000),
        ocrConfidence: chunk.ocrConfidence.slice(0, 20),
        embeddingModel: chunk.embeddingModel.slice(0, 60),
        chunkingRule: chunk.chunkingRule.slice(0, 60),
        aclGroup: chunk.aclGroup.slice(0, 80),
        embedding: (chunk.embedding ?? []).slice(0, 768),
        createdAt: serverTimestamp(),
      });
    }

    if (persistedCollection?.isPersisted) {
      const colRef = doc(db, 'knowledgeCollections', sanitizeId(persistedCollection.id));
      batch.update(colRef, {
        docCount:
          typeof nextDocCount === 'number'
            ? nextDocCount
            : persistedCollection.docCount + 1,
        lastSynced: 'Just now',
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'documentChunks');
  }
}

export async function deletePersistedChunk(
  chunkId: string,
  collectionToUpdate?: CollectionInfo,
  nextDocCount?: number,
): Promise<void> {
  const id = sanitizeId(chunkId);
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'documentChunks', id));
    if (collectionToUpdate?.isPersisted && typeof nextDocCount === 'number') {
      batch.update(
        doc(db, 'knowledgeCollections', sanitizeId(collectionToUpdate.id)),
        {
          docCount: Math.max(0, nextDocCount),
          lastSynced: 'Just now',
          updatedAt: serverTimestamp(),
        },
      );
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `documentChunks/${id}`);
  }
}

export async function saveResearchBrief(
  uid: string,
  brief: RagWorkspaceResult,
): Promise<RagWorkspaceResult> {
  const safeUid = sanitizeId(uid);
  const id = sanitizeId(`brief_${Date.now()}`);
  const path = `researchBriefs/${id}`;
  try {
    // Strip large embedding vectors from chunksSnapshot to keep brief docs compact (< 20 KiB)
    const compactChunks = brief.chunks.slice(0, 8).map((c) => ({
      id: c.id,
      citationNumber: c.citationNumber,
      label: c.label,
      chunkCode: c.chunkCode,
      documentTitle: c.documentTitle,
      collectionId: c.collectionId,
      page: c.page,
      score: c.score,
      excerpt: c.excerpt.slice(0, 1200),
      highlightTerm: c.highlightTerm,
      fullContextBefore: c.fullContextBefore.slice(0, 600),
      fullContextAfter: c.fullContextAfter.slice(0, 600),
      ocrConfidence: c.ocrConfidence,
      embeddingModel: c.embeddingModel,
      chunkingRule: c.chunkingRule,
      indexedAgo: c.indexedAgo,
      aclGroup: c.aclGroup,
    }));

    await setDoc(doc(db, 'researchBriefs', id), {
      ownerId: safeUid,
      query: brief.query.slice(0, 1000),
      auditTitle: brief.auditTitle.slice(0, 160),
      groundedBadge: brief.groundedBadge.slice(0, 40),
      scopedDocCount: Math.max(0, Math.floor(brief.scopedDocCount)),
      retrievalLabel: brief.retrievalLabel.slice(0, 80),
      agentSummaryTitle: brief.agentSummaryTitle.slice(0, 160),
      agentSummaryMetrics: brief.agentSummaryMetrics.slice(0, 160),
      briefKicker: brief.briefKicker.slice(0, 120),
      briefHeadline: brief.briefHeadline.slice(0, 300),
      paragraphs: brief.paragraphs.slice(0, 10),
      clauses: brief.clauses.slice(0, 12),
      chunksSnapshot: compactChunks,
      traceHops: brief.traceHops.slice(0, 8),
      createdAt: serverTimestamp(),
    });

    return {
      ...brief,
      id,
      createdAtLabel: new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      }),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteResearchBrief(briefId: string): Promise<void> {
  const id = sanitizeId(briefId);
  try {
    await deleteDoc(doc(db, 'researchBriefs', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `researchBriefs/${id}`);
  }
}

export async function upsertConnector(
  uid: string,
  item: IntegrationItem,
): Promise<IntegrationItem> {
  const safeUid = sanitizeId(uid);
  const id = sanitizeId(
    item.id.startsWith(`${safeUid.slice(0, 12)}_`)
      ? item.id
      : `${safeUid.slice(0, 12)}_${item.id}`,
  );
  const path = `connectors/${id}`;
  try {
    const ref = doc(db, 'connectors', id);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        ownerId: safeUid,
        name: item.name.slice(0, 120),
        subtitle: item.subtitle.slice(0, 120),
        category: item.category,
        groupSection: item.groupSection,
        status: item.status,
        description: item.description.slice(0, 400),
        metricText: item.metricText.slice(0, 100),
        iconName: item.iconName.slice(0, 60),
        endpointUrl: item.endpointUrl.slice(0, 300),
        syncCadence: item.syncCadence.slice(0, 120),
        aclMode: item.aclMode.slice(0, 120),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        status: item.status,
        metricText: item.metricText.slice(0, 100),
        endpointUrl: item.endpointUrl.slice(0, 300),
        syncCadence: item.syncCadence.slice(0, 120),
        aclMode: item.aclMode.slice(0, 120),
        updatedAt: serverTimestamp(),
      });
    }
    return { ...item, id };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteConnector(connectorId: string): Promise<void> {
  const id = sanitizeId(connectorId);
  try {
    await deleteDoc(doc(db, 'connectors', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `connectors/${id}`);
  }
}

export async function upsertResearchAgent(
  uid: string,
  agent: ResearchAgentConfig,
): Promise<ResearchAgentConfig> {
  const safeUid = sanitizeId(uid);
  const id = sanitizeId(
    agent.id.startsWith(`${safeUid.slice(0, 12)}_`)
      ? agent.id
      : `${safeUid.slice(0, 12)}_${agent.id}`,
  );
  const path = `researchAgents/${id}`;
  try {
    const ref = doc(db, 'researchAgents', id);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        ownerId: safeUid,
        name: agent.name.slice(0, 120),
        role: agent.role.slice(0, 120),
        description: agent.description.slice(0, 500),
        defaultQuery: agent.defaultQuery.slice(0, 1000),
        scopes: agent.scopes.slice(0, 10),
        retrievalMode: agent.retrievalMode,
        hopDepth: Math.max(1, Math.min(6, Math.floor(agent.hopDepth))),
        lastRun: agent.lastRun.slice(0, 60),
        avgLatency: agent.avgLatency.slice(0, 40),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        defaultQuery: agent.defaultQuery.slice(0, 1000),
        scopes: agent.scopes.slice(0, 10),
        retrievalMode: agent.retrievalMode,
        hopDepth: Math.max(1, Math.min(6, Math.floor(agent.hopDepth))),
        lastRun: agent.lastRun.slice(0, 60),
        avgLatency: agent.avgLatency.slice(0, 40),
        updatedAt: serverTimestamp(),
      });
    }
    return { ...agent, id };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteResearchAgent(agentId: string): Promise<void> {
  const id = sanitizeId(agentId);
  try {
    await deleteDoc(doc(db, 'researchAgents', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `researchAgents/${id}`);
  }
}

export async function upsertEvalCase(
  uid: string,
  evalItem: EvalCase,
): Promise<EvalCase> {
  const safeUid = sanitizeId(uid);
  const id = sanitizeId(
    evalItem.id.startsWith(`${safeUid.slice(0, 12)}_`)
      ? evalItem.id
      : `${safeUid.slice(0, 12)}_${evalItem.id}`,
  );
  const path = `evalCases/${id}`;
  try {
    const ref = doc(db, 'evalCases', id);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        ownerId: safeUid,
        query: evalItem.query.slice(0, 1000),
        expectedCitation: evalItem.expectedCitation.slice(0, 200),
        faithfulness: evalItem.faithfulness,
        contextRecall: evalItem.contextRecall,
        precisionAt4: evalItem.precisionAt4,
        ocrConfidence: evalItem.ocrConfidence,
        status: evalItem.status,
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        faithfulness: evalItem.faithfulness,
        contextRecall: evalItem.contextRecall,
        precisionAt4: evalItem.precisionAt4,
        status: evalItem.status,
        updatedAt: serverTimestamp(),
      });
    }
    return { ...evalItem, id };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteEvalCase(evalId: string): Promise<void> {
  const id = sanitizeId(evalId);
  try {
    await deleteDoc(doc(db, 'evalCases', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `evalCases/${id}`);
  }
}
