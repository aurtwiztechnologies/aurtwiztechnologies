import React from "react";
import { getFollowUpsWithStatus } from "@/lib/actions/follow-ups";
import { getLeads } from "@/lib/actions/leads";
import { getDeals } from "@/lib/actions/deals";
import { getClients } from "@/lib/actions/clients";
import { getDbDivisions } from "@/lib/actions/divisions";
import { getProfiles } from "@/lib/actions/team";
import { FollowUpsClient } from "./follow-ups-client";

export const metadata = {
  title: "Follow-Ups | Aurtwiz Business OS",
  description:
    "Schedule, track, and complete CRM follow-up calls, meetings, and client outreach reminders.",
};

export default async function FollowUpsPage() {
  const [followUpsRes, leads, deals, clients, divisions, profiles] = await Promise.all([
    getFollowUpsWithStatus(),
    getLeads(),
    getDeals(),
    getClients({ status: "all" }),
    getDbDivisions(),
    getProfiles(),
  ]);

  return (
    <FollowUpsClient
      initialFollowUps={followUpsRes.items}
      tableMissing={followUpsRes.tableMissing}
      leads={leads}
      deals={deals}
      clients={clients}
      divisions={divisions}
      profiles={profiles}
    />
  );
}
