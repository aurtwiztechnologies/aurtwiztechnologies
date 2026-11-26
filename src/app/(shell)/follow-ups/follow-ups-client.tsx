"use client";

import React, { useState, useTransition } from "react";
import { PageHeader } from "@/components/common/page-header";
import { EmptyState } from "@/components/common/empty-state";
import { RoleGuard } from "@/components/common/role-guard";
import {
  ScheduleFollowUpModal,
  getDefaultFollowUpDateTime,
} from "@/components/follow-ups/schedule-follow-up-modal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Modal } from "@/components/ui/modal";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
import {
  CalendarClock,
  Plus,
  Search,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Phone,
  Mail,
  Users,
  MessageSquare,
  MonitorPlay,
  Trash2,
  Calendar,
  Database,
} from "lucide-react";
import {
  updateFollowUpStatus,
  rescheduleFollowUp,
  deleteFollowUp,
  type FollowUpRow,
} from "@/lib/actions/follow-ups";
import type { DivisionRow } from "@/lib/actions/divisions";
import type { LeadRow } from "@/lib/actions/leads";
import type { DealRow } from "@/lib/actions/deals";
import type { ClientRow } from "@/lib/actions/clients";
import type { ProfileRow } from "@/lib/actions/team";
import type { FollowUpChannel, FollowUpStatus } from "@/types/database";

interface FollowUpsClientProps {
  initialFollowUps: FollowUpRow[];
  tableMissing: boolean;
  leads: LeadRow[];
  deals: DealRow[];
  clients: ClientRow[];
  divisions: DivisionRow[];
  profiles: ProfileRow[];
}

export function FollowUpsClient({
  initialFollowUps,
  tableMissing,
  leads,
  deals,
  clients,
  divisions,
  profiles,
}: FollowUpsClientProps) {
  const [followUps, setFollowUps] = useState<FollowUpRow[]>(initialFollowUps);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedDivision, setSelectedDivision] = useState("all");
  const [selectedStatus, setSelectedStatus] = useState("all");
  const [selectedChannel, setSelectedChannel] = useState("all");
  const [isPending, startTransition] = useTransition();

  // Modals
  const [isScheduleOpen, setIsScheduleOpen] = useState(false);
  const [defaultScheduledAt, setDefaultScheduledAt] = useState("");
  const [completingItem, setCompletingItem] = useState<FollowUpRow | null>(null);
  const [outcomeText, setOutcomeText] = useState("");
  const [reschedulingItem, setReschedulingItem] = useState<FollowUpRow | null>(null);
  const [newScheduleDate, setNewScheduleDate] = useState("");
  const [actionError, setActionError] = useState("");

  // Capture current boundary timestamp once cleanly in lazy state initializer
  const [nowIso] = useState(() => new Date().toISOString());

  const openScheduleModal = () => {
    setDefaultScheduledAt(getDefaultFollowUpDateTime());
    setIsScheduleOpen(true);
  };

  const getTargetLabel = (fu: FollowUpRow) => {
    if (fu.lead_id) {
      const lead = leads.find((l) => l.id === fu.lead_id);
      return {
        kind: "Lead",
        name: lead ? `${lead.first_name} ${lead.last_name}` : "Lead Record",
        sub: lead?.company_name || lead?.email || "",
      };
    }
    if (fu.deal_id) {
      const deal = deals.find((d) => d.id === fu.deal_id);
      return {
        kind: "Deal",
        name: deal?.title || "Sales Deal",
        sub: deal ? `$${Number(deal.value || 0).toLocaleString()}` : "",
      };
    }
    const client = clients.find((c) => c.id === fu.client_id);
    return {
      kind: "Client",
      name: client?.company_name || "Corporate Client",
      sub: client?.contact_person || "",
    };
  };

  const getDivisionName = (divId: string) => {
    const div = divisions.find((d) => d.id === divId);
    return div ? div.short_name || div.name : "Division";
  };

  const getAssigneeName = (userId: string | null) => {
    if (!userId) return "Unassigned";
    const profile = profiles.find((p) => p.id === userId);
    return profile ? profile.full_name : "Staff Member";
  };

  const isOverdue = (fu: FollowUpRow) =>
    (fu.status === "pending" || fu.status === "rescheduled") && fu.scheduled_at < nowIso;

  const isDueToday = (fu: FollowUpRow) => {
    if (fu.status !== "pending" && fu.status !== "rescheduled") return false;
    return fu.scheduled_at.slice(0, 10) === nowIso.slice(0, 10);
  };

  const filtered = followUps.filter((fu) => {
    const target = getTargetLabel(fu);
    const matchesSearch =
      searchTerm === "" ||
      fu.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      target.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (fu.notes && fu.notes.toLowerCase().includes(searchTerm.toLowerCase()));
    const matchesDiv = selectedDivision === "all" || fu.division_id === selectedDivision;
    const matchesStatus = selectedStatus === "all" || fu.status === selectedStatus;
    const matchesChannel = selectedChannel === "all" || fu.channel === selectedChannel;
    return matchesSearch && matchesDiv && matchesStatus && matchesChannel;
  });

  const overdueCount = followUps.filter(isOverdue).length;
  const dueTodayCount = followUps.filter(isDueToday).length;
  const upcomingCount = followUps.filter(
    (fu) => (fu.status === "pending" || fu.status === "rescheduled") && fu.scheduled_at >= nowIso
  ).length;
  const completedCount = followUps.filter((fu) => fu.status === "completed").length;

  const getChannelBadge = (channel: FollowUpChannel) => {
    switch (channel) {
      case "call":
        return (
          <Badge variant="outline" className="gap-1 border-blue-500/40 text-blue-400 bg-blue-500/10">
            <Phone className="h-3 w-3" /> Call
          </Badge>
        );
      case "email":
        return (
          <Badge variant="outline" className="gap-1 border-indigo-500/40 text-indigo-400 bg-indigo-500/10">
            <Mail className="h-3 w-3" /> Email
          </Badge>
        );
      case "meeting":
        return (
          <Badge variant="outline" className="gap-1 border-purple-500/40 text-purple-400 bg-purple-500/10">
            <Users className="h-3 w-3" /> Meeting
          </Badge>
        );
      case "whatsapp":
        return (
          <Badge variant="outline" className="gap-1 border-emerald-500/40 text-emerald-400 bg-emerald-500/10">
            <MessageSquare className="h-3 w-3" /> WhatsApp
          </Badge>
        );
      case "demo":
        return (
          <Badge variant="outline" className="gap-1 border-amber-500/40 text-amber-400 bg-amber-500/10">
            <MonitorPlay className="h-3 w-3" /> Demo
          </Badge>
        );
    }
  };

  const getStatusBadge = (status: FollowUpStatus, overdue: boolean) => {
    if (overdue) {
      return (
        <Badge variant="outline" className="border-red-500/40 text-red-400 bg-red-500/10">
          Overdue
        </Badge>
      );
    }
    switch (status) {
      case "pending":
        return (
          <Badge variant="outline" className="border-amber-500/40 text-amber-400 bg-amber-500/10">
            Pending
          </Badge>
        );
      case "rescheduled":
        return (
          <Badge variant="outline" className="border-blue-500/40 text-blue-400 bg-blue-500/10">
            Rescheduled
          </Badge>
        );
      case "completed":
        return (
          <Badge variant="outline" className="border-emerald-500/40 text-emerald-400 bg-emerald-500/10">
            Completed
          </Badge>
        );
      case "cancelled":
        return (
          <Badge variant="outline" className="border-zinc-700 text-zinc-500 bg-zinc-800/40">
            Cancelled
          </Badge>
        );
    }
  };

  const handleCompleteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!completingItem) return;
    setActionError("");
    startTransition(async () => {
      const res = await updateFollowUpStatus({
        id: completingItem.id,
        status: "completed",
        outcome: outcomeText.trim() || undefined,
      });
      if (res.error) {
        setActionError(res.error);
      } else {
        setFollowUps((prev) =>
          prev.map((fu) =>
            fu.id === completingItem.id
              ? { ...fu, status: "completed", outcome: outcomeText.trim() || null }
              : fu
          )
        );
        setCompletingItem(null);
        setOutcomeText("");
      }
    });
  };

  const handleRescheduleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reschedulingItem || !newScheduleDate) return;
    setActionError("");
    const isoDate = new Date(newScheduleDate).toISOString();
    startTransition(async () => {
      const res = await rescheduleFollowUp({
        id: reschedulingItem.id,
        scheduled_at: isoDate,
      });
      if (res.error) {
        setActionError(res.error);
      } else {
        setFollowUps((prev) =>
          prev.map((fu) =>
            fu.id === reschedulingItem.id
              ? { ...fu, status: "rescheduled", scheduled_at: isoDate }
              : fu
          )
        );
        setReschedulingItem(null);
      }
    });
  };

  const handleDelete = (id: string) => {
    if (!confirm("Delete this scheduled follow-up?")) return;
    startTransition(async () => {
      const res = await deleteFollowUp(id);
      if (res.success) {
        setFollowUps((prev) => prev.filter((fu) => fu.id !== id));
      }
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Follow-Up Management"
        description="Coordinate scheduled sales calls, demo follow-ups, and client check-ins across all 7 divisions."
        breadcrumbs={[{ label: "Business" }, { label: "Follow-Ups", current: true }]}
        badge={<Badge variant="outline">CRM Cadence</Badge>}
        actions={
          <RoleGuard
            allowedRoles={["super_admin", "division_head", "project_manager", "sales_executive"]}
          >
            <Button
              onClick={openScheduleModal}
              disabled={tableMissing}
              className="gap-2"
            >
              <Plus className="h-4 w-4" />
              Schedule Follow-Up
            </Button>
          </RoleGuard>
        }
      />

      {tableMissing && (
        <div className="p-4 rounded-xl border border-amber-500/30 bg-amber-500/10 text-xs text-amber-200 flex items-start gap-3">
          <Database className="h-5 w-5 text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div className="font-semibold text-amber-300">
              Database Migration Required for Follow-Ups
            </div>
            <p className="text-amber-200/80 leading-relaxed">
              The application UI and server actions are ready, but{" "}
              <code className="px-1 py-0.5 rounded bg-zinc-900 font-mono text-amber-300">
                public.follow_ups
              </code>{" "}
              has not been executed on the remote Supabase project yet. Run{" "}
              <code className="px-1 py-0.5 rounded bg-zinc-900 font-mono text-amber-300">
                supabase/migrations/20261126144500_add_follow_ups.sql
              </code>{" "}
              in your Supabase SQL Editor and reload this page.
            </p>
          </div>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl border border-zinc-800 bg-zinc-900/40">
          <div className="flex items-center justify-between text-zinc-400 mb-2">
            <span className="text-xs uppercase tracking-wider font-medium">Overdue Reminders</span>
            <AlertTriangle className="h-4 w-4 text-red-400" />
          </div>
          <div className="text-2xl font-bold text-red-400">{overdueCount}</div>
          <p className="text-xs text-zinc-500 mt-1">Requiring immediate outreach</p>
        </div>

        <div className="p-4 rounded-xl border border-zinc-800 bg-zinc-900/40">
          <div className="flex items-center justify-between text-zinc-400 mb-2">
            <span className="text-xs uppercase tracking-wider font-medium">Due Today</span>
            <Clock className="h-4 w-4 text-amber-400" />
          </div>
          <div className="text-2xl font-bold text-amber-400">{dueTodayCount}</div>
          <p className="text-xs text-zinc-500 mt-1">Scheduled for today</p>
        </div>

        <div className="p-4 rounded-xl border border-zinc-800 bg-zinc-900/40">
          <div className="flex items-center justify-between text-zinc-400 mb-2">
            <span className="text-xs uppercase tracking-wider font-medium">Upcoming Queue</span>
            <CalendarClock className="h-4 w-4 text-blue-400" />
          </div>
          <div className="text-2xl font-bold text-blue-400">{upcomingCount}</div>
          <p className="text-xs text-zinc-500 mt-1">Active scheduled touchpoints</p>
        </div>

        <div className="p-4 rounded-xl border border-zinc-800 bg-zinc-900/40">
          <div className="flex items-center justify-between text-zinc-400 mb-2">
            <span className="text-xs uppercase tracking-wider font-medium">Completed Calls</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-bold text-emerald-400">{completedCount}</div>
          <p className="text-xs text-zinc-500 mt-1">Logged client outcomes</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-zinc-500" />
          <Input
            placeholder="Search follow-up title, target lead/deal, or notes..."
            className="pl-9 bg-zinc-900/50 border-zinc-800 text-sm"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        <div className="w-full sm:w-48">
          <Select
            value={selectedDivision}
            onChange={(e) => setSelectedDivision(e.target.value)}
            className="bg-zinc-900/50 border-zinc-800 text-sm"
          >
            <option value="all">All Divisions (7)</option>
            {divisions.map((div) => (
              <option key={div.id} value={div.id}>
                {div.short_name || div.name}
              </option>
            ))}
          </Select>
        </div>

        <div className="w-full sm:w-40">
          <Select
            value={selectedChannel}
            onChange={(e) => setSelectedChannel(e.target.value)}
            className="bg-zinc-900/50 border-zinc-800 text-sm"
          >
            <option value="all">All Channels</option>
            <option value="call">Phone Call</option>
            <option value="email">Email</option>
            <option value="meeting">Meeting</option>
            <option value="whatsapp">WhatsApp</option>
            <option value="demo">Demo</option>
          </Select>
        </div>

        <div className="w-full sm:w-40">
          <Select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="bg-zinc-900/50 border-zinc-800 text-sm"
          >
            <option value="all">All Statuses</option>
            <option value="pending">Pending</option>
            <option value="rescheduled">Rescheduled</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
          </Select>
        </div>
      </div>

      {/* Follow-Ups Queue */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={CalendarClock}
          title={
            followUps.length === 0
              ? "No Follow-Ups Scheduled"
              : "No Matching Follow-Ups Found"
          }
          description={
            followUps.length === 0
              ? "Schedule calls, meetings, or proposal check-ins directly linked to leads, deals, or clients."
              : "Adjust your search or status filter."
          }
          action={
            followUps.length === 0 && !tableMissing
              ? {
                  label: "Schedule First Follow-Up",
                  onClick: openScheduleModal,
                }
              : undefined
          }
        />
      ) : (
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/30 overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Subject & Notes</TableHead>
                <TableHead>Target CRM Entity</TableHead>
                <TableHead>Channel</TableHead>
                <TableHead>Scheduled Time</TableHead>
                <TableHead>Owner</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((fu) => {
                const target = getTargetLabel(fu);
                const overdue = isOverdue(fu);
                return (
                  <TableRow key={fu.id}>
                    <TableCell>
                      <div className="font-medium text-zinc-100 text-sm">{fu.title}</div>
                      {fu.outcome ? (
                        <div className="text-xs text-emerald-400/90 mt-0.5">
                          Outcome: {fu.outcome}
                        </div>
                      ) : fu.notes ? (
                        <div className="text-xs text-zinc-500 line-clamp-1 mt-0.5">
                          {fu.notes}
                        </div>
                      ) : null}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1.5">
                        <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                          {target.kind}
                        </Badge>
                        <span className="text-xs font-medium text-zinc-200">{target.name}</span>
                      </div>
                      <div className="text-[11px] text-zinc-500 mt-0.5">
                        {getDivisionName(fu.division_id)}
                        {target.sub ? ` • ${target.sub}` : ""}
                      </div>
                    </TableCell>
                    <TableCell>{getChannelBadge(fu.channel)}</TableCell>
                    <TableCell>
                      <div
                        className={`text-xs flex items-center gap-1.5 font-mono ${
                          overdue ? "text-red-400 font-semibold" : "text-zinc-300"
                        }`}
                      >
                        <Calendar className="h-3.5 w-3.5 shrink-0" />
                        {new Date(fu.scheduled_at).toLocaleString()}
                      </div>
                    </TableCell>
                    <TableCell>
                      <span className="text-xs text-zinc-300">
                        {getAssigneeName(fu.assigned_to)}
                      </span>
                    </TableCell>
                    <TableCell>{getStatusBadge(fu.status, overdue)}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {fu.status !== "completed" && fu.status !== "cancelled" && (
                          <>
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={isPending}
                              onClick={() => {
                                setActionError("");
                                setOutcomeText("");
                                setCompletingItem(fu);
                              }}
                              className="h-7 px-2 text-xs text-emerald-400 hover:text-emerald-300"
                            >
                              Complete
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              disabled={isPending}
                              onClick={() => {
                                setActionError("");
                                setNewScheduleDate(fu.scheduled_at.slice(0, 16));
                                setReschedulingItem(fu);
                              }}
                              className="h-7 px-2 text-xs text-zinc-300"
                            >
                              Reschedule
                            </Button>
                          </>
                        )}
                        <RoleGuard allowedRoles={["super_admin", "division_head", "sales_executive"]}>
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={isPending}
                            onClick={() => handleDelete(fu.id)}
                            className="h-7 w-7 p-0 text-zinc-500 hover:text-red-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </RoleGuard>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {/* SCHEDULE FOLLOW-UP MODAL */}
      <ScheduleFollowUpModal
        isOpen={isScheduleOpen}
        onClose={() => setIsScheduleOpen(false)}
        divisions={divisions}
        leads={leads}
        deals={deals}
        clients={clients}
        profiles={profiles}
        defaultScheduledAt={defaultScheduledAt}
        onCreated={(fu) => setFollowUps((prev) => [fu, ...prev])}
      />

      {/* COMPLETE FOLLOW-UP MODAL */}
      <Modal
        isOpen={!!completingItem}
        onClose={() => setCompletingItem(null)}
        title="Log Follow-Up Completion"
        description={completingItem?.title}
        size="md"
      >
        <form onSubmit={handleCompleteSubmit} className="space-y-4">
          {actionError && (
            <div className="p-3 text-xs rounded-lg bg-red-500/10 border border-red-500/20 text-red-400">
              {actionError}
            </div>
          )}
          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1">
              Call / Meeting Outcome Summary
            </label>
            <Textarea
              rows={3}
              value={outcomeText}
              onChange={(e) => setOutcomeText(e.target.value)}
              placeholder="Client confirmed scope; requested revised timeline for Friday..."
            />
          </div>
          <div className="flex justify-end gap-3 pt-4 border-t border-zinc-800">
            <Button type="button" variant="outline" onClick={() => setCompletingItem(null)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Saving..." : "Mark Completed"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* RESCHEDULE MODAL */}
      <Modal
        isOpen={!!reschedulingItem}
        onClose={() => setReschedulingItem(null)}
        title="Reschedule Follow-Up"
        description={reschedulingItem?.title}
        size="sm"
      >
        <form onSubmit={handleRescheduleSubmit} className="space-y-4">
          {actionError && (
            <div className="p-3 text-xs rounded-lg bg-red-500/10 border border-red-500/20 text-red-400">
              {actionError}
            </div>
          )}
          <div>
            <label className="block text-xs font-medium text-zinc-400 mb-1">
              New Scheduled Date & Time *
            </label>
            <Input
              type="datetime-local"
              required
              value={newScheduleDate}
              onChange={(e) => setNewScheduleDate(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-3 pt-4 border-t border-zinc-800">
            <Button type="button" variant="outline" onClick={() => setReschedulingItem(null)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Updating..." : "Save New Time"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
