# Security Specification — YST AI Enterprise Suite

## 1. Data Invariants
1. Every user-created resource (`knowledgeCollections`, `documentChunks`, `researchBriefs`, `connectors`, `researchAgents`, `evalCases`) must belong to an authenticated, email-verified user via `ownerId == request.auth.uid`.
2. User profile documents (`/users/{userId}`) contain PII (`email`) and are strictly readable and writable only by `userId == request.auth.uid` (or an admin). Users cannot self-assign `role: "Admin"` or modify immutable `uid` / `createdAt` fields.
3. All document IDs (`{userId}`, `{collectionId}`, `{chunkId}`, `{briefId}`, `{connectorId}`, `{agentId}`, `{evalId}`) must pass `isValidId()` (`^[a-zA-Z0-9_\-]+$`, max 128 chars).
4. All `createdAt` and `updatedAt` timestamps must equal `request.time`.
5. All strings and arrays have strict `.size()` upper bounds, and all writes enforce exact `keys().hasAll(...) && keys().hasOnly(...)` on `create` and `affectedKeys().hasOnly(...)` on `update`.
6. Every `allow list` rule enforces `resource.data.ownerId == request.auth.uid` directly on the rule side.

## 2. Dirty Dozen Adversarial Payloads
1. Unauthenticated read/write to `/documentChunks/chk_1` -> PERMISSION_DENIED
2. Unverified email (`email_verified: false`) attempting create on `/knowledgeCollections/col_1` -> PERMISSION_DENIED
3. Identity spoofing: `ownerId` set to another user's UID -> PERMISSION_DENIED
4. Privilege escalation: User creating `/users/{uid}` with `role: "Admin"` -> PERMISSION_DENIED
5. Shadow field injection: Adding `isApproved: true` on `/researchBriefs/{id}` create -> PERMISSION_DENIED
6. ID poisoning: Document ID longer than 128 chars or containing invalid characters -> PERMISSION_DENIED
7. Timestamp spoofing: Setting `createdAt` to a client timestamp != `request.time` -> PERMISSION_DENIED
8. Cross-tenant PII read: Authenticated User B calling `get` on `/users/{userA}` -> PERMISSION_DENIED
9. Blanket list scraping: Querying `/researchBriefs` without filtering by `ownerId == request.auth.uid` -> PERMISSION_DENIED
10. Immutable field mutation: Changing `ownerId` or `createdAt` during an `update` -> PERMISSION_DENIED
11. Resource poisoning: Submitting a 10,000-character string into `query` or `excerpt` beyond max bounds -> PERMISSION_DENIED
12. Unbounded array injection: Submitting > 768 elements in `embedding` or > 12 clauses in `researchBriefs` -> PERMISSION_DENIED
