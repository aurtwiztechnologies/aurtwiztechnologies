"use client";

import React, { useState, useTransition } from "react";
import { Modal } from "@/components/ui/modal";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { createFollowUp, type FollowUpRow } from "@/lib/actions/follow-ups";
import type { DivisionRow } from "@/lib/actions/divisions";
import type { LeadRow } from "@/lib/actions/leads";
import type { DealRow } from "@/lib/actions/deals";
import type { ClientRow } from "@/lib/actions/clients";
import type { ProfileRow } from "@/lib/actions/team";
import type { FollowUpChannel } from "@/types/database";

export interface FollowUpTargetPreset {
  targetType: "lead" | "deal" | "client";
  targetId: string;
  divisionId: string;
  clientId?: string;
  defaultTitle?: string;
  defaultScheduledAt?: string;
}

interface ScheduleFollowUpModalProps {
  isOpen: boolean;
  onClose: () => void;
  divisions: DivisionRow[];
  leads?: LeadRow[];
  deals?: DealRow[];
  clients?: ClientRow[];
  profiles?: ProfileRow[];
  presetTarget?: FollowUpTargetPreset | null;
  defaultScheduledAt?: string;
  onCreated?: (followUp: FollowUpRow) => void;
}

export function getDefaultFollowUpDateTime(): string {
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
  tomorrow.setMinutes(0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${tomorrow.getFullYear()}-${pad(tomorrow.getMonth() + 1)}-${pad(tomorrow.getDate())}T${pad(tomorrow.getHours())}:00`;
}

export function ScheduleFollowUpModal({
  isOpen,
  onClose,
  divisions,
  leads = [],
  deals = [],
  clients = [],
  profiles = [],
  presetTarget = null,
  defaultScheduledAt = "",
  onCreated,
}: ScheduleFollowUpModalProps) {
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState("");

  const initialTargetType =
    presetTarget?.targetType ||
    (leads.length > 0 ? "lead" : deals.length > 0 ? "deal" : "client");

  const [targetType, setTargetType] = useState<"lead" | "deal" | "client">(initialTargetType);
  const [targetId, setTargetId] = useState<string>(
    presetTarget?.targetId ||
      (initialTargetType === "lead"
        ? leads[0]?.id || ""
        : initialTargetType === "deal"
        ? deals[0]?.id || ""
        : clients[0]?.id || "")
  );
  const [divisionId, setDivisionId] = useState<string>(
    presetTarget?.divisionId || divisions[0]?.id || ""
  );
  const [title, setTitle] = useState<string>(presetTarget?.defaultTitle || "");
  const [channel, setChannel] = useState<FollowUpChannel>("call");
  const [scheduledAt, setScheduledAt] = useState<string | null>(null);
  const [assignedTo, setAssignedTo] = useState<string>("");
  const [notes, setNotes] = useState<string>("");

  // Sync preset values cleanly when opening for a specific Lead or Deal
  const effectiveTargetType = presetTarget ? presetTarget.targetType : targetType;
  const effectiveTargetId = presetTarget ? presetTarget.targetId : targetId;
  const effectiveDivisionId = presetTarget ? presetTarget.divisionId : divisionId;
  const effectiveScheduledAt =
    scheduledAt ?? presetTarget?.defaultScheduledAt ?? defaultScheduledAt;

  const handleTargetChange = (newType: "lead" | "deal" | "client", newId: string) => {
    setTargetType(newType);
    setTargetId(newId);
    if (newType === "lead") {
      const l = leads.find((item) => item.id === newId);
      if (l) setDivisionId(l.division_id);
    } else if (newType === "deal") {
      const d = deals.find((item) => item.id === newId);
      if (d) setDivisionId(d.division_id);
    } else {
      const c = clients.find((item) => item.id === newId);
      if (c) setDivisionId(c.primary_division_id);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    const finalTargetId = effectiveTargetId;
    if (!finalTargetId) {
      setError("Please select a Lead, Deal, or Client.");
      return;
    }

    const isoScheduledAt = effectiveScheduledAt
      ? new Date(effectiveScheduledAt).toISOString()
      : new Date(Date.now() + 86400000).toISOString();

    startTransition(async () => {
      const dealMatch =
        effectiveTargetType === "deal" ? deals.find((d) => d.id === finalTargetId) : undefined;

      const res = await createFollowUp({
        division_id: effectiveDivisionId,
        lead_id: effectiveTargetType === "lead" ? finalTargetId : undefined,
        deal_id: effectiveTargetType === "deal" ? finalTargetId : undefined,
        client_id:
          effectiveTargetType === "client"
            ? finalTargetId
            : presetTarget?.clientId || dealMatch?.client_id || undefined,
        assigned_to: assignedTo || undefined,
        title: title.trim() || presetTarget?.defaultTitle || "CRM Follow-Up",
        channel,
        scheduled_at: isoScheduledAt,
        notes: notes.trim() || undefined,
      });

      if (res.error) {
        setError(res.error);
      } else if (res.followUp) {
        onCreated?.(res.followUp);
        setTitle("");
        setNotes("");
        setScheduledAt(null);
        onClose();
      }
    });
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Schedule CRM Follow-Up"
      description={
        presetTarget?.defaultTitle
          ? `Reminder attached to: ${presetTarget.defaultTitle}`
          : "Plan a call, email, meeting, or demo reminder linked to a Lead, Deal, or Client."
      }
      size="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="p-3 text-xs rounded-lg bg-red-500/10 border border-red-500/20 text-red-400">
            {error}
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-zinc-400 mb-1">
            Follow-Up Subject / Action *
          </label>
          <Input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={presetTarget?.defaultTitle || "Discovery recap & pricing walk-through"}
          />
        </div>

        {!presetTarget && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1">Entity Type *</label>
              <Select
                value={targetType}
                onChange={(e) => {
                  const nextType = e.target.value as "lead" | "deal" | "client";
                  const nextId =
                    nextType === "lead"
                      ? leads[0]?.id || ""
                      : nextType === "deal"
                      ? deals[0]?.id || ""
                      : clients[0]?.id || "";
                  handleTargetChange(nextType, nextId);
                }}
              >
                <option value="lead">Prospective Lead ({leads.length})</option>
                <option value="deal">Sales Deal ({deals.length})</option>
                <option value="client">Corporate Client ({clients.length})</option>
              </Select>
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-400 mb-1">Target Record *</label>
              <Select
                value={targetId}
                onChange={(e) => handleTargetChange(targetType, e.target.value)}
                required
              >
                <option value="" disabled>
                  Select record...
                </option>
                {targetType === "lead" &&
                  leads.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.first_name} {l.last_name} {l.company_name ? `(${l.company_name})` : ""}
                    </option>
                  ))}
                {targetType === "deal" &&
                  deals.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.title}
                    </option>
                  ))}
                {targetType === "client" &&
                  clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.company_name} ({c.contact_person})
                    </option>
                  ))}
              </Select>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1">Channel *</label>
            <Select
              value={channel}
              onChange={(e) => setChannel(e.target.value as FollowUpChannel)}
            >
              <option value="call">Phone Call</option>
              <option value="email">Email Follow-Up</option>
              <option value="meeting">Video / In-Person Meeting</option>
              <option value="whatsapp">WhatsApp / Direct Chat</option>
              <option value="demo">Product / Scope Demo</option>
            </Select>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1">
              Scheduled Date & Time *
            </label>
            <Input
              type="datetime-local"
              required
              value={effectiveScheduledAt}
              onChange={(e) => setScheduledAt(e.target.value)}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1">Division *</label>
            <Select
              value={effectiveDivisionId}
              disabled={Boolean(presetTarget)}
              onChange={(e) => setDivisionId(e.target.value)}
              required
            >
              {divisions.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.short_name || d.name}
                </option>
              ))}
            </Select>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1">
              Assigned Owner
            </label>
            <Select value={assignedTo} onChange={(e) => setAssignedTo(e.target.value)}>
              <option value="">Myself (Current User)</option>
              {profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.full_name} ({p.role})
                </option>
              ))}
            </Select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-zinc-400 mb-1">Preparation Notes</label>
          <Textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Agenda items, key objections, or deliverables to review..."
          />
        </div>

        <div className="flex justify-end gap-3 pt-4 border-t border-zinc-800">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={isPending}>
            {isPending ? "Scheduling..." : "Schedule Follow-Up"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
