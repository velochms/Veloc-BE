/* Sample leads for local development only (never seeded in production). Emails use the reserved .example TLD. */
import type { NewLead } from "../../modules/leads/leads.types.js";
import type { LeadStatus } from "../../config/constants.js";

type SampleLead = Partial<NewLead> & Pick<NewLead, "name" | "email"> & { status?: LeadStatus; notes?: string; assignee?: string; daysAgo: number };

const base = { type: "contact" as const, phone: "", company: "", stage: "", subject: "", service: "", message: "", budget: "", details: [], source: "Website · /contact", ipAddress: null, userAgent: "" };

export const sampleLeads: (NewLead & { status: LeadStatus; notes: string; assignee: string; daysAgo: number })[] = (
  [
    { daysAgo: 0, type: "hipaa-review", name: "Rachel Moore", email: "rachel@carebridge.example", company: "CareBridge Health", phone: "+1 617 555 0182", subject: "HIPAA compliance review", service: "HIPAA Compliance Review", stage: "Pre-launch — building now", message: "Telehealth MVP with patient intake and video visits. PHI appears in intake forms, visit notes and our Postgres database. Need a review before our pilot clinic goes live.", source: "Website · /hippa" },
    { daysAgo: 2, type: "hipaa-review", name: "Victor Alvarez", email: "victor@medlinq.example", company: "MedLinq", subject: "HIPAA compliance review", service: "HIPAA Compliance Review", stage: "Live — 3 clinics using it", message: "Care-coordination SaaS. We store referrals and lab results from partner clinics and want to know what's missing before a hospital security questionnaire.", status: "contacted", source: "Website · /hippa" },
    { daysAgo: 1, name: "Olivia Bennett", email: "olivia@northpeak.example", company: "NorthPeak Health", phone: "+1 415 555 0134", subject: "Prior-auth automation", service: "Artificial Intelligence", message: "We're a 40-person RCM startup looking to automate prior authorization intake. Can we book a scoping call next week?" },
    { daysAgo: 3, type: "dedicated-developer", name: "Marcus Hale", email: "marcus@ledgerline.example", company: "LedgerLine", subject: "Dedicated Developer · Frontend · Next.js · Senior", service: "Dedicated Teams & Developers", message: "Need two senior Next.js devs with Node.js experience, 4h overlap with EST.", budget: "$6,000/mo", status: "contacted", assignee: "Krinal Sutariya", source: "Website · /dedicated-developers-forms",
      details: [
        { label: "Engagement", value: "Dedicated Developer" }, { label: "Role", value: "Frontend" }, { label: "Technology", value: "Next.js" },
        { label: "Developer level", value: "Senior" }, { label: "Rate range", value: "$4,400 – $6,160/mo" }, { label: "Start window", value: "Within 2 weeks" },
        { label: "Duration", value: "6+ months" }, { label: "Hours / month", value: "176" }, { label: "Must-have skills", value: "Next.js, Node.js, Postgres" },
      ] },
    { daysAgo: 4, name: "Priya Nair", email: "priya@lumenlegal.example", company: "Lumen Legal", phone: "+1 312 555 0147", subject: "Filevine intake integration", service: "Law Firm Automation", message: "Looking to connect our web intake form with Filevine and auto-create projects.", status: "qualified" },
    { daysAgo: 5, name: "Ethan Clarke", email: "ethan@freshcart.example", company: "FreshCart", phone: "+1 646 555 0123", subject: "Shopify redesign", service: "Shopify Development", message: "Our store conversion dropped after a theme update. Need a redesign and speed optimisation.", status: "won" },
    { daysAgo: 7, type: "dedicated-developer", name: "Daniel Ruiz", email: "daniel@orbitstack.example", company: "OrbitStack", subject: "Dedicated team (POD) · Mid team · Mobile", service: "Dedicated Teams & Developers", message: "Building a fintech app; need a pod that can own the mobile roadmap.", budget: "$7,500/mo", source: "Website · /dedicated-developers-forms",
      details: [
        { label: "Engagement", value: "Dedicated team (POD)" }, { label: "Team level", value: "Mid team" }, { label: "Team price", value: "$7,500/mo" },
        { label: "Focus area", value: "Mobile" }, { label: "Start window", value: "Immediately" }, { label: "Duration", value: "3–6 months" },
      ] },
    { daysAgo: 9, name: "Hannah Lee", email: "hannah@quillco.example", phone: "+44 20 7946 0958", subject: "Website rebuild", service: "Web Development", message: "Rebuild our marketing site on Next.js with a headless CMS.", status: "lost", notes: "Went with an in-house hire." },
    { daysAgo: 12, name: "Grace Liu", email: "grace@claritymd.example", company: "ClarityMD", phone: "+1 206 555 0171", subject: "FHIR integration", service: "Healthcare Software", message: "Need FHIR R4 integration with Epic sandbox for our patient app.", status: "qualified" },
    { daysAgo: 16, name: "Noah Fischer", email: "noah@chainward.example", phone: "+91 98765 43210", subject: "Smart contract audit & dApp", service: "Blockchain Development", message: "Polygon-based loyalty token with a simple dApp." },
  ] satisfies SampleLead[]
).map((l) => ({ ...base, status: "new" as LeadStatus, notes: "", assignee: "", ...l }));
