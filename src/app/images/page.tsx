"use client";

import { AppLayout } from "@/components/app-layout";
import { AuthGuard } from "@/components/auth-guard";
import { CatalogPage } from "@/components/explore/catalog-page";

export default function ImagesPage() {
  return (
    <AuthGuard>
      <AppLayout>
        <CatalogPage
          output="image"
          title="Images"
          subtitle="Generate, edit, and bulk-create on-brand creatives."
        />
      </AppLayout>
    </AuthGuard>
  );
}
