import type { PublishStatus } from "../../config/constants.js";
import type { BaseEntity } from "../../shared/crud/crud.types.js";

/** Engagement model / price card on a landing page. */
export interface PricingPlan extends BaseEntity {
  name: string;
  badge: string;
  /** Free text: "$12–20k", "Quote", "Free". */
  price: string;
  period: string;
  description: string;
  features: string[];
  ctaLabel: string;
  ctaLink: string;
  page: string;
  highlighted: boolean;
  order: number;
  status: PublishStatus;
}
