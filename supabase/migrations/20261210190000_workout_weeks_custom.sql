-- 008 planner: a week the user set in the weekly planner (days, intensity, first day) is marked
-- custom, so a later workout or program change rebuilds its targets but keeps those choices.
alter table public.workout_weeks add column custom boolean not null default false;
grant insert (custom), update (custom) on public.workout_weeks to authenticated;
