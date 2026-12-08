export type NavSection =
  | 'workspace'
  | 'collections'
  | 'agents'
  | 'audits'
  | 'integrations';

export type RetrievalMode = 'hybrid' | 'dense' | 'lexical';

export type ClauseStatus = 'Conflict' | 'Review' | 'Aligned';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  role: 'Compliance Counsel' | 'Research Analyst';
}

export interface CollectionInfo {
  id: string;
  name: string;
  docCount: number;
  description: string;
  aclGroup: string;
  lastSynced: string;
  embeddingModel: string;
  isPersisted?: boolean;
}

export interface DocumentChunk {
  id: string;
  citationNumber: number;
  label: string;
  chunkCode: string;
  documentTitle: string;
  collectionId: string;
  page: number;
  score: number;
  excerpt: string;
  highlightTerm: string;
  fullContextBefore: string;
  fullContextAfter: string;
  ocrConfidence: string;
  embeddingModel: string;
  chunkingRule: string;
  indexedAgo: string;
  aclGroup: string;
  embedding?: number[];
}

export interface ClauseComparisonRow {
  agreement: string;
  currentTerm: string;
  status: ClauseStatus;
  sourceCode: string;
  page: number;
  targetChunkId: string;
}

export interface SynthesisParagraph {
  segments: Array<
    | { type: 'text'; content: string; bold?: boolean }
    | { type: 'citation'; chunkId: string; label: string }
  >;
}

export interface TraceHop {
  step: number;
  phase: string;
  detail: string;
  candidatesIn: number;
  candidatesOut: number;
  durationMs: number;
}

export interface RagWorkspaceResult {
  id?: string;
  createdAtLabel?: string;
  query: string;
  auditTitle: string;
  groundedBadge: string;
  scopedDocCount: number;
  retrievalLabel: string;
  agentSummaryTitle: string;
  agentSummaryMetrics: string;
  briefKicker: string;
  briefHeadline: string;
  paragraphs: SynthesisParagraph[];
  clauses: ClauseComparisonRow[];
  chunks: DocumentChunk[];
  traceHops: TraceHop[];
}

export type IntegrationCategory = 'knowledge' | 'vector' | 'llm' | 'governance';

export type IntegrationStatus = 'Connected' | 'Active' | 'Enforced' | 'Available';

export interface IntegrationItem {
  id: string;
  name: string;
  subtitle: string;
  category: IntegrationCategory;
  groupSection: 'knowledge' | 'vector' | 'llm';
  status: IntegrationStatus;
  description: string;
  metricText: string;
  iconName: string;
  endpointUrl: string;
  syncCadence: string;
  aclMode: string;
}

export interface ResearchAgentConfig {
  id: string;
  name: string;
  role: string;
  description: string;
  defaultQuery: string;
  scopes: string[];
  retrievalMode: RetrievalMode;
  hopDepth: number;
  lastRun: string;
  avgLatency: string;
}

export interface EvalCase {
  id: string;
  query: string;
  expectedCitation: string;
  faithfulness: number;
  contextRecall: number;
  precisionAt4: number;
  ocrConfidence: number;
  status: 'Passed' | 'Needs Review';
}
