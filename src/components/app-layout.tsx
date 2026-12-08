"use client";

import { ReactNode } from "react";
import { Sidebar } from "./sidebar";
import { MobileSidebar } from "./mobile-sidebar";
import { NotificationsBell } from "./notifications-bell";
import { BackgroundTaskPoller } from "./background-task-poller";

interface AppLayoutProps {
  children: ReactNode;
}

export function AppLayout({ children }: AppLayoutProps) {
  return (
    <div className="min-h-screen bg-[#FCFCFC]">
      {/* Desktop Sidebar — fixed-width collapsed rail; expands on hover and
          overlays content. Main content keeps the collapsed width margin so
          nothing shifts when the user hovers. */}
      <div className="hidden lg:block">
        <Sidebar />
      </div>

      {/* Mobile Top Bar */}
      <div className="lg:hidden fixed top-0 left-0 right-0 h-14 bg-white border-b border-[rgba(34,42,53,0.07)] z-30 flex items-center justify-between px-4">
        <MobileSidebar />
        <span className="font-serif text-xl font-bold text-[#171717] tracking-tight flex items-center gap-1">
          Runady
          <span className="w-1.5 h-1.5 rounded-full bg-[#C15F3C] mb-3" />
        </span>
        <NotificationsBell />
      </div>

      {/* Main Content — margin pinned to collapsed sidebar width */}
      <main className="lg:ml-14 pt-14 lg:pt-0">{children}</main>

      {/* Background generation poller */}
      <BackgroundTaskPoller />
    </div>
  );
}
