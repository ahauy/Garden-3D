import type { Metadata } from 'next';
import { LegalDocumentView } from '@/components/legal/LegalDocumentView';

export const dynamic = 'force-static';

export const metadata: Metadata = {
  title: 'Privacy Policy — GreenSpace 3D',
  description: 'All-ages minimal PII privacy policy (Vietnam Decree 13/2023/ND-CP Art. 20 & COPPA).',
};

export default function PrivacyPage() {
  return <LegalDocumentView documentKind="privacy" />;
}
