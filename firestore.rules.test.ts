/**
 * Security Rule Verification Matrix for YST AI Enterprise Suite
 * Covers the 12 adversarial payloads specified in security_spec.md.
 */
export const DIRTY_DOZEN_PAYLOADS = [
  { name: 'unauthenticated-write', collection: 'documentChunks', expected: 'PERMISSION_DENIED' },
  { name: 'unverified-email-create', collection: 'knowledgeCollections', expected: 'PERMISSION_DENIED' },
  { name: 'identity-spoofing-ownerId', collection: 'documentChunks', expected: 'PERMISSION_DENIED' },
  { name: 'privilege-escalation-role', collection: 'users', expected: 'PERMISSION_DENIED' },
  { name: 'shadow-field-injection', collection: 'researchBriefs', expected: 'PERMISSION_DENIED' },
  { name: 'id-poisoning-129-chars', collection: 'knowledgeCollections', expected: 'PERMISSION_DENIED' },
  { name: 'timestamp-spoofing', collection: 'researchBriefs', expected: 'PERMISSION_DENIED' },
  { name: 'cross-tenant-pii-read', collection: 'users', expected: 'PERMISSION_DENIED' },
  { name: 'blanket-list-scraping', collection: 'researchBriefs', expected: 'PERMISSION_DENIED' },
  { name: 'immutable-ownerId-mutation', collection: 'connectors', expected: 'PERMISSION_DENIED' },
  { name: 'oversized-excerpt-poisoning', collection: 'documentChunks', expected: 'PERMISSION_DENIED' },
  { name: 'unbounded-embedding-array', collection: 'documentChunks', expected: 'PERMISSION_DENIED' },
] as const;
