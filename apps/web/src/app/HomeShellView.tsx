'use client';

import { PublicEntryShell } from '@/components/shells';
import { SuccessState } from '@/components/ux-states';
import { useI18n } from '@/i18n/context';

export function HomeShellView() {
  const { t } = useI18n();

  return (
    <PublicEntryShell title={t('shell.home.heading')} description={t('shell.home.description')}>
      <SuccessState title={t('shell.home.statusReady')} badge="saved" />
    </PublicEntryShell>
  );
}
