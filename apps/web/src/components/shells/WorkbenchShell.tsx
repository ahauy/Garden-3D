'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import type { MessageKey } from '@/i18n';
import { useI18n } from '@/i18n/context';
import type { GraphicsQualityTier } from '@/lib/graphics-prefs';
import { LocaleSwitchButton } from './LocaleSwitchButton';

export type WorkbenchNavId = 'spaces' | 'scenarios' | 'almanac' | 'settings';
export type ShellGraphicsTier = GraphicsQualityTier;

export interface WorkbenchShellProps {
  readonly activeNav?: WorkbenchNavId | undefined;
  readonly spaceSwitcher?: ReactNode | undefined;
  readonly simulationClock?: ReactNode | undefined;
  readonly graphicsTier?: ShellGraphicsTier | undefined;
  readonly spacesCount?: { readonly count: number; readonly max: number } | undefined;
  readonly telemetryPanel?: ReactNode | undefined;
  readonly children: ReactNode;
}

interface NavDefinition {
  readonly id: WorkbenchNavId;
  readonly href: string;
  readonly labelKey: MessageKey;
}

const WORKBENCH_NAV_ITEMS: readonly NavDefinition[] = Object.freeze([
  { id: 'spaces', href: '/spaces', labelKey: 'shell.workbench.spaces' },
  { id: 'scenarios', href: '/scenarios', labelKey: 'shell.workbench.scenarios' },
  { id: 'almanac', href: '/almanac', labelKey: 'shell.workbench.almanac' },
  { id: 'settings', href: '/settings', labelKey: 'shell.workbench.settings' },
]);

function WorkbenchNavIcon({ id }: { readonly id: WorkbenchNavId }) {
  if (id === 'spaces') {
    return (
      <svg aria-hidden="true" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
        <rect x="3" y="3" width="8" height="8" rx="1" />
        <rect x="13" y="3" width="8" height="8" rx="1" />
        <rect x="3" y="13" width="8" height="8" rx="1" />
        <rect x="13" y="13" width="8" height="8" rx="1" />
      </svg>
    );
  }
  if (id === 'scenarios') {
    return (
      <svg aria-hidden="true" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
        <path d="M5 12h14M12 5l7 7-7 7" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  if (id === 'almanac') {
    return (
      <svg aria-hidden="true" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
        <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v18H6.5A2.5 2.5 0 0 1 4 18.5v-13Z" />
        <path d="M8 7h8M8 11h8" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg aria-hidden="true" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
      <circle cx="12" cy="12" r="3" />
      <path d="M12 3v3M12 18v3M3 12h3M18 12h3" strokeLinecap="round" />
    </svg>
  );
}

const GRAPHICS_LABEL_KEYS: Readonly<Record<ShellGraphicsTier, MessageKey>> = Object.freeze({
  high: 'graphics.high',
  balanced: 'graphics.balanced',
  low: 'graphics.low',
  '2d-fallback': 'graphics.2d-fallback',
});

interface WorkbenchHeaderProps {
  readonly spaceSwitcher?: ReactNode | undefined;
  readonly simulationClock?: ReactNode | undefined;
  readonly graphicsTier: ShellGraphicsTier;
  readonly spacesCount?: { readonly count: number; readonly max: number } | undefined;
}

function WorkbenchHeader({
  spaceSwitcher,
  simulationClock,
  graphicsTier,
  spacesCount,
}: WorkbenchHeaderProps) {
  const { t } = useI18n();

  return (
    <header className="flex h-14 w-full shrink-0 items-center justify-between gap-2 border-b border-[var(--border-hairline-color)] bg-[var(--bg-surface)] px-3 lg:px-4">
      <div className="flex min-w-0 items-center gap-3">
        <Link
          href="/spaces"
          className="flex min-h-[44px] shrink-0 items-center gap-2 font-display text-base font-semibold text-[var(--text-primary)] lg:min-h-[36px]"
        >
          <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-[var(--accent-primary)]" />
          <span>{t('brand.name')}</span>
        </Link>
        {spaceSwitcher ? <div className="min-w-0 truncate">{spaceSwitcher}</div> : null}
        {spacesCount ? (
          <span className="hidden rounded border border-[var(--border-hairline-color)] bg-[var(--bg-subtle)] px-2 py-0.5 font-mono-telemetry text-xs text-[var(--text-muted)] tabular-nums md:inline-block">
            {t('shell.spacesLimit', spacesCount)}
          </span>
        ) : null}
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {simulationClock ? (
          <div className="rounded border border-[var(--border-hairline-color)] bg-[var(--bg-subtle)] px-2.5 py-1 font-mono-telemetry text-xs font-medium text-[var(--text-primary)] tabular-nums">
            {simulationClock}
          </div>
        ) : null}
        <span
          aria-label={t('graphics.label')}
          className="hidden rounded border border-[var(--border-hairline-color)] bg-[var(--accent-subtle)] px-2 py-1 font-mono-telemetry text-xs font-medium text-[var(--accent-primary)] sm:inline-block"
        >
          {t(GRAPHICS_LABEL_KEYS[graphicsTier])}
        </span>
        <LocaleSwitchButton />
      </div>
    </header>
  );
}

function WorkbenchDesktopRail({ activeNav }: { readonly activeNav?: WorkbenchNavId | undefined }) {
  const { t } = useI18n();

  return (
    <nav
      aria-label={t('shell.workbench.navLabel')}
      className="hidden shrink-0 flex-col gap-1.5 border-r border-[var(--border-hairline-color)] bg-[var(--bg-surface)] p-2 lg:flex lg:w-[64px] xl:w-[220px]"
    >
      {WORKBENCH_NAV_ITEMS.map((item) => {
        const label = t(item.labelKey);
        const isActive = activeNav === item.id;
        return (
          <div key={item.id} className="stable-hover-anchor w-full">
            <Link
              href={item.href}
              title={label}
              aria-label={label}
              aria-current={isActive ? 'page' : undefined}
              className={`stable-hover-inner flex min-h-[40px] w-full items-center justify-center gap-2.5 rounded px-2.5 py-2 text-[13px] font-medium xl:justify-start ${
                isActive
                  ? 'border-[var(--accent-primary)] bg-[var(--accent-subtle)] text-[var(--accent-primary)]'
                  : 'text-[var(--text-primary)]'
              }`}
            >
              <span aria-hidden="true" className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded border border-[var(--border-hairline-color)] bg-[var(--bg-subtle)]">
                <WorkbenchNavIcon id={item.id} />
              </span>
              <span className="hidden truncate xl:inline">{label}</span>
            </Link>
          </div>
        );
      })}
    </nav>
  );
}

interface WorkbenchTelemetryAsideProps {
  readonly isCollapsed: boolean;
  readonly onToggleCollapse: () => void;
  readonly telemetryPanel?: ReactNode | undefined;
}

function WorkbenchTelemetryAside({
  isCollapsed,
  onToggleCollapse,
  telemetryPanel,
}: WorkbenchTelemetryAsideProps) {
  const { t } = useI18n();
  const widthClass = isCollapsed ? 'lg:w-[52px] xl:w-[360px]' : 'lg:w-[300px] xl:w-[360px]';
  const toggleLabel = isCollapsed
    ? t('shell.workbench.expandPanel')
    : t('shell.workbench.collapsePanel');

  return (
    <aside
      aria-label={t('shell.workbench.telemetryLabel')}
      data-collapsed={isCollapsed ? 'true' : 'false'}
      className={`hidden shrink-0 flex-col border-l border-[var(--border-hairline-color)] bg-[var(--bg-surface)] lg:flex ${widthClass}`}
    >
      <div className="flex items-center justify-between gap-2 border-b border-[var(--border-hairline-color)] px-3 py-2">
        <span className={`truncate text-xs font-semibold text-[var(--text-muted)] ${isCollapsed ? 'hidden xl:inline' : 'inline'}`}>
          {t('shell.workbench.telemetryLabel')}
        </span>
        <div className="stable-hover-anchor xl:hidden">
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-expanded={!isCollapsed}
            aria-label={toggleLabel}
            className="stable-hover-inner inline-flex h-8 w-8 items-center justify-center rounded font-mono-telemetry text-xs text-[var(--text-primary)]"
          >
            {isCollapsed ? '<' : '>'}
          </button>
        </div>
      </div>
      <div className={`min-h-0 flex-1 overflow-y-auto p-3 ${isCollapsed ? 'hidden xl:block' : 'block'}`}>
        {telemetryPanel}
      </div>
    </aside>
  );
}

function WorkbenchMobileDrawer({
  onCloseDrawer,
  telemetryPanel,
}: {
  readonly onCloseDrawer: () => void;
  readonly telemetryPanel?: ReactNode | undefined;
}) {
  const { t } = useI18n();

  return (
    <section
      id="workbench-mobile-drawer"
      role="region"
      aria-label={t('shell.workbench.telemetryLabel')}
      className="max-h-[60vh] overflow-y-auto border-b border-[var(--border-hairline-color)] bg-[var(--bg-surface)] p-4"
    >
      <div className="mb-3 flex items-center justify-between gap-2 border-b border-[var(--border-hairline-color)] pb-2">
        <span className="text-xs font-semibold text-[var(--text-primary)]">
          {t('shell.workbench.telemetryLabel')}
        </span>
        <div className="stable-hover-anchor">
          <button
            type="button"
            onClick={onCloseDrawer}
            aria-label={t('shell.workbench.closeTelemetry')}
            className="stable-hover-inner inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded px-3 text-xs font-medium text-[var(--text-primary)]"
          >
            ×
          </button>
        </div>
      </div>
      {telemetryPanel}
    </section>
  );
}

function WorkbenchMobileNav({ activeNav }: { readonly activeNav?: WorkbenchNavId | undefined }) {
  const { t } = useI18n();

  return (
    <nav
      aria-label={t('shell.workbench.mobileNavLabel')}
      className="grid grid-cols-4 gap-1 bg-[var(--bg-surface)] px-2 py-1.5"
    >
      {WORKBENCH_NAV_ITEMS.map((item) => {
        const label = t(item.labelKey);
        const isActive = activeNav === item.id;
        return (
          <div key={item.id} className="stable-hover-anchor min-w-0 w-full">
            <Link
              href={item.href}
              aria-label={label}
              aria-current={isActive ? 'page' : undefined}
              className={`stable-hover-inner flex min-h-[44px] min-w-[44px] w-full flex-col items-center justify-center rounded px-1 text-[11px] font-medium ${
                isActive
                  ? 'border-[var(--accent-primary)] bg-[var(--accent-subtle)] text-[var(--accent-primary)]'
                  : 'text-[var(--text-primary)]'
              }`}
            >
              <span aria-hidden="true" className="mb-0.5 inline-flex items-center justify-center">
                <WorkbenchNavIcon id={item.id} />
              </span>
              <span className="max-w-full truncate">{label}</span>
            </Link>
          </div>
        );
      })}
    </nav>
  );
}

interface WorkbenchMobileDockProps {
  readonly activeNav?: WorkbenchNavId | undefined;
  readonly isDrawerOpen: boolean;
  readonly onToggleDrawer: () => void;
  readonly onCloseDrawer: () => void;
  readonly drawerToggleRef: RefObject<HTMLButtonElement | null>;
  readonly telemetryPanel?: ReactNode | undefined;
}

function WorkbenchMobileDock({
  activeNav,
  isDrawerOpen,
  onToggleDrawer,
  onCloseDrawer,
  drawerToggleRef,
  telemetryPanel,
}: WorkbenchMobileDockProps) {
  const { t } = useI18n();
  const toggleLabel = isDrawerOpen
    ? t('shell.workbench.closeTelemetry')
    : t('shell.workbench.openTelemetry');

  return (
    <div className="flex shrink-0 flex-col border-t border-[var(--border-hairline-color)] bg-[var(--bg-surface)] lg:hidden">
      {isDrawerOpen ? (
        <WorkbenchMobileDrawer onCloseDrawer={onCloseDrawer} telemetryPanel={telemetryPanel} />
      ) : null}

      <div className="flex items-center justify-center border-b border-[var(--border-hairline-color)] px-3 py-1.5">
        <div className="stable-hover-anchor w-full">
          <button
            ref={drawerToggleRef}
            type="button"
            onClick={onToggleDrawer}
            aria-expanded={isDrawerOpen}
            aria-controls="workbench-mobile-drawer"
            aria-label={toggleLabel}
            className="stable-hover-inner inline-flex min-h-[44px] min-w-[44px] w-full items-center justify-center rounded px-3 text-xs font-medium text-[var(--text-primary)]"
          >
            {toggleLabel}
          </button>
        </div>
      </div>

      <WorkbenchMobileNav activeNav={activeNav} />
    </div>
  );
}

function useEscapeToClose(isOpen: boolean, onClose: () => void) {
  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);
}

export function WorkbenchShell({
  activeNav,
  spaceSwitcher,
  simulationClock,
  graphicsTier = 'balanced',
  spacesCount,
  telemetryPanel,
  children,
}: WorkbenchShellProps) {
  const [isPanelCollapsed, setIsPanelCollapsed] = useState(false);
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);
  const drawerToggleRef = useRef<HTMLButtonElement | null>(null);

  const closeMobileDrawer = useCallback(() => {
    setIsMobileDrawerOpen(false);
    drawerToggleRef.current?.focus();
  }, []);

  useEscapeToClose(isMobileDrawerOpen, closeMobileDrawer);

  return (
    <div className="flex min-h-screen w-full flex-col overflow-x-hidden bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <WorkbenchHeader
        spaceSwitcher={spaceSwitcher}
        simulationClock={simulationClock}
        graphicsTier={graphicsTier}
        spacesCount={spacesCount}
      />
      <div className="flex min-h-0 min-w-0 flex-1">
        <WorkbenchDesktopRail activeNav={activeNav} />
        <main className="min-w-0 flex-1 bg-[var(--bg-canvas)]">{children}</main>
        <WorkbenchTelemetryAside
          isCollapsed={isPanelCollapsed}
          onToggleCollapse={() => setIsPanelCollapsed((prev) => !prev)}
          telemetryPanel={isMobileDrawerOpen ? null : telemetryPanel}
        />
      </div>
      <WorkbenchMobileDock
        activeNav={activeNav}
        isDrawerOpen={isMobileDrawerOpen}
        onToggleDrawer={() => setIsMobileDrawerOpen((prev) => !prev)}
        onCloseDrawer={closeMobileDrawer}
        drawerToggleRef={drawerToggleRef}
        telemetryPanel={telemetryPanel}
      />
    </div>
  );
}
