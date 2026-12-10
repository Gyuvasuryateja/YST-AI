import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import type { CollectionInfo, DocumentChunk } from '../types/workspace';
import { AppIcon } from './AppIcon';

interface CollectionsViewProps {
  collections: CollectionInfo[];
  chunks: DocumentChunk[];
  activeScopeIds: string[];
  onToggleScope: (id: string) => void;
  onIngestChunks: (
    chunks: DocumentChunk[],
    collectionId: string,
  ) => Promise<void>;
  onCreateCollection: (col: Omit<CollectionInfo, 'id'>) => Promise<CollectionInfo>;
  onDeleteCollection: (collectionId: string) => Promise<void>;
  onDeleteChunk: (chunkId: string, collectionId: string) => Promise<void>;
  onSearchInCollection: (collectionId: string, query: string) => void;
}

export function CollectionsView({
  collections,
  chunks,
  activeScopeIds,
  onToggleScope,
  onIngestChunks,
  onCreateCollection,
  onDeleteCollection,
  onDeleteChunk,
  onSearchInCollection,
}: CollectionsViewProps) {
  const [selectedCollectionId, setSelectedCollectionId] = useState<string>(
    collections[0]?.id ?? '',
  );
  const [ingestOpen, setIngestOpen] = useState(false);
  const [newColOpen, setNewColOpen] = useState(false);

  const [docTitle, setDocTitle] = useState('');
  const [excerptText, setExcerptText] = useState('');
  const [selectedFile, setSelectedFile] = useState<{
    name: string;
    mimeType: string;
    base64Data?: string;
    textContent?: string;
  } | null>(null);
  const [isIngesting, setIsIngesting] = useState(false);
  const [ingestError, setIngestError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [colName, setColName] = useState('');
  const [colDesc, setColDesc] = useState('');
  const [colAcl, setColAcl] = useState('Legal-Procurement');
  const [colError, setColError] = useState<string | null>(null);
  const [isCreatingCol, setIsCreatingCol] = useState(false);
  const [deletingColId, setDeletingColId] = useState<string | null>(null);
  const [pageError, setPageError] = useState<string | null>(null);

  const selectedCollection =
    collections.find((c) => c.id === selectedCollectionId) ??
    collections[0] ??
    null;
  const collectionChunks = selectedCollection
    ? chunks.filter((c) => c.collectionId === selectedCollection.id)
    : [];

  const totalUniqueDocs = new Set(
    chunks.map((c) => `${c.collectionId}::${c.documentTitle.trim().toLowerCase()}`),
  ).size;

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIngestError(null);
    if (file.size > 10 * 1024 * 1024) {
      setIngestError('File size must be under 10 MB.');
      return;
    }

    if (!docTitle) {
      setDocTitle(file.name);
    }

    const isTextLike =
      file.type.startsWith('text/') ||
      /\.(txt|md|csv|json|log)$/i.test(file.name);

    const reader = new FileReader();
    reader.onload = () => {
      if (isTextLike) {
        setSelectedFile({
          name: file.name,
          mimeType: file.type || 'text/plain',
          textContent: String(reader.result ?? ''),
        });
      } else {
        const resultStr = String(reader.result ?? '');
        const base64 = resultStr.includes(',')
          ? resultStr.split(',')[1]
          : resultStr;
        setSelectedFile({
          name: file.name,
          mimeType: file.type || 'application/pdf',
          base64Data: base64,
        });
      }
    };
    if (isTextLike) {
      reader.readAsText(file);
    } else {
      reader.readAsDataURL(file);
    }
  };

  const handleIngest = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedCollection) return;
    const titleToUse = docTitle.trim() || selectedFile?.name || '';
    if (!titleToUse) {
      setIngestError('Document title or file upload is required.');
      return;
    }
    if (!selectedFile && !excerptText.trim()) {
      setIngestError('Upload a PDF/image/text file or paste clause text.');
      return;
    }

    const duplicateDocExists = collectionChunks.some(
      (c) => c.documentTitle.trim().toLowerCase() === titleToUse.toLowerCase(),
    );
    if (duplicateDocExists) {
      setIngestError(
        `"${titleToUse}" is already indexed in "${selectedCollection.name}". Rename the document or remove its existing chunks first.`,
      );
      return;
    }

    setIsIngesting(true);
    setIngestError(null);
    try {
      const response = await fetch('/api/documents/ingest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileName: titleToUse,
          mimeType: selectedFile?.mimeType,
          base64Data: selectedFile?.base64Data,
          textContent: selectedFile?.textContent || excerptText.trim(),
          collectionId: selectedCollection.id,
          aclGroup: selectedCollection.aclGroup,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Document OCR & embedding failed.');
      }

      await onIngestChunks(data.chunks as DocumentChunk[], selectedCollection.id);
      setDocTitle('');
      setExcerptText('');
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      setIngestOpen(false);
    } catch (err) {
      setIngestError(
        err instanceof Error ? err.message : 'Failed to ingest document.',
      );
    } finally {
      setIsIngesting(false);
    }
  };

  const handleCreateCol = async (e: FormEvent) => {
    e.preventDefault();
    const trimmedName = colName.trim();
    if (!trimmedName) return;
    if (
      collections.some(
        (c) => c.name.trim().toLowerCase() === trimmedName.toLowerCase(),
      )
    ) {
      setColError(`A collection named "${trimmedName}" already exists.`);
      return;
    }
    setColError(null);
    setIsCreatingCol(true);
    try {
      const created = await onCreateCollection({
        name: trimmedName,
        description:
          colDesc.trim() ||
          'Enterprise knowledge repository indexed with Gemini Embedding 2 vectors.',
        aclGroup: colAcl.trim() || 'Legal-Procurement',
        embeddingModel: 'gemini-embedding-2',
        docCount: 0,
        lastSynced: 'Just now',
      });
      setSelectedCollectionId(created.id);
      setColName('');
      setColDesc('');
      setNewColOpen(false);
    } catch (err) {
      setColError(
        err instanceof Error ? err.message : 'Failed to create collection.',
      );
    } finally {
      setIsCreatingCol(false);
    }
  };

  const handleDeleteCollectionClick = async (collectionId: string) => {
    setDeletingColId(collectionId);
    setPageError(null);
    try {
      await onDeleteCollection(collectionId);
      if (selectedCollectionId === collectionId) {
        const remaining = collections.filter((c) => c.id !== collectionId);
        setSelectedCollectionId(remaining[0]?.id ?? '');
      }
    } catch (err) {
      setPageError(
        err instanceof Error ? err.message : 'Failed to delete collection.',
      );
    } finally {
      setDeletingColId(null);
    }
  };

  const handleDeleteChunkClick = async (chunkId: string, collectionId: string) => {
    setPageError(null);
    try {
      await onDeleteChunk(chunkId, collectionId);
    } catch (err) {
      setPageError(
        err instanceof Error ? err.message : 'Failed to remove chunk.',
      );
    }
  };

  return (
    <main className="min-w-0 flex flex-col bg-surface">
      <header className="flex flex-wrap items-center justify-between gap-gutter-md px-gutter-xl py-gutter-lg border-b border-outline-variant bg-surface-container-lowest">
        <div className="flex flex-col gap-gutter-xs">
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <h1 className="font-headline text-[20px] leading-[28px] tracking-[-0.2px] font-semibold text-on-surface">
              Indexed Knowledge Collections
            </h1>
            <span className="inline-flex items-center px-gutter-sm py-gutter-xs rounded-[4px] bg-primary-soft text-on-primary-soft font-label text-[12px] leading-[16px] font-medium tabular-nums">
              {totalUniqueDocs.toLocaleString()} document(s) · {chunks.length.toLocaleString()} chunk(s)
            </span>
          </div>
          <p className="font-body text-[13px] leading-[18px] text-on-surface-variant">
            Create collections and upload PDFs, images, or contract text for clause extraction and Gemini vector indexing
          </p>
        </div>

        <div className="flex items-center gap-gutter-sm">
          <button
            type="button"
            onClick={() => {
              setColError(null);
              setNewColOpen(true);
            }}
            className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded-[8px] bg-surface-container-lowest text-on-surface border border-outline-variant font-label text-[13px] leading-[18px] font-medium hover:bg-surface-container-low transition-colors whitespace-nowrap"
          >
            <span>New collection</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (!selectedCollection) {
                setColError(null);
                setNewColOpen(true);
                return;
              }
              setIngestError(null);
              setIngestOpen(true);
            }}
            className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-sm rounded-[8px] bg-primary text-on-primary font-label text-[13px] leading-[18px] font-medium hover:bg-primary-container transition-colors whitespace-nowrap"
          >
            <AppIcon name="add" className="w-4 h-4" />
            <span>Upload &amp; index document</span>
          </button>
        </div>
      </header>

      <div className="flex-1 px-gutter-xl py-gutter-xl flex flex-col gap-gutter-xl max-w-6xl w-full mx-auto">
        {pageError && (
          <div
            role="alert"
            className="bg-error-container text-on-error-container border border-outline-variant rounded-[8px] p-gutter-md text-[13px]"
          >
            {pageError}
          </div>
        )}
        {collections.length === 0 ? (
          <section className="bg-surface-container-lowest border border-outline-variant rounded-[8px] p-gutter-xl text-center flex flex-col items-center gap-3">
            <div className="w-10 h-10 rounded-[8px] bg-primary-soft text-primary flex items-center justify-center">
              <AppIcon name="folder_managed" className="w-5 h-5" />
            </div>
            <h2 className="font-title text-[16px] font-semibold text-on-surface">
              No knowledge collections yet
            </h2>
            <p className="font-body text-[13px] leading-[19px] text-on-surface-variant max-w-md">
              Create your first collection (for example, Vendor DPAs, Policy Filings, or Security Audits), then upload PDFs or text to build your real vector index.
            </p>
            <button
              type="button"
              onClick={() => {
                setColError(null);
                setNewColOpen(true);
              }}
              className="inline-flex items-center gap-2 px-gutter-lg py-gutter-sm rounded-[8px] bg-primary text-on-primary font-label text-[13px] font-medium hover:bg-primary-container"
            >
              <AppIcon name="add" className="w-4 h-4" />
              <span>Create first collection</span>
            </button>
          </section>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-lg">
            {collections.map((col) => {
              const isSelected = col.id === selectedCollection?.id;
              const inScope = activeScopeIds.includes(col.id);
              const colChunks = chunks.filter((c) => c.collectionId === col.id);
              const realDocCount = new Set(
                colChunks.map((c) => c.documentTitle.trim().toLowerCase()),
              ).size;

              return (
                <article
                  key={col.id}
                  onClick={() => setSelectedCollectionId(col.id)}
                  className={`bg-surface-container-lowest border rounded-[8px] p-gutter-lg flex flex-col justify-between gap-gutter-md cursor-pointer transition-colors ${
                    isSelected ? 'border-primary' : 'border-outline-variant hover:border-primary'
                  }`}
                >
                  <div className="flex flex-col gap-gutter-sm">
                    <div className="flex items-start justify-between gap-gutter-sm">
                      <div className="flex flex-col">
                        <h2 className="font-title text-[15px] font-semibold text-on-surface">
                          {col.name}
                        </h2>
                        <span className="font-mono text-[12px] text-on-surface-variant">
                          ACL: {col.aclGroup} · {col.embeddingModel}
                        </span>
                      </div>
                      <span className="font-mono text-[13px] font-semibold text-primary tabular-nums">
                        {realDocCount.toLocaleString()} doc(s) · {colChunks.length} chunk(s)
                      </span>
                    </div>
                    <p className="font-body text-[13px] leading-[18px] text-on-surface-variant">
                      {col.description}
                    </p>
                  </div>

                  <footer className="flex items-center justify-between pt-gutter-sm border-t border-outline-variant">
                    <span className="font-mono text-[12px] text-on-surface-variant tabular-nums">
                      Updated {col.lastSynced}
                    </span>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleScope(col.id);
                        }}
                        className={`px-gutter-sm py-0.5 rounded-[4px] font-label text-[12px] font-medium border ${
                          inScope
                            ? 'bg-primary-soft text-on-primary-soft border-outline-variant'
                            : 'bg-surface-container-lowest text-on-surface-variant border-outline-variant'
                        }`}
                      >
                        {inScope ? 'In active scope' : 'Add to scope'}
                      </button>
                      {colChunks.length > 0 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSearchInCollection(
                              col.id,
                              `Audit key obligations, SLAs, and compliance risks in ${col.name}`,
                            );
                          }}
                          className="font-label text-[12px] font-medium text-primary hover:underline"
                        >
                          Query
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={deletingColId === col.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleDeleteCollectionClick(col.id);
                        }}
                        className="font-label text-[12px] font-medium text-error hover:underline disabled:opacity-50"
                      >
                        {deletingColId === col.id ? 'Removing...' : 'Delete'}
                      </button>
                    </div>
                  </footer>
                </article>
              );
            })}
          </div>
        )}

        {selectedCollection && (
          <section className="bg-surface-container-lowest border border-outline-variant rounded-[8px] p-gutter-xl flex flex-col gap-gutter-md">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-outline-variant pb-gutter-md">
              <div>
                <h2 className="font-title text-[16px] font-semibold text-on-surface">
                  Indexed Chunks — {selectedCollection.name}
                </h2>
                <p className="font-body text-[13px] text-on-surface-variant">
                  Clause-extracted passages indexed for cosine + BM25 hybrid retrieval
                </p>
              </div>
              <span className="font-mono text-[12px] text-on-surface-variant tabular-nums">
                {collectionChunks.length} indexed chunk(s)
              </span>
            </div>

            {collectionChunks.length === 0 ? (
              <div className="py-8 text-center flex flex-col items-center gap-3">
                <p className="font-body text-[13px] text-on-surface-variant">
                  No documents uploaded in this collection yet.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setIngestError(null);
                    setIngestOpen(true);
                  }}
                  className="px-gutter-md py-gutter-xs rounded-[6px] bg-primary text-on-primary font-label text-[12px] font-medium"
                >
                  Upload first document
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-gutter-md">
                {collectionChunks.map((chunk) => (
                  <div
                    key={chunk.id}
                    className="border border-outline-variant rounded-[6px] p-gutter-md bg-surface flex flex-col gap-1.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded-[4px] bg-tertiary-container text-on-tertiary-container font-mono text-[12px] font-medium">
                          {chunk.chunkCode}
                        </span>
                        <span className="font-title text-[13px] font-semibold text-on-surface">
                          {chunk.documentTitle}
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-[12px] text-on-surface-variant tabular-nums">
                          p. {chunk.page} · OCR {chunk.ocrConfidence}
                          {chunk.embedding && chunk.embedding.length > 0
                            ? ` · ${chunk.embedding.length}d vec`
                            : ''}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            void handleDeleteChunkClick(chunk.id, selectedCollection.id)
                          }
                          className="font-label text-[11px] text-error hover:underline"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                    <p className="font-body text-[13px] leading-[19px] text-on-surface-variant">
                      “{chunk.excerpt}”
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </div>

      {/* Upload & Document Intelligence Modal */}
      {ingestOpen && selectedCollection && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-rail/60 p-4"
          onClick={() => setIngestOpen(false)}
        >
          <form
            onSubmit={handleIngest}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg bg-surface-container-lowest border border-outline-variant rounded-[8px] shadow-lg overflow-hidden flex flex-col"
          >
            <header className="flex items-center justify-between px-gutter-xl py-gutter-lg border-b border-outline-variant bg-surface-container-low">
              <div>
                <h2 className="font-title text-[16px] font-semibold text-on-surface">
                  Document Intelligence — {selectedCollection.name}
                </h2>
                <p className="font-label text-[12px] text-on-surface-variant">
                  Extracts clauses from PDF/image/text and embeds chunks via Gemini (gemini-embedding-2)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIngestOpen(false)}
                aria-label="Close ingest dialog"
                className="w-8 h-8 rounded-[6px] flex items-center justify-center text-on-surface-variant hover:bg-surface-container"
              >
                <AppIcon name="close" className="w-4 h-4" />
              </button>
            </header>

            <div className="p-gutter-xl flex flex-col gap-gutter-md">
              {ingestError && (
                <div className="p-gutter-sm rounded-[6px] bg-error-container text-on-error-container text-[12px] font-medium">
                  {ingestError}
                </div>
              )}

              <label className="flex flex-col gap-1">
                <span className="font-label text-[12px] font-medium text-on-surface">
                  Upload PDF, image scan, or text file (max 10 MB)
                </span>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.txt,.md,.csv,.json,.png,.jpg,.jpeg,.webp,application/pdf,image/*,text/*"
                  onChange={handleFileChange}
                  className="block w-full text-[13px] text-on-surface-variant file:mr-3 file:py-1.5 file:px-3 file:rounded-[6px] file:border file:border-outline-variant file:bg-surface-container-low file:text-on-surface file:font-label file:text-[12px] file:font-medium hover:file:bg-surface-container"
                />
                {selectedFile && (
                  <span className="font-mono text-[11px] text-tertiary">
                    Loaded: {selectedFile.name} ({selectedFile.mimeType})
                  </span>
                )}
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-[12px] font-medium text-on-surface">
                  Document title
                </span>
                <input
                  type="text"
                  placeholder="e.g. Vendor-DPA-2026.pdf"
                  value={docTitle}
                  onChange={(e) => setDocTitle(e.target.value)}
                  className="px-gutter-md py-gutter-sm rounded-[6px] border border-outline-variant bg-surface-container-lowest font-body text-[13px] text-on-surface focus:outline-none focus:border-primary"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-[12px] font-medium text-on-surface">
                  Or paste contract / policy text directly
                </span>
                <textarea
                  rows={4}
                  placeholder="Paste executed clause, policy article, or audit excerpt..."
                  value={excerptText}
                  onChange={(e) => setExcerptText(e.target.value)}
                  className="px-gutter-md py-gutter-sm rounded-[6px] border border-outline-variant bg-surface-container-lowest font-body text-[13px] text-on-surface focus:outline-none focus:border-primary"
                />
              </label>
            </div>

            <footer className="px-gutter-xl py-gutter-md border-t border-outline-variant bg-surface-container-low flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIngestOpen(false)}
                className="px-gutter-md py-gutter-sm rounded-[6px] bg-surface-container-lowest border border-outline-variant text-on-surface font-label text-[13px] font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isIngesting}
                className="px-gutter-lg py-gutter-sm rounded-[6px] bg-primary text-on-primary font-label text-[13px] font-medium hover:bg-primary-container disabled:opacity-60"
              >
                {isIngesting ? 'Extracting & embedding...' : 'Extract & index'}
              </button>
            </footer>
          </form>
        </div>
      )}

      {/* Create Collection Modal */}
      {newColOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-rail/60 p-4"
          onClick={() => setNewColOpen(false)}
        >
          <form
            onSubmit={handleCreateCol}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-surface-container-lowest border border-outline-variant rounded-[8px] shadow-lg overflow-hidden flex flex-col"
          >
            <header className="flex items-center justify-between px-gutter-xl py-gutter-lg border-b border-outline-variant bg-surface-container-low">
              <h2 className="font-title text-[16px] font-semibold text-on-surface">
                Create knowledge collection
              </h2>
              <button
                type="button"
                onClick={() => setNewColOpen(false)}
                aria-label="Close modal"
                className="w-8 h-8 rounded-[6px] flex items-center justify-center text-on-surface-variant hover:bg-surface-container"
              >
                <AppIcon name="close" className="w-4 h-4" />
              </button>
            </header>

            <div className="p-gutter-xl flex flex-col gap-gutter-md">
              {colError && (
                <div className="p-gutter-sm rounded-[6px] bg-error-container text-on-error-container text-[12px] font-medium">
                  {colError}
                </div>
              )}

              <label className="flex flex-col gap-1">
                <span className="font-label text-[12px] font-medium text-on-surface">
                  Collection name
                </span>
                <input
                  required
                  type="text"
                  placeholder="e.g. Vendor DPAs & MSAs"
                  value={colName}
                  onChange={(e) => setColName(e.target.value)}
                  className="px-gutter-md py-gutter-sm rounded-[6px] border border-outline-variant bg-surface-container-lowest font-body text-[13px] text-on-surface focus:outline-none focus:border-primary"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-[12px] font-medium text-on-surface">
                  RBAC ACL group
                </span>
                <input
                  type="text"
                  value={colAcl}
                  onChange={(e) => setColAcl(e.target.value)}
                  className="px-gutter-md py-gutter-sm rounded-[6px] border border-outline-variant bg-surface-container-lowest font-mono text-[12px] text-on-surface focus:outline-none focus:border-primary"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-[12px] font-medium text-on-surface">
                  Description
                </span>
                <textarea
                  rows={2}
                  placeholder="Describe documents and retention scope..."
                  value={colDesc}
                  onChange={(e) => setColDesc(e.target.value)}
                  className="px-gutter-md py-gutter-sm rounded-[6px] border border-outline-variant bg-surface-container-lowest font-body text-[13px] text-on-surface focus:outline-none focus:border-primary"
                />
              </label>
            </div>

            <footer className="px-gutter-xl py-gutter-md border-t border-outline-variant bg-surface-container-low flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setNewColOpen(false)}
                className="px-gutter-md py-gutter-sm rounded-[6px] bg-surface-container-lowest border border-outline-variant text-on-surface font-label text-[13px] font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isCreatingCol}
                className="px-gutter-lg py-gutter-sm rounded-[6px] bg-primary text-on-primary font-label text-[13px] font-medium hover:bg-primary-container disabled:opacity-60"
              >
                {isCreatingCol ? 'Creating...' : 'Create collection'}
              </button>
            </footer>
          </form>
        </div>
      )}
    </main>
  );
}
