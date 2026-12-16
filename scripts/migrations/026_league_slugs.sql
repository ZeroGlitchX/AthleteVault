-- Readable public-site aliases (migration 026): leagues get a real slug
-- column, backfilled from the league name. Old id-derived URLs keep working
-- via a lookup fallback in the app.

alter table leagues add column slug text;

update leagues
set slug = coalesce(
  nullif(trim(both '-' from lower(regexp_replace(name, '[^a-zA-Z0-9]+', '-', 'g'))), ''),
  'league'
);

-- Suffix any collisions deterministically (oldest league keeps the bare slug).
do $$
declare r record;
begin
  for r in (
    select id, slug,
           row_number() over (partition by slug order by created_at, id) as rn
    from leagues
  ) loop
    if r.rn > 1 then
      update leagues set slug = r.slug || '-' || r.rn where id = r.id;
    end if;
  end loop;
end $$;

alter table leagues alter column slug set not null;
create unique index leagues_slug_uidx on leagues (lower(slug));
