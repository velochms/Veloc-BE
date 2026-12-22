import type { PublishStatus } from "../../config/constants.js";
import type { BaseEntity } from "../../shared/crud/crud.types.js";

/** "Key Features We Developed" item, numbered 01, 02, … on the page. */
export interface ProjectFeature {
  title: string;
  description: string;
}

/** Gallery image on the project page. */
export interface ProjectImage {
  src: string;
  alt: string;
}

/** A portfolio item / case study ("Our Work", /projects/:slug). */
export interface Project extends BaseEntity {
  /** Short name for cards and lists, e.g. "Criyo AI". */
  title: string;
  slug: string;
  /** One line under the name on cards. */
  tagline: string;
  /** Page heading (h1), e.g. "Criyo AI – Instagram Lead Automation Platform for Creators". */
  headline: string;
  /** Paragraph under the heading. */
  summary: string;
  /** "Date" on the page: a 4-digit year, or empty. */
  year: string;
  /** Client name, or empty to hide it. */
  client: string;
  /** Card label, e.g. "AI SaaS Web App". */
  label: string;
  /** Industry, e.g. "Fitness & Wellness". */
  category: string;
  /** "Our Work" filter tabs (Web App, Mobile App, UI/UX, AI, Blockchain, Shopify). */
  types: string[];
  services: string[];
  /** Technology chips, e.g. "Instagram Graph API". */
  technologies: string[];
  thumbnail: string;
  /** Video under the page header (falls back to the thumbnail). */
  heroVideo: string;
  /** Paragraphs under the second heading. */
  overview: string[];
  /** "Client Requirements". */
  challenge: string;
  /** "Our Solution". */
  delivered: string;
  features: ProjectFeature[];
  gallery: ProjectImage[];
  liveUrl: string;
  seoTitle: string;
  seoDescription: string;
  featured: boolean;
  order: number;
  status: PublishStatus;
}
