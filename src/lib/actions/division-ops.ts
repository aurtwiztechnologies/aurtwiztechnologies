"use server";

import { createServerSupabaseClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { logActivity } from "./activity";
import type { Database } from "@/types/database";

export type ProductRow = Database["public"]["Tables"]["products"]["Row"];
export type OrderRow = Database["public"]["Tables"]["orders"]["Row"];
export type CampaignRow = Database["public"]["Tables"]["campaigns"]["Row"];
export type MediaProjectRow = Database["public"]["Tables"]["media_projects"]["Row"];
export type EsportsEventRow = Database["public"]["Tables"]["esports_events"]["Row"];

/* ==========================================================================
   GAMING MARKETPLACE: PRODUCTS & ORDERS
   ========================================================================== */

export async function getProducts(divisionId?: string): Promise<ProductRow[]> {
  try {
    const supabase = await createServerSupabaseClient();
    let query = supabase.from("products").select("*").order("created_at", { ascending: false });
    if (divisionId) query = query.eq("division_id", divisionId);
    const { data, error } = await query;
    if (error) return [];
    return (data as ProductRow[]) || [];
  } catch {
    return [];
  }
}

export async function createProduct(formData: {
  division_id: string;
  name: string;
  slug: string;
  description: string;
  price: number;
  product_type: "fivem_script" | "digital_asset" | "template" | "service_package";
  download_url?: string;
}): Promise<{ success?: boolean; error?: string; product?: ProductRow }> {
  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from("products")
      .insert({
        division_id: formData.division_id,
        name: formData.name,
        slug: formData.slug,
        description: formData.description,
        price: formData.price,
        product_type: formData.product_type,
        is_active: true,
        download_url: formData.download_url || null,
      })
      .select()
      .single();

    if (error) return { error: error.message };
    const product = data as ProductRow;
    await logActivity({
      action: "Published digital marketplace product",
      entityType: "product",
      entityId: product.id,
      divisionId: product.division_id,
      metadata: { name: product.name, price: product.price },
    });
    revalidatePath("/divisions/gaming-marketplace");
    return { success: true, product };
  } catch (err: unknown) {
    return { error: err instanceof Error ? err.message : "Failed to create product." };
  }
}

export async function getOrders(): Promise<OrderRow[]> {
  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from("orders")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) return [];
    return (data as OrderRow[]) || [];
  } catch {
    return [];
  }
}

export async function createOrder(formData: {
  order_number: string;
  product_id: string;
  customer_email: string;
  customer_name: string;
  amount_paid: number;
}): Promise<{ success?: boolean; error?: string; order?: OrderRow }> {
  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from("orders")
      .insert({
        order_number: formData.order_number,
        product_id: formData.product_id,
        customer_email: formData.customer_email,
        customer_name: formData.customer_name,
        amount_paid: formData.amount_paid,
        status: "completed",
      })
      .select()
      .single();

    if (error) return { error: error.message };
    const order = data as OrderRow;
    await logActivity({
      action: "Recorded marketplace license order",
      entityType: "order",
      entityId: order.id,
      metadata: { order_number: order.order_number, amount: order.amount_paid },
    });
    revalidatePath("/divisions/gaming-marketplace");
    return { success: true, order };
  } catch (err: unknown) {
    return { error: err instanceof Error ? err.message : "Failed to create order." };
  }
}

/* ==========================================================================
   DIGITAL MARKETING: CAMPAIGNS
   ========================================================================== */

export async function getCampaigns(divisionId?: string): Promise<CampaignRow[]> {
  try {
    const supabase = await createServerSupabaseClient();
    let query = supabase.from("campaigns").select("*").order("start_date", { ascending: false });
    if (divisionId) query = query.eq("division_id", divisionId);
    const { data, error } = await query;
    if (error) return [];
    return (data as CampaignRow[]) || [];
  } catch {
    return [];
  }
}

export async function createCampaign(formData: {
  client_id: string;
  division_id: string;
  name: string;
  channel: string;
  budget: number;
  start_date: string;
  end_date?: string;
}): Promise<{ success?: boolean; error?: string; campaign?: CampaignRow }> {
  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from("campaigns")
      .insert({
        client_id: formData.client_id,
        division_id: formData.division_id,
        name: formData.name,
        channel: formData.channel,
        budget: formData.budget,
        spend: 0,
        conversions: 0,
        status: "active",
        start_date: formData.start_date,
        end_date: formData.end_date || null,
      })
      .select()
      .single();

    if (error) return { error: error.message };
    const campaign = data as CampaignRow;
    await logActivity({
      action: "Launched growth campaign",
      entityType: "campaign",
      entityId: campaign.id,
      divisionId: campaign.division_id,
      metadata: { name: campaign.name, channel: campaign.channel },
    });
    revalidatePath("/divisions/digital-marketing");
    return { success: true, campaign };
  } catch (err: unknown) {
    return { error: err instanceof Error ? err.message : "Failed to launch campaign." };
  }
}

export async function updateCampaignStatus(
  id: string,
  status: "draft" | "active" | "paused" | "completed"
): Promise<{ success?: boolean; error?: string }> {
  try {
    const supabase = await createServerSupabaseClient();
    const { error } = await supabase.from("campaigns").update({ status }).eq("id", id);
    if (error) return { error: error.message };
    revalidatePath("/divisions/digital-marketing");
    return { success: true };
  } catch (err: unknown) {
    return { error: err instanceof Error ? err.message : "Failed to update campaign." };
  }
}

/* ==========================================================================
   MEDIA HOUSE: PRODUCTION SCHEDULE
   ========================================================================== */

export async function getMediaProjects(divisionId?: string): Promise<MediaProjectRow[]> {
  try {
    const supabase = await createServerSupabaseClient();
    let query = supabase.from("media_projects").select("*");
    if (divisionId) query = query.eq("division_id", divisionId);
    const { data, error } = await query;
    if (error) return [];
    return (data as MediaProjectRow[]) || [];
  } catch {
    return [];
  }
}

export async function createMediaProject(formData: {
  project_id: string;
  division_id: string;
  shoot_date?: string;
  deliverable_format: string;
  production_stage: "pre_production" | "production" | "post_production" | "final_delivery";
  assets_drive_url?: string;
}): Promise<{ success?: boolean; error?: string; mediaProject?: MediaProjectRow }> {
  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from("media_projects")
      .insert({
        project_id: formData.project_id,
        division_id: formData.division_id,
        shoot_date: formData.shoot_date || null,
        deliverable_format: formData.deliverable_format,
        production_stage: formData.production_stage,
        assets_drive_url: formData.assets_drive_url || null,
      })
      .select()
      .single();

    if (error) return { error: error.message };
    const mediaProject = data as MediaProjectRow;
    await logActivity({
      action: "Created media production deliverable",
      entityType: "media_project",
      entityId: mediaProject.id,
      divisionId: mediaProject.division_id,
      metadata: { format: mediaProject.deliverable_format },
    });
    revalidatePath("/divisions/media-house");
    return { success: true, mediaProject };
  } catch (err: unknown) {
    return { error: err instanceof Error ? err.message : "Failed to add media deliverable." };
  }
}

export async function updateMediaStage(
  id: string,
  production_stage: "pre_production" | "production" | "post_production" | "final_delivery"
): Promise<{ success?: boolean; error?: string }> {
  try {
    const supabase = await createServerSupabaseClient();
    const { error } = await supabase
      .from("media_projects")
      .update({ production_stage })
      .eq("id", id);
    if (error) return { error: error.message };
    revalidatePath("/divisions/media-house");
    return { success: true };
  } catch (err: unknown) {
    return { error: err instanceof Error ? err.message : "Failed to update stage." };
  }
}

/* ==========================================================================
   GAMING & ESPORTS: TOURNAMENTS
   ========================================================================== */

export async function getEsportsEvents(): Promise<EsportsEventRow[]> {
  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from("esports_events")
      .select("*")
      .order("start_date", { ascending: false });
    if (error) return [];
    return (data as EsportsEventRow[]) || [];
  } catch {
    return [];
  }
}

export async function createEsportsEvent(formData: {
  name: string;
  game_title: string;
  prize_pool: number;
  format: "online" | "lan" | "hybrid";
  start_date: string;
  end_date: string;
  participants_count?: number;
}): Promise<{ success?: boolean; error?: string; event?: EsportsEventRow }> {
  try {
    const supabase = await createServerSupabaseClient();
    const { data, error } = await supabase
      .from("esports_events")
      .insert({
        name: formData.name,
        game_title: formData.game_title,
        prize_pool: formData.prize_pool,
        format: formData.format,
        start_date: formData.start_date,
        end_date: formData.end_date,
        participants_count: formData.participants_count || 0,
        status: "upcoming",
      })
      .select()
      .single();

    if (error) return { error: error.message };
    const event = data as EsportsEventRow;
    await logActivity({
      action: "Scheduled esports tournament event",
      entityType: "esports_event",
      entityId: event.id,
      metadata: { name: event.name, game: event.game_title },
    });
    revalidatePath("/divisions/gaming-esports");
    return { success: true, event };
  } catch (err: unknown) {
    return { error: err instanceof Error ? err.message : "Failed to create event." };
  }
}

export async function updateEsportsStatus(
  id: string,
  status: "upcoming" | "live" | "completed"
): Promise<{ success?: boolean; error?: string }> {
  try {
    const supabase = await createServerSupabaseClient();
    const { error } = await supabase.from("esports_events").update({ status }).eq("id", id);
    if (error) return { error: error.message };
    revalidatePath("/divisions/gaming-esports");
    return { success: true };
  } catch (err: unknown) {
    return { error: err instanceof Error ? err.message : "Failed to update tournament." };
  }
}
