"use client";

import { AppLayout } from "@/components/app-layout";
import { AuthGuard } from "@/components/auth-guard";
import { CatalogPage } from "@/components/explore/catalog-page";

export default function AppsPage() {
  return (
    <AuthGuard>
      <AppLayout>
        <CatalogPage
          output="apps"
          title="Apps"
          subtitle="End-to-end pipelines — paste a URL, deconstruct UGC, build A/B matrices."
        />
      </AppLayout>
    </AuthGuard>
  );
}
