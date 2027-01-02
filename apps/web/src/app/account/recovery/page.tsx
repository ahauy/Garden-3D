import type { Metadata } from 'next';
import { AccountRecoveryView } from '@/components/recovery/AccountRecoveryView';

export const metadata: Metadata = {
  title: 'Account Recovery — GreenSpace 3D',
};

export default function AccountRecoveryPage() {
  return <AccountRecoveryView />;
}
