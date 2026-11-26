import React from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/common/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import {
  CheckSquare,
  Building2,
  Receipt,
  Calendar,
  ArrowLeft,
  ArrowUpRight,
  Film,
} from "lucide-react";
import { getProjectById } from "@/lib/actions/projects";
import { getClientById } from "@/lib/actions/clients";
import { getDbDivisions } from "@/lib/actions/divisions";
import { getTasks } from "@/lib/actions/tasks";
import { getInvoices } from "@/lib/actions/finance";
import { getProfiles } from "@/lib/actions/team";
import { getMediaProjects } from "@/lib/actions/division-ops";

export default async function ProjectDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const project = await getProjectById(id);

  if (!project) {
    notFound();
  }

  const [divisions, client, tasks, clientInvoices, profiles, divisionMedia] = await Promise.all([
    getDbDivisions(),
    getClientById(project.client_id),
    getTasks({ projectId: id }),
    getInvoices({ clientId: project.client_id }),
    getProfiles(),
    getMediaProjects(project.division_id),
  ]);

  const division = divisions.find((d) => d.id === project.division_id);
  const projectManager = profiles.find((p) => p.id === project.project_manager_id);
  const projectInvoices = clientInvoices.filter((inv) => inv.project_id === id);
  const linkedMedia = divisionMedia.filter((m) => m.project_id === id);

  const completedTasks = tasks.filter((t) => t.status === "done").length;
  const totalEstimatedHours = tasks.reduce((sum, t) => sum + (t.estimated_hours || 0), 0);
  const totalActualHours = tasks.reduce((sum, t) => sum + (t.actual_hours || 0), 0);
  const totalInvoiced = projectInvoices.reduce((sum, i) => sum + (i.total_amount || 0), 0);

  const getAssigneeName = (userId: string | null) => {
    if (!userId) return "Unassigned";
    return profiles.find((p) => p.id === userId)?.full_name || "Assigned Staff";
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${project.code} — ${project.title}`}
        description={project.description || "Project delivery workspace, sprint tasks, and billing overview."}
        breadcrumbs={[
          { label: "Operations" },
          { label: "Projects", href: "/projects" },
          { label: project.code, current: true },
        ]}
        badge={
          <Badge variant="outline" className="uppercase">
            {project.status.replace("_", " ")}
          </Badge>
        }
        actions={
          <div className="flex items-center gap-2">
            <Link href="/projects">
              <Button variant="outline" size="sm" className="gap-1.5 text-xs">
                <ArrowLeft className="h-3.5 w-3.5" />
                All Projects
              </Button>
            </Link>
            <Link href="/tasks">
              <Button size="sm" className="gap-1.5 text-xs">
                <CheckSquare className="h-3.5 w-3.5" />
                Tasks Board
              </Button>
            </Link>
          </div>
        }
      />

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl border border-zinc-800 bg-zinc-900/40">
          <div className="text-xs uppercase tracking-wider text-zinc-400">Allocated Budget</div>
          <div className="text-2xl font-bold text-zinc-100 mt-1">
            {project.budget ? `$${project.budget.toLocaleString("en-US")}` : "Not Set"}
          </div>
          <p className="text-xs text-zinc-500 mt-1">
            Billed against project: ${totalInvoiced.toLocaleString("en-US")}
          </p>
        </div>
        <div className="p-4 rounded-xl border border-zinc-800 bg-zinc-900/40">
          <div className="text-xs uppercase tracking-wider text-zinc-400">Sprint Progress</div>
          <div className="text-2xl font-bold text-emerald-400 mt-1">
            {completedTasks} / {tasks.length}
          </div>
          <p className="text-xs text-zinc-500 mt-1">Completed tasks in scope</p>
        </div>
        <div className="p-4 rounded-xl border border-zinc-800 bg-zinc-900/40">
          <div className="text-xs uppercase tracking-wider text-zinc-400">Hours Logged</div>
          <div className="text-2xl font-bold text-blue-400 mt-1">{totalActualHours}h</div>
          <p className="text-xs text-zinc-500 mt-1">Estimated budget: {totalEstimatedHours}h</p>
        </div>
        <div className="p-4 rounded-xl border border-zinc-800 bg-zinc-900/40">
          <div className="text-xs uppercase tracking-wider text-zinc-400">Division & Lead</div>
          <div className="text-base font-bold text-zinc-100 mt-1 truncate">
            {division?.short_name || "Division"}
          </div>
          <p className="text-xs text-zinc-500 mt-1">
            PM: {projectManager?.full_name || "Unassigned"}
          </p>
        </div>
      </div>

      {/* Metadata & Sprint Tasks */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Building2 className="h-4 w-4 text-blue-400" />
              Engagement Metadata
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <div>
              <div className="text-zinc-500">Client Account</div>
              {client ? (
                <Link
                  href={`/clients/${client.id}`}
                  className="text-sm font-medium text-blue-400 hover:underline inline-flex items-center gap-1 mt-0.5"
                >
                  {client.company_name} <ArrowUpRight className="h-3 w-3" />
                </Link>
              ) : (
                <div className="text-zinc-300">Unknown Client</div>
              )}
            </div>
            <div className="flex items-center gap-2 text-zinc-300">
              <Calendar className="h-3.5 w-3.5 text-zinc-500" />
              <span>Start Date: {project.start_date}</span>
            </div>
            <div className="flex items-center gap-2 text-zinc-300">
              <Calendar className="h-3.5 w-3.5 text-zinc-500" />
              <span>Target Delivery: {project.target_completion_date || "Flexible"}</span>
            </div>
            {project.description && (
              <div className="pt-2 border-t border-zinc-800 text-zinc-400 leading-relaxed">
                {project.description}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base flex items-center gap-2">
                <CheckSquare className="h-4 w-4 text-emerald-400" />
                Sprint Tasks ({tasks.length})
              </CardTitle>
              <CardDescription className="text-xs">
                Work items scoped directly to {project.code}.
              </CardDescription>
            </div>
            <Link href="/tasks" className="text-xs text-blue-400 hover:underline flex items-center gap-1">
              Open Tasks <ArrowUpRight className="h-3 w-3" />
            </Link>
          </CardHeader>
          <CardContent>
            {tasks.length === 0 ? (
              <p className="text-xs text-zinc-500 py-4">No tasks assigned to this project yet.</p>
            ) : (
              <div className="space-y-2">
                {tasks.map((task) => (
                  <div
                    key={task.id}
                    className="p-3 rounded-lg border border-zinc-800/80 bg-zinc-950/50 flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="text-sm font-medium text-zinc-100">{task.title}</div>
                      <div className="text-[11px] text-zinc-500 mt-0.5">
                        Assignee: {getAssigneeName(task.assigned_to)}
                        {task.due_date ? ` · Due ${task.due_date}` : ""}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Badge variant="outline" className="text-[10px] uppercase">
                        {task.priority}
                      </Badge>
                      <Badge variant="secondary" className="text-[10px] uppercase">
                        {task.status.replace("_", " ")}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Invoices & Media Production Deliverables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Receipt className="h-4 w-4 text-purple-400" />
              Project Invoices ({projectInvoices.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {projectInvoices.length === 0 ? (
              <p className="text-xs text-zinc-500">No invoices specifically tagged to this project.</p>
            ) : (
              projectInvoices.map((inv) => (
                <div
                  key={inv.id}
                  className="p-2.5 rounded-lg border border-zinc-800/80 bg-zinc-950/50 flex items-center justify-between"
                >
                  <div>
                    <div className="text-xs font-mono text-zinc-100">{inv.invoice_number}</div>
                    <div className="text-[11px] text-zinc-500">Issued {inv.issue_date}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-zinc-100">
                      ${inv.total_amount.toLocaleString()}
                    </span>
                    <Badge variant="outline" className="text-[10px] uppercase">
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
              <Film className="h-4 w-4 text-pink-400" />
              Studio / Media Deliverables ({linkedMedia.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {linkedMedia.length === 0 ? (
              <p className="text-xs text-zinc-500">
                No vertical media production tracks linked to this project.
              </p>
            ) : (
              linkedMedia.map((media) => (
                <div
                  key={media.id}
                  className="p-2.5 rounded-lg border border-zinc-800/80 bg-zinc-950/50 flex items-center justify-between"
                >
                  <div>
                    <div className="text-xs font-medium text-zinc-100">{media.deliverable_format}</div>
                    <div className="text-[11px] text-zinc-500">
                      Shoot: {media.shoot_date || "Scheduled TBD"}
                    </div>
                  </div>
                  <Badge variant="outline" className="text-[10px] uppercase">
                    {media.production_stage}
                  </Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
