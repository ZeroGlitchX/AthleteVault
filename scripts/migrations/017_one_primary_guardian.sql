-- 017 One primary guardian per athlete
-- Enforce the invariant that an athlete has at most one is_primary guardian.
-- The link paths (promotion, claim accept, roster-readiness onboarding) already
-- demote others before setting a new primary; this index makes the invariant
-- structural so no future path can leave two primaries.

-- Demote any pre-existing extra primaries first (keep the most recent), so the
-- unique index can be created without violation.
update athlete_guardians ag
set is_primary = false
where ag.is_primary
  and ag.ctid <> (
    select keep.ctid
    from athlete_guardians keep
    where keep.athlete_id = ag.athlete_id
      and keep.is_primary
    order by keep.created_at desc, keep.guardian_user_id
    limit 1
  );

create unique index if not exists athlete_guardians_one_primary_idx
  on athlete_guardians (athlete_id)
  where is_primary;
