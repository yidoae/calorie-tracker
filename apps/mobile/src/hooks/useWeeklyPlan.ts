import type { WeekPlan, WorkoutProgram, WorkoutSession } from "@calorie/core/schemas/workout";
import { planWeek, weeksDue, weeksToReplan } from "@calorie/core/workout/plan";
import { addDays, mondayOf } from "@calorie/core/workout/review";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { toAppError } from "@/services/errors";
import { getWeeks, saveWeek } from "@/services/workoutService";
import { useSession } from "./useSession";
import { useToast } from "./useToast";
import { useToday } from "./useToday";
import { useWorkoutProgram, useWorkoutSessions } from "./useWorkout";
import { weekChoices } from "./weeklyPlannerLogic";

/**
 * The weekly training plan (008): this week's plan, and next week's once stored (either built
 * automatically from Sunday 18:00 or confirmed early in the end-of-week planner). A week without
 * a stored plan gets one as soon as the program, workouts and stored weeks are loaded; another
 * device's plan is never overwritten automatically.
 */
export function useWeeklyPlan() {
  const { session, status } = useSession();
  const queryClient = useQueryClient();
  const toast = useToast();
  const program = useWorkoutProgram();
  const log = useWorkoutSessions();
  const { localDate } = useToday();
  const weeks = useQuery({
    queryKey: ["workoutWeeks", session?.user.id ?? null],
    queryFn: () => getWeeks(),
    enabled: status === "ready",
  });

  const thisMonday = mondayOf(localDate);
  const nextMonday = addDays(thisMonday, 7);
  const due = weeksDue(localDate, new Date().getHours());
  const stored = (start: string | undefined): WeekPlan | null => (start && weeks.data?.find((w) => w.weekStart === start)) || null;
  const missing = due.filter((start) => !stored(start));

  const build = useMutation({
    mutationFn: async ({ starts, replace, from, sessions = log.sessions }: { starts: string[]; replace: boolean; from?: WorkoutProgram; sessions?: readonly WorkoutSession[] }) => {
      const current = from ?? program.data;
      if (!current) return;
      // Earlier weeks only: a replanned week must not count its own old plan.
      const past = (weeks.data ?? []).filter((w) => !starts.includes(w.weekStart));
      for (const weekStart of starts) {
        // A week set in the planner keeps its days, intensity and first day; only targets move.
        const prev = stored(weekStart);
        const choices = prev?.custom ? weekChoices(prev, current) : {};
        const plan = { ...planWeek({ weekStart, program: current, sessions, pastWeeks: past, ...choices }), ...(prev?.custom && { custom: true }) };
        await saveWeek(plan, replace);
        past.push(plan);
      }
    },
    onSettled: () => void queryClient.invalidateQueries({ queryKey: ["workoutWeeks"] }),
  });

  const saveCustom = useMutation({
    mutationFn: async (plan: WeekPlan) => {
      await saveWeek({ ...plan, custom: true }, true);
      return plan;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["workoutWeeks"] });
      toast.show("success", "Gelecek hafta planlandı", "Yeni hedeflerin hazır.");
    },
  });

  const ready = Boolean(program.data) && !log.loading && !log.loadError && weeks.isSuccess;
  const missingKey = missing.join();
  // The weeks already tried: a week that falls due while the app stays open (Sunday 18:00, Monday
  // 00:00) is still built, but a failure is not retried in a loop.
  const tried = useRef("");
  const { mutate, isPending } = build;
  useEffect(() => {
    // One try per missing set of weeks; a failure waits for `replan` or the next app start.
    if (!ready || !missingKey || isPending || tried.current === missingKey) return;
    tried.current = missingKey;
    mutate({ starts: missingKey.split(","), replace: false });
  }, [ready, missingKey, isPending, mutate]);

  return {
    thisWeek: stored(thisMonday),
    /** Stored plan for next week (from Sunday 18:00 or confirmed early via the weekly planner). */
    nextWeek: stored(nextMonday),
    pastWeeks: weeks.data ?? [],
    today: localDate,
    loading: program.isPending || log.loading || weeks.isPending || build.isPending,
    savingPlan: saveCustom.isPending,
    saveError: saveCustom.error ? toAppError(saveCustom.error) : null,
    error: weeks.error ? toAppError(weeks.error) : build.error ? toAppError(build.error) : null,
    /** Rebuilds the due weeks from `from` (the program just saved) or the loaded one; true when stored. */
    replan: (from?: WorkoutProgram) => build.mutateAsync({ starts: due, replace: true, from }).then(() => true, () => false),
    /** Saves a user-reviewed plan from the end-of-week planner; true when stored. */
    saveCustomWeek: (plan: WeekPlan) => saveCustom.mutateAsync(plan).then(() => true, () => false),
    /** After a workout is saved: rebuilds the stored weeks that start after it, counting it (the list may not have it yet). */
    afterWorkout: (saved: WorkoutSession) => {
      const starts = weeksToReplan(saved.performedOn, [thisMonday, nextMonday].filter((start) => Boolean(stored(start))));
      if (starts.length === 0) return;
      const sessions = [saved, ...log.sessions.filter((s) => s.id !== saved.id)];
      build.mutate({ starts, replace: true, sessions });
    },
  };
}
