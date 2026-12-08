import type { CollectionInfo, NavSection, UserProfile } from '../types/workspace';
import { AppIcon } from './AppIcon';

interface SidebarRailProps {
  activeSection: NavSection;
  onNavigate: (section: NavSection) => void;
  collections: CollectionInfo[];
  activeScopeIds: string[];
  onToggleScope: (id: string) => void;
  activeConnectorCount: number;
  totalConnectorCount: number;
  indexedDocCount: number;
  indexedChunkCount: number;
  userProfile: UserProfile | null;
  authLoading: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
}

const NAV_ITEMS: Array<{ id: NavSection; label: string; icon: string }> = [
  { id: 'workspace', label: 'Workspace', icon: 'manage_search' },
  { id: 'collections', label: 'Collections', icon: 'folder_managed' },
  { id: 'agents', label: 'Research agents', icon: 'account_tree' },
  { id: 'audits', label: 'Index & evals', icon: 'fact_check' },
  { id: 'integrations', label: 'Integrations', icon: 'extension' },
];

export function SidebarRail({
  activeSection,
  onNavigate,
  collections,
  activeScopeIds,
  onToggleScope,
  activeConnectorCount,
  totalConnectorCount,
  indexedDocCount,
  indexedChunkCount,
  userProfile,
  authLoading,
  onSignIn,
  onSignOut,
}: SidebarRailProps) {
  const displayName = userProfile?.displayName || 'Elena Vance';
  const roleLabel = userProfile?.role || 'Compliance Counsel';
  const initials = displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || 'EV';

  return (
    <aside className="lg:min-h-screen bg-rail text-on-rail border-b lg:border-b-0 lg:border-r border-rail-border flex flex-col justify-between p-gutter-lg gap-gutter-xl shrink-0">
      <div className="flex flex-col gap-gutter-xl">
        {/* Brand Mark */}
        <button
          type="button"
          onClick={() => onNavigate('workspace')}
          className="flex items-center gap-gutter-sm px-gutter-xs text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary rounded-md"
        >
          <div className="w-8 h-8 rounded-[6px] bg-primary text-on-primary flex items-center justify-center shrink-0">
            <AppIcon name="deployed_code" className="w-4 h-4" />
          </div>
          <div className="flex flex-col">
            <span className="font-headline text-[16px] leading-none font-semibold text-on-rail">
              YST AI
            </span>
            <span className="font-label text-[12px] leading-[16px] text-on-rail-muted mt-0.5">
              Enterprise Suite
            </span>
          </div>
        </button>

        {/* Primary Navigation */}
        <nav aria-label="Primary workspace navigation" className="flex flex-col gap-gutter-xs">
          {NAV_ITEMS.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => onNavigate(item.id)}
                className={`flex items-center gap-gutter-sm px-gutter-md py-gutter-sm rounded-[6px] font-label text-[13px] leading-[18px] font-medium transition-colors duration-100 text-left whitespace-nowrap ${
                  isActive
                    ? 'bg-rail-surface text-on-rail border border-rail-border'
                    : 'text-on-rail-muted hover:bg-rail-surface hover:text-on-rail border border-transparent'
                }`}
              >
                <AppIcon
                  name={item.icon}
                  className={`w-4 h-4 shrink-0 ${isActive ? 'text-primary-soft' : ''}`}
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Contextual Rail Sub-Summary */}
        {activeSection === 'integrations' ? (
          <div className="flex flex-col gap-gutter-sm pt-gutter-md border-t border-rail-border">
            <span className="px-gutter-xs font-label text-[12px] leading-[16px] font-medium text-on-rail-muted">
              Live system status
            </span>
            <ul className="flex flex-col gap-gutter-xs">
              <li className="flex items-center justify-between gap-gutter-sm px-gutter-sm py-gutter-xs rounded-[4px] bg-rail-surface text-on-rail">
                <span className="font-body text-[13px] leading-[18px]">Active services</span>
                <span className="font-mono text-[12px] leading-[16px] font-medium text-tertiary-container tabular-nums">
                  {activeConnectorCount} / {totalConnectorCount}
                </span>
              </li>
              <li className="flex items-center justify-between gap-gutter-sm px-gutter-sm py-gutter-xs rounded-[4px] text-on-rail-muted">
                <span className="font-body text-[13px] leading-[18px]">Documents</span>
                <span className="font-mono text-[12px] leading-[16px] font-medium tabular-nums">
                  {indexedDocCount.toLocaleString()}
                </span>
              </li>
              <li className="flex items-center justify-between gap-gutter-sm px-gutter-sm py-gutter-xs rounded-[4px] text-on-rail-muted">
                <span className="font-body text-[13px] leading-[18px]">Vector chunks</span>
                <span className="font-mono text-[12px] leading-[16px] font-medium tabular-nums">
                  {indexedChunkCount.toLocaleString()}
                </span>
              </li>
            </ul>
          </div>
        ) : (
          <div className="flex flex-col gap-gutter-sm pt-gutter-md border-t border-rail-border">
            <span className="px-gutter-xs font-label text-[12px] leading-[16px] font-medium text-on-rail-muted">
              Active knowledge scope
            </span>
            {collections.length === 0 ? (
              <p className="px-gutter-xs font-body text-[12px] leading-[17px] text-on-rail-muted">
                No collections yet. Create one in Collections to begin indexing.
              </p>
            ) : (
              <ul className="flex flex-col gap-gutter-xs">
                {collections.map((col) => {
                  const isSelected = activeScopeIds.includes(col.id);
                  return (
                    <li key={col.id}>
                      <button
                        type="button"
                        onClick={() => onToggleScope(col.id)}
                        aria-pressed={isSelected}
                        className={`w-full flex items-center justify-between gap-gutter-sm px-gutter-sm py-gutter-xs rounded-[4px] transition-colors duration-100 text-left ${
                          isSelected
                            ? 'bg-rail-surface text-on-rail'
                            : 'text-on-rail-muted hover:bg-rail-surface hover:text-on-rail'
                        }`}
                      >
                        <span className="font-body text-[13px] leading-[18px] truncate">
                          {col.name}
                        </span>
                        <span
                          className={`font-mono text-[12px] leading-[16px] font-medium tabular-nums shrink-0 ${
                            isSelected ? 'text-on-rail-muted' : ''
                          }`}
                        >
                          {col.docCount.toLocaleString()}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}
      </div>

      {/* Researcher Identity & Cloud Workspace Auth */}
      <div className="flex flex-col gap-gutter-sm pt-gutter-md border-t border-rail-border">
        <div className="flex items-center justify-between gap-gutter-sm">
          <div className="flex items-center gap-gutter-sm min-w-0">
            <div className="w-8 h-8 rounded-full bg-primary text-on-primary flex items-center justify-center shrink-0">
              <span className="font-label text-[12px] leading-[16px] font-medium">
                {initials}
              </span>
            </div>
            <div className="flex flex-col min-w-0">
              <span className="font-title text-[13px] leading-[18px] font-semibold text-on-rail truncate">
                {displayName}
              </span>
              <span className="font-label text-[12px] leading-[16px] text-on-rail-muted truncate">
                {userProfile ? 'Verified · Google' : roleLabel}
              </span>
            </div>
          </div>

          {userProfile ? (
            <button
              type="button"
              onClick={onSignOut}
              className="px-2 py-1 rounded-[4px] border border-rail-border text-on-rail-muted hover:text-on-rail hover:bg-rail-surface font-label text-[11px] font-medium whitespace-nowrap shrink-0"
            >
              Sign out
            </button>
          ) : (
            <button
              type="button"
              disabled={authLoading}
              onClick={onSignIn}
              className="px-2.5 py-1 rounded-[4px] bg-primary text-on-primary hover:bg-primary-container disabled:opacity-60 font-label text-[11px] font-medium whitespace-nowrap shrink-0"
            >
              {authLoading ? '...' : 'Sign in'}
            </button>
          )}
        </div>
      </div>
    </aside>
  );
}
