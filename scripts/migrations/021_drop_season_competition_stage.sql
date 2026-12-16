-- Remove the season-level basketball stage. Preseason/regular-season/postseason
-- context is a per-game property (games.competition_stage) set at scheduling —
-- the season copy only ever pre-filled the new-game form and confused the
-- Structure page with a selector that looked operational but wasn't.
alter table seasons drop column if exists competition_stage;
