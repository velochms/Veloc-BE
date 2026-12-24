/*
 * Turns a raw website form submission into a lead.
 * Each website form posts its own field names; they are mapped here so the website's
 * server can forward its request body unchanged. Ported from the admin panel's intake.
 */
import { LEAD_FORMS, LEAD_TYPES, type LeadType } from "../../config/constants.js";
import { Errors, type FieldErrors } from "../../shared/errors/app-error.js";
import type { LeadDetail, NewLead } from "./leads.types.js";

const FORM_ALIASES: Record<string, LeadType> = {
  contact: "contact",
  "contact-form": "contact",
  "dedicated-developer": "dedicated-developer",
  "dedicated-developers": "dedicated-developer",
  "hipaa-review": "hipaa-review",
  "hippa-review": "hipaa-review", // the website route is spelled /api/hippa-review
  hipaa: "hipaa-review",
  hippa: "hipaa-review",
};

/** Lead field <- website field name(s). The first non-empty value wins. */
const FIELD_MAP = {
  name: ["name", "fullName"],
  email: ["email", "workEmail"],
  phone: ["phone", "phoneNo", "phoneNumber"],
  company: ["company", "companyName"],
  stage: ["whereAreYou", "stage"],
  message: ["message", "helpWith", "additionalInfo", "requirements"],
  subject: ["subject"],
  service: ["service"],
  budget: ["budget"],
} as const;
type MappedField = keyof typeof FIELD_MAP;

const LIMITS: Record<MappedField, number> = {
  name: 120,
  email: 200,
  phone: 40,
  company: 160,
  stage: 200,
  subject: 200,
  service: 120,
  budget: 80,
  message: 5000,
};

/** Placeholder the dedicated-developer form sends when the visitor leaves the box empty. */
const EMPTY_PLACEHOLDERS = new Set(["no additional info provided."]);
const DETAIL_MAX = 300;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// eslint-disable-next-line no-control-regex
const clean = (s: string) => s.trim().replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "");

function pick(body: Record<string, unknown>, keys: readonly string[]): string {
  for (const k of keys) {
    const v = body[k];
    if (typeof v === "string" && v.trim()) return clean(v);
    if (typeof v === "number") return String(v);
  }
  return "";
}

/**
 * Dedicated developer quote form (/dedicated-developers-forms). Two paths:
 *  - "Dedicated team (POD)": teamLevel + pricing -> focusArea
 *  - "Dedicated Developer":  role -> tech -> developerLevel (+ minPrice/maxPrice)
 * then shared: startWindow, duration, hoursPerMonth, budget, skills.
 */
function dedicatedDeveloperDetails(raw: Record<string, unknown>): { details: LeadDetail[]; subject: string } {
  const get = (k: string) => {
    const v = raw[k];
    if (Array.isArray(v)) return clean(v.filter((x) => typeof x === "string").join(", "));
    return typeof v === "string" || typeof v === "number" ? clean(String(v)) : "";
  };
  const min = get("minPrice");
  const max = get("maxPrice");
  const rows: [string, string][] = [
    ["Engagement", get("teamType")],
    ["Team level", get("teamLevel")],
    ["Team price", get("pricing")],
    ["Focus area", get("focusArea")],
    ["Role", get("role")],
    ["Technology", get("tech")],
    ["Developer level", get("developerLevel")],
    ["Rate range", min && max ? `${min} – ${max}/mo` : min || max],
    ["Start window", get("startWindow")],
    ["Duration", get("duration")],
    ["Hours / month", get("hoursPerMonth")],
    ["Must-have skills", get("skills")],
  ];
  const details = rows.filter(([, v]) => v).map(([label, value]) => ({ label, value: value.slice(0, DETAIL_MAX) }));

  const teamType = get("teamType");
  const isPod = /pod|team/i.test(teamType) && !/developer/i.test(teamType);
  const parts = isPod ? [teamType, get("teamLevel"), get("focusArea")] : [teamType, get("role"), get("tech"), get("developerLevel")];
  const subject = parts.filter(Boolean).join(" · ") || "Dedicated developer request";
  return { details, subject: subject.slice(0, 200) };
}

/**
 * The website's contact form (/contact) asks for Name, Email, Phone No., Company (optional),
 * Service, Subject and Message. These are its own validation rules, so a lead that passed the
 * form is never rejected here, and anything else posting as "contact" gets the same checks.
 * The service is not matched against CONTACT_SERVICES: a new option on the website must not
 * cause leads to be dropped.
 */
function contactProblems(v: Record<MappedField, string>): FieldErrors {
  const f: FieldErrors = {};
  if (!v.phone) f.phone = "Phone number is required";
  else if (!/^[\d\s\-+()]+$/.test(v.phone)) f.phone = "Please enter a valid phone number";
  else if (v.phone.replace(/\D/g, "").length < 10) f.phone = "Phone number must be at least 10 digits";
  if (v.company.length > 100) f.company = "Company name must not exceed 100 characters";
  if (!v.service) f.service = "Please select a service";
  if (!v.subject) f.subject = "Subject is required";
  else if (v.subject.length < 3) f.subject = "Subject must be at least 3 characters";
  if (!v.message) f.message = "Message is required";
  else if (v.message.length < 10) f.message = "Message must be at least 10 characters";
  else if (v.message.length > 1000) f.message = "Message must not exceed 1000 characters";
  return f;
}

export type IntakeResult = { spam: true } | { spam: false; lead: NewLead };

/** Validates and normalises a submission. Throws a 400/422 AppError when it is not acceptable. */
export function buildLead(body: unknown, meta: { ip: string | null; userAgent: string }): IntakeResult {
  if (!body || typeof body !== "object" || Array.isArray(body)) throw Errors.badRequest("Body must be a JSON object");
  const raw = body as Record<string, unknown>;

  // Honeypot: real visitors never fill the hidden "website" field.
  if (typeof raw.website === "string" && raw.website.trim()) return { spam: true };

  const type = FORM_ALIASES[String(raw.form ?? "").toLowerCase()];
  if (!type) throw Errors.validation({ form: `Unknown form. Use one of: ${LEAD_TYPES.join(", ")}` });

  const v = Object.fromEntries(
    (Object.keys(FIELD_MAP) as MappedField[]).map((k) => [k, pick(raw, FIELD_MAP[k])]),
  ) as Record<MappedField, string>;
  if (EMPTY_PLACEHOLDERS.has(v.message.toLowerCase())) v.message = "";

  const fields: FieldErrors = {};
  if (!v.name) fields.name = "Name is required";
  if (!v.email) fields.email = "Email is required";
  else if (!EMAIL_RE.test(v.email)) fields.email = "Email is not valid";
  for (const [k, max] of Object.entries(LIMITS)) {
    if (v[k as MappedField].length > max) fields[k] = `Must be at most ${max} characters`;
  }
  if (type === "contact") Object.assign(fields, { ...contactProblems(v), ...fields });
  if (Object.keys(fields).length) throw Errors.validation(fields);

  const extra = type === "dedicated-developer" ? dedicatedDeveloperDetails(raw) : { details: [], subject: "" };
  // `sourceUrl` from the website's server wins; the form's own `pageUri` is a fallback.
  const pageUri = typeof raw.pageUri === "string" ? raw.pageUri.replace(/^https?:\/\/[^/]+/, "") : "";
  const sourceUrl = (typeof raw.sourceUrl === "string" && raw.sourceUrl) || pageUri || LEAD_FORMS[type].page;

  return {
    spam: false,
    lead: {
      type,
      name: v.name,
      email: v.email.toLowerCase(),
      phone: v.phone,
      company: v.company,
      stage: v.stage,
      subject:
        v.subject || extra.subject || (type === "hipaa-review" ? "HIPAA compliance review" : "Website enquiry"),
      service:
        v.service ||
        (type === "hipaa-review" ? "HIPAA Compliance Review" : type === "dedicated-developer" ? "Dedicated Teams & Developers" : ""),
      message: v.message,
      budget: v.budget,
      details: extra.details,
      source: `Website · ${clean(sourceUrl).slice(0, 200)}`,
      ipAddress: meta.ip,
      userAgent: meta.userAgent.slice(0, 400),
    },
  };
}
