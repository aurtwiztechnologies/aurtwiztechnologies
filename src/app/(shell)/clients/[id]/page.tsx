import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/common/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import {
  Building2,
  Mail,
  Phone,
  Globe,
  FolderKanban,
  Receipt,
  CalendarClock,
  Briefcase,
  ArrowLeft,
  ArrowUpRight,
} from "lucide-react";
import { getClientById } from "@/lib/actions/clients";
import { getDbDivisions } from "@/lib/actions/divisions";
import { getProjects } from "@/lib/actions/projects";
import { getDeals } from "@/lib/actions/deals";
import { getInvoices } from "@/lib/actions/finance";
import { getFollowUps } from "@/lib/actions/follow-ups";

export default async function ClientDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const client = await getClientById(id);

  if (!client) {
    notFound();
  }

  const [divisions, allProjects, allDeals, invoices, followUps] = await Promise.all([
    getDbDivisions(),
    getProjects(),
    getDeals(),
    getInvoices({ clientId: id }),
    getFollowUps({ clientId: id }),
  ]);

  const projects = allProjects.filter((p) => p.client_id === id);
  const deals = allDeals.filter((d) => d.client_id === id);
  const primaryDivision = divisions.find((d) => d.id === client.primary_division_id);

  const openDealsValue = deals
    .filter((d) => d.stage !== "won" && d.stage !== "lost")
    .reduce((sum, d) => sum + (d.value || 0), 0);
  const totalBilled = invoices.reduce((sum, inv) => sum + (inv.total_amount || 0), 0);
  const totalPaid = invoices
    .filter((inv) => inv.status === "paid")
    .reduce((sum, inv) => sum + (inv.total_amount || 0), 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title={client.company_name}
        description={`Corporate Account Overview · ${client.industry || "Enterprise Partner"}`}
        breadcrumbs={[
          { label: "CRM" },
          { label: "Clients", href: "/clients" },
          { label: client.company_name, current: true },
        ]}
        badge={
          <Badge variant={client.status === "active" ? "success" : "secondary"}>
            {client.status.toUpperCase()}
          </Badge>
        }
        actions={
          <div className="flex items-center gap-2">
            <Link href="/clients">
              <Button variant="outline" size="sm" className="gap-1.5 text-xs">
                <ArrowLeft className="h-3.5 w-3.5" />
                All Clients
              </Button>
            </Link>
            <Link href="/follow-ups">
              <Button size="sm" className="gap-1.5 text-xs">
                <CalendarClock className="h-3.5 w-3.5" />
                Follow-Ups
              </Button>
            </Link>
          </div>
        }
      />

      {/* Account KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl border border-zinc-800 bg-zinc-900/40">
          <div className="text-xs uppercase tracking-wider text-zinc-400">Lifetime Revenue</div>
          <div className="text-2xl font-bold text-emerald-400 mt-1">
            ${(client.total_revenue || totalPaid).toLocaleString("en-US")}
          </div>
          <p className="text-xs text-zinc-500 mt-1">Total billed: ${totalBilled.toLocaleString("en-US")}</p>
        </div>
        <div className="p-4 rounded-xl border border-zinc-800 bg-zinc-900/40">
          <div className="text-xs uppercase tracking-wider text-zinc-400">Active Projects</div>
          <div className="text-2xl font-bold text-zinc-100 mt-1">{projects.length}</div>
          <p className="text-xs text-zinc-500 mt-1">
            {projects.filter((p) => p.status === "in_progress").length} currently in sprint
          </p>
        </div>
        <div className="p-4 rounded-xl border border-zinc-800 bg-zinc-900/40">
          <div className="text-xs uppercase tracking-wider text-zinc-400">Open Pipeline</div>
          <div className="text-2xl font-bold text-blue-400 mt-1">
            ${openDealsValue.toLocaleString("en-US")}
          </div>
          <p className="text-xs text-zinc-500 mt-1">{deals.length} total deals tracked</p>
        </div>
        <div className="p-4 rounded-xl border border-zinc-800 bg-zinc-900/40">
          <div className="text-xs uppercase tracking-wider text-zinc-400">Primary Division</div>
          <div className="text-lg font-bold text-zinc-100 mt-1 truncate">
            {primaryDivision ? primaryDivision.short_name : "Aurtwiz Global"}
          </div>
          <p className="text-xs text-zinc-500 mt-1">
            {followUps.filter((f) => f.status === "pending").length} open follow-ups
          </p>
        </div>
      </div>

      {/* Contact Metadata & Linked Projects */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Building2 className="h-4 w-4 text-blue-400" />
              Account Contact Profile
            </CardTitle>
            <CardDescription className="text-xs">
              Primary stakeholder and communication channels.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div>
              <div className="text-xs text-zinc-500">Primary Contact</div>
              <div className="font-medium text-zinc-100">{client.contact_person}</div>
            </div>
            <div className="flex items-center gap-2 text-xs text-zinc-300">
              <Mail className="h-3.5 w-3.5 text-zinc-500" />
              <span>{client.email}</span>
            </div>
            {client.phone && (
              <div className="flex items-center gap-2 text-xs text-zinc-300">
                <Phone className="h-3.5 w-3.5 text-zinc-500" />
                <span>{client.phone}</span>
              </div>
            )}
            {client.website && (
              <div className="flex items-center gap-2 text-xs text-blue-400">
                <Globe className="h-3.5 w-3.5" />
                <a
                  href={client.website.startsWith("http") ? client.website : `https://${client.website}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:underline"
                >
                  {client.website}
                </a>
              </div>
            )}
            <div className="pt-2 border-t border-zinc-800 text-xs text-zinc-500">
              Client Since: {new Date(client.created_at).toLocaleDateString()}
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                <FolderKanban className="h-4 w-4 text-emerald-400" />
                Client Projects ({projects.length})
              </CardTitle>
              <CardDescription className="text-xs">
                Active and completed engagements linked to {client.company_name}.
              </CardDescription>
            </div>
            <Link href="/projects" className="text-xs text-blue-400 hover:underline flex items-center gap-1">
              Projects Hub <ArrowUpRight className="h-3 w-3" />
            </Link>
          </CardHeader>
          <CardContent>
            {projects.length === 0 ? (
              <p className="text-xs text-zinc-500 py-4">No projects linked to this client yet.</p>
            ) : (
              <div className="space-y-2.5">
                {projects.map((proj) => (
                  <Link
                    key={proj.id}
                    href={`/projects/${proj.id}`}
                    className="flex items-center justify-between p-3 rounded-lg border border-zinc-800/80 bg-zinc-950/50 hover:border-zinc-700 transition-colors"
                  >
                    <div>
                      <div className="text-xs font-mono text-blue-400">{proj.code}</div>
                      <div className="text-sm font-medium text-zinc-100">{proj.title}</div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-xs text-zinc-400">
                        {proj.budget ? `$${proj.budget.toLocaleString()}` : "—"}
                      </span>
                      <Badge variant="outline" className="text-[11px] uppercase">
                        {proj.status.replace("_", " ")}
                      </Badge>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Invoices, Deals & Follow-Ups */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Briefcase className="h-4 w-4 text-amber-400" />
              Deals & Pipeline ({deals.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {deals.length === 0 ? (
              <p className="text-xs text-zinc-500">No deals logged.</p>
            ) : (
              deals.map((deal) => (
                <div
                  key={deal.id}
                  className="p-2.5 rounded-lg border border-zinc-800/80 bg-zinc-950/50 flex items-center justify-between"
                >
                  <div>
                    <div className="text-xs font-medium text-zinc-100">{deal.title}</div>
                    <div className="text-[11px] text-zinc-500 uppercase">{deal.stage}</div>
                  </div>
                  <div className="text-xs font-semibold text-emerald-400">
                    ${deal.value.toLocaleString()}
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Receipt className="h-4 w-4 text-purple-400" />
              Invoices ({invoices.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {invoices.length === 0 ? (
              <p className="text-xs text-zinc-500">No invoices issued yet.</p>
            ) : (
              invoices.map((inv) => (
                <div
                  key={inv.id}
                  className="p-2.5 rounded-lg border border-zinc-800/80 bg-zinc-950/50 flex items-center justify-between"
                >
                  <div>
                    <div className="text-xs font-mono text-zinc-100">{inv.invoice_number}</div>
                    <div className="text-[11px] text-zinc-500">Due {inv.due_date}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs font-semibold text-zinc-100">
                      ${inv.total_amount.toLocaleString()}
                    </div>
                    <Badge variant="outline" className="text-[10px] uppercase mt-0.5">
                      {inv.status}
                    </Badge>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-cyan-400" />
              Scheduled Follow-Ups ({followUps.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {followUps.length === 0 ? (
              <p className="text-xs text-zinc-500">No follow-ups scheduled.</p>
            ) : (
              followUps.map((fu) => (
                <div
                  key={fu.id}
                  className="p-2.5 rounded-lg border border-zinc-800/80 bg-zinc-950/50"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-zinc-100">{fu.title}</span>
                    <Badge variant="outline" className="text-[10px] uppercase">
                      {fu.status}
                    </Badge>
                  </div>
                  <div className="text-[11px] text-zinc-500 mt-0.5">
                    {fu.channel.toUpperCase()} · {new Date(fu.scheduled_at).toLocaleString()}
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
