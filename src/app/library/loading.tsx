import { AppShellSkeleton, LibraryPageSkeleton } from "@/components/ui/skeleton";

export default function LibraryLoading() {
  return (
    <AppShellSkeleton>
      <LibraryPageSkeleton />
    </AppShellSkeleton>
  );
}
