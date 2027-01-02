import type { Metadata } from 'next';
import { LegalDocumentView } from '@/components/legal/LegalDocumentView';

export const dynamic = 'force-static';

export const metadata: Metadata = {
  title: 'Terms of Use — GreenSpace 3D',
  description: 'Terms of use for GreenSpace 3D free interactive botanical simulation workbench.',
};

export default function TermsPage() {
  return <LegalDocumentView documentKind="terms" />;
}
