'use client';

import { ReactNode } from 'react';
import { AuthGuard } from '@/components/auth-guard';
import { AppLayout } from '@/components/app-layout';

interface InfluencersLayoutProps {
  children: ReactNode;
}

export default function InfluencersLayout({ children }: InfluencersLayoutProps) {
  return (
    <AuthGuard>
      <AppLayout>{children}</AppLayout>
    </AuthGuard>
  );
}
