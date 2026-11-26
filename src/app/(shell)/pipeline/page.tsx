import React from "react";
import { getDeals } from "@/lib/actions/deals";
import { getClients } from "@/lib/actions/clients";
import { getDbDivisions } from "@/lib/actions/divisions";
import { getFollowUps } from "@/lib/actions/follow-ups";
import { getProfiles } from "@/lib/actions/team";
import { PipelineClient } from "./pipeline-client";

export const metadata = {
  title: "Sales Pipeline | Aurtwiz Business OS",
  description: "Visual Kanban deal progression, revenue forecasting, and close rates across divisions.",
};

export default async function PipelinePage() {
  const [deals, clients, divisions, followUps, profiles] = await Promise.all([
    getDeals(),
    getClients({ status: "all" }),
    getDbDivisions(),
    getFollowUps(),
    getProfiles(),
  ]);

  return (
    <PipelineClient
      initialDeals={deals}
      clients={clients}
      divisions={divisions}
      initialFollowUps={followUps}
      profiles={profiles}
    />
  );
}
