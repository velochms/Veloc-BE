import { createRepository } from "../../shared/crud/crud.repository.js";
import type { PricingPlan } from "./pricing.types.js";

export const pricingRepository = createRepository<PricingPlan>({
  table: "pricing_plans",
  label: "Pricing plan",
  columns: {
    name: "name",
    badge: "badge",
    price: "price",
    period: "period",
    description: "description",
    features: "features",
    ctaLabel: "cta_label",
    ctaLink: "cta_link",
    page: "page",
    highlighted: "highlighted",
    order: "sort_order",
    status: "status",
  },
  searchColumns: ["name", "description", "price"],
  sortable: { name: "name", order: "sort_order", createdAt: "created_at" },
  defaultOrder: "page ASC, sort_order ASC, created_at ASC",
  titleField: "name",
  orderable: true,
});
