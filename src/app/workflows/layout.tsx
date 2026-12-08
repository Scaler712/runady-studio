'use client';

import { ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { AuthGuard } from '@/components/auth-guard';
import { AppLayout } from '@/components/app-layout';

interface WorkflowsLayoutProps {
  children: ReactNode;
}

export default function WorkflowsLayout({ children }: WorkflowsLayoutProps) {
  const pathname = usePathname();
  // The editor page (/workflows/[id] or /workflows/new) is full-screen — no AppLayout sidebar
  const isEditorPage = pathname !== '/workflows';

  return (
    <AuthGuard>
      {isEditorPage ? children : <AppLayout>{children}</AppLayout>}
    </AuthGuard>
  );
}
