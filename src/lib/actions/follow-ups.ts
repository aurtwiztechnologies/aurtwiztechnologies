"use server";

import { createServerSupabaseClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { logActivity } from "./activity";
import { createUserNotification } from "./notifications";
import type { Database, FollowUpChannel, FollowUpStatus } from "@/types/database";

export type FollowUpRow = Database["public"]["Tables"]["follow_ups"]["Row"];

function isMissingFollowUpsTable(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  return (
    error.code === "PGRST205" ||
    error.code === "42P01" ||
    Boolean(error.message && error.message.toLowerCase().includes("follow_ups"))
  );
}

export async function getFollowUpsWithStatus(params?: {
  divisionId?: string;
  status?: FollowUpStatus;
  leadId?: string;
  dealId?: string;
  clientId?: string;
}): Promise<{ items: FollowUpRow[]; tableMissing: boolean }> {
  try {
    const supabase = await createServerSupabaseClient();
    let query = supabase
      .from("follow_ups")
      .select("*")
      .order("scheduled_at", { ascending: true });

    if (params?.divisionId && params.divisionId !== "all") {
      query = query.eq("division_id", params.divisionId);
    }
    if (params?.status) {
      query = query.eq("status", params.status);
    }
    if (params?.leadId) {
      query = query.eq("lead_id", params.leadId);
    }
    if (params?.dealId) {
      query = query.eq("deal_id", params.dealId);
    }
    if (params?.clientId) {
      query = query.eq("client_id", params.clientId);
    }

    const { data, error } = await query;
    if (error) {
      if (isMissingFollowUpsTable(error)) {
        return { items: [], tableMissing: true };
      }
      return { items: [], tableMissing: false };
    }
    return { items: (data as FollowUpRow[]) || [], tableMissing: false };
  } catch {
    return { items: [], tableMissing: false };
  }
}

export async function getFollowUps(params?: {
  divisionId?: string;
  status?: FollowUpStatus;
  leadId?: string;
  dealId?: string;
  clientId?: string;
}): Promise<FollowUpRow[]> {
  const res = await getFollowUpsWithStatus(params);
  return res.items;
}

export async function createFollowUp(formData: {
  division_id: string;
  lead_id?: string;
  deal_id?: string;
  client_id?: string;
  assigned_to?: string;
  title: string;
  channel: FollowUpChannel;
  scheduled_at: string;
  notes?: string;
}): Promise<{ success?: boolean; error?: string; followUp?: FollowUpRow }> {
  try {
    if (!formData.lead_id && !formData.deal_id && !formData.client_id) {
      return { error: "Select a Lead, Deal, or Client to schedule a follow-up." };
    }

    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { error: "Authentication required." };
    }

    const { data, error } = await supabase
      .from("follow_ups")
      .insert({
        division_id: formData.division_id,
        lead_id: formData.lead_id || null,
        deal_id: formData.deal_id || null,
        client_id: formData.client_id || null,
        assigned_to: formData.assigned_to || user.id,
        created_by: user.id,
        title: formData.title,
        channel: formData.channel,
        status: "pending",
        scheduled_at: formData.scheduled_at,
        notes: formData.notes || null,
      })
      .select()
      .single();

    if (error) {
      if (isMissingFollowUpsTable(error)) {
        return {
          error:
            "Follow-ups database table not deployed yet. Apply supabase/migrations/20261126144500_add_follow_ups.sql in Supabase SQL Editor.",
        };
      }
      return { error: error.message };
    }

    const followUp = data as FollowUpRow;
    await logActivity({
      action: `Scheduled ${followUp.channel} follow-up`,
      entityType: "follow_up",
      entityId: followUp.id,
      divisionId: followUp.division_id,
      metadata: { title: followUp.title, scheduled_at: followUp.scheduled_at },
    });

    if (followUp.assigned_to) {
      await createUserNotification({
        userId: followUp.assigned_to,
        title: "Follow-Up Scheduled",
        message: `${followUp.channel.toUpperCase()}: ${followUp.title}`,
        link: "/follow-ups",
        type: "task",
      });
    }

    revalidatePath("/follow-ups");
    revalidatePath("/leads");
    revalidatePath("/pipeline");
    revalidatePath("/dashboard");
    return { success: true, followUp };
  } catch (err: unknown) {
    return { error: err instanceof Error ? err.message : "Failed to schedule follow-up." };
  }
}

export async function updateFollowUpStatus(params: {
  id: string;
  status: FollowUpStatus;
  outcome?: string;
}): Promise<{ success?: boolean; error?: string }> {
  try {
    const supabase = await createServerSupabaseClient();
    const updates: Database["public"]["Tables"]["follow_ups"]["Update"] = {
      status: params.status,
      completed_at: params.status === "completed" ? new Date().toISOString() : null,
      ...(params.outcome !== undefined ? { outcome: params.outcome || null } : {}),
    };

    const { error } = await supabase.from("follow_ups").update(updates).eq("id", params.id);
    if (error) return { error: error.message };

    await logActivity({
      action: `Marked follow-up as ${params.status}`,
      entityType: "follow_up",
      entityId: params.id,
    });

    revalidatePath("/follow-ups");
    revalidatePath("/leads");
    revalidatePath("/pipeline");
    revalidatePath("/dashboard");
    return { success: true };
  } catch (err: unknown) {
    return { error: err instanceof Error ? err.message : "Failed to update follow-up." };
  }
}

export async function rescheduleFollowUp(params: {
  id: string;
  scheduled_at: string;
  notes?: string;
}): Promise<{ success?: boolean; error?: string }> {
  try {
    const supabase = await createServerSupabaseClient();
    const { error } = await supabase
      .from("follow_ups")
      .update({
        scheduled_at: params.scheduled_at,
        status: "rescheduled",
        completed_at: null,
        ...(params.notes !== undefined ? { notes: params.notes || null } : {}),
      })
      .eq("id", params.id);

    if (error) return { error: error.message };

    await logActivity({
      action: "Rescheduled CRM follow-up",
      entityType: "follow_up",
      entityId: params.id,
      metadata: { scheduled_at: params.scheduled_at },
    });

    revalidatePath("/follow-ups");
    revalidatePath("/leads");
    revalidatePath("/pipeline");
    return { success: true };
  } catch (err: unknown) {
    return { error: err instanceof Error ? err.message : "Failed to reschedule follow-up." };
  }
}

export async function deleteFollowUp(id: string): Promise<{ success?: boolean; error?: string }> {
  try {
    const supabase = await createServerSupabaseClient();
    const { error } = await supabase.from("follow_ups").delete().eq("id", id);
    if (error) return { error: error.message };

    await logActivity({
      action: "Deleted CRM follow-up",
      entityType: "follow_up",
      entityId: id,
    });

    revalidatePath("/follow-ups");
    revalidatePath("/leads");
    revalidatePath("/pipeline");
    return { success: true };
  } catch (err: unknown) {
    return { error: err instanceof Error ? err.message : "Failed to delete follow-up." };
  }
}
