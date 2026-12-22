/*
 * Reply templates live in the admin panel (it pre-fills the composer, the admin edits the text,
 * and only the final subject/message are sent here). The API only needs their ids, to record
 * which template a reply started from.
 */
export const REPLY_TEMPLATE_IDS = new Set([
  "custom",
  "contact-thanks",
  "contact-more-info",
  "contact-proposal",
  "dev-quote",
  "dev-profiles",
  "dev-clarify",
  "hipaa-schedule",
  "hipaa-checklist",
  "follow-up",
  "decline",
]);
