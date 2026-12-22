import { createRepository } from "../../shared/crud/crud.repository.js";
import type { Faq } from "./faqs.types.js";

export const faqsRepository = createRepository<Faq>({
  table: "faqs",
  label: "FAQ",
  columns: { question: "question", answer: "answer", page: "page", order: "sort_order", status: "status" },
  searchColumns: ["question", "answer"],
  sortable: { question: "question", order: "sort_order", createdAt: "created_at" },
  defaultOrder: "page ASC, sort_order ASC, created_at ASC",
  titleField: "question",
  orderable: true,
});
