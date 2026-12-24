/* Domain constants shared by validation schemas, seeds and the API. Mirrors the admin panel. */

export const PUBLISH_STATUSES = ["published", "draft"] as const;
export type PublishStatus = (typeof PUBLISH_STATUSES)[number];

export const INSIGHT_STATUSES = ["published", "draft", "scheduled"] as const;
export type InsightStatus = (typeof INSIGHT_STATUSES)[number];

export const PROJECT_TYPES = ["Web App", "Mobile App", "UI/UX", "AI", "Blockchain", "Shopify"] as const;

export const SERVICE_NAMES = [
  "Dedicated Teams & Developers",
  "Blockchain Development",
  "Backend Development",
  "Mobile App Development",
  "Artificial Intelligence",
  "UI/UX Design",
  "Web Development",
  "Shopify Development",
] as const;

/**
 * Options of the "Service" dropdown on the website's contact form (/contact), in its order.
 * Kept in step with SERVICE_OPTIONS in the website's app/contact/ContactClient.js.
 */
export const CONTACT_SERVICES = [
  "Web Development",
  "Mobile App Development",
  "Backend Development",
  "Artificial Intelligence",
  "UI/UX Design",
  "Shopify Development",
  "Blockchain Development",
  "Dedicated Teams & Developers",
  "Healthcare Software",
  "HIPAA Compliance Review",
  "Law Firm Automation",
  "Other",
] as const;

export const INSIGHT_CATEGORIES = [
  "Health Tech",
  "Teams & Hiring",
  "Legal Tech",
  "Startups",
  "Artificial Intelligence",
  "Web Development",
  "Mobile",
] as const;

/** Pages that show testimonials. */
export const TESTIMONIAL_PLACEMENTS = ["home", "our-work", "staff-augmentation", "health-tech", "law-firm"] as const;
/** Landing pages with an FAQ accordion. */
export const FAQ_PAGES = ["staff-augmentation", "health-tech", "law-firm", "services", "general"] as const;
/** Landing pages with pricing cards. */
export const PRICING_PAGES = ["staff-augmentation", "health-tech", "law-firm"] as const;

export const LEAD_STATUSES = ["new", "contacted", "qualified", "won", "lost"] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];

export const LEAD_TYPES = ["contact", "dedicated-developer", "hipaa-review"] as const;
export type LeadType = (typeof LEAD_TYPES)[number];

export const LEAD_FORMS: Record<LeadType, { label: string; page: string }> = {
  contact: { label: "Contact form", page: "/contact" },
  "dedicated-developer": { label: "Dedicated developer request", page: "/dedicated-developers-forms" },
  "hipaa-review": { label: "HIPAA compliance review", page: "/hippa" },
};

export const ADMIN_ROLES = ["owner", "admin", "editor", "viewer"] as const;
export type AdminRole = (typeof ADMIN_ROLES)[number];
