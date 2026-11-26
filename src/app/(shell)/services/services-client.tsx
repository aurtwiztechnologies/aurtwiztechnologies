"use client";

import React, { useState, useTransition } from "react";
import { PageHeader } from "@/components/common/page-header";
import { RoleGuard } from "@/components/common/role-guard";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Modal } from "@/components/ui/modal";
import { ArrowRight, Search, Plus } from "lucide-react";
import Link from "next/link";
import { DIVISIONS } from "@/config/divisions";
import { createService, type ServiceRow } from "@/lib/actions/services";
import type { DivisionRow } from "@/lib/actions/divisions";

interface ServicesClientProps {
  dbServices: ServiceRow[];
  dbDivisions: DivisionRow[];
}

export function ServicesClient({ dbServices, dbDivisions }: ServicesClientProps) {
  const [liveServices, setLiveServices] = useState<ServiceRow[]>(dbServices);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedDivisionSlug, setSelectedDivisionSlug] = useState("all");
  const [isPending, startTransition] = useTransition();

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [createError, setCreateError] = useState("");
  const [formData, setFormData] = useState({
    division_id: dbDivisions[0]?.id || "",
    name: "",
    description: "",
    base_price: "1500",
  });

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError("");
    startTransition(async () => {
      const res = await createService({
        division_id: formData.division_id,
        name: formData.name,
        description: formData.description || undefined,
        base_price: formData.base_price ? parseFloat(formData.base_price) : undefined,
      });
      if (res.error) {
        setCreateError(res.error);
      } else if (res.service) {
        setLiveServices((prev) => [...prev, res.service!]);
        setFormData((prev) => ({ ...prev, name: "", description: "" }));
        setIsCreateOpen(false);
      }
    });
  };

  // Merge live DB services into division blocks, falling back to standardized config if DB table is not seeded yet
  const mergedDivisions = DIVISIONS.map((division) => {
    const dbDiv = dbDivisions.find((d) => d.slug === division.slug);
    const matchedLive = dbDiv
      ? liveServices.filter((s) => s.division_id === dbDiv.id)
      : [];

    const mergedList =
      matchedLive.length > 0
        ? matchedLive.map((s) => ({
            id: s.id,
            name: s.name,
            description: s.description || "",
            status: s.status,
            basePrice: s.base_price,
            source: "live" as const,
          }))
        : division.services.map((s) => ({
            id: s.id,
            name: s.name,
            description: s.description,
            status: s.status,
            basePrice: null as number | null,
            source: "catalog" as const,
          }));

    return {
      ...division,
      services: mergedList,
    };
  });

  const totalCatalogServices = mergedDivisions.reduce((acc, d) => acc + d.services.length, 0);

  const filteredDivisions = mergedDivisions
    .filter((division) => selectedDivisionSlug === "all" || division.slug === selectedDivisionSlug)
    .map((division) => ({
      ...division,
      services: division.services.filter((service) => {
        if (!searchTerm) return true;
        return (
          service.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
          service.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
          division.name.toLowerCase().includes(searchTerm.toLowerCase())
        );
      }),
    }))
    .filter((div) => div.services.length > 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Services Catalog"
        description="Comprehensive directory of standardized service offerings across Aurtwiz Technologies' 7 business divisions."
        breadcrumbs={[{ label: "Business" }, { label: "Services", current: true }]}
        badge={
          <Badge variant="default" className="font-mono text-xs">
            {liveServices.length > 0
              ? `${liveServices.length} Live DB Services`
              : `${totalCatalogServices} Catalog Offerings`}
          </Badge>
        }
        actions={
          <RoleGuard allowedRoles={["super_admin", "division_head"]}>
            <Button
              onClick={() => {
                setCreateError("");
                setIsCreateOpen(true);
              }}
              disabled={dbDivisions.length === 0}
              className="gap-2"
            >
              <Plus className="h-4 w-4" />
              Add Service Offering
            </Button>
          </RoleGuard>
        }
      />

      {/* Search and Division Filter */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-zinc-500" />
          <Input
            placeholder="Search across all service offerings and capabilities..."
            className="pl-9 bg-zinc-900/50 border-zinc-800 text-sm"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        <div className="w-full sm:w-64">
          <Select
            value={selectedDivisionSlug}
            onChange={(e) => setSelectedDivisionSlug(e.target.value)}
            className="bg-zinc-900/50 border-zinc-800 text-sm"
          >
            <option value="all">All 7 Divisions</option>
            {DIVISIONS.map((div) => (
              <option key={div.slug} value={div.slug}>
                {div.name}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {/* Services List by Division */}
      <div className="space-y-6">
        {filteredDivisions.length === 0 ? (
          <div className="text-center py-12 rounded-xl border border-zinc-800 bg-zinc-900/30 text-zinc-400">
            No services matching &ldquo;{searchTerm}&rdquo;
          </div>
        ) : (
          filteredDivisions.map((division) => (
            <Card key={division.id} className="border-zinc-800/80">
              <CardHeader className="pb-3 border-b border-zinc-800/60 bg-zinc-950/40">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="h-3 w-3 rounded-full"
                      style={{ backgroundColor: division.color }}
                    />
                    <div>
                      <CardTitle className="text-base font-semibold">
                        {division.name}
                      </CardTitle>
                      <CardDescription className="text-xs">
                        {division.description}
                      </CardDescription>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-zinc-800 text-zinc-300 border border-zinc-700">
                      {division.code}
                    </span>
                    <Link
                      href={`/divisions/${division.slug}`}
                      className="text-xs text-indigo-400 hover:text-indigo-300 inline-flex items-center gap-1 font-medium"
                    >
                      Division Hub <ArrowRight className="h-3 w-3" />
                    </Link>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-4 pt-4">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
                  {division.services.map((service) => (
                    <div
                      key={service.id}
                      className="p-3.5 rounded-lg border border-zinc-800 bg-zinc-950/60 flex flex-col justify-between hover:border-zinc-700 transition-colors"
                    >
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="text-xs font-semibold text-zinc-200">
                            {service.name}
                          </span>
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                        </div>
                        <p className="text-[11px] text-zinc-400 leading-relaxed">
                          {service.description}
                        </p>
                      </div>

                      <div className="mt-3 pt-2 border-t border-zinc-800/50 flex items-center justify-between text-[10px] text-zinc-500 font-mono">
                        <span>
                          {service.basePrice
                            ? `$${Number(service.basePrice).toLocaleString()}`
                            : `Status: ${service.status}`}
                        </span>
                        <span className="text-zinc-400">{division.code}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      {/* ADD SERVICE MODAL */}
      <Modal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        title="Add Service Offering"
        description="Publish a standardized service into the PostgreSQL services catalog."
        size="md"
      >
        <form onSubmit={handleCreateSubmit} className="space-y-4">
          {createError && (
            <div className="p-3 text-xs rounded-lg bg-red-500/10 border border-red-500/20 text-red-400">
              {createError}
            </div>
          )}
          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1">Business Division *</label>
            <Select
              required
              value={formData.division_id}
              onChange={(e) => setFormData({ ...formData, division_id: e.target.value })}
            >
              {dbDivisions.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1">Service Name *</label>
              <Input
                required
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="Enterprise LLM Integration"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1">Base Price (USD)</label>
              <Input
                type="number"
                min="0"
                value={formData.base_price}
                onChange={(e) => setFormData({ ...formData, base_price: e.target.value })}
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1">Description</label>
            <Textarea
              rows={2}
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Scope and deliverables summary..."
            />
          </div>
          <div className="flex justify-end gap-3 pt-4 border-t border-zinc-800">
            <Button type="button" variant="outline" onClick={() => setIsCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Saving..." : "Create Service"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
