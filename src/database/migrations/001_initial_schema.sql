-- VELOC initial schema: admin users, website content collections and form leads.
-- Status-like columns use CHECK constraints (not enum types) so values can evolve in later migrations.

CREATE EXTENSION IF NOT EXISTS pgcrypto; -- gen_random_uuid() on Postgres < 13

CREATE OR REPLACE FUNCTION set_updated_at() RETURNS trigger AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ---------------------------------------------------------------- admin users
CREATE TABLE admin_users (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name           text NOT NULL,
  email          text NOT NULL,
  password_hash  text NOT NULL,
  role           text NOT NULL DEFAULT 'editor' CHECK (role IN ('owner', 'admin', 'editor', 'viewer')),
  is_active      boolean NOT NULL DEFAULT true,
  token_version  integer NOT NULL DEFAULT 0, -- bump to revoke every issued session
  last_login_at  timestamptz,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX admin_users_email_key ON admin_users (lower(email));
CREATE TRIGGER admin_users_updated_at BEFORE UPDATE ON admin_users FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------------------------------------------------------------- projects (Our Work / case studies)
CREATE TABLE projects (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title       text NOT NULL,
  slug        text NOT NULL,
  tagline     text NOT NULL DEFAULT '',
  label       text NOT NULL DEFAULT '',
  category    text NOT NULL DEFAULT '',
  types       text[] NOT NULL DEFAULT '{}',
  services    text[] NOT NULL DEFAULT '{}',
  thumbnail   text NOT NULL DEFAULT '',
  gallery     text[] NOT NULL DEFAULT '{}',
  challenge   text NOT NULL DEFAULT '',
  delivered   text NOT NULL DEFAULT '',
  live_url    text NOT NULL DEFAULT '',
  featured    boolean NOT NULL DEFAULT false,
  sort_order  integer NOT NULL DEFAULT 0,
  status      text NOT NULL DEFAULT 'draft' CHECK (status IN ('published', 'draft')),
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX projects_slug_key ON projects (slug);
CREATE INDEX projects_public_idx ON projects (status, sort_order);
CREATE INDEX projects_types_idx ON projects USING gin (types);
CREATE TRIGGER projects_updated_at BEFORE UPDATE ON projects FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------------------------------------------------------------- testimonials
CREATE TABLE testimonials (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name        text NOT NULL,
  role        text NOT NULL DEFAULT '',
  company     text NOT NULL DEFAULT '',
  quote       text NOT NULL,
  avatar      text NOT NULL DEFAULT '',
  rating      smallint NOT NULL DEFAULT 5 CHECK (rating BETWEEN 1 AND 5),
  show_on     text[] NOT NULL DEFAULT '{}',
  sort_order  integer NOT NULL DEFAULT 0,
  status      text NOT NULL DEFAULT 'draft' CHECK (status IN ('published', 'draft')),
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX testimonials_public_idx ON testimonials (status, sort_order);
CREATE INDEX testimonials_show_on_idx ON testimonials USING gin (show_on);
CREATE TRIGGER testimonials_updated_at BEFORE UPDATE ON testimonials FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------------------------------------------------------------- insights (blog posts)
CREATE TABLE insights (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title            text NOT NULL,
  slug             text NOT NULL,
  category         text NOT NULL,
  excerpt          text NOT NULL DEFAULT '',
  body             text NOT NULL DEFAULT '',
  cover_image      text NOT NULL DEFAULT '',
  author           text NOT NULL DEFAULT 'VELOC Team',
  published_at     date NOT NULL DEFAULT CURRENT_DATE,
  read_time        integer NOT NULL DEFAULT 5 CHECK (read_time BETWEEN 1 AND 600),
  tags             text[] NOT NULL DEFAULT '{}',
  featured         boolean NOT NULL DEFAULT false,
  status           text NOT NULL DEFAULT 'draft' CHECK (status IN ('published', 'draft', 'scheduled')),
  seo_title        text NOT NULL DEFAULT '',
  seo_description  text NOT NULL DEFAULT '',
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX insights_slug_key ON insights (slug);
CREATE INDEX insights_public_idx ON insights (status, published_at DESC);
CREATE INDEX insights_category_idx ON insights (category);
CREATE INDEX insights_tags_idx ON insights USING gin (tags);
CREATE TRIGGER insights_updated_at BEFORE UPDATE ON insights FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------------------------------------------------------------- FAQs
CREATE TABLE faqs (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  question    text NOT NULL,
  answer      text NOT NULL,
  page        text NOT NULL,
  sort_order  integer NOT NULL DEFAULT 0,
  status      text NOT NULL DEFAULT 'draft' CHECK (status IN ('published', 'draft')),
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX faqs_public_idx ON faqs (page, status, sort_order);
CREATE TRIGGER faqs_updated_at BEFORE UPDATE ON faqs FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------------------------------------------------------------- pricing plans
CREATE TABLE pricing_plans (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name         text NOT NULL,
  badge        text NOT NULL DEFAULT '',
  price        text NOT NULL,
  period       text NOT NULL DEFAULT '',
  description  text NOT NULL DEFAULT '',
  features     text[] NOT NULL DEFAULT '{}',
  cta_label    text NOT NULL DEFAULT '',
  cta_link     text NOT NULL DEFAULT '',
  page         text NOT NULL,
  highlighted  boolean NOT NULL DEFAULT false,
  sort_order   integer NOT NULL DEFAULT 0,
  status       text NOT NULL DEFAULT 'draft' CHECK (status IN ('published', 'draft')),
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX pricing_plans_public_idx ON pricing_plans (page, status, sort_order);
CREATE TRIGGER pricing_plans_updated_at BEFORE UPDATE ON pricing_plans FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------------------------------------------------------------- leads (website form submissions)
CREATE TABLE leads (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type        text NOT NULL CHECK (type IN ('contact', 'dedicated-developer', 'hipaa-review')),
  name        text NOT NULL,
  email       text NOT NULL,
  phone       text NOT NULL DEFAULT '',
  company     text NOT NULL DEFAULT '',
  stage       text NOT NULL DEFAULT '',
  subject     text NOT NULL DEFAULT '',
  service     text NOT NULL DEFAULT '',
  message     text NOT NULL DEFAULT '',
  budget      text NOT NULL DEFAULT '',
  details     jsonb NOT NULL DEFAULT '[]'::jsonb, -- [{ "label": "...", "value": "..." }] in form order
  source      text NOT NULL DEFAULT '',
  status      text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'contacted', 'qualified', 'won', 'lost')),
  notes       text NOT NULL DEFAULT '',
  assignee    text NOT NULL DEFAULT '',
  ip_address  inet,
  user_agent  text NOT NULL DEFAULT '',
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX leads_created_at_idx ON leads (created_at DESC);
CREATE INDEX leads_status_idx ON leads (status, created_at DESC);
CREATE INDEX leads_type_idx ON leads (type, created_at DESC);
CREATE INDEX leads_email_idx ON leads (lower(email));
CREATE TRIGGER leads_updated_at BEFORE UPDATE ON leads FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Emails sent to a lead from the admin panel.
CREATE TABLE lead_replies (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id      uuid NOT NULL REFERENCES leads (id) ON DELETE CASCADE,
  subject      text NOT NULL,
  message      text NOT NULL,
  template_id  text NOT NULL DEFAULT 'custom',
  mode         text NOT NULL CHECK (mode IN ('sent', 'outbox')),
  provider_id  text,
  sent_by      text NOT NULL,
  sent_by_id   uuid REFERENCES admin_users (id) ON DELETE SET NULL,
  sent_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX lead_replies_lead_idx ON lead_replies (lead_id, sent_at);
