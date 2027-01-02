'use client';

import type { AgeGateMode } from '@greenspace/contracts';
import { useI18n } from '@/i18n/context';

export interface ParentalConsentFieldsetProps {
  readonly ageGateMode: AgeGateMode | '';
  readonly guardianConsentAccepted: boolean;
  readonly disabled: boolean;
  readonly onChangeMode: (mode: AgeGateMode) => void;
  readonly onChangeGuardianAccepted: (accepted: boolean) => void;
}

export function ParentalConsentFieldset({
  ageGateMode,
  guardianConsentAccepted,
  disabled,
  onChangeMode,
  onChangeGuardianAccepted,
}: ParentalConsentFieldsetProps) {
  const { t } = useI18n();

  return (
    <fieldset
      disabled={disabled}
      className="space-y-2.5 rounded-sm border border-[var(--border-hairline-color)] bg-[var(--bg-subtle)] p-4"
    >
      <legend className="px-1 text-sm font-semibold text-[var(--text-primary)]">
        {t('auth.ageGate.legend')}
      </legend>

      <label className="flex min-h-[44px] cursor-pointer items-start gap-3 rounded-sm border border-[var(--border-hairline-color)] bg-[var(--bg-surface)] p-3">
        <input
          type="radio"
          name="age_gate_mode"
          value="self_16_plus"
          checked={ageGateMode === 'self_16_plus'}
          onChange={() => onChangeMode('self_16_plus')}
          className="mt-1 h-4 w-4 shrink-0 accent-[var(--accent-primary)]"
        />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-medium text-[var(--text-primary)]">
            {t('auth.ageGate.self16Label')}
          </span>
          <span className="mt-0.5 block text-xs text-[var(--text-muted)]">
            {t('auth.ageGate.self16Hint')}
          </span>
        </span>
      </label>

      <label className="flex min-h-[44px] cursor-pointer items-start gap-3 rounded-sm border border-[var(--border-hairline-color)] bg-[var(--bg-surface)] p-3">
        <input
          type="radio"
          name="age_gate_mode"
          value="guardian_consented"
          checked={ageGateMode === 'guardian_consented'}
          onChange={() => onChangeMode('guardian_consented')}
          className="mt-1 h-4 w-4 shrink-0 accent-[var(--accent-primary)]"
        />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-medium text-[var(--text-primary)]">
            {t('auth.ageGate.guardianLabel')}
          </span>
          <span className="mt-0.5 block text-xs text-[var(--text-muted)]">
            {t('auth.ageGate.guardianHint')}
          </span>
        </span>
      </label>

      {ageGateMode === 'guardian_consented' ? (
        <label className="flex min-h-[44px] cursor-pointer items-start gap-3 rounded-sm border border-[var(--accent-primary)] bg-[var(--accent-subtle)] p-3">
          <input
            type="checkbox"
            name="guardian_consent_accepted"
            checked={guardianConsentAccepted}
            onChange={(event) => onChangeGuardianAccepted(event.target.checked)}
            className="mt-1 h-4 w-4 shrink-0 accent-[var(--accent-primary)]"
          />
          <span className="text-xs leading-relaxed font-medium text-[var(--text-primary)]">
            {t('auth.ageGate.guardianCheckbox')}
          </span>
        </label>
      ) : null}
    </fieldset>
  );
}
