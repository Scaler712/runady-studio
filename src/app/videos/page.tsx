"use client";

import { AppLayout } from "@/components/app-layout";
import { AuthGuard } from "@/components/auth-guard";
import { CatalogPage } from "@/components/explore/catalog-page";

export default function VideosPage() {
  return (
    <AuthGuard>
      <AppLayout>
        <CatalogPage
          output="video"
          title="Videos"
          subtitle="Generate text-to-video, image-to-video, and templated UGC clips."
        />
      </AppLayout>
    </AuthGuard>
  );
}
