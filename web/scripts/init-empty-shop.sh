#!/bin/sh
# Run manually from web/ against a new database. Never run the demo seed here.
set -eu
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
prisma=./node_modules/.bin/prisma
"$prisma" migrate diff --from-empty --to-schema-datamodel prisma/schema.prisma --script > "$work/schema.sql"
test "$(grep -c '^CREATE TABLE' "$work/schema.sql")" = 15
cat > "$work/init.sql" <<'SQL'
BEGIN;
SET LOCAL search_path TO public;
DO $guard$
BEGIN
  IF current_schema() IS DISTINCT FROM 'public'
     OR EXISTS (SELECT FROM pg_class WHERE relnamespace = 'public'::regnamespace)
     OR EXISTS (SELECT FROM pg_type WHERE typnamespace = 'public'::regnamespace)
     OR EXISTS (SELECT FROM pg_proc WHERE pronamespace = 'public'::regnamespace)
  THEN
    RAISE EXCEPTION 'Expected an empty public schema. No changes made.';
  END IF;
END $guard$;
SQL
cat "$work/schema.sql" >> "$work/init.sql"
cat >> "$work/init.sql" <<'SQL'

INSERT INTO categories (name, slug, description, image) VALUES
  ('Scented Candles', 'candles', 'Hand-poured soy candles with coastal-inspired scent profiles.', 'category-candles.svg'),
  ('Ceramic Mugs', 'mugs', 'Cute and aesthetic ceramic mugs for slow, cosy mornings.', 'category-mugs.svg');
COMMIT;
SQL
"$prisma" db execute --schema prisma/schema.prisma --file "$work/init.sql"
