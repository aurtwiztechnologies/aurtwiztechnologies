"use server";

import { createServerSupabaseClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { revalidatePath } from "next/cache";
import { logActivity } from "./activity";
import { createUserNotification } from "./notifications";
import type { Database, SystemRole } from "@/types/database";

export type ProfileRow = Database["public"]["Tables"]["profiles"]["Row"];
export type TeamMemberRow = Database["public"]["Tables"]["team_members"]["Row"];
export type UserDivisionRow = Database["public"]["Tables"]["user_divisions"]["Row"];

export async function getProfiles(): Promise<ProfileRow[]> {
  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from("profiles")
      .select("*")
      .order("full_name", { ascending: true });

    if (error) return [];
    return (data as ProfileRow[]) || [];
  } catch {
    return [];
  }
}

export async function getTeamMembers(divisionId?: string): Promise<TeamMemberRow[]> {
  try {
    const supabase = await createServerSupabaseClient();
    let query = supabase.from("team_members").select("*").order("created_at", { ascending: false });

    if (divisionId && divisionId !== "all") {
      query = query.eq("division_id", divisionId);
    }

    const { data, error } = await query;
    if (error) return [];
    return (data as TeamMemberRow[]) || [];
  } catch {
    return [];
  }
}

export async function getUserDivisions(userId?: string): Promise<UserDivisionRow[]> {
  try {
    const supabase = await createServerSupabaseClient();
    let query = supabase.from("user_divisions").select("*");

    if (userId) {
      query = query.eq("user_id", userId);
    }

    const { data, error } = await query;
    if (error) return [];
    return (data as UserDivisionRow[]) || [];
  } catch {
    return [];
  }
}

export async function updateMemberAllocation(
  id: string,
  allocationPercentage: number
): Promise<{ success?: boolean; error?: string }> {
  try {
    const supabase = await createServerSupabaseClient();
    const { error } = await supabase
      .from("team_members")
      .update({ allocation_percentage: allocationPercentage })
      .eq("id", id);

    if (error) return { error: error.message };

    await logActivity({
      action: `Updated member allocation to ${allocationPercentage}%`,
      entityType: "team_member",
      entityId: id,
    });

    revalidatePath("/team");
    return { success: true };
  } catch (err: unknown) {
    return { error: err instanceof Error ? err.message : "Failed to update allocation." };
  }
}

/**
 * Super Admin Action: Assign User Role and Account Status
 */
export async function updateProfileRole(params: {
  userId: string;
  role: string;
  is_active: boolean;
}): Promise<{ success?: boolean; error?: string }> {
  try {
    const supabase = await createServerSupabaseClient();
    const { data: { user } } = await supabase.auth.getUser();

    // Verify caller is super admin
    if (!user) return { error: "Authentication required." };
    const { data: callerProfile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();

    const callerRole = (callerProfile as unknown as { role?: string } | null)?.role;
    if (callerRole !== "super_admin") {
      return { error: "Access Denied: Only Super Admins can alter roles." };
    }

    const { error } = await supabase
      .from("profiles")
      .update({
        role: params.role,
        is_active: params.is_active,
      })
      .eq("id", params.userId);

    if (error) return { error: error.message };

    await logActivity({
      action: `Modified staff role to ${params.role} (active: ${params.is_active})`,
      entityType: "profile",
      entityId: params.userId,
    });

    revalidatePath("/team");
    revalidatePath("/settings");
    return { success: true };
  } catch (err: unknown) {
    return { error: err instanceof Error ? err.message : "Failed to update profile role." };
  }
}

/**
 * Super Admin Action: Invite & Provision Staff Account via Supabase Admin API
 */
export async function inviteTeamMember(params: {
  email: string;
  full_name: string;
  job_title: string;
  role: SystemRole;
  division_id?: string;
  phone?: string;
}): Promise<{ success?: boolean; error?: string; profile?: ProfileRow }> {
  try {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return { error: "Authentication required." };

    const { data: callerProfile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();

    const callerRole = (callerProfile as unknown as { role?: string } | null)?.role;
    if (callerRole !== "super_admin") {
      return { error: "Access Denied: Only Super Admins can invite staff members." };
    }

    if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
      return {
        error: "Server configuration missing SUPABASE_SERVICE_ROLE_KEY for Admin invitations.",
      };
    }

    const email = params.email.trim().toLowerCase();
    const fullName = params.full_name.trim();
    const jobTitle = params.job_title.trim() || "Staff Member";
    if (!email || !fullName) {
      return { error: "Email address and full name are required." };
    }

    const admin = createAdminClient();
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

    const { data: inviteData, error: inviteError } = await admin.auth.admin.inviteUserByEmail(
      email,
      {
        data: {
          full_name: fullName,
          job_title: jobTitle,
        },
        redirectTo: `${siteUrl}/auth/callback?next=/reset-password`,
      }
    );

    if (inviteError || !inviteData.user) {
      return { error: inviteError?.message || "Failed to send Supabase invitation email." };
    }

    const invitedUserId = inviteData.user.id;
    const divisionId = params.division_id || null;

    const { data: profileData, error: profileError } = await admin
      .from("profiles")
      .upsert(
        {
          id: invitedUserId,
          email,
          full_name: fullName,
          job_title: jobTitle,
          role: params.role,
          primary_division_id: divisionId,
          phone: params.phone?.trim() || null,
          is_active: true,
        },
        { onConflict: "id" }
      )
      .select()
      .single();

    if (profileError) {
      return { error: profileError.message };
    }

    if (divisionId) {
      await admin.from("user_divisions").insert({
        user_id: invitedUserId,
        division_id: divisionId,
        role: params.role,
        is_primary: true,
      });

      await admin.from("team_members").insert({
        user_id: invitedUserId,
        division_id: divisionId,
        role: params.role,
        allocation_percentage: 100,
        status: "active",
      });
    }

    await logActivity({
      action: `Invited corporate staff member (${params.role})`,
      entityType: "profile",
      entityId: invitedUserId,
      divisionId: divisionId || undefined,
      metadata: { email, full_name: fullName, role: params.role },
    });

    await createUserNotification({
      userId: invitedUserId,
      title: "Welcome to Aurtwiz Business OS",
      message: `Your account has been provisioned with ${params.role.replace("_", " ")} access.`,
      link: "/settings",
      type: "system",
    });

    revalidatePath("/team");
    revalidatePath("/dashboard");
    return { success: true, profile: profileData as ProfileRow };
  } catch (err: unknown) {
    return { error: err instanceof Error ? err.message : "Failed to invite team member." };
  }
}
