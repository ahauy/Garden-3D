'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import type { MessageKey } from '@/i18n';
import { useI18n } from '@/i18n/context';
import { LocaleSwitchButton } from './LocaleSwitchButton';

export type AdminNavId = 'catalog' | 'audit';

export interface AdminKpiItem {
  readonly id: string;
  readonly label: string;
  readonly value: string | number;
}

export interface AdminStudioShellProps {
  readonly activeNav?: AdminNavId | undefined;
  readonly kpis?: readonly AdminKpiItem[] | undefined;
  readonly editorPanel?: ReactNode | undefined;
  readonly editorLabel?: string | undefined;
  readonly children: ReactNode;
}

interface AdminNavItem {
  readonly id: AdminNavId;
  readonly href: string;
  readonly labelKey: MessageKey;
}

const ADMIN_NAV_ITEMS: readonly AdminNavItem[] = Object.freeze([
  { id: 'catalog', href: '/admin/catalog', labelKey: 'shell.admin.catalog' },
  { id: 'audit', href: '/admin/audit', labelKey: 'shell.admin.audit' },
]);

function AdminStudioHeader() {
  const { t } = useI18n();

  return (
    <header className="flex h-14 w-full shrink-0 items-center justify-between gap-3 border-b border-[var(--border-hairline-color)] bg-[var(--bg-surface)] px-4">
      <div className="flex min-w-0 items-center gap-2.5">
        <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-full bg-[var(--accent-primary)]" />
        <span className="font-display text-base font-semibold text-[var(--text-primary)]">
          {t('brand.name')}
        </span>
        <span className="hidden truncate text-xs text-[var(--text-muted)] md:inline">
          {t('shell.admin.title')}
        </span>
        <span className="rounded border border-[var(--border-hairline-color)] bg-[var(--accent-subtle)] px-2 py-0.5 text-xs font-medium text-[var(--accent-primary)]">
          {t('shell.admin.badge')}
        </span>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <div className="stable-hover-anchor">
          <Link
            href="/spaces"
            className="stable-hover-inner inline-flex min-h-[44px] items-center rounded px-3 text-xs font-medium text-[var(--text-primary)] lg:min-h-[36px]"
          >
            {t('shell.admin.backToWorkbench')}
          </Link>
        </div>
        <LocaleSwitchButton />
      </div>
    </header>
  );
}

interface AdminKpiStripProps {
  readonly kpis: readonly AdminKpiItem[];
}

function AdminKpiStrip({ kpis }: AdminKpiStripProps) {
  const { t } = useI18n();

  return (
    <section
      role="region"
      aria-label={t('shell.admin.kpiLabel')}
      className="border-b border-[var(--border-hairline-color)] bg-[var(--bg-subtle)] px-4 py-3"
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((item) => (
          <div
            key={item.id}
            className="rounded border border-[var(--border-hairline-color)] bg-[var(--bg-surface)] px-3 py-2.5"
          >
            <p className="text-xs text-[var(--text-muted)]">{item.label}</p>
            <p className="mt-1 font-mono-telemetry text-lg font-medium text-[var(--text-primary)] tabular-nums">
              {item.value}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}

export function AdminStudioShell({
  activeNav,
  kpis,
  editorPanel,
  editorLabel,
  children,
}: AdminStudioShellProps) {
  const { t } = useI18n();

  return (
    <div className="flex min-h-screen w-full flex-col overflow-x-hidden bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <AdminStudioHeader />
      {kpis && kpis.length > 0 ? <AdminKpiStrip kpis={kpis} /> : null}

      <div className="flex min-h-0 min-w-0 flex-1 flex-col lg:flex-row">
        <nav
          aria-label={t('shell.admin.navLabel')}
          className="flex shrink-0 gap-1.5 border-b border-[var(--border-hairline-color)] bg-[var(--bg-surface)] p-2 lg:w-[220px] lg:flex-col lg:border-b-0 lg:border-r"
        >
          {ADMIN_NAV_ITEMS.map((item) => {
            const label = t(item.labelKey);
            const isActive = activeNav === item.id;
            return (
              <div key={item.id} className="stable-hover-anchor w-full">
                <Link
                  href={item.href}
                  aria-current={isActive ? 'page' : undefined}
                  className={`stable-hover-inner flex min-h-[44px] w-full items-center rounded px-3 text-[13px] font-medium lg:min-h-[38px] ${
                    isActive
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-subtle)] text-[var(--accent-primary)]'
                      : 'text-[var(--text-primary)]'
                  }`}
                >
                  {label}
                </Link>
              </div>
            );
          })}
        </nav>

        <main className="min-w-0 flex-1 p-4">{children}</main>

        {editorPanel !== undefined && editorPanel !== null ? (
          <aside
            aria-label={editorLabel ?? t('shell.admin.catalog')}
            className="w-full shrink-0 border-t border-[var(--border-hairline-color)] bg-[var(--bg-surface)] p-4 lg:w-[360px] lg:border-l lg:border-t-0"
          >
            {editorPanel}
          </aside>
        ) : null}
      </div>
    </div>
  );
}
