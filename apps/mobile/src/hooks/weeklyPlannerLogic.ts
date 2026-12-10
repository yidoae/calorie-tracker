import type {
  WeekFeedback,
  WeekIntensity,
  WeekPlan,
  WorkoutProgram,
  WorkoutSession,
} from "@calorie/core/schemas/workout";
import { nextRotationIndex, planWeek, trainingWeekdays } from "@calorie/core/workout/plan";
import { addDays, mondayOf, reviewWeek, weekdayOf } from "@calorie/core/workout/review";
import { dayStatus } from "./workoutLogic";

export interface WeekRecap {
  totalPlanned: number;
  completedCount: number;
  missedCount: number;
  completionRate: number;
  summary: string;
}

export interface IntensityAdvice {
  badge: string;
  headline: string;
  description: string;
}

export interface DayStripItem {
  weekday: number;
  date: string;
  plannedName: string | null;
  status: "done" | "today" | "missed" | "upcoming" | "rest";
}

export interface PlannerInit {
  nextStart: string;
  feedback: WeekFeedback;
  recommendedIntensity: WeekIntensity;
  intensity: WeekIntensity;
  recommendedStartIndex: number;
  startDayIndex: number;
  weekdays: number[];
}

/** The Monday (YYYY-MM-DD) of the week after `todayStr`. */
export const nextWeekStart = (todayStr: string) => addDays(mondayOf(todayStr), 7);

/** Summarizes the performance of a planned week against logged session dates. */
export function computeWeekRecap(week: WeekPlan | null | undefined, doneDates: ReadonlySet<string>): WeekRecap {
  if (!week || week.days.length === 0) {
    return {
      totalPlanned: 0,
      completedCount: 0,
      missedCount: 0,
      completionRate: 0,
      summary: "Bu hafta için planlı antrenman kaydı yok.",
    };
  }

  const totalPlanned = week.days.length;
  let completedCount = 0;
  for (const day of week.days) {
    if (doneDates.has(day.date)) completedCount++;
  }

  const missedCount = Math.max(0, totalPlanned - completedCount);
  const completionRate = Math.round((completedCount / totalPlanned) * 100);

  let summary: string;
  if (completionRate === 100) {
    summary = "Tüm antrenmanlarını tamamladın. Yeni haftaya hazırsın.";
  } else if (completionRate >= 75) {
    summary = "Haftanın büyük bölümünü tamamladın; düzeni koruyorsun.";
  } else if (completionRate >= 50) {
    summary = "Yarıyı geçtin; yeni haftada günleri takvimine göre ayarlayabilirsin.";
  } else if (completedCount > 0) {
    summary = `${completedCount} antrenman yapıldı. Yeni haftada tempoyu tekrar kurabilirsin.`;
  } else {
    summary = "Bu hafta kayıt girilmedi. Gelecek haftayı kendine göre planlayıp temiz başla.";
  }

  return { totalPlanned, completedCount, missedCount, completionRate, summary };
}

/**
 * True when the end-of-week planner should be highlighted: all planned workouts for the week are
 * complete, or it is Saturday/Sunday (weekday 5 or 6 in Monday-first order).
 */
export function isWeeklyReviewDue(week: WeekPlan | null | undefined, doneDates: ReadonlySet<string>, todayStr: string): boolean {
  if (!week || week.days.length === 0) return true;
  const recap = computeWeekRecap(week, doneDates);
  if (recap.totalPlanned > 0 && recap.completedCount >= recap.totalPlanned) return true;
  const weekday = weekdayOf(todayStr);
  return weekday === 5 || weekday === 6;
}

/** Human-friendly Turkish guidance on the chosen week intensity. */
export function getIntensityAdvice(intensity: WeekIntensity): IntensityAdvice {
  switch (intensity) {
    case "normal":
      return {
        badge: "İlerlemeye devam",
        headline: "Ağırlık ve tekrar hedefleri son performansına göre artıyor.",
        description: "Hedef tekrarın üstüne çıktığın hareketlerde kilo veya tekrar adımı yükseltildi.",
      };
    case "light":
      return {
        badge: "Yükü sabit tut",
        headline: "Geçen hafta eksik kaldığı için kilolar sabit tutuluyor.",
        description: "Önceki ağırlıkları koruyarak devamlılığı tekrar oturtmak hedefleniyor.",
      };
    case "deload":
      return {
        badge: "Toparlanma haftası",
        headline: "Kilolar yaklaşık %10 hafifliyor ve her hareket bir set azalıyor.",
        description: "Yorgunluğu atıp bir sonraki haftaya daha güçlü dönmen için hafif hafta.",
      };
  }
}

/** Builds a 7-day Monday-first status strip for the ending week. */
export function weekDayStrip(weekStart: string, week: WeekPlan | null | undefined, doneDates: ReadonlySet<string>, todayStr: string): DayStripItem[] {
  const byDate = new Map((week?.days ?? []).map((d) => [d.date, d.name]));
  return Array.from({ length: 7 }, (_, weekday) => {
    const date = addDays(weekStart, weekday);
    const plannedName = byDate.get(date) ?? null;
    if (doneDates.has(date)) return { weekday, date, plannedName, status: "done" };
    if (!plannedName) return { weekday, date, plannedName: null, status: "rest" };
    return { weekday, date, plannedName, status: dayStatus(date, todayStr, doneDates) };
  });
}

/** Initial state for the interactive end-of-week planner screen. */
export function plannerInitialState(
  program: WorkoutProgram,
  sessions: readonly WorkoutSession[],
  thisWeek: WeekPlan | null | undefined,
  nextWeek: WeekPlan | null | undefined,
  pastWeeks: readonly WeekPlan[],
  todayStr: string,
): PlannerInit {
  const currentStart = mondayOf(todayStr);
  const nextStart = addDays(currentStart, 7);
  const priorWeeks = pastWeeks.filter((w) => w.weekStart < nextStart);
  const enginePlan = planWeek({ weekStart: nextStart, program, sessions, pastWeeks: priorWeeks });
  const feedback = enginePlan.feedback ?? reviewWeek(currentStart, sessions, thisWeek ?? null);
  const recommendedStartIndex = nextRotationIndex(program, sessions, nextStart);
  const activeDays = program.days.filter((d) => d.exercises.length > 0);
  const existingFirst = nextWeek?.days[0]?.name;
  const existingStartIndex = existingFirst ? activeDays.findIndex((d) => d.name === existingFirst) : -1;
  const existingWeekdays = nextWeek && nextWeek.days.length > 0 ? nextWeek.days.map((d) => weekdayOf(d.date)) : null;

  return {
    nextStart,
    feedback,
    recommendedIntensity: enginePlan.intensity,
    intensity: nextWeek?.intensity ?? enginePlan.intensity,
    recommendedStartIndex,
    startDayIndex: existingStartIndex >= 0 ? existingStartIndex : recommendedStartIndex,
    weekdays: existingWeekdays ?? trainingWeekdays(program),
  };
}

/** Builds a live WeekPlan preview or final payload using the core engine with planner choices. */
export function buildPlannerPlan(input: {
  nextStart: string;
  program: WorkoutProgram;
  sessions: readonly WorkoutSession[];
  pastWeeks: readonly WeekPlan[];
  intensity: WeekIntensity;
  weekdays: readonly number[];
  startDayIndex: number;
}): WeekPlan {
  const priorWeeks = input.pastWeeks.filter((w) => w.weekStart < input.nextStart);
  return planWeek({
    weekStart: input.nextStart,
    program: input.program,
    sessions: input.sessions,
    pastWeeks: priorWeeks,
    intensityOverride: input.intensity,
    weekdaysOverride: input.weekdays,
    startDayIndex: input.startDayIndex,
  });
}
