import { getSupabaseClient } from './client';
import type { Team, WorkspaceMember, WorkspaceInvite } from './types';

export async function getTeam(teamId: string): Promise<Team | null> {
  const supabase = getSupabaseClient();

  const { data, error } = await supabase
    .from('teams')
    .select('*')
    .eq('id', teamId)
    .single();

  if (error) {
    console.error('Error fetching team:', error);
    return null;
  }

  return data;
}

export async function getUserTeam(userId: string): Promise<Team | null> {
  const supabase = getSupabaseClient();

  // First check if user is a member of any team
  const { data: membership } = await supabase
    .from('workspace_members')
    .select('team_id')
    .eq('user_id', userId)
    .single();

  if (!membership) return null;

  return getTeam(membership.team_id);
}

export async function createTeam(name: string, ownerId: string): Promise<Team | null> {
  const supabase = getSupabaseClient();

  const { data: team, error: teamError } = await supabase
    .from('teams')
    .insert({ name, owner_id: ownerId })
    .select()
    .single();

  if (teamError || !team) {
    console.error('Error creating team:', teamError);
    return null;
  }

  // Add owner as workspace member
  const { error: memberError } = await supabase
    .from('workspace_members')
    .insert({
      team_id: team.id,
      user_id: ownerId,
      role: 'owner',
      joined_at: new Date().toISOString(),
    });

  if (memberError) {
    console.error('Error adding owner as member:', memberError);
    // Clean up team if member creation failed
    await supabase.from('teams').delete().eq('id', team.id);
    return null;
  }

  // Update user's profile with active_workspace_id
  await supabase
    .from('profiles')
    .update({ active_workspace_id: team.id })
    .eq('id', ownerId);

  return team;
}

export async function updateTeam(teamId: string, updates: Partial<Team>): Promise<Team | null> {
  const supabase = getSupabaseClient();

  // Strip sensitive fields that should only be modified server-side
  const { credits, credits_topup, plan, owner_id, id, created_at, ...safeUpdates } = updates as Record<string, unknown>;

  const { data, error } = await supabase
    .from('teams')
    .update({ ...safeUpdates, updated_at: new Date().toISOString() })
    .eq('id', teamId)
    .select()
    .single();

  if (error) {
    console.error('Error updating team:', error);
    return null;
  }

  return data;
}

export async function deleteTeam(teamId: string): Promise<boolean> {
  const supabase = getSupabaseClient();

  // Remove active_workspace_id from all members' profiles
  const { data: members } = await supabase
    .from('workspace_members')
    .select('user_id')
    .eq('team_id', teamId);

  if (members) {
    for (const member of members) {
      await supabase
        .from('profiles')
        .update({ active_workspace_id: null })
        .eq('id', member.user_id);
    }
  }

  // Delete invites
  await supabase.from('workspace_invites').delete().eq('team_id', teamId);

  // Delete members
  await supabase.from('workspace_members').delete().eq('team_id', teamId);

  // Delete team
  const { error } = await supabase
    .from('teams')
    .delete()
    .eq('id', teamId);

  if (error) {
    console.error('Error deleting team:', error);
    return false;
  }

  return true;
}

export async function getTeamMembers(teamId: string): Promise<(WorkspaceMember & { email?: string; full_name?: string })[]> {
  const supabase = getSupabaseClient();

  // Fetch members first
  const { data: members, error } = await supabase
    .from('workspace_members')
    .select('*')
    .eq('team_id', teamId)
    .order('role', { ascending: true });

  if (error) {
    console.error('Error fetching team members:', error);
    return [];
  }

  if (!members || members.length === 0) return [];

  // Fetch profiles separately (avoids FK join issues)
  const userIds = members.map((m: WorkspaceMember) => m.user_id);
  const { data: profiles } = await supabase
    .from('profiles')
    .select('id, email, full_name')
    .in('id', userIds);

  const profileMap = new Map<string, { email: string; full_name: string }>();
  if (profiles) {
    for (const p of profiles) {
      profileMap.set(p.id, { email: p.email, full_name: p.full_name });
    }
  }

  return members.map((member: WorkspaceMember) => ({
    ...member,
    email: profileMap.get(member.user_id)?.email,
    full_name: profileMap.get(member.user_id)?.full_name,
  }));
}

export async function updateMemberRole(
  teamId: string,
  userId: string,
  role: 'admin' | 'editor' | 'viewer'
): Promise<boolean> {
  const supabase = getSupabaseClient();

  const { error } = await supabase
    .from('workspace_members')
    .update({ role })
    .eq('team_id', teamId)
    .eq('user_id', userId);

  if (error) {
    console.error('Error updating member role:', error);
    return false;
  }

  return true;
}

export async function removeMember(teamId: string, userId: string): Promise<boolean> {
  const supabase = getSupabaseClient();

  // Remove from workspace_members
  const { error } = await supabase
    .from('workspace_members')
    .delete()
    .eq('team_id', teamId)
    .eq('user_id', userId);

  if (error) {
    console.error('Error removing member:', error);
    return false;
  }

  // Update user's profile
  await supabase
    .from('profiles')
    .update({ active_workspace_id: null })
    .eq('id', userId);

  return true;
}

export async function inviteMember(
  teamId: string,
  email: string,
  role: 'admin' | 'editor' | 'viewer',
  invitedBy: string
): Promise<WorkspaceInvite | null> {
  const supabase = getSupabaseClient();

  // Check if already invited
  const { data: existing } = await supabase
    .from('workspace_invites')
    .select('*')
    .eq('team_id', teamId)
    .eq('email', email)
    .single();

  if (existing) {
    // Update existing invite
    const { data, error } = await supabase
      .from('workspace_invites')
      .update({
        role,
        invited_by: invitedBy,
        expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
      })
      .eq('id', existing.id)
      .select()
      .single();

    if (error) {
      console.error('Error updating invite:', error);
      return null;
    }

    return data;
  }

  const { data, error } = await supabase
    .from('workspace_invites')
    .insert({
      team_id: teamId,
      email,
      role,
      invited_by: invitedBy,
      expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    })
    .select()
    .single();

  if (error) {
    console.error('Error creating invite:', error);
    return null;
  }

  return data;
}

export async function getTeamInvites(teamId: string): Promise<WorkspaceInvite[]> {
  const supabase = getSupabaseClient();

  const { data, error } = await supabase
    .from('workspace_invites')
    .select('*')
    .eq('team_id', teamId)
    .gte('expires_at', new Date().toISOString())
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error fetching invites:', error);
    return [];
  }

  return data || [];
}

export async function acceptInvite(inviteId: string, userId: string, userEmail: string): Promise<boolean> {
  const supabase = getSupabaseClient();

  const { data: invite } = await supabase
    .from('workspace_invites')
    .select('*')
    .eq('id', inviteId)
    .single();

  if (!invite) {
    console.error('Invite not found');
    return false;
  }

  // Verify the accepting user's email matches the invite
  if (invite.email.toLowerCase() !== userEmail.toLowerCase()) {
    console.error('Email mismatch: invite is for a different user');
    return false;
  }

  // Check invite hasn't expired
  if (new Date(invite.expires_at) < new Date()) {
    console.error('Invite has expired');
    return false;
  }

  // Add as workspace member
  const { error: memberError } = await supabase
    .from('workspace_members')
    .insert({
      team_id: invite.team_id,
      user_id: userId,
      role: invite.role,
      invited_by: invite.invited_by,
      joined_at: new Date().toISOString(),
    });

  if (memberError) {
    console.error('Error adding member:', memberError);
    return false;
  }

  // Update profile
  await supabase
    .from('profiles')
    .update({ active_workspace_id: invite.team_id })
    .eq('id', userId);

  // Delete invite
  await supabase.from('workspace_invites').delete().eq('id', inviteId);

  return true;
}

export async function cancelInvite(inviteId: string): Promise<boolean> {
  const supabase = getSupabaseClient();

  const { error } = await supabase
    .from('workspace_invites')
    .delete()
    .eq('id', inviteId);

  if (error) {
    console.error('Error canceling invite:', error);
    return false;
  }

  return true;
}

export async function moveToWorkspace(
  tableName: string,
  itemId: string,
  targetWorkspaceId: string
): Promise<boolean> {
  const supabase = getSupabaseClient();

  const { error } = await supabase.rpc('move_to_workspace', {
    p_table_name: tableName,
    p_item_id: itemId,
    p_target_workspace_id: targetWorkspaceId,
  });

  if (error) {
    console.error('Error moving item to workspace:', error);
    return false;
  }

  return true;
}
