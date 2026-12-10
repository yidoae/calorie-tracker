import Ionicons from "@expo/vector-icons/Ionicons";
import { LOCALE } from "@calorie/core/dates";
import { WEEKDAY_SHORT } from "@calorie/core/labels";
import { progressOf } from "@calorie/core/nutrition/macros";
import type { WeekIntensity, WeekPlan, WorkoutProgram, WorkoutSession } from "@calorie/core/schemas/workout";
import { MUSCLE_LABELS } from "@calorie/core/workout/exercises";
import { mondayOf } from "@calorie/core/workout/review";
import { router } from "expo-router";
import { useMemo, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import FormError from "@/components/auth/FormError";
import Field from "@/components/plan/Field";
import Button from "@/components/ui/Button";
import Screen from "@/components/ui/Screen";
import Segmented from "@/components/ui/Segmented";
import StateMessage from "@/components/ui/StateMessage";
import WeekdayPicker from "@/components/ui/WeekdayPicker";
import { useWeeklyPlan } from "@/hooks/useWeeklyPlan";
import { useWorkoutProgram, useWorkoutSessions } from "@/hooks/useWorkout";
import {
  buildPlannerPlan,
  computeWeekRecap,
  getIntensityAdvice,
  plannerInitialState,
  weekDayStrip,
} from "@/hooks/weeklyPlannerLogic";
import { formatKg, toggleWeekday } from "@/hooks/workoutLogic";
import { colors, radius, space, type } from "@/theme";
import WeekPlanCard from "./WeekPlanCard";

const EMPTY_SET = new Set<string>();

const INTENSITY_ITEMS: { id: WeekIntensity; label: string; accessibilityLabel: string }[] = [
  { id: "normal", label: "Normal", accessibilityLabel: "Normal hafta" },
  { id: "light", label: "Hafif", accessibilityLabel: "Hafif hafta" },
  { id: "deload", label: "Deload", accessibilityLabel: "Deload toparlanma haftası" },
];

const INTENSITY_NAME: Record<WeekIntensity, string> = {
  normal: "Normal hafta",
  light: "Hafif hafta",
  deload: "Deload",
};

function leave() {
  if (router.canGoBack()) router.back();
  else router.replace("/workout");
}

/**
 * Interactive end-of-week workout planner: reviews the ending week (completion, day strip, volume,
 * records, muscle sets), proposes next week's intensity and split rotation, and lets the user
 * customize and confirm next week's plan.
 */
export default function WeeklyPlannerScreen() {
  const program = useWorkoutProgram();
  const log = useWorkoutSessions();
  const weekly = useWeeklyPlan();
  const back = { label: "Geri", onPress: leave };

  if (program.isPending || log.loading || weekly.loading) {
    return (
      <Screen title="Haftalık planlayıcı" back={back}>
        <ActivityIndicator accessibilityLabel="Planlayıcı hazırlanıyor" color={colors.fg} style={styles.loading} />
      </Screen>
    );
  }

  if (program.error || log.loadError || weekly.error) {
    return (
      <Screen title="Haftalık planlayıcı" back={back}>
        <StateMessage
          kind="error"
          title="Planlayıcı açılamadı"
          body="Bağlantını kontrol edip tekrar dene."
          actionLabel="Tekrar dene"
          onAction={() => {
            void program.refetch();
            log.retry();
          }}
        />
      </Screen>
    );
  }

  if (!program.data) {
    return (
      <Screen title="Haftalık planlayıcı" back={back}>
        <StateMessage
          kind="empty"
          title="Önce programını oluştur"
          body="Haftalık plan çıkarabilmemiz için antrenman günlerini belirlemen gerekiyor."
          actionLabel="Program oluştur"
          onAction={() => router.replace("/workout/program")}
        />
      </Screen>
    );
  }

  return (
    <PlannerDesk
      key={`${weekly.today}-${weekly.nextWeek?.weekStart ?? "new"}-${program.data.name}`}
      program={program.data}
      sessions={log.sessions}
      thisWeek={weekly.thisWeek}
      nextWeek={weekly.nextWeek}
      pastWeeks={weekly.pastWeeks}
      today={weekly.today}
      saving={weekly.savingPlan}
      saveError={weekly.saveError?.message ?? null}
      onSave={weekly.saveCustomWeek}
    />
  );
}

interface DeskProps {
  program: WorkoutProgram;
  sessions: readonly WorkoutSession[];
  thisWeek: WeekPlan | null;
  nextWeek: WeekPlan | null;
  pastWeeks: readonly WeekPlan[];
  today: string;
  saving: boolean;
  saveError: string | null;
  onSave: (plan: WeekPlan) => Promise<boolean>;
}

function PlannerDesk({ program, sessions, thisWeek, nextWeek, pastWeeks, today, saving, saveError, onSave }: DeskProps) {
  const init = useMemo(
    () => plannerInitialState(program, sessions, thisWeek, nextWeek, pastWeeks, today),
    [program, sessions, thisWeek, nextWeek, pastWeeks, today],
  );
  const [intensity, setIntensity] = useState<WeekIntensity>(init.intensity);
  const [weekdays, setWeekdays] = useState<number[]>(init.weekdays);
  const [startDayIndex, setStartDayIndex] = useState<number>(init.startDayIndex);

  const doneDates = useMemo(() => new Set(sessions.map((s) => s.performedOn)), [sessions]);
  const recap = useMemo(() => computeWeekRecap(thisWeek, doneDates), [thisWeek, doneDates]);
  const strip = useMemo(() => weekDayStrip(mondayOf(today), thisWeek, doneDates, today), [today, thisWeek, doneDates]);
  const activeDays = useMemo(() => program.days.filter((d) => d.exercises.length > 0), [program.days]);
  const advice = getIntensityAdvice(intensity);

  const previewPlan = useMemo(
    () =>
      buildPlannerPlan({
        nextStart: init.nextStart,
        program,
        sessions,
        pastWeeks,
        intensity,
        weekdays,
        startDayIndex,
      }),
    [init.nextStart, program, sessions, pastWeeks, intensity, weekdays, startDayIndex],
  );

  async function confirm() {
    if (weekdays.length === 0) return;
    if (await onSave(previewPlan)) leave();
  }

  const volumeText = `${Math.round(init.feedback.volume).toLocaleString(LOCALE)} kg`;
  const volumeHint =
    init.feedback.volumeChangePct === null
      ? "İlk hafta"
      : `${init.feedback.volumeChangePct > 0 ? "+" : ""}${init.feedback.volumeChangePct}% geçen haftaya göre`;

  const footer = (
    <View style={styles.footer}>
      {saveError && <FormError message={saveError} />}
      <Button
        label={nextWeek ? "Planı güncelle ve onayla" : "Gelecek haftayı onayla"}
        loading={saving}
        disabled={weekdays.length === 0 || activeDays.length === 0}
        onPress={() => void confirm()}
      />
      <Button label="Programı düzenle" variant="ghost" onPress={() => router.push("/workout/program")} />
    </View>
  );

  return (
    <Screen
      title="Haftalık planlayıcı"
      lead="Haftanı değerlendir, yeni haftanın yükünü ve günlerini seç."
      back={{ label: "Geri", onPress: leave }}
      footer={footer}
    >
      <View style={styles.recapHero}>
        <View style={styles.recapTop}>
          <Text style={styles.recapEyebrow}>BU HAFTANIN KARNESİ</Text>
          {recap.totalPlanned > 0 && (
            <View style={styles.ratePill}>
              <Text style={styles.rateText}>%{recap.completionRate}</Text>
            </View>
          )}
        </View>
        <Text style={styles.recapBig}>
          {recap.totalPlanned > 0 ? `${recap.completedCount} / ${recap.totalPlanned} antrenman` : `${init.feedback.sessionsDone} antrenman`}
        </Text>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${progressOf(recap.completedCount, recap.totalPlanned) * 100}%` }]} />
        </View>
        <Text style={styles.recapSummary}>{recap.summary}</Text>

        <View style={styles.strip}>
          {strip.map((d) => (
            <View key={d.date} style={styles.stripItem}>
              <Text style={styles.stripDay}>{WEEKDAY_SHORT[d.weekday]}</Text>
              <View
                style={[
                  styles.stripDot,
                  d.status === "done" && styles.stripDone,
                  d.status === "today" && styles.stripToday,
                  d.status === "missed" && styles.stripMissed,
                ]}
              >
                {d.status === "done" ? (
                  <Ionicons name="checkmark" size={14} color={colors.ctaFg} />
                ) : d.status === "missed" ? (
                  <Ionicons name="close" size={14} color={colors.dangerText} />
                ) : (
                  <View style={[styles.stripInner, d.plannedName === null && styles.stripRest]} />
                )}
              </View>
            </View>
          ))}
        </View>
      </View>

      <View style={styles.metrics}>
        <View style={styles.metricTile}>
          <Text style={styles.metricLabel}>Toplam hacim</Text>
          <Text style={styles.metricValue}>{volumeText}</Text>
          <Text style={styles.metricHint}>{volumeHint}</Text>
        </View>
        <View style={styles.metricTile}>
          <Text style={styles.metricLabel}>Yeni rekor</Text>
          <Text style={styles.metricValue}>{init.feedback.records.length}</Text>
          <Text style={styles.metricHint}>
            {init.feedback.records[0]
              ? `${init.feedback.records[0].name} ${formatKg(init.feedback.records[0].kg)} kg`
              : "Henüz rekor yok"}
          </Text>
        </View>
        <View style={styles.metricTile}>
          <Text style={styles.metricLabel}>Takılan</Text>
          <Text style={styles.metricValue}>{init.feedback.stalled.length}</Text>
          <Text style={styles.metricHint}>{init.feedback.stalled[0] ?? "İlerleme sürüyor"}</Text>
        </View>
      </View>

      {init.feedback.muscleSets && init.feedback.muscleSets.length > 0 && (
        <View style={styles.muscles}>
          <Text style={styles.sectionLabel}>BÖLGELERE GÖRE SET</Text>
          <View style={styles.musclePills}>
            {init.feedback.muscleSets.map((m) => (
              <View key={m.muscle} style={styles.musclePill}>
                <Text style={styles.muscleText}>
                  {MUSCLE_LABELS[m.muscle]} · {m.sets} set
                </Text>
              </View>
            ))}
          </View>
        </View>
      )}

      <Field
        label="Gelecek haftanın yoğunluğu"
        hint={`Sistem önerisi: ${INTENSITY_NAME[init.recommendedIntensity]}. İstersen değiştirebilirsin.`}
      >
        <Segmented label="Hafta yoğunluğu" items={INTENSITY_ITEMS} value={intensity} onChange={setIntensity} />
      </Field>

      <View
        style={[
          styles.adviceCard,
          intensity === "deload" && styles.adviceDeload,
          intensity === "light" && styles.adviceLight,
        ]}
      >
        <Text style={styles.adviceBadge}>{advice.badge.toLocaleUpperCase(LOCALE)}</Text>
        <Text style={styles.adviceHead}>{advice.headline}</Text>
        <Text style={styles.adviceBody}>{advice.description}</Text>
      </View>

      <Field
        label="Gelecek hafta hangi günler?"
        error={weekdays.length === 0 ? "Plan kurmak için en az bir gün seç." : undefined}
        hint={`${weekdays.length} antrenman günü seçili.`}
      >
        <WeekdayPicker value={weekdays} onToggle={(day) => setWeekdays((prev) => toggleWeekday(prev, day))} />
      </Field>

      {activeDays.length > 1 && (
        <Field label="Hafta hangi günle başlasın?" hint="Program rotasyonunu istediğin günden başlatabilirsin.">
          <View style={styles.rotationRow}>
            {activeDays.map((day, idx) => {
              const selected = startDayIndex === idx;
              const recommended = init.recommendedStartIndex === idx;
              return (
                <Pressable
                  key={`${day.name}-${idx}`}
                  accessibilityRole="button"
                  accessibilityLabel={`${day.name} ile başla${recommended ? ", önerilen" : ""}`}
                  accessibilityState={{ selected }}
                  onPress={() => setStartDayIndex(idx)}
                  style={[styles.rotationChip, selected && styles.rotationChipSelected]}
                >
                  <Text style={[styles.rotationLabel, selected && styles.rotationLabelSelected]}>{day.name}</Text>
                  {recommended && <Text style={[styles.rotationTag, selected && styles.rotationTagSelected]}>Önerilen</Text>}
                </Pressable>
              );
            })}
          </View>
        </Field>
      )}

      <WeekPlanCard
        title="ÖNİZLEME · GELECEK HAFTA"
        week={previewPlan}
        doneDates={EMPTY_SET}
        today={today}
        interactive={false}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  loading: { marginVertical: space(10) },
  footer: { gap: space(2) },
  recapHero: { backgroundColor: colors.ink, borderRadius: radius.lg, padding: space(4), gap: space(2.5) },
  recapTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  recapEyebrow: { ...type.label, color: colors.cta },
  ratePill: { backgroundColor: colors.ink2, borderRadius: radius.pill, paddingHorizontal: space(2.5), paddingVertical: space(0.5) },
  rateText: { ...type.label, letterSpacing: 0, color: colors.cta },
  recapBig: { ...type.displayLg, color: colors.onInk },
  track: { height: 8, borderRadius: radius.pill, backgroundColor: colors.ink2, overflow: "hidden" },
  fill: { height: 8, borderRadius: radius.pill, backgroundColor: colors.cta },
  recapSummary: { ...type.small, color: colors.onInkMuted },
  strip: { flexDirection: "row", gap: space(1.5), marginTop: space(1) },
  stripItem: { flex: 1, alignItems: "center", gap: space(1) },
  stripDay: { ...type.label, letterSpacing: 0, color: colors.onInkMuted },
  stripDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.ink2,
    alignItems: "center",
    justifyContent: "center",
  },
  stripDone: { backgroundColor: colors.cta },
  stripToday: { borderWidth: 2, borderColor: colors.cta },
  stripMissed: { backgroundColor: colors.dangerSoft },
  stripInner: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.onInkMuted },
  stripRest: { backgroundColor: colors.transparent },
  metrics: { flexDirection: "row", gap: space(2) },
  metricTile: { flex: 1, minWidth: 0, backgroundColor: colors.surface2, borderRadius: radius.lg, padding: space(3), gap: space(1) },
  metricLabel: { ...type.small, color: colors.fgMuted },
  metricValue: { ...type.displayMd, color: colors.fg },
  metricHint: { ...type.small, color: colors.fgSubtle },
  muscles: { gap: space(2) },
  sectionLabel: { ...type.label, color: colors.fgMuted },
  musclePills: { flexDirection: "row", flexWrap: "wrap", gap: space(2) },
  musclePill: { backgroundColor: colors.surface2, borderRadius: radius.pill, paddingHorizontal: space(3), paddingVertical: space(1.5) },
  muscleText: { ...type.small, fontWeight: "600", color: colors.fg },
  adviceCard: { backgroundColor: colors.successSoft, borderRadius: radius.lg, padding: space(4), gap: space(1) },
  adviceLight: { backgroundColor: colors.carbsSoft },
  adviceDeload: { backgroundColor: colors.warningSoft },
  adviceBadge: { ...type.label, color: colors.fg },
  adviceHead: { ...type.bodyStrong, color: colors.fg },
  adviceBody: { ...type.small, color: colors.fgMuted },
  rotationRow: { flexDirection: "row", flexWrap: "wrap", gap: space(2) },
  rotationChip: {
    minHeight: 44,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: space(3.5),
    paddingVertical: space(2),
    flexDirection: "row",
    alignItems: "center",
    gap: space(1.5),
  },
  rotationChipSelected: { backgroundColor: colors.ink, borderColor: colors.ink },
  rotationLabel: { ...type.small, fontWeight: "600", color: colors.fg },
  rotationLabelSelected: { color: colors.onInk },
  rotationTag: { ...type.label, letterSpacing: 0, color: colors.successText },
  rotationTagSelected: { color: colors.cta },
});
