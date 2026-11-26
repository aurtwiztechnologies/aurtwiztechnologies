"use client";

import React, { useState, useTransition } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Modal } from "@/components/ui/modal";
import { RoleGuard } from "@/components/common/role-guard";
import {
  Gamepad2,
  Megaphone,
  Film,
  Trophy,
  Plus,
  ShoppingBag,
  Calendar,
} from "lucide-react";
import {
  createProduct,
  createOrder,
  createCampaign,
  updateCampaignStatus,
  createMediaProject,
  updateMediaStage,
  createEsportsEvent,
  updateEsportsStatus,
  type ProductRow,
  type OrderRow,
  type CampaignRow,
  type MediaProjectRow,
  type EsportsEventRow,
} from "@/lib/actions/division-ops";
import type { ClientRow } from "@/lib/actions/clients";
import type { ProjectRow } from "@/lib/actions/projects";

interface DivisionVerticalPanelProps {
  slug: string;
  divisionId?: string;
  clients: ClientRow[];
  projects: ProjectRow[];
  initialProducts?: ProductRow[];
  initialOrders?: OrderRow[];
  initialCampaigns?: CampaignRow[];
  initialMediaProjects?: MediaProjectRow[];
  initialEsportsEvents?: EsportsEventRow[];
}

export function DivisionVerticalPanel({
  slug,
  divisionId,
  clients,
  projects,
  initialProducts = [],
  initialOrders = [],
  initialCampaigns = [],
  initialMediaProjects = [],
  initialEsportsEvents = [],
}: DivisionVerticalPanelProps) {
  const [products, setProducts] = useState<ProductRow[]>(initialProducts);
  const [orders, setOrders] = useState<OrderRow[]>(initialOrders);
  const [campaigns, setCampaigns] = useState<CampaignRow[]>(initialCampaigns);
  const [mediaProjects, setMediaProjects] = useState<MediaProjectRow[]>(initialMediaProjects);
  const [esportsEvents, setEsportsEvents] = useState<EsportsEventRow[]>(initialEsportsEvents);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<"product" | "order" | "campaign" | "media" | "esports">("product");
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();

  // Form states (pure defaults)
  const [prodForm, setProdForm] = useState({
    name: "",
    slug: "",
    description: "",
    price: "49.99",
    product_type: "fivem_script" as "fivem_script" | "digital_asset" | "template" | "service_package",
    download_url: "",
  });

  const [orderForm, setOrderForm] = useState({
    order_number: "",
    product_id: initialProducts[0]?.id || "",
    customer_name: "",
    customer_email: "",
    amount_paid: "49.99",
  });

  const [campForm, setCampForm] = useState({
    client_id: clients[0]?.id || "",
    name: "",
    channel: "Meta Ads",
    budget: "2500",
    start_date: "",
    end_date: "",
  });

  const [mediaForm, setMediaForm] = useState({
    project_id: projects[0]?.id || "",
    shoot_date: "",
    deliverable_format: "4K Commercial Cut",
    production_stage: "pre_production" as "pre_production" | "production" | "post_production" | "final_delivery",
    assets_drive_url: "",
  });

  const [esportsForm, setEsportsForm] = useState({
    name: "",
    game_title: "Valorant",
    prize_pool: "5000",
    format: "online" as "online" | "lan" | "hybrid",
    start_date: "",
    end_date: "",
    participants_count: "16",
  });

  if (
    slug !== "gaming-marketplace" &&
    slug !== "digital-marketing" &&
    slug !== "media-house" &&
    slug !== "gaming-esports"
  ) {
    return null;
  }

  const openModal = (mode: "product" | "order" | "campaign" | "media" | "esports") => {
    setError("");
    const today = new Date().toISOString().slice(0, 10);
    if (mode === "order") {
      setOrderForm((prev) => ({
        ...prev,
        order_number: `ORD-${Date.now().toString().slice(-6)}`,
        product_id: prev.product_id || products[0]?.id || "",
      }));
    } else if (mode === "campaign") {
      setCampForm((prev) => ({
        ...prev,
        client_id: prev.client_id || clients[0]?.id || "",
        start_date: prev.start_date || today,
      }));
    } else if (mode === "esports") {
      setEsportsForm((prev) => ({
        ...prev,
        start_date: prev.start_date || today,
        end_date: prev.end_date || today,
      }));
    }
    setModalMode(mode);
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    startTransition(async () => {
      if (modalMode === "product") {
        if (!divisionId) {
          setError("Division UUID not resolved from database.");
          return;
        }
        const res = await createProduct({
          division_id: divisionId,
          name: prodForm.name,
          slug:
            prodForm.slug.trim() ||
            prodForm.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""),
          description: prodForm.description,
          price: parseFloat(prodForm.price) || 0,
          product_type: prodForm.product_type,
          download_url: prodForm.download_url || undefined,
        });
        if (res.error) setError(res.error);
        else if (res.product) {
          setProducts((prev) => [res.product!, ...prev]);
          setProdForm({ name: "", slug: "", description: "", price: "49.99", product_type: "fivem_script", download_url: "" });
          setIsModalOpen(false);
        }
      } else if (modalMode === "order") {
        const res = await createOrder({
          order_number: orderForm.order_number,
          product_id: orderForm.product_id,
          customer_name: orderForm.customer_name,
          customer_email: orderForm.customer_email,
          amount_paid: parseFloat(orderForm.amount_paid) || 0,
        });
        if (res.error) setError(res.error);
        else if (res.order) {
          setOrders((prev) => [res.order!, ...prev]);
          setIsModalOpen(false);
        }
      } else if (modalMode === "campaign") {
        if (!divisionId) {
          setError("Division UUID not resolved from database.");
          return;
        }
        const res = await createCampaign({
          client_id: campForm.client_id,
          division_id: divisionId,
          name: campForm.name,
          channel: campForm.channel,
          budget: parseFloat(campForm.budget) || 0,
          start_date: campForm.start_date,
          end_date: campForm.end_date || undefined,
        });
        if (res.error) setError(res.error);
        else if (res.campaign) {
          setCampaigns((prev) => [res.campaign!, ...prev]);
          setCampForm((prev) => ({ ...prev, name: "" }));
          setIsModalOpen(false);
        }
      } else if (modalMode === "media") {
        if (!divisionId) {
          setError("Division UUID not resolved from database.");
          return;
        }
        const res = await createMediaProject({
          project_id: mediaForm.project_id,
          division_id: divisionId,
          shoot_date: mediaForm.shoot_date || undefined,
          deliverable_format: mediaForm.deliverable_format,
          production_stage: mediaForm.production_stage,
          assets_drive_url: mediaForm.assets_drive_url || undefined,
        });
        if (res.error) setError(res.error);
        else if (res.mediaProject) {
          setMediaProjects((prev) => [res.mediaProject!, ...prev]);
          setIsModalOpen(false);
        }
      } else if (modalMode === "esports") {
        const res = await createEsportsEvent({
          name: esportsForm.name,
          game_title: esportsForm.game_title,
          prize_pool: parseFloat(esportsForm.prize_pool) || 0,
          format: esportsForm.format,
          start_date: esportsForm.start_date,
          end_date: esportsForm.end_date,
          participants_count: parseInt(esportsForm.participants_count) || 0,
        });
        if (res.error) setError(res.error);
        else if (res.event) {
          setEsportsEvents((prev) => [res.event!, ...prev]);
          setEsportsForm((prev) => ({ ...prev, name: "" }));
          setIsModalOpen(false);
        }
      }
    });
  };

  return (
    <>
      {slug === "gaming-marketplace" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Gamepad2 className="h-4 w-4 text-cyan-400" />
                  <div>
                    <CardTitle className="text-base">FiveM & Digital Products</CardTitle>
                    <CardDescription className="text-xs">
                      Storefront scripts, digital assets, and packages
                    </CardDescription>
                  </div>
                </div>
                <RoleGuard allowedRoles={["super_admin", "division_head", "project_manager"]}>
                  <Button size="sm" variant="outline" onClick={() => openModal("product")} className="h-7 text-xs gap-1">
                    <Plus className="h-3.5 w-3.5" /> Add Product
                  </Button>
                </RoleGuard>
              </div>
            </CardHeader>
            <CardContent>
              {products.length === 0 ? (
                <p className="text-center py-6 text-xs text-zinc-500 italic">No marketplace products published yet.</p>
              ) : (
                <div className="space-y-2">
                  {products.map((prod) => (
                    <div key={prod.id} className="p-3 rounded-lg border border-zinc-800 bg-zinc-950/50 flex items-center justify-between">
                      <div>
                        <div className="text-sm font-semibold text-zinc-200">{prod.name}</div>
                        <div className="text-[11px] text-zinc-500 font-mono">{prod.product_type} • /{prod.slug}</div>
                      </div>
                      <Badge variant="outline" className="text-cyan-400 border-cyan-500/30">
                        ${Number(prod.price).toFixed(2)}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ShoppingBag className="h-4 w-4 text-emerald-400" />
                  <div>
                    <CardTitle className="text-base">Marketplace Orders</CardTitle>
                    <CardDescription className="text-xs">
                      Customer license purchases and settlements
                    </CardDescription>
                  </div>
                </div>
                <RoleGuard allowedRoles={["super_admin"]}>
                  <Button size="sm" variant="outline" disabled={products.length === 0} onClick={() => openModal("order")} className="h-7 text-xs gap-1">
                    <Plus className="h-3.5 w-3.5" /> Log Order
                  </Button>
                </RoleGuard>
              </div>
            </CardHeader>
            <CardContent>
              {orders.length === 0 ? (
                <p className="text-center py-6 text-xs text-zinc-500 italic">No digital store orders logged yet.</p>
              ) : (
                <div className="space-y-2">
                  {orders.map((ord) => (
                    <div key={ord.id} className="p-3 rounded-lg border border-zinc-800 bg-zinc-950/50 flex items-center justify-between">
                      <div>
                        <div className="text-xs font-mono text-emerald-400">{ord.order_number}</div>
                        <div className="text-sm font-medium text-zinc-200">{ord.customer_name}</div>
                        <div className="text-[11px] text-zinc-500">{ord.customer_email}</div>
                      </div>
                      <span className="text-sm font-bold text-zinc-100">${Number(ord.amount_paid).toFixed(2)}</span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {slug === "digital-marketing" && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Megaphone className="h-4 w-4 text-amber-400" />
                <div>
                  <CardTitle className="text-base">Active Growth Campaigns</CardTitle>
                  <CardDescription className="text-xs">
                    Client paid acquisition, ad spend, and conversion tracking
                  </CardDescription>
                </div>
              </div>
              <RoleGuard allowedRoles={["super_admin", "division_head", "project_manager", "sales_executive"]}>
                <Button size="sm" variant="outline" disabled={clients.length === 0} onClick={() => openModal("campaign")} className="h-7 text-xs gap-1">
                  <Plus className="h-3.5 w-3.5" /> Launch Campaign
                </Button>
              </RoleGuard>
            </div>
          </CardHeader>
          <CardContent>
            {campaigns.length === 0 ? (
              <p className="text-center py-6 text-xs text-zinc-500 italic">
                {clients.length === 0 ? "Create a client account first to launch a marketing campaign." : "No active marketing campaigns."}
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {campaigns.map((camp) => (
                  <div key={camp.id} className="p-3.5 rounded-lg border border-zinc-800 bg-zinc-950/50 flex items-center justify-between">
                    <div>
                      <div className="text-sm font-semibold text-zinc-100">{camp.name}</div>
                      <div className="text-xs text-zinc-400 mt-0.5">
                        {camp.channel} • Budget ${Number(camp.budget).toLocaleString()}
                      </div>
                    </div>
                    <select
                      value={camp.status}
                      disabled={isPending}
                      onChange={(e) => {
                        const status = e.target.value as CampaignRow["status"];
                        startTransition(async () => {
                          const res = await updateCampaignStatus(camp.id, status);
                          if (res.success) {
                            setCampaigns((prev) => prev.map((c) => (c.id === camp.id ? { ...c, status } : c)));
                          }
                        });
                      }}
                      className="text-xs bg-zinc-900 border border-zinc-800 text-zinc-300 rounded px-2 py-1"
                    >
                      <option value="draft">Draft</option>
                      <option value="active">Active</option>
                      <option value="paused">Paused</option>
                      <option value="completed">Completed</option>
                    </select>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {slug === "media-house" && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Film className="h-4 w-4 text-purple-400" />
                <div>
                  <CardTitle className="text-base">Media Production Schedule</CardTitle>
                  <CardDescription className="text-xs">
                    Shoot dates, deliverable formats, and post-production pipeline
                  </CardDescription>
                </div>
              </div>
              <RoleGuard allowedRoles={["super_admin", "division_head", "project_manager"]}>
                <Button size="sm" variant="outline" disabled={projects.length === 0} onClick={() => openModal("media")} className="h-7 text-xs gap-1">
                  <Plus className="h-3.5 w-3.5" /> Add Shoot / Deliverable
                </Button>
              </RoleGuard>
            </div>
          </CardHeader>
          <CardContent>
            {mediaProjects.length === 0 ? (
              <p className="text-center py-6 text-xs text-zinc-500 italic">
                {projects.length === 0 ? "Create a Media House project first to track shoot schedules." : "No media production deliverables scheduled."}
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {mediaProjects.map((mp) => (
                  <div key={mp.id} className="p-3.5 rounded-lg border border-zinc-800 bg-zinc-950/50 flex items-center justify-between">
                    <div>
                      <div className="text-sm font-semibold text-zinc-100">{mp.deliverable_format}</div>
                      <div className="text-xs text-zinc-400 flex items-center gap-1 mt-0.5">
                        <Calendar className="h-3 w-3" />
                        {mp.shoot_date || "Shoot date TBD"}
                      </div>
                    </div>
                    <select
                      value={mp.production_stage}
                      disabled={isPending}
                      onChange={(e) => {
                        const production_stage = e.target.value as MediaProjectRow["production_stage"];
                        startTransition(async () => {
                          const res = await updateMediaStage(mp.id, production_stage);
                          if (res.success) {
                            setMediaProjects((prev) =>
                              prev.map((item) => (item.id === mp.id ? { ...item, production_stage } : item))
                            );
                          }
                        });
                      }}
                      className="text-xs bg-zinc-900 border border-zinc-800 text-zinc-300 rounded px-2 py-1"
                    >
                      <option value="pre_production">Pre-Production</option>
                      <option value="production">Production</option>
                      <option value="post_production">Post-Production</option>
                      <option value="final_delivery">Final Delivery</option>
                    </select>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {slug === "gaming-esports" && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Trophy className="h-4 w-4 text-emerald-400" />
                <div>
                  <CardTitle className="text-base">Esports Tournaments & Events</CardTitle>
                  <CardDescription className="text-xs">
                    Bracket schedules, prize pools, and roster participation
                  </CardDescription>
                </div>
              </div>
              <RoleGuard allowedRoles={["super_admin", "division_head", "project_manager"]}>
                <Button size="sm" variant="outline" onClick={() => openModal("esports")} className="h-7 text-xs gap-1">
                  <Plus className="h-3.5 w-3.5" /> Create Tournament
                </Button>
              </RoleGuard>
            </div>
          </CardHeader>
          <CardContent>
            {esportsEvents.length === 0 ? (
              <p className="text-center py-6 text-xs text-zinc-500 italic">No esports events scheduled yet.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {esportsEvents.map((ev) => (
                  <div key={ev.id} className="p-3.5 rounded-lg border border-zinc-800 bg-zinc-950/50 flex items-center justify-between">
                    <div>
                      <div className="text-sm font-semibold text-zinc-100">{ev.name}</div>
                      <div className="text-xs text-zinc-400 mt-0.5">
                        {ev.game_title} • Prize ${Number(ev.prize_pool).toLocaleString()} • {ev.format.toUpperCase()}
                      </div>
                    </div>
                    <select
                      value={ev.status}
                      disabled={isPending}
                      onChange={(e) => {
                        const status = e.target.value as EsportsEventRow["status"];
                        startTransition(async () => {
                          const res = await updateEsportsStatus(ev.id, status);
                          if (res.success) {
                            setEsportsEvents((prev) => prev.map((item) => (item.id === ev.id ? { ...item, status } : item)));
                          }
                        });
                      }}
                      className="text-xs bg-zinc-900 border border-zinc-800 text-zinc-300 rounded px-2 py-1"
                    >
                      <option value="upcoming">Upcoming</option>
                      <option value="live">Live</option>
                      <option value="completed">Completed</option>
                    </select>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* VERTICAL CREATE MODAL */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={
          modalMode === "product"
            ? "Publish Marketplace Product"
            : modalMode === "order"
            ? "Record Marketplace Order"
            : modalMode === "campaign"
            ? "Launch Marketing Campaign"
            : modalMode === "media"
            ? "Schedule Media Production"
            : "Create Esports Tournament"
        }
        size="md"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="p-3 text-xs rounded-lg bg-red-500/10 border border-red-500/20 text-red-400">
              {error}
            </div>
          )}

          {modalMode === "product" && (
            <>
              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1">Product Name *</label>
                <Input required value={prodForm.name} onChange={(e) => setProdForm({ ...prodForm, name: e.target.value })} placeholder="FiveM Advanced MDT & Dispatch" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1">Price (USD) *</label>
                  <Input type="number" step="0.01" required value={prodForm.price} onChange={(e) => setProdForm({ ...prodForm, price: e.target.value })} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1">Type *</label>
                  <Select value={prodForm.product_type} onChange={(e) => setProdForm({ ...prodForm, product_type: e.target.value as typeof prodForm.product_type })}>
                    <option value="fivem_script">FiveM Script</option>
                    <option value="digital_asset">Digital Asset</option>
                    <option value="template">Template</option>
                    <option value="service_package">Service Package</option>
                  </Select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1">Description *</label>
                <Textarea required rows={2} value={prodForm.description} onChange={(e) => setProdForm({ ...prodForm, description: e.target.value })} />
              </div>
            </>
          )}

          {modalMode === "order" && (
            <>
              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1">Product *</label>
                <Select required value={orderForm.product_id} onChange={(e) => setOrderForm({ ...orderForm, product_id: e.target.value })}>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>{p.name} (${p.price})</option>
                  ))}
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1">Customer Name *</label>
                  <Input required value={orderForm.customer_name} onChange={(e) => setOrderForm({ ...orderForm, customer_name: e.target.value })} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1">Customer Email *</label>
                  <Input type="email" required value={orderForm.customer_email} onChange={(e) => setOrderForm({ ...orderForm, customer_email: e.target.value })} />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1">Amount Paid (USD) *</label>
                <Input type="number" step="0.01" required value={orderForm.amount_paid} onChange={(e) => setOrderForm({ ...orderForm, amount_paid: e.target.value })} />
              </div>
            </>
          )}

          {modalMode === "campaign" && (
            <>
              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1">Client *</label>
                <Select required value={campForm.client_id} onChange={(e) => setCampForm({ ...campForm, client_id: e.target.value })}>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>{c.company_name}</option>
                  ))}
                </Select>
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1">Campaign Name *</label>
                <Input required value={campForm.name} onChange={(e) => setCampForm({ ...campForm, name: e.target.value })} placeholder="Q4 Performance Funnel" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1">Channel *</label>
                  <Input required value={campForm.channel} onChange={(e) => setCampForm({ ...campForm, channel: e.target.value })} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1">Budget (USD) *</label>
                  <Input type="number" required value={campForm.budget} onChange={(e) => setCampForm({ ...campForm, budget: e.target.value })} />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1">Start Date *</label>
                <Input type="date" required value={campForm.start_date} onChange={(e) => setCampForm({ ...campForm, start_date: e.target.value })} />
              </div>
            </>
          )}

          {modalMode === "media" && (
            <>
              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1">Parent Project *</label>
                <Select required value={mediaForm.project_id} onChange={(e) => setMediaForm({ ...mediaForm, project_id: e.target.value })}>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>{p.code} — {p.title}</option>
                  ))}
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1">Deliverable Format *</label>
                  <Input required value={mediaForm.deliverable_format} onChange={(e) => setMediaForm({ ...mediaForm, deliverable_format: e.target.value })} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1">Shoot Date</label>
                  <Input type="date" value={mediaForm.shoot_date} onChange={(e) => setMediaForm({ ...mediaForm, shoot_date: e.target.value })} />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1">Assets Drive URL</label>
                <Input value={mediaForm.assets_drive_url} onChange={(e) => setMediaForm({ ...mediaForm, assets_drive_url: e.target.value })} placeholder="https://drive.google.com/..." />
              </div>
            </>
          )}

          {modalMode === "esports" && (
            <>
              <div>
                <label className="block text-xs font-medium text-zinc-400 mb-1">Tournament Name *</label>
                <Input required value={esportsForm.name} onChange={(e) => setEsportsForm({ ...esportsForm, name: e.target.value })} placeholder="Aurtwiz Invitational Cup" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1">Game Title *</label>
                  <Input required value={esportsForm.game_title} onChange={(e) => setEsportsForm({ ...esportsForm, game_title: e.target.value })} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1">Prize Pool (USD) *</label>
                  <Input type="number" required value={esportsForm.prize_pool} onChange={(e) => setEsportsForm({ ...esportsForm, prize_pool: e.target.value })} />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1">Start Date *</label>
                  <Input type="date" required value={esportsForm.start_date} onChange={(e) => setEsportsForm({ ...esportsForm, start_date: e.target.value })} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-400 mb-1">End Date *</label>
                  <Input type="date" required value={esportsForm.end_date} onChange={(e) => setEsportsForm({ ...esportsForm, end_date: e.target.value })} />
                </div>
              </div>
            </>
          )}

          <div className="flex justify-end gap-3 pt-4 border-t border-zinc-800">
            <Button type="button" variant="outline" onClick={() => setIsModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={isPending}>{isPending ? "Saving..." : "Save Record"}</Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
