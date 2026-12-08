"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { isBillingEnabled } from "@/lib/tiers";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  LogOut,
  User,
  Plus,
  ChevronsUpDown,
  Check,
  Building2,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useWorkspace } from "@/context/workspace-context";
import { NAV_SECTIONS, BOTTOM_NAV_ITEMS, type NavItem } from "@/lib/nav-config";
import { NotificationsBell } from "./notifications-bell";

// ─── Motion variants ─────────────────────────────────────────────
// Sidebar width animates between collapsed (icon-only) and expanded
// (icon + label). The `expanded` state is driven by hover OR by the
// workspace dropdown being open (so the dropdown doesn't get clipped).
const sidebarVariants = {
  collapsed: { width: "3.5rem" },
  expanded: { width: "15rem" },
};

// Per-label fade+slide. Children inherit stagger from the parent ul.
const labelVariants = {
  collapsed: {
    opacity: 0,
    x: -8,
    transition: { duration: 0.12 },
  },
  expanded: {
    opacity: 1,
    x: 0,
    transition: { duration: 0.18, delay: 0.05 },
  },
};

const transitionProps = {
  type: "tween" as const,
  ease: "easeOut" as const,
  duration: 0.2,
};

export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, signOut } = useAuth();
  const { workspace, workspaces, switchWorkspace, createWorkspace } = useWorkspace();

  const [isHovered, setIsHovered] = useState(false);
  const [wsDropdownOpen, setWsDropdownOpen] = useState(false);
  const [newWsDialogOpen, setNewWsDialogOpen] = useState(false);
  const [newWsName, setNewWsName] = useState("");
  const [newWsLoading, setNewWsLoading] = useState(false);
  const wsDropdownRef = useRef<HTMLDivElement>(null);

  // Sidebar is expanded when hovered OR while a popover is anchored to it.
  const expanded = isHovered || wsDropdownOpen;

  const isActive = (item: NavItem): boolean => {
    if (item.matchPrefix) return pathname?.startsWith(item.href) || false;
    return pathname === item.href;
  };

  const handleSignOut = async () => {
    await signOut();
    router.push("/login");
  };

  // Close workspace dropdown on outside click
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (wsDropdownRef.current && !wsDropdownRef.current.contains(e.target as Node)) {
        setWsDropdownOpen(false);
      }
    }
    if (wsDropdownOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      return () => document.removeEventListener("mousedown", handleClickOutside);
    }
  }, [wsDropdownOpen]);

  const renderNavItem = (item: NavItem) => {
    const Icon = item.icon;
    const active = isActive(item);

    if (item.disabled) {
      return (
        <div
          key={item.href}
          className="group flex h-9 items-center gap-3 rounded-xl px-3 text-[13px] text-[#D1D5DB]"
          title={!expanded ? `${item.label} — coming soon` : undefined}
        >
          <Icon className="h-[15px] w-[15px] flex-shrink-0" />
          <motion.span
            variants={labelVariants}
            className="flex flex-1 items-center justify-between gap-2 whitespace-nowrap overflow-hidden"
          >
            <span className="truncate">{item.label}</span>
            <span className="rounded-full bg-[#F3F4F6] px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-wider text-[#9CA3AF]">
              Soon
            </span>
          </motion.span>
        </div>
      );
    }

    return (
      <Link
        key={item.href}
        href={item.href}
        className={`group relative flex h-9 items-center gap-3 rounded-xl px-3 text-[13px] transition-colors ${
          active
            ? "bg-[#FDF3EF] font-medium text-[#171717]"
            : "font-normal text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#171717]"
        }`}
        title={!expanded ? item.label : undefined}
      >
        {active && (
          <span className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-[#C15F3C]" />
        )}
        <Icon
          className={`h-[15px] w-[15px] flex-shrink-0 ${
            active ? "text-[#C15F3C]" : "text-[#D1D5DB] group-hover:text-[#9CA3AF]"
          }`}
        />
        <motion.span
          variants={labelVariants}
          className="flex-1 whitespace-nowrap overflow-hidden truncate"
        >
          {item.label}
        </motion.span>
      </Link>
    );
  };

  return (
    <motion.aside
      initial={false}
      animate={expanded ? "expanded" : "collapsed"}
      variants={sidebarVariants}
      transition={transitionProps}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className="fixed left-0 top-0 z-40 flex h-full flex-col overflow-hidden border-r border-[rgba(34,42,53,0.07)] bg-white"
    >
      {/* Logo row */}
      <div className="flex h-[60px] flex-shrink-0 items-center justify-between border-b border-[rgba(34,42,53,0.05)] px-3">
        <Link
          href="/"
          className="flex flex-shrink-0 items-center gap-2 px-1 transition-opacity hover:opacity-80"
        >
          <span className="font-cal text-xl text-[#171717]">R</span>
          <motion.span
            variants={labelVariants}
            className="flex items-center gap-1 whitespace-nowrap overflow-hidden"
          >
            <span className="font-cal text-xl tracking-tight text-[#171717]">unady</span>
            <span className="-ml-0.5 mb-3 h-1.5 w-1.5 flex-shrink-0 rounded-full bg-[#C15F3C]" />
          </motion.span>
        </Link>
        <motion.div
          variants={labelVariants}
          className="flex items-center gap-1 whitespace-nowrap overflow-hidden"
        >
          <NotificationsBell />
        </motion.div>
      </div>

      {/* + Create CTA */}
      <div className="px-2 pb-1 pt-3">
        <Link
          href="/videos"
          className="flex h-10 w-full items-center gap-2 overflow-hidden rounded-xl bg-[#171717] px-3 text-[13px] font-medium text-white transition-colors hover:bg-[#2A2A2A]"
          title={!expanded ? "Create" : undefined}
        >
          <Plus className="h-4 w-4 flex-shrink-0" />
          <motion.span
            variants={labelVariants}
            className="whitespace-nowrap overflow-hidden"
          >
            Create
          </motion.span>
        </Link>
      </div>

      {/* Navigation — Sectioned */}
      <nav className="flex-1 overflow-y-auto overflow-x-hidden px-2 pb-3">
        {NAV_SECTIONS.map((section, idx) => (
          <div key={idx}>
            {section.label ? (
              <div className="px-3 pb-1.5 pt-4 h-6 flex items-center">
                <motion.span
                  variants={labelVariants}
                  className="text-[10px] font-medium uppercase tracking-[0.08em] text-[#D1D5DB] whitespace-nowrap overflow-hidden"
                >
                  {section.label}
                </motion.span>
              </div>
            ) : (
              <div className="pt-2" />
            )}
            <div className="space-y-0.5">{section.items.map(renderNavItem)}</div>
          </div>
        ))}
      </nav>

      <div className="mx-3 h-px flex-shrink-0 bg-[rgba(34,42,53,0.05)]" />

      {/* Bottom Navigation */}
      <div className="flex-shrink-0 px-2 py-3">
        <div className="space-y-0.5">
          {BOTTOM_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`group relative flex h-9 items-center gap-3 rounded-xl px-3 text-[13px] transition-colors ${
                  active
                    ? "bg-[#FDF3EF] font-medium text-[#171717]"
                    : "font-normal text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#171717]"
                }`}
                title={!expanded ? item.label : undefined}
              >
                {active && (
                  <span className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-[#C15F3C]" />
                )}
                <Icon
                  className={`h-[15px] w-[15px] flex-shrink-0 ${
                    active ? "text-[#C15F3C]" : "text-[#D1D5DB] group-hover:text-[#9CA3AF]"
                  }`}
                />
                <motion.span
                  variants={labelVariants}
                  className="flex-1 whitespace-nowrap overflow-hidden truncate"
                >
                  {item.label}
                </motion.span>
              </Link>
            );
          })}
        </div>

        {/* Workspace Switcher + User */}
        {user && (
          <div className="mt-3 border-t border-[rgba(34,42,53,0.05)] pt-3" ref={wsDropdownRef}>
            <div className="relative">
              <button
                onClick={() => setWsDropdownOpen((prev) => !prev)}
                className="flex w-full items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-[#F3F4F6]"
              >
                <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-[#171717]">
                  <Building2 className="h-4 w-4 text-white" />
                </div>
                <motion.div
                  variants={labelVariants}
                  className="flex min-w-0 flex-1 items-center gap-2 whitespace-nowrap overflow-hidden"
                >
                  <div className="min-w-0 flex-1 text-left">
                    <p className="truncate text-[12px] font-medium text-[#374151]">
                      {workspace?.name || "Workspace"}
                    </p>
                    <p className="truncate text-[11px] text-[#9CA3AF]">{user.email}</p>
                  </div>
                  <ChevronsUpDown className="h-3.5 w-3.5 flex-shrink-0 text-[#D1D5DB]" />
                </motion.div>
              </button>

              {wsDropdownOpen && (
                <div className="absolute bottom-full left-0 right-0 z-50 mb-1 max-h-64 overflow-y-auto rounded-xl border border-[rgba(34,42,53,0.1)] bg-white py-1.5 shadow-lg">
                  <p className="px-3 py-1.5 text-[10px] font-medium uppercase tracking-[0.08em] text-[#D1D5DB]">
                    Workspaces
                  </p>
                  {workspaces.map((m) => (
                    <button
                      key={m.team_id}
                      onClick={async () => {
                        await switchWorkspace(m.team_id);
                        setWsDropdownOpen(false);
                        router.refresh();
                      }}
                      className="flex w-full items-center gap-2.5 px-3 py-1.5 text-[13px] text-[#374151] transition-colors hover:bg-[#F3F4F6]"
                    >
                      <div className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-md bg-[#F3F4F6]">
                        <Building2 className="h-3 w-3 text-[#6B7280]" />
                      </div>
                      <span className="flex-1 truncate text-left">
                        {m.teams?.name || "Workspace"}
                      </span>
                      {m.team_id === workspace?.id && (
                        <Check className="h-3.5 w-3.5 flex-shrink-0 text-[#C15F3C]" />
                      )}
                    </button>
                  ))}
                  <div className="my-1 h-px bg-[rgba(34,42,53,0.05)]" />
                  <button
                    onClick={() => {
                      setWsDropdownOpen(false);
                      setNewWsName("");
                      setNewWsDialogOpen(true);
                    }}
                    className="flex w-full items-center gap-2.5 px-3 py-1.5 text-[13px] text-[#6B7280] transition-colors hover:bg-[#F3F4F6]"
                  >
                    <Plus className="h-4 w-4" />
                    <span>New Workspace</span>
                  </button>
                  <Link
                    href="/settings"
                    onClick={() => setWsDropdownOpen(false)}
                    className="flex w-full items-center gap-2.5 px-3 py-1.5 text-[13px] text-[#6B7280] transition-colors hover:bg-[#F3F4F6]"
                  >
                    <span className="ml-6">Manage Workspaces</span>
                  </Link>
                </div>
              )}
            </div>

            {isBillingEnabled() && (
            <motion.div
              variants={labelVariants}
              className="mb-1 px-3 py-2 whitespace-nowrap overflow-hidden"
            >
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-[#9CA3AF]">Plan</span>
                <span className="text-[11px] font-semibold capitalize text-[#171717]">
                  {workspace?.plan || "Free"}
                </span>
              </div>
              {(!workspace?.plan || workspace.plan === "free") && (
                <Link
                  href="/settings?tab=billing"
                  className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-semibold text-white transition-opacity hover:opacity-90"
                  style={{ backgroundColor: "#C15F3C" }}
                >
                  Upgrade Plan
                </Link>
              )}
            </motion.div>
            )}

            <button
              onClick={handleSignOut}
              className="flex h-9 w-full items-center gap-3 rounded-xl px-3 text-[13px] font-normal text-[#9CA3AF] transition-colors hover:bg-red-50 hover:text-red-500"
              title={!expanded ? "Sign out" : undefined}
            >
              <LogOut className="h-[15px] w-[15px] flex-shrink-0" />
              <motion.span
                variants={labelVariants}
                className="whitespace-nowrap overflow-hidden"
              >
                Sign out
              </motion.span>
            </button>
          </div>
        )}

        {!user && (
          <Link
            href="/login"
            className="mt-2 flex h-10 items-center justify-center gap-2 rounded-xl bg-[#171717] px-3 text-[13px] font-medium text-white transition-colors hover:bg-[#2A2A2A]"
          >
            <User className="h-4 w-4 flex-shrink-0" />
            <motion.span
              variants={labelVariants}
              className="whitespace-nowrap overflow-hidden"
            >
              Sign in
            </motion.span>
          </Link>
        )}
      </div>

      {newWsDialogOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="w-[400px] max-w-[90vw] rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="mb-1 text-[16px] font-semibold text-[#171717]">
              Create New Workspace
            </h3>
            <p className="mb-4 text-[13px] text-[#6B7280]">
              Each workspace is a separate brand with its own characters, scripts, and content.
            </p>
            <input
              type="text"
              value={newWsName}
              onChange={(e) => setNewWsName(e.target.value)}
              onKeyDown={async (e) => {
                if (e.key === "Enter" && newWsName.trim() && !newWsLoading) {
                  setNewWsLoading(true);
                  await createWorkspace(newWsName.trim());
                  setNewWsLoading(false);
                  setNewWsDialogOpen(false);
                  router.refresh();
                }
              }}
              placeholder="e.g. My Brand Name"
              className="mb-4 w-full rounded-lg border border-[#E5E7EB] px-3 py-2 text-[14px] text-[#171717] placeholder:text-[#9CA3AF] focus:border-[#C15F3C] focus:outline-none focus:ring-2 focus:ring-[#C15F3C]/30"
              autoFocus
              disabled={newWsLoading}
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setNewWsDialogOpen(false)}
                className="rounded-lg px-4 py-2 text-[13px] font-medium text-[#6B7280] transition-colors hover:bg-[#F3F4F6] hover:text-[#171717]"
                disabled={newWsLoading}
              >
                Cancel
              </button>
              <button
                onClick={async () => {
                  if (!newWsName.trim() || newWsLoading) return;
                  setNewWsLoading(true);
                  await createWorkspace(newWsName.trim());
                  setNewWsLoading(false);
                  setNewWsDialogOpen(false);
                  router.refresh();
                }}
                disabled={!newWsName.trim() || newWsLoading}
                className="rounded-lg bg-[#171717] px-4 py-2 text-[13px] font-medium text-white transition-colors hover:bg-[#2A2A2A] disabled:cursor-not-allowed disabled:opacity-40"
              >
                {newWsLoading ? "Creating..." : "Create Workspace"}
              </button>
            </div>
          </div>
        </div>
      )}
    </motion.aside>
  );
}
