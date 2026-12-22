import type { PublishStatus } from "../../config/constants.js";
import type { BaseEntity } from "../../shared/crud/crud.types.js";

/** Client story shown in the "What Our Clients Say" sliders. */
export interface Testimonial extends BaseEntity {
  name: string;
  role: string;
  company: string;
  quote: string;
  avatar: string;
  rating: number;
  /** Pages that show it: home, our-work, staff-augmentation, health-tech, law-firm. */
  showOn: string[];
  order: number;
  status: PublishStatus;
}
