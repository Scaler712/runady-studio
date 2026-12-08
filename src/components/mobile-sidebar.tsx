"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Menu,
  X,
  ChevronDown,
  LogOut,
  User,
  Building2,
  Check,
  Plus,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { useWorkspace } from "@/context/workspace-context";
import { NAV_ITEMS, BOTTOM_NAV_ITEMS, type NavItem } from "@/lib/nav-config";

export function MobileSidebar() {
  const [isOpen, setIsOpen] = useState(false);
  const [expandedItems, setExpandedItems] = useState<string[]>(["/generate"]);
  const pathname = usePathname();
  const router = useRouter();
  const { user, signOut } = useAuth();
  const { workspace, workspaces, switchWorkspace, createWorkspace } = useWorkspace();
  const [wsDropdownOpen, setWsDropdownOpen] = useState(false);
  const [newWsDialogOpen, setNewWsDialogOpen] = useState(false);
  const [newWsName, setNewWsName] = useState("");
  const [newWsLoading, setNewWsLoading] = useState(false);

  // Close menu on route change
  useEffect(() => {
    setIsOpen(false);
  }, [pathname]);

  // Prevent body scroll when menu is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  const isActive = (item: NavItem): boolean => {
    if (item.href.includes("?")) {
      const [basePath, query] = item.href.split("?");
      if (pathname !== basePath) return false;
      if (typeof window !== "undefined") {
        const urlParams = new URLSearchParams(window.location.search);
        const itemParams = new URLSearchParams(query);
        return urlParams.get("tab") === itemParams.get("tab");
      }
      return false;
    }

    if (item.children) {
      return item.children.some((child) => isActive(child));
    }

    if (item.matchPrefix) {
      return pathname?.startsWith(item.href) || false;
    }

    if (item.href === "/generate" && pathname === "/generate") {
      if (typeof window !== "undefined") {
        const urlParams = new URLSearchParams(window.location.search);
        return !urlParams.get("tab");
      }
      return true;
    }

    return pathname === item.href;
  };

  const isExpanded = (href: string): boolean => {
    return expandedItems.includes(href);
  };

  const toggleExpanded = (href: string) => {
    setExpandedItems((prev) =>
      prev.includes(href) ? prev.filter((h) => h !== href) : [...prev, href]
    );
  };

  const handleSignOut = async () => {
    await signOut();
    setIsOpen(false);
    router.push("/login");
  };

  const handleNavClick = (item: NavItem, e: React.MouseEvent) => {
    if (item.children) {
      e.preventDefault();
      toggleExpanded(item.href);
    }
  };

  return (
    <div className="lg:hidden">
      {/* Hamburger Button */}
      <button
        onClick={() => setIsOpen(true)}
        className="p-2 text-[#6B7280] hover:text-[#171717] transition-colors"
        aria-label="Open menu"
      >
        <Menu className="h-6 w-6" />
      </button>

      {/* Overlay */}
      {isOpen && (
        <>
          <div
            className="fixed inset-0 bg-black/30 z-50"
            onClick={() => setIsOpen(false)}
          />

          {/* Sidebar Panel */}
          <div
            className="animate-in slide-in-from-left fixed bottom-0 left-0 top-0 z-50 flex w-72 flex-col bg-white duration-200"
            style={{ boxShadow: "var(--shadow-card-hover)" }}
          >
            {/* Header */}
            <div className="flex h-14 items-center justify-between border-b border-[rgba(34,42,53,0.05)] px-4">
              <Link
                href="/"
                onClick={() => setIsOpen(false)}
                className="flex items-center gap-2 transition-opacity hover:opacity-80"
              >
                <span className="font-serif text-xl font-bold tracking-tight text-[#171717]">
                  Runady
                </span>
                <span className="-ml-1 mb-3 h-1.5 w-1.5 rounded-full bg-[#C15F3C]" />
              </Link>
              <button
                onClick={() => setIsOpen(false)}
                className="p-2 text-[#D1D5DB] transition-colors hover:text-[#171717]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Navigation */}
            <nav className="flex-1 overflow-y-auto py-4 px-3">
              <div className="space-y-0.5">
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = isActive(item);
                  const expanded = isExpanded(item.href);
                  const hasChildren = item.children && item.children.length > 0;

                  return (
                    <div key={item.href}>
                      <Link
                        href={hasChildren ? "#" : item.href}
                        onClick={(e) => {
                          if (hasChildren) {
                            handleNavClick(item, e);
                          } else {
                            setIsOpen(false);
                          }
                        }}
                        className={`relative flex items-center gap-3 rounded-xl px-3 py-[7px] text-[13px] transition-all ${
                          active && !hasChildren
                            ? "bg-[#FDF3EF] font-medium text-[#171717]"
                            : active && hasChildren
                              ? "font-medium text-[#171717]"
                              : "font-normal text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#171717]"
                        }`}
                      >
                        {active && !hasChildren && (
                          <span className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-[#C15F3C]" />
                        )}
                        <Icon
                          className={`h-[15px] w-[15px] flex-shrink-0 ${
                            active ? "text-[#C15F3C]" : "text-[#D1D5DB]"
                          }`}
                        />
                        <span className="flex-1">{item.label}</span>
                        {hasChildren && (
                          <ChevronDown
                            className={`h-3.5 w-3.5 text-[#D1D5DB] transition-transform ${
                              expanded ? "rotate-180" : ""
                            }`}
                          />
                        )}
                      </Link>

                      {/* Children (sub-nav) */}
                      {hasChildren && expanded && (
                        <div className="ml-4 mt-1 space-y-0.5 border-l border-[rgba(34,42,53,0.05)] pl-3">
                          {item.children!.map((child) => {
                            const ChildIcon = child.icon;
                            const childActive = isActive(child);

                            return (
                              <Link
                                key={child.href}
                                href={child.href}
                                onClick={() => setIsOpen(false)}
                                className={`relative flex items-center gap-3 rounded-xl px-3 py-1.5 text-[13px] transition-all ${
                                  childActive
                                    ? "bg-[#FDF3EF] font-medium text-[#171717]"
                                    : "font-normal text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#171717]"
                                }`}
                              >
                                {childActive && (
                                  <span className="absolute left-0 top-1/2 h-4 w-[3px] -translate-y-1/2 rounded-r-full bg-[#C15F3C]" />
                                )}
                                <ChildIcon
                                  className={`h-3.5 w-3.5 ${
                                    childActive ? "text-[#C15F3C]" : "text-[#D1D5DB]"
                                  }`}
                                />
                                <span>{child.label}</span>
                              </Link>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </nav>

            {/* Divider */}
            <div className="mx-3 h-px bg-[rgba(34,42,53,0.05)]" />

            {/* Bottom Navigation */}
            <div className="space-y-0.5 px-3 py-3">
              {BOTTOM_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href;

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setIsOpen(false)}
                    className={`relative flex items-center gap-3 rounded-xl px-3 py-[7px] text-[13px] transition-all ${
                      active
                        ? "bg-[#FDF3EF] font-medium text-[#171717]"
                        : "font-normal text-[#6B7280] hover:bg-[#F3F4F6] hover:text-[#171717]"
                    }`}
                  >
                    {active && (
                      <span className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-[#C15F3C]" />
                    )}
                    <Icon
                      className={`h-[15px] w-[15px] flex-shrink-0 ${
                        active ? "text-[#C15F3C]" : "text-[#D1D5DB]"
                      }`}
                    />
                    <span>{item.label}</span>
                  </Link>
                );
              })}

              {/* Workspace Switcher + User */}
              {user && (
                <>
                  <div className="mt-2 border-t border-[rgba(34,42,53,0.05)] pt-3">
                    <button
                      onClick={() => setWsDropdownOpen((prev) => !prev)}
                      className="flex w-full items-center gap-3 rounded-xl px-3 py-2 transition-all hover:bg-[#F3F4F6]"
                    >
                      <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-[#171717]">
                        <Building2 className="h-4 w-4 text-white" />
                      </div>
                      <div className="min-w-0 flex-1 text-left">
                        <p className="truncate text-[12px] font-medium text-[#374151]">
                          {workspace?.name || "Workspace"}
                        </p>
                        <p className="truncate text-[11px] text-[#9CA3AF]">{user.email}</p>
                      </div>
                      <ChevronDown
                        className={`h-3.5 w-3.5 text-[#D1D5DB] transition-transform ${
                          wsDropdownOpen ? "rotate-180" : ""
                        }`}
                      />
                    </button>

                    {wsDropdownOpen && (
                      <div className="ml-3 mt-1 space-y-0.5 border-l border-[rgba(34,42,53,0.05)] pl-3">
                        {workspaces.map((m) => (
                          <button
                            key={m.team_id}
                            onClick={async () => {
                              await switchWorkspace(m.team_id);
                              setWsDropdownOpen(false);
                              setIsOpen(false);
                            }}
                            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-[13px] text-[#374151] transition-all hover:bg-[#F3F4F6]"
                          >
                            <Building2 className="h-3 w-3 text-[#6B7280]" />
                            <span className="flex-1 truncate text-left">
                              {m.teams?.name || "Workspace"}
                            </span>
                            {m.team_id === workspace?.id && (
                              <Check className="h-3.5 w-3.5 text-[#C15F3C]" />
                            )}
                          </button>
                        ))}
                        <button
                          onClick={() => {
                            setWsDropdownOpen(false);
                            setNewWsName("");
                            setNewWsDialogOpen(true);
                          }}
                          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-1.5 text-[13px] text-[#6B7280] transition-all hover:bg-[#F3F4F6]"
                        >
                          <Plus className="h-3 w-3" />
                          <span>New Workspace</span>
                        </button>
                      </div>
                    )}
                  </div>

                  <button
                    onClick={handleSignOut}
                    className="flex w-full items-center gap-3 rounded-xl px-3 py-[7px] text-[13px] font-normal text-[#9CA3AF] transition-all hover:bg-red-50 hover:text-red-500"
                  >
                    <LogOut className="h-[15px] w-[15px] flex-shrink-0" />
                    <span>Sign out</span>
                  </button>
                </>
              )}

              {!user && (
                <Link
                  href="/login"
                  onClick={() => setIsOpen(false)}
                  className="flex items-center justify-center gap-2 rounded-xl bg-[#171717] px-3 py-2.5 text-[13px] font-medium text-white transition-all hover:bg-[#2A2A2A]"
                >
                  Sign in
                </Link>
              )}
            </div>
          </div>
        </>
      )}

      {/* New Workspace Dialog */}
      {newWsDialogOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-2xl shadow-xl p-6 w-[400px] max-w-[90vw]">
            <h3 className="text-[16px] font-semibold text-[#171717] mb-1">Create New Workspace</h3>
            <p className="text-[13px] text-[#6B7280] mb-4">Each workspace is a separate brand with its own characters, scripts, and content.</p>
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
                  setIsOpen(false);
                }
              }}
              placeholder="e.g. My Brand Name"
              className="w-full px-3 py-2 border border-[#E5E7EB] rounded-lg text-[14px] text-[#171717] placeholder:text-[#9CA3AF] focus:outline-none focus:ring-2 focus:ring-[#C15F3C]/30 focus:border-[#C15F3C] mb-4"
              autoFocus
              disabled={newWsLoading}
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setNewWsDialogOpen(false)}
                className="px-4 py-2 text-[13px] font-medium text-[#6B7280] hover:text-[#171717] rounded-lg hover:bg-[#F3F4F6] transition-all"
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
                  setIsOpen(false);
                }}
                disabled={!newWsName.trim() || newWsLoading}
                className="px-4 py-2 text-[13px] font-medium text-white bg-[#171717] rounded-lg hover:bg-[#2A2A2A] transition-all disabled:opacity-40 disabled:cursor-not-allowed"
              >
                {newWsLoading ? "Creating..." : "Create Workspace"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
