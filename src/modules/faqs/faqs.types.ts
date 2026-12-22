import type { PublishStatus } from "../../config/constants.js";
import type { BaseEntity } from "../../shared/crud/crud.types.js";

/** One question in a landing page's FAQ accordion. */
export interface Faq extends BaseEntity {
  question: string;
  answer: string;
  /** Landing page key: staff-augmentation, health-tech, law-firm, services, general. */
  page: string;
  order: number;
  status: PublishStatus;
}
