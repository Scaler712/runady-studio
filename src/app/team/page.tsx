'use client';

import { useState, useEffect } from 'react';
import {
  UsersRound,
  Plus,
  Mail,
  Trash2,
  Loader2,
  X,
  Crown,
  Shield,
  Pencil,
  Eye,
  UserPlus,
  Settings,
  Copy,
  Check,
} from 'lucide-react';
import { AppLayout } from '@/components/app-layout';
import { AuthGuard } from '@/components/auth-guard';
import { useAuth } from '@/hooks/useAuth';
import {
  getUserTeam,
  createTeam,
  updateTeam,
  getTeamMembers,
  getTeamInvites,
  inviteMember,
  removeMember,
  updateMemberRole,
  cancelInvite,
} from '@/lib/supabase/teams';
import type { Team, WorkspaceMember, WorkspaceInvite } from '@/lib/supabase/types';

function TeamContent() {
  const { user } = useAuth();
  const [team, setTeam] = useState<Team | null>(null);
  const [members, setMembers] = useState<(WorkspaceMember & { email?: string; full_name?: string })[]>([]);
  const [invites, setInvites] = useState<WorkspaceInvite[]>([]);
  const [loading, setLoading] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);

  // Form state
  const [teamName, setTeamName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<'admin' | 'editor' | 'viewer'>('editor');

  useEffect(() => {
    loadTeam();
  }, [user]);

  async function loadTeam() {
    if (!user) return;
    setLoading(true);

    const userTeam = await getUserTeam(user.id);
    setTeam(userTeam);

    if (userTeam) {
      const teamMembers = await getTeamMembers(userTeam.id);
      setMembers(teamMembers);

      const teamInvites = await getTeamInvites(userTeam.id);
      setInvites(teamInvites);
    }

    setLoading(false);
  }

  const handleCreateTeam = async () => {
    if (!user || !teamName.trim()) return;
    setSaving(true);

    const newTeam = await createTeam(teamName, user.id);
    if (newTeam) {
      setTeam(newTeam);
      setShowCreateModal(false);
      loadTeam();
    }

    setSaving(false);
  };

  const handleInvite = async () => {
    if (!team || !user || !inviteEmail.trim()) return;
    setSaving(true);

    const invite = await inviteMember(team.id, inviteEmail, inviteRole, user.id);
    if (invite) {
      setInvites(prev => [invite, ...prev]);
      setInviteEmail('');
      setShowInviteModal(false);
    }

    setSaving(false);
  };

  const handleRemoveMember = async (userId: string) => {
    if (!team || !confirm('Remove this member from the team?')) return;
    const success = await removeMember(team.id, userId);
    if (success) {
      setMembers(prev => prev.filter(m => m.user_id !== userId));
    }
  };

  const handleUpdateRole = async (userId: string, role: 'admin' | 'editor' | 'viewer') => {
    if (!team) return;
    const success = await updateMemberRole(team.id, userId, role);
    if (success) {
      setMembers(prev => prev.map(m => m.user_id === userId ? { ...m, role } : m));
    }
  };

  const handleCancelInvite = async (inviteId: string) => {
    const success = await cancelInvite(inviteId);
    if (success) {
      setInvites(prev => prev.filter(i => i.id !== inviteId));
    }
  };

  const copyInviteLink = () => {
    navigator.clipboard.writeText(`${window.location.origin}/team/join/${team?.id}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const getRoleIcon = (role: string) => {
    switch (role) {
      case 'owner': return Crown;
      case 'admin': return Shield;
      case 'editor': return Pencil;
      default: return Eye;
    }
  };

  const getRoleColor = (role: string) => {
    switch (role) {
      case 'owner': return 'text-amber-600 bg-amber-50';
      case 'admin': return 'text-purple-600 bg-purple-50';
      case 'editor': return 'text-blue-600 bg-blue-50';
      default: return 'text-gray-600 bg-gray-50';
    }
  };

  const currentUserMember = members.find(m => m.user_id === user?.id);
  const isOwnerOrAdmin = currentUserMember?.role === 'owner' || currentUserMember?.role === 'admin';

  if (loading) {
    return (
      <AppLayout>
        <div className="flex items-center justify-center py-32">
          <Loader2 className="h-8 w-8 animate-spin text-[#9CA3AF]" />
        </div>
      </AppLayout>
    );
  }

  if (!team) {
    return (
      <AppLayout>
        <div className="max-w-2xl mx-auto p-8">
          <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-16 text-center">
            <div className="w-16 h-16 bg-[#F9FAFB] rounded-2xl flex items-center justify-center mx-auto mb-5">
              <UsersRound className="h-7 w-7 text-[#9CA3AF]" />
            </div>
            <h3 className="text-lg font-semibold text-[#171717] mb-2">No Team Yet</h3>
            <p className="text-sm text-[#6B7280] mb-6">Create a team to collaborate with others on your projects</p>
            <button
              onClick={() => setShowCreateModal(true)}
              className="px-5 py-3 bg-[#171717] hover:bg-[#2a2a2a] text-white text-sm font-medium rounded-xl transition-all inline-flex items-center gap-2"
            >
              <Plus className="h-4 w-4" />
              Create Team
            </button>
          </div>

          {/* Create Team Modal */}
          {showCreateModal && (
            <>
              <div className="fixed inset-0 bg-black/50 z-40" onClick={() => setShowCreateModal(false)} />
              <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                <div className="bg-white rounded-2xl shadow-xl w-full max-w-md border border-[rgba(34,42,53,0.06)]">
                  <div className="p-6 border-b border-[rgba(34,42,53,0.06)] flex items-center justify-between">
                    <h2 className="text-lg font-semibold text-[#171717]">Create Team</h2>
                    <button
                      onClick={() => setShowCreateModal(false)}
                      className="p-2 text-[#9CA3AF] hover:text-[#6B7280] rounded-lg hover:bg-[#F9FAFB] transition-all"
                    >
                      <X className="h-5 w-5" />
                    </button>
                  </div>

                  <div className="p-6">
                    <label className="block text-sm text-[#6B7280] mb-2">Team Name *</label>
                    <input
                      value={teamName}
                      onChange={(e) => setTeamName(e.target.value)}
                      placeholder="e.g., Marketing Team"
                      className="w-full px-4 py-3 bg-[#F9FAFB] border border-[rgba(34,42,53,0.06)] rounded-xl text-[#171717] text-sm placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#171717] transition-all"
                    />
                  </div>

                  <div className="p-6 border-t border-[rgba(34,42,53,0.06)] flex justify-end gap-3">
                    <button
                      onClick={() => setShowCreateModal(false)}
                      className="px-5 py-3 text-sm text-[#6B7280] hover:text-[#171717] hover:bg-[#F9FAFB] rounded-xl transition-all"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleCreateTeam}
                      disabled={!teamName.trim() || saving}
                      className="px-5 py-3 bg-[#171717] hover:bg-[#2a2a2a] text-white text-sm font-medium rounded-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                    >
                      {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                      Create Team
                    </button>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="max-w-7xl mx-auto p-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-10">
          <div>
            <h1 className="text-2xl font-semibold text-[#171717] tracking-tight">{team.name}</h1>
            <p className="text-[#9CA3AF] text-sm mt-1">Manage your team members and permissions</p>
          </div>
          {isOwnerOrAdmin && (
            <button
              onClick={() => setShowInviteModal(true)}
              className="px-5 py-3 bg-[#171717] hover:bg-[#2a2a2a] text-white text-sm font-medium rounded-xl transition-all flex items-center gap-2"
            >
              <UserPlus className="h-4 w-4" />
              Invite Member
            </button>
          )}
        </div>

        {/* Team Info */}
        <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] p-6 mb-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 bg-[#171717] rounded-2xl flex items-center justify-center">
                <span className="text-xl font-bold text-white">{team.name[0]}</span>
              </div>
              <div>
                <h3 className="font-semibold text-[#171717]">{team.name}</h3>
                <p className="text-sm text-[#6B7280]">{members.length} members</p>
              </div>
            </div>
            {isOwnerOrAdmin && (
              <button
                onClick={copyInviteLink}
                className="px-4 py-2 border border-[rgba(34,42,53,0.06)] rounded-xl text-sm text-[#6B7280] hover:bg-[#F9FAFB] transition-all flex items-center gap-2"
              >
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copied ? 'Copied!' : 'Copy Invite Link'}
              </button>
            )}
          </div>
        </div>

        {/* Members */}
        <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] overflow-hidden mb-6">
          <div className="p-4 border-b border-[rgba(34,42,53,0.06)]">
            <h3 className="text-sm font-semibold text-[#171717] uppercase tracking-wider">Members</h3>
          </div>

          <div className="divide-y divide-[#EBEBEB]">
            {members.map((member) => {
              const RoleIcon = getRoleIcon(member.role);
              return (
                <div key={member.id} className="p-4 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-[#F9FAFB] rounded-xl flex items-center justify-center">
                      <span className="text-sm font-semibold text-[#171717]">
                        {member.full_name?.[0] || member.email?.[0] || '?'}
                      </span>
                    </div>
                    <div>
                      <p className="font-medium text-[#171717]">{member.full_name || 'User'}</p>
                      <p className="text-sm text-[#6B7280]">{member.email}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {isOwnerOrAdmin && member.role !== 'owner' && member.user_id !== user?.id ? (
                      <select
                        value={member.role}
                        onChange={(e) => handleUpdateRole(member.user_id, e.target.value as 'admin' | 'editor' | 'viewer')}
                        className="px-3 py-1.5 border border-[rgba(34,42,53,0.06)] rounded-lg text-sm text-[#6B7280] focus:outline-none focus:border-[#171717]"
                      >
                        <option value="admin">Admin</option>
                        <option value="editor">Editor</option>
                        <option value="viewer">Viewer</option>
                      </select>
                    ) : (
                      <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium ${getRoleColor(member.role)}`}>
                        <RoleIcon className="h-3.5 w-3.5" />
                        <span className="capitalize">{member.role}</span>
                      </span>
                    )}

                    {isOwnerOrAdmin && member.role !== 'owner' && member.user_id !== user?.id && (
                      <button
                        onClick={() => handleRemoveMember(member.user_id)}
                        className="p-2 text-[#9CA3AF] hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Pending Invites */}
        {invites.length > 0 && (
          <div className="bg-white rounded-2xl border border-[rgba(34,42,53,0.06)] overflow-hidden">
            <div className="p-4 border-b border-[rgba(34,42,53,0.06)]">
              <h3 className="text-sm font-semibold text-[#171717] uppercase tracking-wider">Pending Invites</h3>
            </div>

            <div className="divide-y divide-[#EBEBEB]">
              {invites.map((invite) => (
                <div key={invite.id} className="p-4 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-[#F9FAFB] rounded-xl flex items-center justify-center">
                      <Mail className="h-5 w-5 text-[#9CA3AF]" />
                    </div>
                    <div>
                      <p className="font-medium text-[#171717]">{invite.email}</p>
                      <p className="text-sm text-[#6B7280] capitalize">{invite.role}</p>
                    </div>
                  </div>

                  <button
                    onClick={() => handleCancelInvite(invite.id)}
                    className="px-3 py-1.5 text-sm text-red-600 hover:bg-red-50 rounded-lg transition-all"
                  >
                    Cancel
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Invite Modal */}
        {showInviteModal && (
          <>
            <div className="fixed inset-0 bg-black/50 z-40" onClick={() => setShowInviteModal(false)} />
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
              <div className="bg-white rounded-2xl shadow-xl w-full max-w-md border border-[rgba(34,42,53,0.06)]">
                <div className="p-6 border-b border-[rgba(34,42,53,0.06)] flex items-center justify-between">
                  <h2 className="text-lg font-semibold text-[#171717]">Invite Member</h2>
                  <button
                    onClick={() => setShowInviteModal(false)}
                    className="p-2 text-[#9CA3AF] hover:text-[#6B7280] rounded-lg hover:bg-[#F9FAFB] transition-all"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <div className="p-6 space-y-5">
                  <div>
                    <label className="block text-sm text-[#6B7280] mb-2">Email Address *</label>
                    <input
                      type="email"
                      value={inviteEmail}
                      onChange={(e) => setInviteEmail(e.target.value)}
                      placeholder="colleague@company.com"
                      className="w-full px-4 py-3 bg-[#F9FAFB] border border-[rgba(34,42,53,0.06)] rounded-xl text-[#171717] text-sm placeholder:text-[#9CA3AF] focus:outline-none focus:border-[#171717] transition-all"
                    />
                  </div>

                  <div>
                    <label className="block text-sm text-[#6B7280] mb-2">Role</label>
                    <select
                      value={inviteRole}
                      onChange={(e) => setInviteRole(e.target.value as 'admin' | 'editor' | 'viewer')}
                      className="w-full px-4 py-3 bg-[#F9FAFB] border border-[rgba(34,42,53,0.06)] rounded-xl text-[#171717] text-sm focus:outline-none focus:border-[#171717] transition-all"
                    >
                      <option value="admin">Admin - Full access, can manage team</option>
                      <option value="editor">Editor - Can create and edit content</option>
                      <option value="viewer">Viewer - View only access</option>
                    </select>
                  </div>
                </div>

                <div className="p-6 border-t border-[rgba(34,42,53,0.06)] flex justify-end gap-3">
                  <button
                    onClick={() => setShowInviteModal(false)}
                    className="px-5 py-3 text-sm text-[#6B7280] hover:text-[#171717] hover:bg-[#F9FAFB] rounded-xl transition-all"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleInvite}
                    disabled={!inviteEmail.trim() || saving}
                    className="px-5 py-3 bg-[#171717] hover:bg-[#2a2a2a] text-white text-sm font-medium rounded-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                  >
                    {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
                    Send Invite
                  </button>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </AppLayout>
  );
}

export default function TeamPage() {
  return (
    <AuthGuard>
      <TeamContent />
    </AuthGuard>
  );
}
