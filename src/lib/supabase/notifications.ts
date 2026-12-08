import { getSupabaseClient } from './client';
import type { Notification, NotificationType } from './types';

export async function getNotifications(userId: string, options?: {
  unreadOnly?: boolean;
  limit?: number;
}): Promise<Notification[]> {
  const supabase = getSupabaseClient();

  let query = supabase
    .from('notifications')
    .select('*')
    .eq('user_id', userId);

  if (options?.unreadOnly) {
    query = query.eq('read', false);
  }

  query = query.order('created_at', { ascending: false });

  if (options?.limit) {
    query = query.limit(options.limit);
  }

  const { data, error } = await query;

  if (error) {
    console.error('Error fetching notifications:', error);
    return [];
  }

  return data || [];
}

export async function getUnreadCount(userId: string): Promise<number> {
  const supabase = getSupabaseClient();

  const { count, error } = await supabase
    .from('notifications')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', userId)
    .eq('read', false);

  if (error) {
    console.error('Error fetching unread count:', error);
    return 0;
  }

  return count || 0;
}

export async function createNotification(
  userId: string,
  type: NotificationType,
  title: string,
  message: string,
  data?: unknown
): Promise<Notification | null> {
  const supabase = getSupabaseClient();

  const { data: notification, error } = await supabase
    .from('notifications')
    .insert({
      user_id: userId,
      type,
      title,
      message,
      data,
    })
    .select()
    .single();

  if (error) {
    console.error('Error creating notification:', error);
    return null;
  }

  return notification;
}

export async function markAsRead(id: string): Promise<boolean> {
  const supabase = getSupabaseClient();

  const { error } = await supabase
    .from('notifications')
    .update({ read: true })
    .eq('id', id);

  if (error) {
    console.error('Error marking notification as read:', error);
    return false;
  }

  return true;
}

export async function markAllAsRead(userId: string): Promise<boolean> {
  const supabase = getSupabaseClient();

  const { error } = await supabase
    .from('notifications')
    .update({ read: true })
    .eq('user_id', userId)
    .eq('read', false);

  if (error) {
    console.error('Error marking all as read:', error);
    return false;
  }

  return true;
}

export async function deleteNotification(id: string): Promise<boolean> {
  const supabase = getSupabaseClient();

  const { error } = await supabase
    .from('notifications')
    .delete()
    .eq('id', id);

  if (error) {
    console.error('Error deleting notification:', error);
    return false;
  }

  return true;
}

export async function clearAllNotifications(userId: string): Promise<boolean> {
  const supabase = getSupabaseClient();

  const { error } = await supabase
    .from('notifications')
    .delete()
    .eq('user_id', userId);

  if (error) {
    console.error('Error clearing notifications:', error);
    return false;
  }

  return true;
}

// Helper to create common notifications
export async function notifyGenerationComplete(
  userId: string,
  generationId: string,
  type: 'video' | 'image'
): Promise<void> {
  await createNotification(
    userId,
    'generation_complete',
    `${type === 'video' ? 'Video' : 'Image'} Ready`,
    `Your ${type} generation is complete and ready to view.`,
    { generationId }
  );
}

export async function notifyGenerationFailed(
  userId: string,
  generationId: string,
  error: string
): Promise<void> {
  await createNotification(
    userId,
    'generation_failed',
    'Generation Failed',
    `Your generation failed: ${error}`,
    { generationId, error }
  );
}

export async function notifyCreditsLow(
  userId: string,
  remaining: number
): Promise<void> {
  await createNotification(
    userId,
    'credits_low',
    'Credits Running Low',
    `You have ${remaining} credits remaining. Consider upgrading your plan.`,
    { remaining }
  );
}

export async function notifyTeamInvite(
  userId: string,
  teamName: string,
  inviteId: string
): Promise<void> {
  await createNotification(
    userId,
    'team_invite',
    'Team Invitation',
    `You've been invited to join the team "${teamName}".`,
    { teamName, inviteId }
  );
}

export async function notifyPostPublished(
  userId: string,
  platform: string,
  postId: string
): Promise<void> {
  await createNotification(
    userId,
    'post_published',
    'Post Published',
    `Your content was successfully published to ${platform}.`,
    { platform, postId }
  );
}

export const NOTIFICATION_ICONS: Record<NotificationType, string> = {
  generation_complete: 'check-circle',
  generation_failed: 'x-circle',
  credits_low: 'alert-triangle',
  team_invite: 'users',
  post_published: 'share',
  system: 'info',
};

export const NOTIFICATION_COLORS: Record<NotificationType, string> = {
  generation_complete: 'text-green-600 bg-green-50',
  generation_failed: 'text-red-600 bg-red-50',
  credits_low: 'text-amber-600 bg-amber-50',
  team_invite: 'text-blue-600 bg-blue-50',
  post_published: 'text-purple-600 bg-purple-50',
  system: 'text-gray-600 bg-gray-50',
};
