import type { LeadStatus, LeadType } from "../../config/constants.js";

/** One answer from a multi-step form, in the order the visitor saw it. */
export interface LeadDetail {
  label: string;
  value: string;
}

/** An email sent to the lead from the admin panel. */
export interface LeadReply {
  id: string;
  subject: string;
  message: string;
  templateId: string;
  sentAt: string;
  sentBy: string;
  /** "sent" = accepted by the email provider; "outbox" = saved locally (development, no provider). */
  mode: "sent" | "outbox";
}

/** A website form submission. */
export interface Lead {
  id: string;
  type: LeadType;
  name: string;
  email: string;
  phone: string;
  company: string;
  /** "Where are you today?" on the HIPAA review form. */
  stage: string;
  subject: string;
  service: string;
  message: string;
  budget: string;
  details: LeadDetail[];
  source: string;
  status: LeadStatus;
  notes: string;
  assignee: string;
  replies: LeadReply[];
  createdAt: string;
  updatedAt: string;
}

export type NewLead = Omit<Lead, "id" | "status" | "notes" | "assignee" | "replies" | "createdAt" | "updatedAt"> & {
  ipAddress: string | null;
  userAgent: string;
};
