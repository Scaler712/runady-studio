"use client";

import { AppLayout } from "@/components/app-layout";
import { AuthGuard } from "@/components/auth-guard";
import { CatalogPage } from "@/components/explore/catalog-page";

export default function AiUgcPage() {
  return (
    <AuthGuard>
      <AppLayout>
        <CatalogPage
          output="ugc"
          title="AI UGC"
          subtitle="Long-form avatar scripts, identity swaps, motion-driven UGC."
        />
      </AppLayout>
    </AuthGuard>
  );
}
