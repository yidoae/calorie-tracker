import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { WeekPlan, WorkoutProgram, WorkoutSession } from "@calorie/core/schemas/workout";
import { planWeek } from "@calorie/core/workout/plan";
import {
  buildPlannerPlan,
  computeWeekRecap,
  getIntensityAdvice,
  isWeeklyReviewDue,
  nextWeekStart,
  plannerInitialState,
  weekChoices,
  weekDayStrip,
} from "../src/hooks/weeklyPlannerLogic.ts";

const PPL: WorkoutProgram = {
  name: "PPL",
  split: "Push / Pull / Legs",
  weekdays: [0, 2, 4],
  days: [
    { name: "Push", exercises: [{ name: "Bench press", sets: 3, reps: "6-8", kg: 60 }] },
    { name: "Pull", exercises: [{ name: "Barbell row", sets: 3, reps: "8-10", kg: 55 }] },
    { name: "Legs", exercises: [{ name: "Squat", sets: 3, reps: "5-8", kg: 80 }] },
  ],
};

const sampleWeek: WeekPlan = {
  weekStart: "2026-10-12",
  intensity: "normal",
  days: [
    { date: "2026-10-12", name: "Push", exercises: [{ name: "Bench press", sets: 3, reps: "6-8", kg: 60, change: "up_kg" }] },
    { date: "2026-10-14", name: "Pull", exercises: [{ name: "Barbell row", sets: 3, reps: "8-10", kg: 55, change: "hold" }] },
    { date: "2026-10-16", name: "Legs", exercises: [{ name: "Squat", sets: 3, reps: "5-8", kg: 80, change: "up_reps" }] },
  ],
  feedback: null,
};

const sessions: WorkoutSession[] = [
  {
    id: "6f1c2c47-5d7e-4c7b-9b3e-1f2a3b4c5d6e",
    performedOn: "2026-10-12",
    dayName: "Push",
    exercises: [{ name: "Bench press", sets: [{ kg: 60, reps: 8 }, { kg: 60, reps: 8 }, { kg: 60, reps: 8 }] }],
    createdAt: "2026-10-12T18:00:00Z",
  },
];

describe("weeklyPlannerLogic - computeWeekRecap", () => {
  it("empty or null week returns zero recap", () => {
    const recap = computeWeekRecap(null, new Set());
    assert.equal(recap.totalPlanned, 0);
    assert.equal(recap.completedCount, 0);
    assert.equal(recap.completionRate, 0);
  });

  it("calculates 100% completion when all planned days are logged", () => {
    const doneDates = new Set(["2026-10-12", "2026-10-14", "2026-10-16"]);
    const recap = computeWeekRecap(sampleWeek, doneDates);
    assert.equal(recap.totalPlanned, 3);
    assert.equal(recap.completedCount, 3);
    assert.equal(recap.missedCount, 0);
    assert.equal(recap.completionRate, 100);
    assert.match(recap.summary, /Tüm antrenmanlarını tamamladın/);
  });

  it("calculates partial completion correctly", () => {
    const doneDates = new Set(["2026-10-12"]);
    const recap = computeWeekRecap(sampleWeek, doneDates);
    assert.equal(recap.totalPlanned, 3);
    assert.equal(recap.completedCount, 1);
    assert.equal(recap.missedCount, 2);
    assert.equal(recap.completionRate, 33);
    assert.match(recap.summary, /1 antrenman yapıldı/);
  });
});

describe("weeklyPlannerLogic - isWeeklyReviewDue", () => {
  it("is due if all planned days are completed even on Wednesday", () => {
    const doneDates = new Set(["2026-10-12", "2026-10-14", "2026-10-16"]);
    assert.equal(isWeeklyReviewDue(sampleWeek, doneDates, "2026-10-14"), true);
  });

  it("is not due on Wednesday if only 1 of 3 days is completed", () => {
    const doneDates = new Set(["2026-10-12"]);
    assert.equal(isWeeklyReviewDue(sampleWeek, doneDates, "2026-10-14"), false);
  });

  it("is not due while this week's plan is still loading", () => {
    assert.equal(isWeeklyReviewDue(null, new Set(), "2026-10-14"), false);
  });

  it("is due on Saturday and Sunday regardless of completion", () => {
    assert.equal(isWeeklyReviewDue(sampleWeek, new Set(["2026-10-12"]), "2026-10-17"), true);
    assert.equal(isWeeklyReviewDue(sampleWeek, new Set(), "2026-10-18"), true);
  });
});

describe("weeklyPlannerLogic - strip and custom plan builder", () => {
  it("computes next week Monday and 7-day status strip", () => {
    assert.equal(nextWeekStart("2026-10-16"), "2026-10-19");
    const strip = weekDayStrip("2026-10-12", sampleWeek, new Set(["2026-10-12"]), "2026-10-16");
    assert.equal(strip.length, 7);
    assert.equal(strip[0].status, "done");
    assert.equal(strip[1].status, "rest");
    assert.equal(strip[2].status, "missed");
    assert.equal(strip[4].status, "today");
  });

  it("initializes planner state from engine recommendation and builds custom plan", () => {
    const init = plannerInitialState(PPL, sessions, sampleWeek, null, [sampleWeek], "2026-10-18");
    assert.equal(init.nextStart, "2026-10-19");
    assert.equal(init.recommendedStartIndex, 1);
    assert.deepEqual(init.weekdays, [0, 2, 4]);

    const custom = buildPlannerPlan({
      nextStart: init.nextStart,
      program: PPL,
      sessions,
      pastWeeks: [sampleWeek],
      intensity: "deload",
      weekdays: [1, 3],
      startDayIndex: 0,
    });
    assert.equal(custom.intensity, "deload");
    assert.deepEqual(custom.days.map((d) => [d.date, d.name]), [["2026-10-20", "Push"], ["2026-10-22", "Pull"]]);
    assert.equal(custom.days[0].exercises[0].change, "deload");
  });

  it("provides Turkish advice for all intensity kinds", () => {
    assert.equal(getIntensityAdvice("normal").badge, "İlerlemeye devam");
    assert.equal(getIntensityAdvice("light").badge, "Yükü sabit tut");
    assert.equal(getIntensityAdvice("deload").badge, "Toparlanma haftası");
  });

  it("a planner week rebuilt after a new workout keeps its days, intensity and first day", () => {
    const custom = { ...buildPlannerPlan({ nextStart: "2026-10-19", program: PPL, sessions, pastWeeks: [sampleWeek], intensity: "light", weekdays: [1, 5], startDayIndex: 2 }), custom: true };
    const choices = weekChoices(custom, PPL);
    assert.deepEqual(choices, { intensityOverride: "light", weekdaysOverride: [1, 5], startDayIndex: 2 });
    const later: WorkoutSession = { ...sessions[0], id: "7f1c2c47-5d7e-4c7b-9b3e-1f2a3b4c5d6e", performedOn: "2026-10-17", dayName: "Pull", createdAt: "2026-10-17T18:00:00Z" };
    const rebuilt = planWeek({ weekStart: "2026-10-19", program: PPL, sessions: [later, ...sessions], pastWeeks: [sampleWeek], ...choices });
    assert.equal(rebuilt.intensity, "light");
    assert.deepEqual(rebuilt.days.map((d) => [d.date, d.name]), [["2026-10-20", "Legs"], ["2026-10-24", "Push"]]);
  });

  it("a week whose first day left the program falls back to the rotation", () => {
    const week: WeekPlan = { ...sampleWeek, days: [{ ...sampleWeek.days[0], name: "Arms" }] };
    assert.equal(weekChoices(week, PPL).startDayIndex, undefined);
  });
});
