import { createRepository } from "../../shared/crud/crud.repository.js";
import type { Testimonial } from "./testimonials.types.js";

export const testimonialsRepository = createRepository<Testimonial>({
  table: "testimonials",
  label: "Testimonial",
  columns: {
    name: "name",
    role: "role",
    company: "company",
    quote: "quote",
    avatar: "avatar",
    rating: "rating",
    showOn: "show_on",
    order: "sort_order",
    status: "status",
  },
  searchColumns: ["name", "company", "quote"],
  sortable: { name: "name", company: "company", order: "sort_order", createdAt: "created_at" },
  defaultOrder: "sort_order ASC, created_at DESC",
  titleField: "name",
  orderable: true,
});
