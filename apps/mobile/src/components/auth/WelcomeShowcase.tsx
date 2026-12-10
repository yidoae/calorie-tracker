import Ionicons from "@expo/vector-icons/Ionicons";
import { useState, type ComponentProps } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors, radius, space, type } from "@/theme";

type IconName = ComponentProps<typeof Ionicons>["name"];

interface Slide {
  id: string;
  tab: string;
  icon: IconName;
  eyebrow: string;
  headline: string;
  body: string;
}

const SLIDES: readonly Slide[] = [
  {
    id: "macros",
    tab: "Makrolar",
    icon: "flame-outline",
    eyebrow: "GÜNLÜK DENGE",
    headline: "Kalori ve makrolar tek bakışta.",
    body: "Hedefine kalan kaloriyi ve protein, karbonhidrat, yağ dağılımını anlık takip et.",
  },
  {
    id: "ai",
    tab: "Hızlı Kayıt",
    icon: "camera-outline",
    eyebrow: "YAPAY ZEKA",
    headline: "Fotoğraf, barkod ya da yazıyla ekle.",
    body: "Tabağını çek ya da Türkçe yaz; gramı sen onayla, besin değerleri otomatik gelsin.",
  },
  {
    id: "workout",
    tab: "Planlayıcı",
    icon: "barbell-outline",
    eyebrow: "HAFTALIK PLAN",
    headline: "Her hafta sonu yeni hafta planı.",
    body: "Haftayı kapat, rekorlarını gör, yoğunluğu seç ve yeni haftanın günlerini kur.",
  },
];

/** Interactive feature showcase for the signed-out welcome hero. */
export default function WelcomeShowcase() {
  const [index, setIndex] = useState(0);
  const slide = SLIDES[index];

  return (
    <View style={styles.wrap}>
      <View style={styles.topRow}>
        <View style={styles.brandBadge}>
          <View style={styles.brandDot} />
          <Text style={styles.brandLabel}>KALORİ TAKİP</Text>
        </View>
        <Text style={styles.counter}>
          {index + 1} / {SLIDES.length}
        </Text>
      </View>

      <Text accessibilityRole="header" style={styles.title}>
        Öğününü kaydet, hedefini takip et.
      </Text>

      <View style={styles.card}>
        <View style={styles.cardHead}>
          <View style={styles.iconCircle}>
            <Ionicons name={slide.icon} size={18} color={colors.cta} />
          </View>
          <Text style={styles.cardEyebrow}>{slide.eyebrow}</Text>
        </View>
        <Text style={styles.cardTitle}>{slide.headline}</Text>
        <Text style={styles.cardBody}>{slide.body}</Text>
        {slide.id === "macros" && <MacroPreview />}
        {slide.id === "ai" && <AiPreview />}
        {slide.id === "workout" && <WorkoutPreview />}
      </View>

      <View accessibilityRole="tablist" style={styles.tabs}>
        {SLIDES.map((item, i) => {
          const active = i === index;
          return (
            <Pressable
              key={item.id}
              accessibilityRole="tab"
              accessibilityLabel={`${item.tab}: ${item.headline}`}
              accessibilityState={{ selected: active }}
              onPress={() => setIndex(i)}
              style={({ pressed }) => [styles.tab, active && styles.tabActive, pressed && styles.tabPressed]}
            >
              <Ionicons name={item.icon} size={15} color={active ? colors.ctaFg : colors.onInkMuted} />
              <Text style={[styles.tabLabel, active && styles.tabLabelActive]}>{item.tab}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function MacroPreview() {
  const macros = [
    { label: "Protein", value: "132 g", color: colors.macroProtein },
    { label: "Karb", value: "185 g", color: colors.macroCarbs },
    { label: "Yağ", value: "48 g", color: colors.macroFat },
  ];
  return (
    <View style={styles.previewBox}>
      <View style={styles.previewRow}>
        <Text style={styles.previewBig}>1.480 kcal</Text>
        <Text style={styles.previewHint}>kaldı · 2.150 hedef</Text>
      </View>
      <View style={styles.track}>
        <View style={styles.trackFill} />
      </View>
      <View style={styles.pills}>
        {macros.map((m) => (
          <View key={m.label} style={styles.macroPill}>
            <View style={[styles.dot, { backgroundColor: m.color }]} />
            <Text style={styles.macroText}>
              {m.label} {m.value}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function AiPreview() {
  return (
    <View style={styles.previewBox}>
      <Text style={styles.promptText}>“2 haşlanmış yumurta, 1 dilim tam buğday”</Text>
      <View style={styles.previewRow}>
        <View style={styles.limeTag}>
          <Text style={styles.limeTagText}>236 kcal</Text>
        </View>
        <Text style={styles.previewHint}>P 16 g · K 18 g · Y 11 g</Text>
      </View>
    </View>
  );
}

function WorkoutPreview() {
  return (
    <View style={styles.previewBox}>
      <View style={styles.previewRow}>
        <Text style={styles.previewStrong}>Pazar Planlayıcısı</Text>
        <View style={styles.limeTag}>
          <Text style={styles.limeTagText}>3 / 3 bitti</Text>
        </View>
      </View>
      <View style={styles.previewRow}>
        <Text style={styles.previewHint}>Bench press · 4 × 6-8</Text>
        <Text style={styles.workoutUp}>62,5 kg (+2,5)</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, justifyContent: "center", gap: space(3), paddingHorizontal: space(5), paddingVertical: space(4) },
  topRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  brandBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: space(2),
    backgroundColor: colors.ink2,
    borderRadius: radius.pill,
    paddingHorizontal: space(3),
    paddingVertical: space(1.5),
  },
  brandDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.cta },
  brandLabel: { ...type.label, color: colors.cta },
  counter: { ...type.small, color: colors.onInkMuted, fontWeight: "600" },
  title: { ...type.displayLg, fontSize: 32, lineHeight: 36, color: colors.onInk },
  card: {
    backgroundColor: colors.ink2,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.fgMuted,
    padding: space(4),
    gap: space(2),
  },
  cardHead: { flexDirection: "row", alignItems: "center", gap: space(2) },
  iconCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.ink,
    alignItems: "center",
    justifyContent: "center",
  },
  cardEyebrow: { ...type.label, color: colors.cta },
  cardTitle: { ...type.displayMd, color: colors.onInk },
  cardBody: { ...type.small, color: colors.onInkMuted },
  previewBox: {
    marginTop: space(1),
    backgroundColor: colors.ink,
    borderRadius: radius.md,
    padding: space(3),
    gap: space(2),
  },
  previewRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space(2), flexWrap: "wrap" },
  previewBig: { ...type.displayMd, color: colors.onInk },
  previewStrong: { ...type.bodyStrong, color: colors.onInk },
  previewHint: { ...type.small, color: colors.onInkMuted },
  promptText: { ...type.small, color: colors.onInk, fontWeight: "600" },
  track: { height: 6, borderRadius: radius.pill, backgroundColor: colors.ink2, overflow: "hidden" },
  trackFill: { height: 6, width: "68%", borderRadius: radius.pill, backgroundColor: colors.cta },
  pills: { flexDirection: "row", flexWrap: "wrap", gap: space(2) },
  macroPill: { flexDirection: "row", alignItems: "center", gap: space(1) },
  dot: { width: 8, height: 8, borderRadius: 4 },
  macroText: { ...type.small, color: colors.onInk },
  limeTag: { backgroundColor: colors.cta, borderRadius: radius.pill, paddingHorizontal: space(2.5), paddingVertical: space(0.5) },
  limeTagText: { ...type.label, letterSpacing: 0, color: colors.ctaFg },
  workoutUp: { ...type.small, fontWeight: "600", color: colors.cta },
  tabs: { flexDirection: "row", gap: space(2) },
  tab: {
    flex: 1,
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space(1.5),
    borderRadius: radius.pill,
    backgroundColor: colors.ink2,
    paddingHorizontal: space(2),
  },
  tabActive: { backgroundColor: colors.cta },
  tabPressed: { opacity: 0.9 },
  tabLabel: { ...type.small, fontWeight: "600", color: colors.onInkMuted },
  tabLabelActive: { color: colors.ctaFg },
});
