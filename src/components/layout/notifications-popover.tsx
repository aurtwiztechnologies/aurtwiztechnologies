"use client";

import React, { useState, useEffect, useTransition } from "react";
import { Bell, Check, ExternalLink } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { useAuth } from "@/components/providers/auth-provider";
import { createClient } from "@/lib/supabase/client";
import {
  getNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  type NotificationRow,
} from "@/lib/actions/notifications";

export function NotificationsPopover() {
  const { user } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationRow[]>([]);
  const [, startTransition] = useTransition();

  useEffect(() => {
    if (!user?.id) return;
    let active = true;

    async function load() {
      const items = await getNotifications();
      if (active) {
        setNotifications(items);
      }
    }
    load();

    const supabase = createClient();
    const channel = supabase
      .channel(`notifications:${user.id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${user.id}`,
        },
        (payload) => {
          const incoming = payload.new as NotificationRow;
          setNotifications((prev) => [incoming, ...prev.slice(0, 29)]);
        }
      )
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [user?.id]);

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const handleMarkAsRead = (id: string) => {
    startTransition(async () => {
      const res = await markNotificationAsRead(id);
      if (res.success) {
        setNotifications((prev) =>
          prev.map((n) => (n.id === id ? { ...n, is_read: true } : n))
        );
      }
    });
  };

  const handleMarkAllAsRead = () => {
    startTransition(async () => {
      const res = await markAllNotificationsAsRead();
      if (res.success) {
        setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
      }
    });
  };

  return (
    <div className="relative">
      <button
        onClick={() => setIsOpen(!isOpen)}
        aria-label="Notifications"
        className="relative p-2 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/80 transition-colors focus:outline-none focus:ring-2 focus:ring-zinc-700"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute top-1.5 right-1.5 flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
          </span>
        )}
      </button>

      {isOpen && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setIsOpen(false)}
          />
          <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-xl border border-zinc-800 bg-zinc-900/95 shadow-xl backdrop-blur-md z-50 animate-in fade-in-50 zoom-in-95">
            <div className="flex items-center justify-between p-3.5 border-b border-zinc-800">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-zinc-200">
                  Notifications
                </span>
                {unreadCount > 0 && (
                  <Badge variant="default" className="text-[10px] py-0 px-1.5 h-4">
                    {unreadCount} new
                  </Badge>
                )}
              </div>
              {unreadCount > 0 && (
                <button
                  onClick={handleMarkAllAsRead}
                  className="text-[11px] text-zinc-400 hover:text-zinc-200 transition-colors flex items-center gap-1"
                >
                  <Check className="h-3 w-3" />
                  Mark read
                </button>
              )}
            </div>

            <div className="max-h-72 overflow-y-auto divide-y divide-zinc-800/50">
              {notifications.length === 0 ? (
                <div className="p-6 text-center text-xs text-zinc-500">
                  No live notifications right now.
                </div>
              ) : (
                notifications.slice(0, 8).map((item) => (
                  <div
                    key={item.id}
                    onClick={() => !item.is_read && handleMarkAsRead(item.id)}
                    className={cn(
                      "p-3.5 text-xs transition-colors hover:bg-zinc-800/40 cursor-pointer",
                      !item.is_read ? "bg-zinc-800/20" : ""
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-medium text-zinc-200">{item.title}</span>
                      <span className="text-[10px] text-zinc-500 whitespace-nowrap">
                        {new Date(item.created_at).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="mt-1 text-zinc-400 text-[11px] leading-relaxed">
                      {item.message}
                    </p>
                  </div>
                ))
              )}
            </div>

            <div className="p-2.5 border-t border-zinc-800 text-center bg-zinc-950/40">
              <Link
                href="/notifications"
                onClick={() => setIsOpen(false)}
                className="text-xs text-zinc-400 hover:text-zinc-200 transition-colors inline-flex items-center gap-1"
              >
                View all notifications
                <ExternalLink className="h-3 w-3" />
              </Link>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
