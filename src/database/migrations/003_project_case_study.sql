-- Project detail pages (/projects/:slug) as on the website: page heading and summary,
-- year and client, hero video, overview paragraphs, technology, key features, SEO, and a
-- gallery whose images carry alt text.
ALTER TABLE projects
  ADD COLUMN headline        text   NOT NULL DEFAULT '',
  ADD COLUMN summary         text   NOT NULL DEFAULT '',
  ADD COLUMN year            text   NOT NULL DEFAULT '' CHECK (year = '' OR year ~ '^[0-9]{4}$'),
  ADD COLUMN client          text   NOT NULL DEFAULT '',
  ADD COLUMN hero_video      text   NOT NULL DEFAULT '',
  ADD COLUMN overview        text[] NOT NULL DEFAULT '{}',
  ADD COLUMN technologies    text[] NOT NULL DEFAULT '{}',
  ADD COLUMN features        jsonb  NOT NULL DEFAULT '[]' CHECK (jsonb_typeof(features) = 'array'),
  ADD COLUMN seo_title       text   NOT NULL DEFAULT '',
  ADD COLUMN seo_description text   NOT NULL DEFAULT '';

-- Gallery: a list of URLs becomes a list of { "src": url, "alt": text } objects, same order.
ALTER TABLE projects ADD COLUMN gallery_items jsonb NOT NULL DEFAULT '[]' CHECK (jsonb_typeof(gallery_items) = 'array');
UPDATE projects p
   SET gallery_items = COALESCE(
     (SELECT jsonb_agg(jsonb_build_object('src', g.url, 'alt', '') ORDER BY g.n)
        FROM unnest(p.gallery) WITH ORDINALITY AS g(url, n)),
     '[]'::jsonb);
ALTER TABLE projects DROP COLUMN gallery;
ALTER TABLE projects RENAME COLUMN gallery_items TO gallery;
