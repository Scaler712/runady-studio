'use client';

import { ReactNode } from 'react';
import { AuthGuard } from '@/components/auth-guard';
import { AppLayout } from '@/components/app-layout';

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <AuthGuard>
      <AppLayout>
        <div style={{ backgroundColor: '#FCFCFC' }} className="min-h-screen">
          {children}
        </div>
      </AppLayout>
    </AuthGuard>
  );
}
