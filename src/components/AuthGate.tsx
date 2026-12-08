import { AppIcon } from './AppIcon';

interface AuthGateProps {
  authReady: boolean;
  authLoading: boolean;
  authError: string | null;
  onContinueWithGoogle: () => void;
}

export function AuthGate({
  authReady,
  authLoading,
  authError,
  onContinueWithGoogle,
}: AuthGateProps) {
  if (!authReady) {
    return (
      <div className="min-h-screen bg-surface text-on-surface flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-gutter-md">
          <div className="w-10 h-10 rounded-[8px] bg-rail text-on-rail flex items-center justify-center">
            <AppIcon name="deployed_code" className="w-5 h-5" />
          </div>
          <p className="font-label text-[13px] text-on-surface-variant">
            Verifying Google session...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-[420px_minmax(0,1fr)] bg-surface text-on-surface">
      {/* Executive Navy Brand Panel */}
      <section className="bg-rail text-on-rail border-b lg:border-b-0 lg:border-r border-rail-border p-8 lg:p-10 flex flex-col justify-between gap-10">
        <div className="flex items-center gap-gutter-sm">
          <div className="w-9 h-9 rounded-[6px] bg-primary text-on-primary flex items-center justify-center shrink-0">
            <AppIcon name="deployed_code" className="w-5 h-5" />
          </div>
          <div className="flex flex-col">
            <span className="font-headline text-[17px] leading-none font-semibold text-on-rail">
              YST AI
            </span>
            <span className="font-label text-[12px] leading-[16px] text-on-rail-muted mt-0.5">
              Enterprise Suite
            </span>
          </div>
        </div>

        <div className="flex flex-col gap-5">
          <h1 className="font-headline text-[26px] leading-[34px] tracking-[-0.4px] font-semibold text-on-rail">
            Citation-verified RAG &amp; compliance intelligence
          </h1>
          <p className="font-body text-[14px] leading-[22px] text-on-rail-muted">
            Audit vendor DPAs, regulatory filings, and security controls across
            scoped knowledge repositories with hybrid retrieval and traceable
            clause verification.
          </p>

          <ul className="flex flex-col gap-3 pt-2 border-t border-rail-border">
            <li className="flex items-start gap-3">
              <AppIcon
                name="verified_user"
                className="w-4 h-4 text-primary-soft mt-0.5 shrink-0"
              />
              <span className="font-body text-[13px] leading-[19px] text-on-rail-muted">
                Google-verified identity &amp; per-user Firestore data isolation
              </span>
            </li>
            <li className="flex items-start gap-3">
              <AppIcon
                name="hub"
                className="w-4 h-4 text-primary-soft mt-0.5 shrink-0"
              />
              <span className="font-body text-[13px] leading-[19px] text-on-rail-muted">
                Hybrid vector + BM25 Reciprocal Rank Fusion retrieval
              </span>
            </li>
            <li className="flex items-start gap-3">
              <AppIcon
                name="fact_check"
                className="w-4 h-4 text-primary-soft mt-0.5 shrink-0"
              />
              <span className="font-body text-[13px] leading-[19px] text-on-rail-muted">
                Inline [1]–[4] clause citations and PDF context inspection
              </span>
            </li>
          </ul>
        </div>

        <p className="font-label text-[12px] leading-[18px] text-on-rail-muted">
          Protected by Firebase Authentication &amp; Cloud Firestore Rules
        </p>
      </section>

      {/* Authentication Action Card */}
      <main className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md bg-surface-container-lowest border border-outline-variant rounded-[8px] p-8 flex flex-col gap-6 shadow-xs">
          <div className="flex flex-col gap-2">
            <span className="font-label text-[12px] leading-[16px] font-medium text-primary uppercase tracking-[0.06em]">
              Workspace Authentication
            </span>
            <h2 className="font-headline text-[22px] leading-[28px] tracking-[-0.2px] font-semibold text-on-surface">
              Sign in to access YST AI
            </h2>
            <p className="font-body text-[14px] leading-[20px] text-on-surface-variant">
              Verify your account with Google to unlock semantic search,
              document indexing, and persisted research briefs.
            </p>
          </div>

          {authError && (
            <div
              role="alert"
              className="p-3 rounded-[6px] bg-error-container text-on-error-container border border-outline-variant text-[13px] leading-[18px]"
            >
              {authError}
            </div>
          )}

          <button
            type="button"
            disabled={authLoading}
            onClick={onContinueWithGoogle}
            className="w-full flex items-center justify-center gap-3 px-4 py-3 rounded-[8px] bg-surface-container-lowest border border-outline-variant hover:bg-surface-container-low disabled:opacity-60 transition-colors duration-100 font-label text-[14px] leading-[20px] font-medium text-on-surface cursor-pointer"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="w-5 h-5 shrink-0"
            >
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
              />
            </svg>
            <span>
              {authLoading ? 'Signing in with Google...' : 'Continue with Google'}
            </span>
          </button>

          <p className="font-label text-[12px] leading-[18px] text-on-surface-variant text-center">
            Only Google-verified accounts can read or write workspace collections
            and briefs.
          </p>
        </div>
      </main>
    </div>
  );
}
