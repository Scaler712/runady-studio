'use client';

import { useState, useEffect } from 'react';
import { X, UserPlus, Trash2, Loader2, Users, Crown, Pencil, Eye } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useWorkflowStore } from '@/lib/workflows/store';
import {
  getCollaborators,
  addCollaborator,
  removeCollaborator,
  updateCollaboratorRole,
  type WorkflowCollaborator,
  type CollaboratorRole,
} from '@/lib/supabase/workflows';
import { getSupabaseClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { toast } from 'sonner';

interface WorkflowShareDialogProps {
  open: boolean;
  onClose: () => void;
  currentUserId: string;
}

const ROLE_ICONS: Record<CollaboratorRole, React.FC<{ className?: string }>> = {
  owner: Crown,
  editor: Pencil,
  viewer: Eye,
};

export function WorkflowShareDialog({ open, onClose, currentUserId }: WorkflowShareDialogProps) {
  const workflowId = useWorkflowStore((s) => s.workflowId);
  const [collaborators, setCollaborators] = useState<WorkflowCollaborator[]>([]);
  const [loading, setLoading] = useState(true);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<CollaboratorRole>('editor');
  const [inviting, setInviting] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (!workflowId) {
      setCollaborators([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    getCollaborators(workflowId)
      .then((data) => {
        setCollaborators(data);
        setLoading(false);
      })
      .catch(() => {
        setCollaborators([]);
        setLoading(false);
      });
  }, [open, workflowId]);

  const handleInvite = async () => {
    if (!workflowId || !inviteEmail.trim()) return;
    setInviting(true);

    try {
      // Look up user by email (using profiles or auth)
      const supabase = getSupabaseClient();
      const { data: profiles } = await supabase
        .from('profiles')
        .select('id')
        .eq('email', inviteEmail.trim().toLowerCase())
        .limit(1);

      const targetUserId = profiles?.[0]?.id;
      if (!targetUserId) {
        toast.error('User not found. They must have an account first.');
        setInviting(false);
        return;
      }

      const success = await addCollaborator(workflowId, targetUserId, inviteRole, currentUserId);
      if (success) {
        toast.success(`Invited ${inviteEmail} as ${inviteRole}`);
        setInviteEmail('');
        // Refresh list
        const updated = await getCollaborators(workflowId);
        setCollaborators(updated);
      } else {
        toast.error('Failed to add collaborator. They may already have access.');
      }
    } catch (err) {
      console.error('Error inviting collaborator:', err);
      toast.error('Failed to invite collaborator');
    } finally {
      setInviting(false);
    }
  };

  const handleRemove = async (collab: WorkflowCollaborator) => {
    const success = await removeCollaborator(collab.id);
    if (success) {
      setCollaborators((prev) => prev.filter((c) => c.id !== collab.id));
      toast.success('Collaborator removed');
    } else {
      toast.error('Failed to remove collaborator');
    }
  };

  const handleRoleChange = async (collab: WorkflowCollaborator, newRole: CollaboratorRole) => {
    const success = await updateCollaboratorRole(collab.id, newRole);
    if (success) {
      setCollaborators((prev) =>
        prev.map((c) => (c.id === collab.id ? { ...c, role: newRole } : c))
      );
    } else {
      toast.error('Failed to update role');
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/40">
      <div className="w-[440px] max-h-[500px] bg-[#1e1e1e] rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-gray-500" />
            <span className="text-sm font-semibold text-gray-900">Share Workflow</span>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Invite form */}
        <div className="px-5 py-3 border-b border-gray-50">
          <div className="flex items-center gap-2">
            <Input
              type="email"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="Email address"
              className="flex-1 h-9 text-[13px] rounded-lg"
              onKeyDown={(e) => e.key === 'Enter' && handleInvite()}
            />
            <Select value={inviteRole} onValueChange={(v) => setInviteRole(v as CollaboratorRole)}>
              <SelectTrigger className="w-24 h-9 text-[12px] rounded-lg">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="editor">Editor</SelectItem>
                <SelectItem value="viewer">Viewer</SelectItem>
              </SelectContent>
            </Select>
            <Button
              size="sm"
              onClick={handleInvite}
              disabled={inviting || !inviteEmail.trim() || !workflowId}
              className="h-9 px-3 rounded-lg gap-1.5"
            >
              {inviting ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <UserPlus className="h-3.5 w-3.5" />
              )}
              <span className="text-[12px]">Invite</span>
            </Button>
          </div>
        </div>

        {/* Collaborators list */}
        <div className="flex-1 overflow-y-auto px-5 py-3">
          {loading ? (
            <div className="flex items-center justify-center py-6">
              <Loader2 className="h-5 w-5 text-gray-400 animate-spin" />
            </div>
          ) : !workflowId ? (
            <div className="text-center py-6 text-sm text-gray-400">
              Save the workflow first before inviting collaborators.
            </div>
          ) : collaborators.length === 0 ? (
            <div className="text-center py-6 text-sm text-gray-400">
              No collaborators yet. Invite someone to start collaborating.
            </div>
          ) : (
            <div className="space-y-2">
              {collaborators.map((collab) => {
                const RoleIcon = ROLE_ICONS[collab.role];
                const isSelf = collab.user_id === currentUserId;
                return (
                  <div
                    key={collab.id}
                    className="flex items-center gap-3 py-2 px-2 rounded-lg hover:bg-gray-50 transition-colors"
                  >
                    <div className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center shrink-0">
                      <RoleIcon className="h-3.5 w-3.5 text-gray-500" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-[13px] font-medium text-gray-800 truncate">
                        {collab.display_name || collab.email || collab.user_id.slice(0, 8)}
                        {isSelf && <span className="text-[10px] text-gray-400 ml-1">(you)</span>}
                      </div>
                      <div className="text-[10px] text-gray-400 capitalize">{collab.role}</div>
                    </div>
                    {!isSelf && (
                      <div className="flex items-center gap-1 shrink-0">
                        <Select
                          value={collab.role}
                          onValueChange={(v) => handleRoleChange(collab, v as CollaboratorRole)}
                        >
                          <SelectTrigger className="w-20 h-7 text-[10px] rounded-md border-[#333]">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="editor">Editor</SelectItem>
                            <SelectItem value="viewer">Viewer</SelectItem>
                          </SelectContent>
                        </Select>
                        <button
                          onClick={() => handleRemove(collab)}
                          className="p-1 rounded-md text-gray-400 hover:text-red-500 hover:bg-red-50 transition-colors"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
