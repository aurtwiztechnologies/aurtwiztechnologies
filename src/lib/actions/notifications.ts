"use server";

import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { revalidatePath } from "next/cache";
import type { Database } from "@/types/database";

export type NotificationRow = Database["public"]["Tables"]["notifications"]["Row"];

export async function createUserNotification(params: {
  userId: string;
  title: string;
  message: string;
  link?: string;
  type?: Database["public"]["Tables"]["notifications"]["Insert"]["type"];
}): Promise<{ success?: boolean }> {
  try {
    if (!params.userId) return { success: false };

    if (process.env.SUPABASE_SERVICE_ROLE_KEY) {
      const admin = createAdminClient();
      const { error } = await admin.from("notifications").insert({
        user_id: params.userId,
        title: params.title,
        message: params.message,
        link: params.link || null,
        type: params.type || "system",
      });
      if (!error) {
        revalidatePath("/notifications");
        return { success: true };
      }
    }

    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user || user.id !== params.userId) return { success: false };

    const { error } = await supabase.from("notifications").insert({
      user_id: params.userId,
      title: params.title,
      message: params.message,
      link: params.link || null,
      type: params.type || "system",
    });
    if (!error) revalidatePath("/notifications");
    return { success: !error };
  } catch {
    return { success: false };
  }
}

export async function getNotifications(): Promise<NotificationRow[]> {
  try {
    const supabase = await createServerSupabaseClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return [];

    const { data, error } = await supabase
      .from("notifications")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(30);

    if (error) return [];
    return (data as NotificationRow[]) || [];
  } catch {
    return [];
  }
}

export async function markNotificationAsRead(id: string): Promise<{ success?: boolean }> {
  try {
    const supabase = await createServerSupabaseClient();
    await supabase.from("notifications").update({ is_read: true }).eq("id", id);
    revalidatePath("/notifications");
    return { success: true };
  } catch {
    return { success: false };
  }
}

export async function markAllNotificationsAsRead(): Promise<{ success?: boolean }> {
  try {
    const supabase = await createServerSupabaseClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { success: false };

    await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("user_id", user.id)
      .eq("is_read", false);

    revalidatePath("/notifications");
    return { success: true };
  } catch {
    return { success: false };
  }
}
