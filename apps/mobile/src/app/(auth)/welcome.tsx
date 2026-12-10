import { router } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import SocialButtons from "@/components/auth/SocialButtons";
import WelcomeShowcase from "@/components/auth/WelcomeShowcase";
import Button from "@/components/ui/Button";
import { colors, radius, space, type } from "@/theme";

/** Signed-out landing (US1): interactive showcase plus Apple (iOS), Google and e-mail actions. */
export default function Welcome() {
  return (
    <SafeAreaView edges={["top"]} style={styles.screen}>
      <View style={styles.hero}>
        <WelcomeShowcase />
      </View>
      <SafeAreaView edges={["bottom"]} style={styles.panel}>
        <SocialButtons />
        <Button testID="welcome-email" label="E-postayla devam et" onPress={() => router.push("/sign-up")} />
        <Button label="Zaten hesabın var mı? Giriş yap" variant="secondary" onPress={() => router.push("/sign-in")} />
        <Text style={styles.footnote}>Öğün ve antrenman verilerin hesabında güvenle saklanır.</Text>
      </SafeAreaView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.ink },
  hero: { flex: 1, justifyContent: "center" },
  panel: {
    backgroundColor: colors.bg,
    borderTopLeftRadius: radius.panel,
    borderTopRightRadius: radius.panel,
    paddingHorizontal: space(5),
    paddingTop: space(5),
    paddingBottom: space(4),
    gap: space(3),
  },
  footnote: { ...type.small, color: colors.fgMuted, textAlign: "center" },
});
