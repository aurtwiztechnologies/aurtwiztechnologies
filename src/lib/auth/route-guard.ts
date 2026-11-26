import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { SystemRole } from "@/config/roles";

/**
 * Server Component route guard aligning Next.js App Router pages
 * with the RBAC matrix in src/config/navigation.ts.
 */
export async function requireRouteRole(allowedRoles: SystemRole[]) {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, is_active")
    .eq("id", user.id)
    .maybeSingle();

  const role = ((profile as unknown as { role?: string } | null)?.role as SystemRole) || "team_member";
  const isActive = (profile as unknown as { is_active?: boolean } | null)?.is_active ?? true;

  if (!isActive) {
    redirect("/login?error=Account is deactivated");
  }

  if (role !== "super_admin" && !allowedRoles.includes(role)) {
    redirect("/dashboard?error=unauthorized");
  }

  return { user, role };
}
