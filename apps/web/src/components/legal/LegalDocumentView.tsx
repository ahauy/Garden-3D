'use client';

import Link from 'next/link';
import { PublicEntryShell } from '@/components/shells';
import type { MessageKey } from '@/i18n';
import { useI18n } from '@/i18n/context';

export interface LegalDocumentViewProps {
  readonly documentKind: 'privacy' | 'terms';
}

interface LegalSection {
  readonly titleKey: MessageKey;
  readonly bodyKey: MessageKey;
}

const PRIVACY_SECTIONS: readonly LegalSection[] = [
  {
    titleKey: 'legal.privacyPage.sectionComplianceTitle',
    bodyKey: 'legal.privacyPage.sectionComplianceBody',
  },
  {
    titleKey: 'legal.privacyPage.sectionMinimalPiiTitle',
    bodyKey: 'legal.privacyPage.sectionMinimalPiiBody',
  },
  {
    titleKey: 'legal.privacyPage.sectionSessionsTitle',
    bodyKey: 'legal.privacyPage.sectionSessionsBody',
  },
  {
    titleKey: 'legal.privacyPage.sectionErasureTitle',
    bodyKey: 'legal.privacyPage.sectionErasureBody',
  },
];

const TERMS_SECTIONS: readonly LegalSection[] = [
  {
    titleKey: 'legal.termsPage.sectionPurposeTitle',
    bodyKey: 'legal.termsPage.sectionPurposeBody',
  },
  {
    titleKey: 'legal.termsPage.sectionEligibilityTitle',
    bodyKey: 'legal.termsPage.sectionEligibilityBody',
  },
  {
    titleKey: 'legal.termsPage.sectionAcceptableUseTitle',
    bodyKey: 'legal.termsPage.sectionAcceptableUseBody',
  },
  {
    titleKey: 'legal.termsPage.sectionDataRetentionTitle',
    bodyKey: 'legal.termsPage.sectionDataRetentionBody',
  },
];

export function LegalDocumentView({ documentKind }: LegalDocumentViewProps) {
  const { t } = useI18n();
  const isPrivacy = documentKind === 'privacy';
  const sections = isPrivacy ? PRIVACY_SECTIONS : TERMS_SECTIONS;

  return (
    <PublicEntryShell
      title={t(isPrivacy ? 'legal.privacyPage.title' : 'legal.termsPage.title')}
      description={t(isPrivacy ? 'legal.privacyPage.description' : 'legal.termsPage.description')}
    >
      <article className="space-y-5">
        {sections.map((section) => (
          <section
            key={section.titleKey}
            className="rounded-sm border border-[var(--border-hairline-color)] bg-[var(--bg-subtle)] p-4"
          >
            <h2 className="font-display text-[20px] leading-[1.25] font-semibold text-[var(--text-primary)]">
              {t(section.titleKey)}
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-primary)]">
              {t(section.bodyKey)}
            </p>
          </section>
        ))}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-hairline-color)] pt-4">
          <Link
            href="/"
            className="inline-flex min-h-[44px] items-center rounded-sm border border-[var(--accent-primary)] bg-[var(--accent-primary)] px-4 py-2 text-sm font-medium text-white transition-colors duration-[var(--motion-fast)] hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
          >
            {t('legal.backToSignIn')}
          </Link>

          <div className="stable-hover-anchor">
            <Link
              href={isPrivacy ? '/terms' : '/privacy'}
              className="stable-hover-inner inline-flex min-h-[44px] items-center rounded-sm border border-[var(--border-hairline-color)] bg-[var(--bg-surface)] px-4 py-2 text-sm font-medium text-[var(--text-primary)]"
            >
              {t(isPrivacy ? 'legal.terms' : 'legal.privacy')}
            </Link>
          </div>
        </div>
      </article>
    </PublicEntryShell>
  );
}
