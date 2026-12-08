'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import {
  Bell,
  X,
  Check,
  CheckCheck,
  Trash2,
  Loader2,
  Video,
  AlertCircle,
  CreditCard,
  Users,
  Share,
  Info,
} from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/hooks/useAuth';
import {
  getNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
  deleteNotification,
  NOTIFICATION_COLORS,
} from '@/lib/supabase/notifications';
import type { Notification, NotificationType } from '@/lib/supabase/types';

const NOTIFICATION_ICONS: Record<NotificationType, typeof Video> = {
  generation_complete: Check,
  generation_failed: AlertCircle,
  credits_low: CreditCard,
  team_invite: Users,
  post_published: Share,
  system: Info,
};

const POLL_INTERVAL = 30000; // 30 seconds

export function NotificationsBell() {
  const { user } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const prevUnreadRef = useRef(0);

  const loadUnreadCount = useCallback(async () => {
    if (!user) return;
    try {
      const count = await getUnreadCount(user.id);

      // Toast for new notifications
      if (count > prevUnreadRef.current && prevUnreadRef.current >= 0) {
        const diff = count - prevUnreadRef.current;
        if (diff > 0 && prevUnreadRef.current > 0) {
          toast.info(`${diff} new notification${diff > 1 ? 's' : ''}`, {
            description: 'Click the bell to view',
          });
        }
      }
      prevUnreadRef.current = count;
      setUnreadCount(count);
    } catch (err) {
      console.warn('Failed to load notification count:', err);
    }
  }, [user]);

  useEffect(() => {
    if (user) {
      loadUnreadCount();
    }
  }, [user, loadUnreadCount]);

  // Polling for new notifications
  useEffect(() => {
    if (!user) return;

    const interval = setInterval(() => {
      loadUnreadCount();
    }, POLL_INTERVAL);

    return () => clearInterval(interval);
  }, [user, loadUnreadCount]);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (isOpen && user) {
      loadNotifications();
    }
  }, [isOpen, user]);

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  async function loadNotifications() {
    if (!user) return;
    setLoading(true);
    try {
      const data = await getNotifications(user.id, { limit: 20 });
      setNotifications(data);
    } catch (err) {
      console.warn('Failed to load notifications:', err);
      setNotifications([]);
    } finally {
      setLoading(false);
    }
  }

  const handleMarkAsRead = async (id: string) => {
    const success = await markAsRead(id);
    if (success) {
      setNotifications(prev => prev.filter(n => n.id !== id));
      setUnreadCount(prev => Math.max(0, prev - 1));
      prevUnreadRef.current = Math.max(0, prevUnreadRef.current - 1);
    }
  };

  const handleMarkAllAsRead = async () => {
    if (!user) return;
    const success = await markAllAsRead(user.id);
    if (success) {
      setNotifications([]);
      setUnreadCount(0);
      prevUnreadRef.current = 0;
    }
  };

  const handleDelete = async (id: string) => {
    const notification = notifications.find(n => n.id === id);
    const success = await deleteNotification(id);
    if (success) {
      setNotifications(prev => prev.filter(n => n.id !== id));
      if (notification && !notification.read) {
        setUnreadCount(prev => Math.max(0, prev - 1));
        prevUnreadRef.current = Math.max(0, prevUnreadRef.current - 1);
      }
    }
  };

  const formatTime = (date: string) => {
    const now = new Date();
    const then = new Date(date);
    const diffMs = now.getTime() - then.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return then.toLocaleDateString();
  };

  if (!user) return null;

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="relative p-2 text-[#6B7280] hover:text-[#171717] hover:bg-[#F3F4F6] rounded-xl transition-all"
      >
        <Bell className="h-5 w-5" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 w-5 h-5 bg-red-500 text-white text-xs font-bold rounded-full flex items-center justify-center">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute left-0 top-full mt-2 w-80 bg-white rounded-2xl shadow-xl border border-[rgba(34,42,53,0.06)] overflow-hidden z-50">
          {/* Header */}
          <div className="px-4 py-3 border-b border-[rgba(34,42,53,0.06)] flex items-center justify-between">
            <h3 className="font-semibold text-[#171717]">Notifications</h3>
            {unreadCount > 0 && (
              <button
                onClick={handleMarkAllAsRead}
                className="text-xs text-[#6B7280] hover:text-[#171717] flex items-center gap-1"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                Mark all read
              </button>
            )}
          </div>

          {/* Notifications List */}
          <div className="max-h-96 overflow-y-auto">
            {loading ? (
              <div className="py-8 flex items-center justify-center">
                <Loader2 className="h-5 w-5 animate-spin text-[#9CA3AF]" />
              </div>
            ) : notifications.length === 0 ? (
              <div className="py-8 text-center">
                <Bell className="h-8 w-8 text-[#D1D5DB] mx-auto mb-2" />
                <p className="text-sm text-[#9CA3AF]">No notifications yet</p>
                <p className="text-xs text-[#D1D5DB] mt-1">You&apos;ll be notified when generations complete</p>
              </div>
            ) : (
              <div className="divide-y divide-[rgba(34,42,53,0.06)]">
                {notifications.map((notification) => {
                  const Icon = NOTIFICATION_ICONS[notification.type];
                  const colorClass = NOTIFICATION_COLORS[notification.type];

                  return (
                    <div
                      key={notification.id}
                      className={`px-4 py-3 hover:bg-[#F9FAFB] transition-colors ${
                        !notification.read ? 'bg-blue-50/50' : ''
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <div className={`p-2 rounded-lg ${colorClass}`}>
                          <Icon className="h-4 w-4" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-[#171717]">{notification.title}</p>
                          <p className="text-xs text-[#6B7280] line-clamp-2 mt-0.5">
                            {notification.message}
                          </p>
                          <p className="text-xs text-[#9CA3AF] mt-1">{formatTime(notification.created_at)}</p>
                        </div>
                        <div className="flex items-center gap-1">
                          {!notification.read && (
                            <button
                              onClick={() => handleMarkAsRead(notification.id)}
                              className="p-1 text-[#9CA3AF] hover:text-[#171717] rounded transition-colors"
                              title="Mark as read"
                            >
                              <Check className="h-3.5 w-3.5" />
                            </button>
                          )}
                          <button
                            onClick={() => handleDelete(notification.id)}
                            className="p-1 text-[#9CA3AF] hover:text-red-500 rounded transition-colors"
                            title="Delete"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Footer */}
          {notifications.length > 0 && (
            <div className="px-4 py-2 border-t border-[rgba(34,42,53,0.06)]">
              <button
                onClick={() => setIsOpen(false)}
                className="w-full text-center text-xs text-[#6B7280] hover:text-[#171717] py-1"
              >
                Close
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
