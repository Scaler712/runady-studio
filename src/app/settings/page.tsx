"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Key,
  Bell,
  Shield,
  Trash2,
  Loader2,
  CreditCard,
  Check,
  AlertTriangle,
  User,
  Mail,
  Camera,
  Save,
  Calendar,
  Users,
  UserPlus,
  ShieldCheck,
  MessageSquare,
  Code2,
  Webhook,
  Puzzle,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Sparkles,
  Lock,
  X,
  Copy,
} from "lucide-react";
import { toast } from "sonner";
import { AppLayout } from "@/components/app-layout";
import { AuthGuard } from "@/components/auth-guard";
import { createClient } from "@/lib/supabase/client";
import { PRICING_DISPLAY, getTier, type TierId, TIER_ORDER, isBillingEnabled } from "@/lib/tiers";
import { PROVIDERS, PROVIDER_CATEGORIES, ALL_KEY_FIELDS } from "@/lib/provider-registry";
import { useWorkspace } from "@/context/workspace-context";
import { useAuth } from "@/hooks/useAuth";
import { getTeamMembers, inviteMember, removeMember, updateMemberRole, getTeamInvites, cancelInvite } from "@/lib/supabase/teams";
import type { WorkspaceMember, WorkspaceInvite, WorkspaceRole } from "@/lib/supabase/types";
import { Building2 } from "lucide-react";

/* ─── types ────────────────────────────────────────────────── */

interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  avatar_url: string | null;
  plan: string;
  created_at: string;
}

type TabId = "profile" | "billing" | "workspace" | "connections" | "api";

/* ─── constants ────────────────────────────────────────────── */

const TABS: { id: TabId; label: string; icon: React.ElementType }[] = [
  { id: "profile", label: "Profile", icon: User },
  ...(isBillingEnabled() ? [{ id: "billing" as TabId, label: "Billing", icon: CreditCard }] : []),
  { id: "connections", label: "Connections", icon: Key },
  { id: "workspace", label: "Workspace", icon: Users },
  { id: "api", label: "API", icon: Code2 },
];

/* ─── Tab data prefetch ────────────────────────────────────── */
// Tab data is fetched once per workspace at page mount (warmed from the main
// settings component) so tab switches render instantly instead of showing a
// spinner for one round-trip. Mutation handlers bust the cache so the next
// tab mount refetches fresh data. Failed fetches are evicted so a retry works.

const userKeysCache = new Map<
  string,
  Promise<{ maskedKeys?: Record<string, string | null>; hasKeys?: Record<string, boolean> }>
>();
function fetchUserKeys(workspaceId: string) {
  let p = userKeysCache.get(workspaceId);
  if (!p) {
    p = fetch("/api/user-keys").then((r) => r.json());
    p.catch(() => userKeysCache.delete(workspaceId));
    userKeysCache.set(workspaceId, p);
  }
  return p;
}

const teamDataCache = new Map<string, Promise<[WorkspaceMember[], WorkspaceInvite[]]>>();
function fetchTeamData(workspaceId: string) {
  let p = teamDataCache.get(workspaceId);
  if (!p) {
    p = Promise.all([getTeamMembers(workspaceId), getTeamInvites(workspaceId)]);
    p.catch(() => teamDataCache.delete(workspaceId));
    teamDataCache.set(workspaceId, p);
  }
  return p;
}

/* ─── Connections Tab Component ─────────────────────────── */

function ConnectionsTab({ mounted, workspaceId }: { mounted: boolean; workspaceId: string | null }) {
  const [maskedKeys, setMaskedKeys] = useState<Record<string, string | null>>({});
  const [hasKeys, setHasKeys] = useState<Record<string, boolean>>({});
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [keyInput, setKeyInput] = useState("");
  const [saving, setSaving] = useState<string | null>(null);
  const [validating, setValidating] = useState<string | null>(null);
  const [loadingKeys, setLoadingKeys] = useState(true);
  const [tutorialProvider, setTutorialProvider] = useState<string | null>(null);

  useEffect(() => {
    if (!workspaceId) return;
    fetchUserKeys(workspaceId)
      .then((data) => {
        setMaskedKeys(data.maskedKeys || {});
        setHasKeys(data.hasKeys || {});
      })
      .finally(() => setLoadingKeys(false));
  }, [workspaceId]);

  const handleSave = async (providerId: string) => {
    setSaving(providerId);
    try {
      const res = await fetch("/api/user-keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [providerId]: keyInput }),
      });
      if (res.ok) {
        setHasKeys((prev) => ({ ...prev, [providerId]: true }));
        setMaskedKeys((prev) => ({
          ...prev,
          [providerId]: keyInput ? `...${keyInput.slice(-4)}` : null,
        }));
        setEditingKey(null);
        setKeyInput("");
        if (workspaceId) userKeysCache.delete(workspaceId);
        toast.success("Key saved");
      } else {
        toast.error("Failed to save key");
      }
    } catch {
      toast.error("Something went wrong");
    } finally {
      setSaving(null);
    }
  };

  const handleDelete = async (providerId: string) => {
    setSaving(providerId);
    try {
      const res = await fetch(`/api/user-keys?key=${providerId}`, { method: "DELETE" });
      if (res.ok) {
        setHasKeys((prev) => ({ ...prev, [providerId]: false }));
        setMaskedKeys((prev) => ({ ...prev, [providerId]: null }));
        if (workspaceId) userKeysCache.delete(workspaceId);
        toast.success("Key removed");
      }
    } catch {
      toast.error("Failed to remove key");
    } finally {
      setSaving(null);
    }
  };

  const handleValidate = async (providerId: string) => {
    if (!hasKeys[providerId]) return;
    setValidating(providerId);
    try {
      // We can't validate a masked key — we need the real key from the server
      // Instead, use the validate endpoint which reads from DB
      const res = await fetch("/api/user-keys/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider: providerId, key: "check-stored" }),
      });
      const data = await res.json();
      if (data.valid) {
        toast.success(data.info || "Key is valid");
      } else {
        toast.error(data.error || "Key validation failed");
      }
    } catch {
      toast.error("Validation failed");
    } finally {
      setValidating(null);
    }
  };

  if (loadingKeys) {
    return (
      <div className="flex justify-center py-16">
        <Loader2 className="h-6 w-6 animate-spin text-[#9CA3AF]" />
      </div>
    );
  }

  return (
    <div className={`space-y-6 transition-all duration-500 delay-150 ${mounted ? "opacity-100 translate-y-0" : "opacity-0 translate-y-3"}`}>
      {/* Intro */}
      <div className="rounded-2xl border border-[rgba(34,42,53,0.06)] bg-[#F9FAFB] p-6" style={{ boxShadow: 'var(--shadow-card)' }}>
        <div className="flex items-center gap-3 mb-3">
          <div className="w-10 h-10 rounded-xl bg-[#C15F3C]/10 flex items-center justify-center">
            <Key className="h-5 w-5 text-[#C15F3C]" />
          </div>
          <div>
            <h2 className="text-[15px] font-semibold text-[#171717]">Bring Your Own Keys</h2>
            <p className="text-[12px] text-[#9CA3AF]">
              Connect your AI provider API keys. You pay providers directly — zero markup.
            </p>
          </div>
        </div>
      </div>

      {/* Provider cards by category */}
      {PROVIDER_CATEGORIES.map((category) => {
        const categoryProviders = PROVIDERS.filter((p) => p.category === category.id);
        if (categoryProviders.length === 0) return null;

        return (
          <div key={category.id} className="rounded-2xl border border-[rgba(34,42,53,0.06)] bg-white p-6" style={{ boxShadow: 'var(--shadow-card)' }}>
            <h3 className="text-[11px] font-semibold text-[#9CA3AF] uppercase tracking-widest mb-4">
              {category.label}
            </h3>
            <div className="space-y-3">
              {categoryProviders.map((provider) => {
                const connected = hasKeys[provider.keyField];
                const isEditing = editingKey === provider.keyField;

                return (
                  <div
                    key={provider.id}
                    className={`p-4 rounded-xl border transition-all ${
                      connected
                        ? "border-green-200/80 bg-green-50/30"
                        : "border-[rgba(34,42,53,0.06)] bg-[#F9FAFB]"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className={`w-2 h-2 rounded-full ${connected ? "bg-green-500" : "bg-gray-300"}`} />
                        <div>
                          <p className="text-[13px] font-medium text-[#171717]">{provider.name}</p>
                          <p className="text-[11px] text-[#9CA3AF]">{provider.description}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {connected && !isEditing && (
                          <>
                            <span className="text-[11px] text-[#9CA3AF] font-mono">
                              {maskedKeys[provider.keyField]}
                            </span>
                            <button
                              onClick={() => handleDelete(provider.keyField)}
                              disabled={saving !== null}
                              className="p-1.5 text-[#9CA3AF] hover:text-red-500 transition-colors"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </>
                        )}
                        {!isEditing && (
                          <button
                            onClick={() => { setEditingKey(provider.keyField); setKeyInput(""); }}
                            className="px-3 py-1.5 text-[11px] font-medium rounded-lg border border-[rgba(34,42,53,0.1)] hover:bg-[#F3F4F6] transition-colors"
                          >
                            {connected ? "Update" : "Connect"}
                          </button>
                        )}
                      </div>
                    </div>

                    {isEditing && (
                      <div className="mt-3 flex gap-2">
                        <input
                          type="password"
                          value={keyInput}
                          onChange={(e) => setKeyInput(e.target.value)}
                          placeholder={`Paste your ${provider.name} API key...`}
                          className="flex-1 rounded-lg border border-[rgba(34,42,53,0.1)] bg-white px-3 py-2 text-[13px] text-[#171717] font-mono placeholder:text-[#D1D5DB] focus:outline-none focus:border-[#171717]"
                          autoFocus
                        />
                        <button
                          onClick={() => handleSave(provider.keyField)}
                          disabled={!keyInput.trim() || saving !== null}
                          className="px-4 py-2 rounded-lg bg-[#171717] text-white text-[12px] font-medium disabled:opacity-40"
                        >
                          {saving === provider.keyField ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Save"}
                        </button>
                        <button
                          onClick={() => { setEditingKey(null); setKeyInput(""); }}
                          className="px-3 py-2 rounded-lg border border-[rgba(34,42,53,0.1)] text-[12px] text-[#6B7280]"
                        >
                          Cancel
                        </button>
                      </div>
                    )}

                    {!isEditing && (
                      <div className="mt-2 flex items-center gap-2 flex-wrap">
                        <button
                          onClick={() => setTutorialProvider(provider.id)}
                          className="text-[10px] font-medium text-[#C15F3C] hover:text-[#A8502F] transition-colors flex items-center gap-1"
                        >
                          <MessageSquare className="h-3 w-3" />
                          How to get your key
                        </button>
                        <span className="text-[#E5E7EB]">|</span>
                        {provider.features.slice(0, 3).map((feat) => (
                          <span key={feat} className="text-[10px] text-[#9CA3AF] bg-[#F3F4F6] px-2 py-0.5 rounded-full">
                            {feat}
                          </span>
                        ))}
                        {provider.features.length > 3 && (
                          <span className="text-[10px] text-[#9CA3AF]">+{provider.features.length - 3} more</span>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}

      {/* Tutorial Modal — rendered via portal to escape parent stacking context */}
      {tutorialProvider && (() => {
        const provider = PROVIDERS.find(p => p.id === tutorialProvider);
        if (!provider) return null;
        return typeof document !== 'undefined' ? createPortal(
          <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/40 backdrop-blur-sm" onClick={() => setTutorialProvider(null)}>
            <div
              className="bg-white rounded-2xl shadow-xl max-w-md w-full mx-4 overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div className="px-6 py-5 border-b border-[rgba(34,42,53,0.06)]">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-[15px] font-semibold text-[#171717]">
                      Get your {provider.name} API key
                    </h3>
                    <p className="text-[12px] text-[#9CA3AF] mt-0.5">{provider.description}</p>
                  </div>
                  <button
                    onClick={() => setTutorialProvider(null)}
                    className="p-1.5 hover:bg-[#F3F4F6] rounded-lg transition-colors"
                  >
                    <X className="h-4 w-4 text-[#9CA3AF]" />
                  </button>
                </div>
              </div>

              {/* Steps */}
              <div className="px-6 py-5 space-y-3">
                {provider.tutorial.steps.map((step, i) => (
                  <div key={i} className="flex gap-3">
                    <div className="w-6 h-6 rounded-full bg-[#F3F4F6] flex items-center justify-center flex-shrink-0 mt-0.5">
                      <span className="text-[11px] font-semibold text-[#6B7280]">{i + 1}</span>
                    </div>
                    <p className="text-[13px] text-[#374151] leading-relaxed">{step}</p>
                  </div>
                ))}

                {provider.tutorial.keyFormat && (
                  <div className="mt-3 px-3 py-2 rounded-lg bg-[#F9FAFB] border border-[rgba(34,42,53,0.06)]">
                    <p className="text-[11px] text-[#9CA3AF]">
                      Key format: <span className="font-mono text-[#374151]">{provider.tutorial.keyFormat}</span>
                    </p>
                  </div>
                )}

                {provider.tutorial.freeInfo && (
                  <div className="mt-2 flex items-start gap-2">
                    <Sparkles className="h-3.5 w-3.5 text-[#C15F3C] mt-0.5 flex-shrink-0" />
                    <p className="text-[12px] text-[#6B7280]">{provider.tutorial.freeInfo}</p>
                  </div>
                )}
              </div>

              {/* Footer */}
              <div className="px-6 py-4 border-t border-[rgba(34,42,53,0.06)] bg-[#F9FAFB] flex items-center justify-between">
                <a
                  href={provider.signupUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#C15F3C] hover:bg-[#A8502F] text-white text-[12px] font-medium rounded-lg transition-colors"
                >
                  <Key className="h-3.5 w-3.5" />
                  Get your API key
                </a>
                <button
                  onClick={() => {
                    setTutorialProvider(null);
                    setEditingKey(provider.keyField);
                    setKeyInput("");
                  }}
                  className="text-[12px] font-medium text-[#6B7280] hover:text-[#171717] transition-colors"
                >
                  I have my key →
                </button>
              </div>
            </div>
          </div>,
          document.body
        ) : null;
      })()}
    </div>
  );
}

/* ─── Workspace Tab Component ────────────────────────────── */

function WorkspaceTab({ mounted }: { mounted: boolean }) {
  const { workspace, workspaceId, workspaces, role, switchWorkspace, createWorkspace, refreshWorkspace } = useWorkspace();
  const { user } = useAuth();
  const supabase = createClient();

  const [wsName, setWsName] = useState("");
  const [savingName, setSavingName] = useState(false);
  const [members, setMembers] = useState<WorkspaceMember[]>([]);
  const [invites, setInvites] = useState<WorkspaceInvite[]>([]);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<WorkspaceRole>("editor");
  const [inviting, setInviting] = useState(false);
  const [newWsName, setNewWsName] = useState("");
  const [creatingWs, setCreatingWs] = useState(false);
  const [loadingMembers, setLoadingMembers] = useState(true);

  const isOwner = role === "owner";
  const isAdmin = role === "owner" || role === "admin";

  useEffect(() => {
    if (workspace) setWsName(workspace.name);
  }, [workspace]);

  useEffect(() => {
    if (!workspaceId) return;
    setLoadingMembers(true);
    fetchTeamData(workspaceId)
      .then(([m, i]) => { setMembers(m); setInvites(i); })
      .finally(() => setLoadingMembers(false));
  }, [workspaceId]);

  const handleRename = async () => {
    if (!workspaceId || !wsName.trim()) return;
    setSavingName(true);
    await supabase.from("teams").update({ name: wsName.trim() }).eq("id", workspaceId);
    await refreshWorkspace();
    setSavingName(false);
  };

  const handleInvite = async () => {
    if (!workspaceId || !inviteEmail.trim()) return;
    setInviting(true);
    await inviteMember(workspaceId, inviteEmail.trim(), inviteRole as "admin" | "editor" | "viewer", user?.id ?? "");
    teamDataCache.delete(workspaceId);
    const updated = await getTeamInvites(workspaceId);
    setInvites(updated);
    setInviteEmail("");
    setInviting(false);
  };

  const handleRemoveMember = async (userId: string) => {
    if (!workspaceId) return;
    await removeMember(workspaceId, userId);
    teamDataCache.delete(workspaceId);
    setMembers((prev) => prev.filter((m) => m.user_id !== userId));
  };

  const handleCancelInvite = async (inviteId: string) => {
    if (!workspaceId) return;
    await cancelInvite(inviteId);
    if (workspaceId) teamDataCache.delete(workspaceId);
    setInvites((prev) => prev.filter((i) => i.id !== inviteId));
  };

  const handleChangeRole = async (userId: string, newRole: WorkspaceRole) => {
    if (!workspaceId) return;
    await updateMemberRole(workspaceId, userId, newRole as "admin" | "editor" | "viewer");
    setMembers((prev) => prev.map((m) => m.user_id === userId ? { ...m, role: newRole } : m));
  };

  const handleCreateWorkspace = async () => {
    if (!newWsName.trim()) return;
    setCreatingWs(true);
    await createWorkspace(newWsName.trim());
    setNewWsName("");
    setCreatingWs(false);
  };

  const roleLabel = (r: string) => r.charAt(0).toUpperCase() + r.slice(1);
  const roleColor = (r: string) => {
    switch (r) {
      case "owner": return "text-amber-600 bg-amber-50";
      case "admin": return "text-blue-600 bg-blue-50";
      case "editor": return "text-green-600 bg-green-50";
      default: return "text-gray-600 bg-gray-50";
    }
  };

  return (
    <div className={`space-y-6 transition-all duration-500 delay-150 ${mounted ? "opacity-100 translate-y-0" : "opacity-0 translate-y-3"}`}>
      {/* Workspace Info */}
      <div className="rounded-2xl border border-[rgba(34,42,53,0.06)] bg-white p-6" style={{ boxShadow: 'var(--shadow-card)' }}>
        <div className="flex items-center gap-3 mb-5">
          <div className="w-10 h-10 rounded-xl bg-[#F3F4F6] flex items-center justify-center">
            <Building2 className="h-5 w-5 text-[#6B7280]" />
          </div>
          <div>
            <h2 className="text-[15px] font-semibold text-[#171717]">Workspace Settings</h2>
            <p className="text-[12px] text-[#9CA3AF]">Manage your workspace name, members, and settings</p>
          </div>
        </div>

        {/* Rename */}
        <div className="space-y-2">
          <label className="text-[13px] font-medium text-[#374151]">Workspace Name</label>
          <div className="flex gap-2">
            <input
              type="text"
              value={wsName}
              onChange={(e) => setWsName(e.target.value)}
              disabled={!isOwner}
              className="flex-1 rounded-lg border border-[rgba(34,42,53,0.1)] bg-white px-3 py-2 text-[13px] text-[#171717] disabled:opacity-50"
            />
            {isOwner && (
              <button
                onClick={handleRename}
                disabled={savingName || wsName === workspace?.name}
                className="px-4 py-2 rounded-lg bg-[#171717] text-white text-[13px] font-medium disabled:opacity-40"
              >
                {savingName ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save"}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Switch Workspace */}
      {workspaces.length > 1 && (
        <div className="rounded-2xl border border-[rgba(34,42,53,0.06)] bg-white p-6" style={{ boxShadow: 'var(--shadow-card)' }}>
          <h3 className="text-[14px] font-semibold text-[#171717] mb-3">Switch Workspace</h3>
          <div className="space-y-2">
            {workspaces.map((ws) => (
              <button
                key={ws.team_id}
                onClick={() => switchWorkspace(ws.team_id)}
                className={`w-full flex items-center justify-between px-4 py-3 rounded-xl border text-left transition-colors ${
                  ws.team_id === workspaceId
                    ? "border-[#171717] bg-[#F9FAFB]"
                    : "border-[rgba(34,42,53,0.06)] hover:bg-[#F9FAFB]"
                }`}
              >
                <div>
                  <p className="text-[13px] font-medium text-[#171717]">{ws.teams.name}</p>
                  <p className="text-[11px] text-[#9CA3AF]">{roleLabel(ws.role)}</p>
                </div>
                {ws.team_id === workspaceId && <Check className="h-4 w-4 text-[#171717]" />}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Create New Workspace */}
      <div className="rounded-2xl border border-[rgba(34,42,53,0.06)] bg-white p-6" style={{ boxShadow: 'var(--shadow-card)' }}>
        <h3 className="text-[14px] font-semibold text-[#171717] mb-3">Create New Workspace</h3>
        <div className="flex gap-2">
          <input
            type="text"
            value={newWsName}
            onChange={(e) => setNewWsName(e.target.value)}
            placeholder="Workspace name..."
            className="flex-1 rounded-lg border border-[rgba(34,42,53,0.1)] bg-white px-3 py-2 text-[13px] text-[#171717]"
          />
          <button
            onClick={handleCreateWorkspace}
            disabled={creatingWs || !newWsName.trim()}
            className="px-4 py-2 rounded-lg bg-[#171717] text-white text-[13px] font-medium disabled:opacity-40"
          >
            {creatingWs ? <Loader2 className="h-4 w-4 animate-spin" /> : "Create"}
          </button>
        </div>
      </div>

      {/* Members */}
      <div className="rounded-2xl border border-[rgba(34,42,53,0.06)] bg-white p-6" style={{ boxShadow: 'var(--shadow-card)' }}>
        <h3 className="text-[14px] font-semibold text-[#171717] mb-4">Members</h3>

        {loadingMembers ? (
          <div className="flex justify-center py-8">
            <Loader2 className="h-5 w-5 animate-spin text-[#9CA3AF]" />
          </div>
        ) : (
          <div className="space-y-3">
            {members.map((m) => (
              <div key={m.user_id} className="flex items-center justify-between px-4 py-3 rounded-xl bg-[#F9FAFB] border border-[rgba(34,42,53,0.04)]">
                <div>
                  <p className="text-[13px] font-medium text-[#171717]">{m.user_id}</p>
                  <span className={`inline-block text-[11px] font-medium px-2 py-0.5 rounded-full ${roleColor(m.role)}`}>
                    {roleLabel(m.role)}
                  </span>
                </div>
                {isAdmin && m.role !== "owner" && (
                  <div className="flex items-center gap-2">
                    <select
                      value={m.role}
                      onChange={(e) => handleChangeRole(m.user_id, e.target.value as WorkspaceRole)}
                      className="text-[12px] border border-[rgba(34,42,53,0.1)] rounded-lg px-2 py-1 bg-white"
                    >
                      <option value="admin">Admin</option>
                      <option value="editor">Editor</option>
                      <option value="viewer">Viewer</option>
                    </select>
                    <button onClick={() => handleRemoveMember(m.user_id)} className="text-red-500 hover:text-red-700">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Pending Invites */}
        {invites.length > 0 && (
          <div className="mt-5">
            <h4 className="text-[13px] font-medium text-[#6B7280] mb-2">Pending Invites</h4>
            <div className="space-y-2">
              {invites.map((inv) => (
                <div key={inv.id} className="flex items-center justify-between px-4 py-2.5 rounded-xl bg-amber-50/50 border border-amber-100">
                  <div>
                    <p className="text-[13px] text-[#171717]">{inv.email}</p>
                    <p className="text-[11px] text-[#9CA3AF]">{roleLabel(inv.role)}</p>
                  </div>
                  {isAdmin && (
                    <button onClick={() => handleCancelInvite(inv.id)} className="text-[#9CA3AF] hover:text-red-500">
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Invite Form */}
        {isAdmin && (
          <div className="mt-5 pt-5 border-t border-[rgba(34,42,53,0.06)]">
            <h4 className="text-[13px] font-medium text-[#374151] mb-2">Invite Member</h4>
            <div className="flex gap-2">
              <input
                type="email"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="email@example.com"
                className="flex-1 rounded-lg border border-[rgba(34,42,53,0.1)] bg-white px-3 py-2 text-[13px] text-[#171717]"
              />
              <select
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value as WorkspaceRole)}
                className="rounded-lg border border-[rgba(34,42,53,0.1)] bg-white px-3 py-2 text-[13px]"
              >
                <option value="admin">Admin</option>
                <option value="editor">Editor</option>
                <option value="viewer">Viewer</option>
              </select>
              <button
                onClick={handleInvite}
                disabled={inviting || !inviteEmail.trim()}
                className="px-4 py-2 rounded-lg bg-[#171717] text-white text-[13px] font-medium disabled:opacity-40"
              >
                {inviting ? <Loader2 className="h-4 w-4 animate-spin" /> : <UserPlus className="h-4 w-4" />}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ─── page ─────────────────────────────────────────────────── */

export default function SettingsPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { workspace, workspaceId } = useWorkspace();

  // Warm the Connections/Workspace tab caches so switching tabs is instant.
  useEffect(() => {
    if (!workspaceId) return;
    fetchUserKeys(workspaceId).catch(() => {});
    fetchTeamData(workspaceId).catch(() => {});
  }, [workspaceId]);

  /* tab state */
  const initialTab = (searchParams.get("tab") as TabId) || "profile";
  const [activeTab, setActiveTab] = useState<TabId>(initialTab);

  /* profile state */
  const [profile, setProfile] = useState<Profile | null>(null);
  const [fullName, setFullName] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);

  /* settings state */
  const [loading, setLoading] = useState(false);
  const [currentPlan, setCurrentPlan] = useState("free");
  const [notifications, setNotifications] = useState({
    email: true,
    marketing: false,
    updates: true,
  });
  const [message, setMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [mounted, setMounted] = useState(false);
  const [billingAnnual, setBillingAnnual] = useState(false);
  const [checkoutLoading, setCheckoutLoading] = useState<string | null>(null);

  /* ── Stripe checkout helpers ──────────────────────────── */
  const handleSubscribe = async (tier: string, billing: 'monthly' | 'annual' = 'monthly') => {
    setCheckoutLoading(`${tier}-${billing}`);
    try {
      const res = await fetch('/api/stripe/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tier, billing, mode: 'subscription' }),
      });
      const data = await res.json();
      if (data.url) window.location.href = data.url;
      else toast.error(data.error || 'Failed to create checkout');
    } catch { toast.error('Something went wrong'); }
    finally { setCheckoutLoading(null); }
  };

  const handleManageBilling = async () => {
    setCheckoutLoading('portal');
    try {
      const res = await fetch('/api/stripe/portal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      });
      const data = await res.json();
      if (data.url) window.location.href = data.url;
      else toast.error(data.error || 'No billing account found');
    } catch { toast.error('Something went wrong'); }
    finally { setCheckoutLoading(null); }
  };

  /* ── fetch everything on mount ─────────────────────────── */

  useEffect(() => {
    const fetchAll = async () => {
      const supabase = createClient();
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.user) {
        router.push("/login");
        return;
      }

      // Profile
      const { data: profileData } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", session.user.id)
        .single();

      if (profileData) {
        setProfile({
          id: session.user.id,
          email: session.user.email || "",
          full_name: profileData.full_name,
          avatar_url: profileData.avatar_url,
          plan: profileData.plan || "free",
          created_at: session.user.created_at || "",
        });
        setFullName(profileData.full_name || "");
        setCurrentPlan(profileData.plan || "free");
      } else {
        setProfile({
          id: session.user.id,
          email: session.user.email || "",
          full_name: null,
          avatar_url: null,
          plan: "free",
          created_at: session.user.created_at || "",
        });
      }

      // Notification prefs
      const savedNotifs = localStorage.getItem("runady_notifications");
      if (savedNotifs) {
        try {
          setNotifications(JSON.parse(savedNotifs));
        } catch {
          /* ignore */
        }
      }

      setLoading(false);
      requestAnimationFrame(() => setMounted(true));
    };

    fetchAll();
  }, [router]);

  /* ── payment redirect toast ─────────────────────────────── */
  useEffect(() => {
    const payment = searchParams.get('payment');
    if (payment === 'success') {
      toast.success('Payment successful! Your plan has been updated.');
      // Clean URL
      const url = new URL(window.location.href);
      url.searchParams.delete('payment');
      window.history.replaceState({}, '', url.toString());
    } else if (payment === 'cancelled') {
      toast('Payment was cancelled.');
      const url = new URL(window.location.href);
      url.searchParams.delete('payment');
      window.history.replaceState({}, '', url.toString());
    }
  }, [searchParams]);

  /* ── handlers ──────────────────────────────────────────── */

  const switchTab = (tab: TabId) => {
    setActiveTab(tab);
    const url = new URL(window.location.href);
    url.searchParams.set("tab", tab);
    window.history.replaceState({}, "", url.toString());
  };

  const handleSaveProfile = async () => {
    if (!profile) return;
    setSavingProfile(true);
    setMessage(null);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("profiles")
        .update({ full_name: fullName })
        .eq("id", profile.id);
      if (error) throw error;
      setProfile({ ...profile, full_name: fullName });
      setMessage({ type: "success", text: "Profile updated successfully" });
    } catch {
      setMessage({ type: "error", text: "Failed to update profile" });
    } finally {
      setSavingProfile(false);
      setTimeout(() => setMessage(null), 3000);
    }
  };

  const handleSaveNotifications = () => {
    localStorage.setItem(
      "runady_notifications",
      JSON.stringify(notifications)
    );
    setMessage({ type: "success", text: "Preferences saved" });
    setTimeout(() => setMessage(null), 3000);
  };

  const handleDeleteAccount = async () => {
    if (
      !confirm(
        "Are you sure you want to delete your account?\n\nYou will be signed out immediately. Your data will be retained for 30 days before permanent deletion."
      )
    )
      return;
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/");
  };

  const getPlanBadge = (plan: string) => {
    if (!isBillingEnabled()) {
      return { bg: "bg-gray-100 text-gray-600", label: "Self-hosted" };
    }
    switch (plan) {
      case "scale":
        return { bg: "bg-purple-50 text-purple-700", label: "Scale" };
      case "pro":
        return { bg: "bg-[#171717] text-white", label: "Pro" };
      case "starter":
        return { bg: "bg-[#C15F3C]/10 text-[#C15F3C]", label: "Starter" };
      case "free":
      default:
        return { bg: "bg-gray-100 text-gray-600", label: "Free" };
    }
  };

  /* ── loading ───────────────────────────────────────────── */

  if (loading) {
    return (
      <AuthGuard>
        <AppLayout>
          <div className="flex items-center justify-center py-32">
            <Loader2 className="h-6 w-6 animate-spin text-[#9CA3AF]" />
          </div>
        </AppLayout>
      </AuthGuard>
    );
  }

  const planBadge = getPlanBadge(workspace?.plan || "free");
  const activeTabObj = TABS.find((t) => t.id === activeTab) ?? TABS[0];

  /* ─── render ─────────────────────────────────────────────── */

  return (
    <AuthGuard>
      <AppLayout>
        <div className="p-4 md:p-8 max-w-7xl mx-auto">
          {/* Breadcrumb */}
          <div
            className={`flex items-center gap-1.5 text-[12px] text-[#9CA3AF] mb-4 transition-all duration-500 ${
              mounted ? "opacity-100 translate-y-0" : "opacity-0 translate-y-3"
            }`}
          >
            <span className="hover:text-[#6B7280] cursor-pointer transition-colors">
              Settings
            </span>
            <ChevronRight className="h-3 w-3" />
            <span className="text-[#171717]">{activeTabObj.label}</span>
          </div>

          {/* Title */}
          <h1
            className={`text-2xl font-semibold text-[#171717] tracking-tight mb-6 transition-all duration-500 delay-75 ${
              mounted ? "opacity-100 translate-y-0" : "opacity-0 translate-y-3"
            }`}
          >
            Settings
          </h1>

          {/* Tab Bar */}
          <div
            className={`flex gap-1 border-b border-[rgba(34,42,53,0.06)] mb-8 overflow-x-auto transition-all duration-500 delay-100 ${
              mounted ? "opacity-100 translate-y-0" : "opacity-0 translate-y-3"
            }`}
          >
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => switchTab(tab.id)}
                  className={`flex items-center gap-2 px-4 py-2.5 text-[13px] font-medium transition-all relative flex-shrink-0 ${
                    isActive
                      ? "text-[#171717]"
                      : "text-[#9CA3AF] hover:text-[#6B7280]"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {tab.label}
                  {isActive && (
                    <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#171717] rounded-full" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Toast */}
          {message && (
            <div
              className={`mb-6 px-4 py-3 rounded-xl text-sm flex items-center gap-2 ${
                message.type === "success"
                  ? "bg-green-50 text-green-700 border border-green-100"
                  : "bg-red-50 text-red-700 border border-red-100"
              }`}
            >
              {message.type === "success" ? (
                <Check className="h-4 w-4" />
              ) : (
                <AlertTriangle className="h-4 w-4" />
              )}
              {message.text}
            </div>
          )}

          {/* ─── PROFILE TAB ───────────────────────────────── */}
          {activeTab === "profile" && (
            <div
              className={`space-y-6 transition-all duration-500 delay-150 ${
                mounted
                  ? "opacity-100 translate-y-0"
                  : "opacity-0 translate-y-3"
              }`}
            >
              {/* Account Info Card */}
              <div className="rounded-2xl border border-[rgba(34,42,53,0.06)] bg-white p-6" style={{ boxShadow: 'var(--shadow-card)' }}>
                <span className="text-[11px] font-semibold text-[#9CA3AF] uppercase tracking-widest">
                  Account Information
                </span>

                <div className="mt-5 flex items-center gap-5">
                  {/* Avatar */}
                  <div className="relative">
                    <div className="h-16 w-16 rounded-2xl bg-[#171717] flex items-center justify-center text-white text-xl font-semibold">
                      {profile?.full_name?.[0]?.toUpperCase() ||
                        profile?.email?.[0]?.toUpperCase() ||
                        "U"}
                    </div>
                    <button className="absolute -bottom-1 -right-1 p-1.5 bg-white rounded-lg border border-[rgba(34,42,53,0.06)] shadow-sm hover:bg-[#F9FAFB] transition-all">
                      <Camera className="h-3 w-3 text-[#6B7280]" />
                    </button>
                  </div>
                  <div className="flex-1">
                    <p className="text-[15px] font-semibold text-[#171717]">
                      {profile?.full_name || "Set your name"}
                    </p>
                    <div className="flex items-center gap-2 mt-0.5">
                      <p className="text-[13px] text-[#6B7280]">
                        {profile?.email}
                      </p>
                      <span className="flex items-center gap-1 text-[10px] font-medium text-green-600 bg-green-50 px-1.5 py-0.5 rounded-full">
                        <Check className="h-2.5 w-2.5" />
                        Verified
                      </span>
                    </div>
                  </div>
                </div>

                {/* Fields */}
                <div className="mt-6 space-y-4">
                  <div>
                    <label className="block text-[12px] text-[#6B7280] mb-1.5">
                      Full Name
                    </label>
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Enter your name"
                      className="w-full px-4 py-3 bg-[#F9FAFB] border border-[rgba(34,42,53,0.06)] rounded-xl text-[13px] text-[#171717] placeholder:text-[#D1D5DB] focus:outline-none focus:border-[#171717] focus:ring-1 focus:ring-[#171717] transition-all"
                    />
                  </div>

                  <div>
                    <label className="block text-[12px] text-[#6B7280] mb-1.5">
                      Email
                    </label>
                    <div className="flex items-center gap-3 px-4 py-3 bg-[#F9FAFB] border border-[rgba(34,42,53,0.06)] rounded-xl text-[13px] text-[#6B7280]">
                      <Mail className="h-4 w-4 text-[#9CA3AF]" />
                      {profile?.email}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[12px] text-[#6B7280] mb-1.5">
                        Member Since
                      </label>
                      <div className="flex items-center gap-3 px-4 py-3 bg-[#F9FAFB] border border-[rgba(34,42,53,0.06)] rounded-xl text-[13px] text-[#6B7280]">
                        <Calendar className="h-4 w-4 text-[#9CA3AF]" />
                        {profile?.created_at
                          ? new Date(profile.created_at).toLocaleDateString(
                              "en-US",
                              { month: "long", year: "numeric" }
                            )
                          : "-"}
                      </div>
                    </div>
                    <div>
                      <label className="block text-[12px] text-[#6B7280] mb-1.5">
                        Current Plan
                      </label>
                      <div className="flex items-center gap-3 px-4 py-3 bg-[#F9FAFB] border border-[rgba(34,42,53,0.06)] rounded-xl text-[13px] text-[#6B7280]">
                        <CreditCard className="h-4 w-4 text-[#9CA3AF]" />
                        <span
                          className={`px-2 py-0.5 rounded-md text-[11px] font-medium ${planBadge.bg}`}
                        >
                          {planBadge.label}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Save */}
                <button
                  onClick={handleSaveProfile}
                  disabled={savingProfile}
                  className="mt-6 px-6 py-3 bg-[#171717] hover:bg-[#2a2a2a] text-white text-[13px] font-medium rounded-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                >
                  {savingProfile ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  Save Changes
                </button>
              </div>

              {/* Notifications — Coming Soon */}
              <div className="rounded-2xl border border-[rgba(34,42,53,0.06)] bg-white p-6 relative" style={{ boxShadow: 'var(--shadow-card)' }}>
                <div className="absolute inset-0 bg-white/70 backdrop-blur-[1px] rounded-2xl z-10 flex items-center justify-center">
                  <span className="px-3 py-1.5 bg-[#F3F4F6] text-[#6B7280] text-[12px] font-semibold rounded-full">
                    Coming Soon
                  </span>
                </div>
                <div className="flex items-center gap-2 mb-5">
                  <Bell className="h-4 w-4 text-[#6B7280]" />
                  <span className="text-[11px] font-semibold text-[#9CA3AF] uppercase tracking-widest">
                    Notifications
                  </span>
                </div>
                <div className="space-y-3 opacity-50">
                  {["Email notifications", "Marketing emails", "Product updates"].map((label) => (
                    <div key={label} className="flex items-center justify-between py-2">
                      <p className="text-[13px] font-medium text-[#171717]">{label}</p>
                      <div className="w-11 h-6 rounded-full bg-[#EBEBEB]">
                        <div className="w-5 h-5 bg-white rounded-full shadow translate-x-0.5" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Security & Danger Zone */}
              <div className="rounded-2xl border border-[rgba(34,42,53,0.06)] bg-white p-6" style={{ boxShadow: 'var(--shadow-card)' }}>
                <div className="flex items-center gap-2 mb-5">
                  <Shield className="h-4 w-4 text-[#6B7280]" />
                  <span className="text-[11px] font-semibold text-[#9CA3AF] uppercase tracking-widest">
                    Security
                  </span>
                </div>

                <div className="flex gap-3">
                  <button disabled className="relative px-5 py-2.5 bg-[#F9FAFB] text-[#9CA3AF] text-[13px] font-medium rounded-xl cursor-not-allowed flex items-center gap-2">
                    <Lock className="h-3.5 w-3.5" />
                    Change Password
                    <span className="px-1.5 py-0.5 text-[9px] font-semibold rounded-full bg-[#F3F4F6] text-[#9CA3AF]">Soon</span>
                  </button>
                  <button disabled className="relative px-5 py-2.5 bg-[#F9FAFB] text-[#9CA3AF] text-[13px] font-medium rounded-xl cursor-not-allowed flex items-center gap-2">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Enable 2FA
                    <span className="px-1.5 py-0.5 text-[9px] font-semibold rounded-full bg-[#F3F4F6] text-[#9CA3AF]">Soon</span>
                  </button>
                </div>

                <div className="mt-6 pt-6 border-t border-[rgba(34,42,53,0.06)]">
                  <div className="flex items-center gap-2 mb-3">
                    <AlertTriangle className="h-4 w-4 text-red-500" />
                    <span className="text-[11px] font-semibold text-red-500 uppercase tracking-widest">
                      Danger Zone
                    </span>
                  </div>
                  <button
                    onClick={handleDeleteAccount}
                    className="px-5 py-2.5 bg-red-50 hover:bg-red-100 text-red-600 text-[13px] font-medium rounded-xl transition-all flex items-center gap-2"
                  >
                    <Trash2 className="h-4 w-4" />
                    Delete Account
                  </button>
                  <p className="text-[11px] text-[#9CA3AF] mt-3 leading-relaxed">
                    You will be signed out immediately. Your data will be
                    retained for 30 days before permanent deletion.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* ─── BILLING TAB ──────────────────────────────── */}
          {activeTab === "billing" && isBillingEnabled() && (() => {
            const activePlan = workspace?.plan || "free";
            const currentTierConfig = getTier(activePlan);

            return (
            <div
              className={`space-y-6 transition-all duration-500 delay-150 ${
                mounted
                  ? "opacity-100 translate-y-0"
                  : "opacity-0 translate-y-3"
              }`}
            >
              {/* Current Plan Card */}
              <div className="rounded-2xl border border-[rgba(34,42,53,0.06)] bg-white p-6" style={{ boxShadow: 'var(--shadow-card)' }}>
                <span className="text-[11px] font-semibold text-[#9CA3AF] uppercase tracking-widest">
                  Current Plan
                </span>

                <div className="mt-5 grid grid-cols-2 md:grid-cols-3 gap-4">
                  <div>
                    <p className="text-[12px] text-[#9CA3AF] mb-1">Plan</p>
                    <div className="flex items-center gap-2">
                      <span className={`px-2.5 py-1 rounded-lg text-[12px] font-medium ${planBadge.bg}`}>
                        {planBadge.label}
                      </span>
                    </div>
                  </div>
                  <div>
                    <p className="text-[12px] text-[#9CA3AF] mb-1">Status</p>
                    {workspace?.subscription_status === 'active' ? (
                      <span className="flex items-center gap-1.5 text-[13px] font-medium text-green-600">
                        <span className="w-1.5 h-1.5 rounded-full bg-green-500" />
                        Active
                      </span>
                    ) : workspace?.subscription_status === 'past_due' ? (
                      <span className="flex items-center gap-1.5 text-[13px] font-medium text-amber-600">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                        Past Due
                      </span>
                    ) : (
                      <span className="flex items-center gap-1.5 text-[13px] font-medium text-[#9CA3AF]">
                        <span className="w-1.5 h-1.5 rounded-full bg-gray-400" />
                        Free
                      </span>
                    )}
                  </div>
                  <div>
                    <p className="text-[12px] text-[#9CA3AF] mb-1">Generations</p>
                    <p className="text-[13px] font-semibold text-[#171717]">
                      {currentTierConfig.videoGensPerDay === 0 ? "Unlimited" : `${currentTierConfig.videoGensPerDay}/day`}
                    </p>
                  </div>
                  <div>
                    <p className="text-[12px] text-[#9CA3AF] mb-1">Batch Size</p>
                    <p className="text-[13px] font-semibold text-[#171717]">{currentTierConfig.batchSize}</p>
                  </div>
                  <div>
                    <p className="text-[12px] text-[#9CA3AF] mb-1">Team Seats</p>
                    <p className="text-[13px] font-semibold text-[#171717]">{currentTierConfig.seats}</p>
                  </div>
                  <div>
                    <p className="text-[12px] text-[#9CA3AF] mb-1">Renews On</p>
                    <p className="text-[13px] text-[#171717]">
                      {workspace?.current_period_end
                        ? new Date(workspace.current_period_end).toLocaleDateString("en-US", {
                            month: "short", day: "numeric", year: "numeric",
                          })
                        : "—"}
                    </p>
                  </div>
                </div>

                {workspace?.stripe_subscription_id && (
                  <div className="mt-5">
                    <button
                      onClick={handleManageBilling}
                      disabled={checkoutLoading !== null}
                      className="text-[12px] font-medium text-[#C15F3C] hover:text-[#A04E30] transition-colors disabled:opacity-50"
                    >
                      {checkoutLoading === 'portal' ? 'Opening...' : 'Manage Billing & Invoices →'}
                    </button>
                  </div>
                )}
              </div>

              {/* Billing toggle */}
              <div className="flex justify-center">
                <div className="flex items-center gap-1 bg-[#F3F4F6] rounded-full p-1">
                  <button
                    onClick={() => setBillingAnnual(false)}
                    className={`px-5 py-2 rounded-full text-[13px] font-medium transition-all ${
                      !billingAnnual ? "bg-white shadow-sm text-[#171717]" : "text-[#9CA3AF]"
                    }`}
                  >
                    Monthly
                  </button>
                  <button
                    onClick={() => setBillingAnnual(true)}
                    className={`px-5 py-2 rounded-full text-[13px] font-medium transition-all ${
                      billingAnnual ? "bg-white shadow-sm text-[#171717]" : "text-[#9CA3AF]"
                    }`}
                  >
                    Annual
                    <span className="ml-1.5 text-[10px] font-semibold text-[#C15F3C]">Save ~20%</span>
                  </button>
                </div>
              </div>

              {/* Plans Grid */}
              <div className="rounded-2xl border border-[rgba(34,42,53,0.06)] bg-white p-6" style={{ boxShadow: 'var(--shadow-card)' }}>
                <span className="text-[11px] font-semibold text-[#9CA3AF] uppercase tracking-widest">
                  Available Plans
                </span>

                <div className="grid md:grid-cols-4 gap-3 mt-5">
                  {PRICING_DISPLAY.map((tier) => {
                    const isActive = activePlan === tier.id;
                    const activePlanIdx = TIER_ORDER.indexOf(activePlan as TierId);
                    const tierIdx = TIER_ORDER.indexOf(tier.id);
                    const isUpgrade = tierIdx > activePlanIdx;
                    const price = billingAnnual
                      ? Math.round(tier.priceAnnual / 12)
                      : tier.priceMonthly;
                    return (
                      <div
                        key={tier.id}
                        className={`relative p-5 rounded-xl transition-all ${
                          isActive
                            ? "bg-[#171717] text-white"
                            : "bg-[#F9FAFB] hover:bg-[#F3F4F6]"
                        }`}
                      >
                        {tier.popular && !isActive && (
                          <div className="absolute -top-2 right-3 flex items-center gap-1 px-2 py-0.5 bg-[#C15F3C] text-white text-[10px] font-medium rounded-full">
                            <Sparkles className="h-2.5 w-2.5" />
                            Popular
                          </div>
                        )}
                        <div className="flex items-center justify-between mb-2">
                          <span className={`text-[13px] font-medium ${isActive ? "text-white" : "text-[#171717]"}`}>
                            {tier.name}
                          </span>
                          {isActive && <Check className="h-4 w-4" />}
                        </div>
                        <p className={`text-2xl font-semibold ${isActive ? "text-white" : "text-[#171717]"}`}>
                          {price === 0 ? "Free" : `$${price}`}
                          {price > 0 && (
                            <span className={`text-[11px] font-normal ${isActive ? "text-white/60" : "text-[#9CA3AF]"}`}>/mo</span>
                          )}
                        </p>
                        <p className={`text-[11px] mt-1 ${isActive ? "text-white/50" : "text-[#9CA3AF]"}`}>
                          {tier.tagline}
                        </p>
                        <ul className="mt-3 space-y-1.5">
                          {tier.features.slice(0, 4).map((f, i) => (
                            <li key={i} className={`text-[11px] flex items-center gap-1.5 ${isActive ? "text-white/70" : "text-[#6B7280]"}`}>
                              <Check className="h-3 w-3 flex-shrink-0" />
                              {f}
                            </li>
                          ))}
                        </ul>
                        {isActive ? (
                          <div className="mt-4 w-full py-2 text-center text-[12px] font-medium text-white/50 border border-white/20 rounded-lg">
                            Current Plan
                          </div>
                        ) : tier.id === "free" ? (
                          <div className="mt-4 w-full py-2 text-center text-[12px] font-medium text-[#9CA3AF] border border-[rgba(34,42,53,0.08)] rounded-lg">
                            Free Tier
                          </div>
                        ) : (
                          <button
                            onClick={() => handleSubscribe(tier.id, billingAnnual ? 'annual' : 'monthly')}
                            disabled={checkoutLoading !== null}
                            className={`mt-4 w-full py-2 text-center text-[12px] font-medium rounded-lg transition-all disabled:opacity-50 ${
                              isUpgrade
                                ? "bg-[#C15F3C] text-white hover:bg-[#A04E30]"
                                : "border border-[rgba(34,42,53,0.12)] text-[#6B7280] hover:bg-[#F3F4F6]"
                            }`}
                          >
                            {checkoutLoading === `${tier.id}-${billingAnnual ? 'annual' : 'monthly'}` ? (
                              <Loader2 className="h-4 w-4 animate-spin mx-auto" />
                            ) : isUpgrade ? "Upgrade" : "Switch"}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* BYOK explainer */}
              <div className="rounded-2xl border border-[rgba(34,42,53,0.06)] bg-[#F9FAFB] p-6" style={{ boxShadow: 'var(--shadow-card)' }}>
                <div className="flex items-center gap-2 mb-3">
                  <Key className="h-4 w-4 text-[#C15F3C]" />
                  <span className="text-[11px] font-semibold text-[#9CA3AF] uppercase tracking-widest">
                    Bring Your Own Key
                  </span>
                </div>
                <p className="text-[13px] text-[#6B7280] leading-relaxed">
                  Runady uses a BYOK model — connect your own AI provider API keys in{" "}
                  <button onClick={() => switchTab("connections")} className="text-[#C15F3C] font-medium hover:underline">
                    Settings → Connections
                  </button>
                  . You pay AI providers directly at their rates with zero markup from Runady.
                  Your subscription unlocks platform features, not API usage.
                </p>
              </div>
            </div>
            );
          })()}

          {/* ─── CONNECTIONS TAB ───────────────────────────── */}
          {activeTab === "connections" && (
            <ConnectionsTab mounted={mounted} workspaceId={workspace?.id ?? null} />
          )}

          {/* ─── WORKSPACE TAB ─────────────────────────────── */}
          {activeTab === "workspace" && (
            <WorkspaceTab mounted={mounted} />
          )}

          {/* ─── API TAB ──────────────────────────────────── */}
          {activeTab === "api" && (
            <div
              className={`transition-all duration-500 delay-150 space-y-6 ${
                mounted
                  ? "opacity-100 translate-y-0"
                  : "opacity-0 translate-y-3"
              }`}
            >
              {/* MCP Token Section */}
              <div className="rounded-2xl border border-[rgba(34,42,53,0.06)] bg-white p-8" style={{ boxShadow: 'var(--shadow-card)' }}>
                <div className="flex items-start gap-4">
                  <div className="w-11 h-11 rounded-xl bg-[#F3F4F6] flex items-center justify-center shrink-0">
                    <Puzzle className="h-5 w-5 text-[#6B7280]" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h2 className="text-[17px] font-semibold text-[#171717]">
                      MCP Server (Claude Desktop)
                    </h2>
                    <p className="text-[13px] text-[#6B7280] mt-1 leading-relaxed">
                      Connect Claude Desktop to Runady via the Model Context Protocol.
                      Copy your auth token below and paste it into your Claude Desktop config.
                      Tokens expire in ~1 hour — copy a fresh one each session.
                    </p>

                    <div className="mt-4 p-3 rounded-lg bg-[#F9FAFB] border border-[rgba(34,42,53,0.06)]">
                      <p className="text-[11px] font-medium text-[#9CA3AF] uppercase tracking-wider mb-1">Server URL</p>
                      <code className="text-[13px] text-[#171717] font-mono break-all select-all">
                        {(process.env.NEXT_PUBLIC_MCP_URL || "http://localhost:3001") + "/sse"}
                      </code>
                    </div>

                    <button
                      onClick={async () => {
                        try {
                          const supabase = createClient();
                          const { data: { session } } = await supabase.auth.getSession();
                          if (!session?.access_token) {
                            toast.error("No active session — please log in again");
                            return;
                          }
                          await navigator.clipboard.writeText(session.access_token);
                          toast.success("MCP token copied to clipboard");
                        } catch {
                          toast.error("Failed to copy token");
                        }
                      }}
                      className="mt-4 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#171717] text-white text-[13px] font-medium hover:bg-[#2a2a2a] transition-colors"
                    >
                      <Copy className="h-4 w-4" />
                      Copy MCP Token
                    </button>
                  </div>
                </div>
              </div>

              {/* API Access Coming Soon */}
              <div className="rounded-2xl border border-[rgba(34,42,53,0.06)] bg-white p-8 text-center" style={{ boxShadow: 'var(--shadow-card)' }}>
                <div className="mx-auto w-14 h-14 rounded-2xl bg-[#F3F4F6] flex items-center justify-center mb-4">
                  <Code2 className="h-6 w-6 text-[#9CA3AF]" />
                </div>
                <h2 className="text-[17px] font-semibold text-[#171717]">
                  API Access
                </h2>
                <p className="text-[13px] text-[#9CA3AF] mt-1.5 max-w-md mx-auto">
                  Programmatic access to generate videos, images, and manage
                  your projects via our REST API.
                </p>

                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#F9FAFB] border border-[rgba(34,42,53,0.06)] rounded-full text-[11px] font-medium text-[#9CA3AF] mt-5">
                  <Lock className="h-3 w-3" />
                  Coming Soon
                </span>

                {/* Feature Preview Cards */}
                <div className="grid md:grid-cols-3 gap-3 mt-8">
                  {[
                    {
                      icon: Key,
                      title: "API Keys",
                      desc: "Generate and manage API keys for secure access to all endpoints",
                    },
                    {
                      icon: Webhook,
                      title: "Webhooks",
                      desc: "Get notified in real-time when generations complete or fail",
                    },
                    {
                      icon: Puzzle,
                      title: "Integrations",
                      desc: "Connect with Zapier, Make, and other automation platforms",
                    },
                  ].map(({ icon: Icon, title, desc }) => (
                    <div
                      key={title}
                      className="p-5 rounded-xl bg-[#F9FAFB] border border-[rgba(34,42,53,0.06)] text-left"
                    >
                      <div className="w-9 h-9 rounded-xl bg-[#F3F4F6] flex items-center justify-center mb-3">
                        <Icon className="h-4 w-4 text-[#9CA3AF]" />
                      </div>
                      <p className="text-[13px] font-semibold text-[#171717]">
                        {title}
                      </p>
                      <p className="text-[12px] text-[#9CA3AF] mt-1 leading-relaxed">
                        {desc}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </AppLayout>
    </AuthGuard>
  );
}
