import type { Metadata } from 'next';
import { SpacesAuthLanding } from '@/components/spaces/SpacesAuthLanding';

export const metadata: Metadata = {
  title: 'Growing Spaces — GreenSpace 3D',
};

export default function SpacesPage() {
  return <SpacesAuthLanding />;
}
