import { useSignUp, useOAuth } from "@clerk/expo";
import { Link, useRouter } from "expo-router";
import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  ScrollView,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Feather } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import * as WebBrowser from "expo-web-browser";
import * as Linking from "expo-linking";
import { useColors } from "@/hooks/useColors";

WebBrowser.maybeCompleteAuthSession();

function clerkErrMsg(err: unknown, fallback = "Something went wrong. Try again."): string {
  if (typeof err === "object" && err !== null && "errors" in err) {
    const e = (err as { errors: Array<{ message?: string; longMessage?: string }> }).errors;
    return e[0]?.longMessage ?? e[0]?.message ?? fallback;
  }
  return fallback;
}

export default function SignUpPage() {
  const { signUp, setActive, isLoaded } = useSignUp();
  const { startOAuthFlow: startGoogleFlow } = useOAuth({ strategy: "oauth_google" });
  const { startOAuthFlow: startAppleFlow } = useOAuth({ strategy: "oauth_apple" });
  const router = useRouter();
  const colors = useColors();
  const insets = useSafeAreaInsets();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [pendingVerification, setPendingVerification] = useState(false);
  const [loading, setLoading] = useState(false);
  const [socialLoading, setSocialLoading] = useState<"google" | "apple" | null>(null);
  const [error, setError] = useState("");

  async function handleOAuth(provider: "google" | "apple") {
    setSocialLoading(provider);
    setError("");
    try {
      const startFlow = provider === "google" ? startGoogleFlow : startAppleFlow;
      const { createdSessionId, setActive: oauthSetActive } = await startFlow({
        redirectUrl: Linking.createURL("/(tabs)", { scheme: "mobile" }),
      });
      if (createdSessionId && oauthSetActive) {
        await oauthSetActive({ session: createdSessionId });
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        router.replace("/(tabs)");
      }
    } catch (err) {
      setError(clerkErrMsg(err, `${provider === "google" ? "Google" : "Apple"} sign-up failed. Try again.`));
    } finally {
      setSocialLoading(null);
    }
  }

  async function handleSignUp() {
    if (!isLoaded || !email || !password) return;
    setLoading(true);
    setError("");
    try {
      await signUp.create({ emailAddress: email, password });
      await signUp.prepareEmailAddressVerification({ strategy: "email_code" });
      setPendingVerification(true);
    } catch (err) {
      setError(clerkErrMsg(err, "Sign-up failed. Try again."));
    } finally {
      setLoading(false);
    }
  }

  async function handleVerify() {
    if (!isLoaded || !code) return;
    setLoading(true);
    setError("");
    try {
      const result = await signUp.attemptEmailAddressVerification({ code });
      if (result.status === "complete") {
        await setActive({ session: result.createdSessionId });
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        router.replace("/(tabs)");
      } else {
        setError("Verification incomplete. Please try again.");
      }
    } catch (err) {
      setError(clerkErrMsg(err, "Verification failed. Try again."));
    } finally {
      setLoading(false);
    }
  }

  if (pendingVerification) {
    return (
      <KeyboardAvoidingView
        style={{ flex: 1, backgroundColor: colors.background }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView
          contentContainerStyle={[styles.scroll, { paddingTop: insets.top + 60, paddingBottom: insets.bottom + 24 }]}
          keyboardShouldPersistTaps="handled"
        >
          <View style={[styles.iconBox, { backgroundColor: colors.primary + "20" }]}>
            <Feather name="mail" size={32} color={colors.primary} />
          </View>
          <Text style={[styles.title, { color: colors.foreground, fontFamily: "Inter_700Bold" }]}>
            Verify Email
          </Text>
          <Text style={[styles.subtitle, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>
            Enter the 6-digit code sent to{"\n"}
            <Text style={{ color: colors.primary }}>{email}</Text>
          </Text>

          <TextInput
            style={[
              styles.input,
              { backgroundColor: colors.surface, borderColor: colors.border, color: colors.foreground, fontFamily: "Inter_600SemiBold", textAlign: "center", fontSize: 28, letterSpacing: 10 },
            ]}
            value={code}
            onChangeText={setCode}
            placeholder="------"
            placeholderTextColor={colors.mutedForeground}
            keyboardType="numeric"
            maxLength={6}
            autoFocus
          />

          {!!error && (
            <View style={[styles.errorBanner, { backgroundColor: colors.rose + "15", borderColor: colors.rose + "30" }]}>
              <Feather name="alert-circle" size={14} color={colors.rose} />
              <Text style={[styles.errorText, { color: colors.rose, fontFamily: "Inter_400Regular" }]}>{error}</Text>
            </View>
          )}

          <TouchableOpacity
            onPress={handleVerify}
            disabled={loading || code.length < 6}
            style={[styles.primaryBtn, { backgroundColor: loading || code.length < 6 ? colors.primary + "60" : colors.primary }]}
          >
            {loading ? <ActivityIndicator color="#fff" /> : (
              <Text style={[styles.primaryBtnText, { fontFamily: "Inter_600SemiBold" }]}>Verify & Continue</Text>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => signUp?.prepareEmailAddressVerification({ strategy: "email_code" })}
            style={styles.resendBtn}
          >
            <Text style={[{ color: colors.mutedForeground, fontFamily: "Inter_400Regular", fontSize: 14 }]}>
              Didn't get it?{" "}
              <Text style={{ color: colors.primary, fontFamily: "Inter_500Medium" }}>Resend code</Text>
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    );
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.background }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingTop: insets.top + 40, paddingBottom: insets.bottom + 24 }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={[styles.iconBox, { backgroundColor: colors.primary + "20" }]}>
          <Feather name="trending-up" size={32} color={colors.primary} />
        </View>

        <Text style={[styles.title, { color: colors.foreground, fontFamily: "Inter_700Bold" }]}>
          Create Account
        </Text>
        <Text style={[styles.subtitle, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>
          Start your financial journey with RupeeReady
        </Text>

        {/* Social buttons row */}
        <View style={styles.socialRow}>
          <TouchableOpacity
            onPress={() => handleOAuth("google")}
            disabled={!!socialLoading}
            style={[styles.socialBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
          >
            {socialLoading === "google" ? (
              <ActivityIndicator size="small" color={colors.mutedForeground} />
            ) : (
              <>
                <Text style={styles.googleLetter}>G</Text>
                <Text style={[styles.socialBtnText, { color: colors.foreground, fontFamily: "Inter_600SemiBold" }]}>Google</Text>
              </>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => handleOAuth("apple")}
            disabled={!!socialLoading}
            style={[styles.socialBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
          >
            {socialLoading === "apple" ? (
              <ActivityIndicator size="small" color={colors.mutedForeground} />
            ) : (
              <>
                <Feather name="aperture" size={18} color={colors.foreground} />
                <Text style={[styles.socialBtnText, { color: colors.foreground, fontFamily: "Inter_600SemiBold" }]}>Apple</Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        {/* Divider */}
        <View style={styles.divider}>
          <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
          <Text style={[styles.dividerText, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>or sign up with email</Text>
          <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
        </View>

        <Text style={[styles.label, { color: colors.mutedForeground, fontFamily: "Inter_500Medium" }]}>Email</Text>
        <TextInput
          style={[styles.input, { backgroundColor: colors.surface, borderColor: colors.border, color: colors.foreground, fontFamily: "Inter_400Regular" }]}
          value={email}
          onChangeText={setEmail}
          placeholder="you@example.com"
          placeholderTextColor={colors.mutedForeground}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
        />

        <Text style={[styles.label, { color: colors.mutedForeground, fontFamily: "Inter_500Medium" }]}>Password</Text>
        <View style={styles.passwordRow}>
          <TextInput
            style={[
              styles.input,
              styles.passwordInput,
              { backgroundColor: colors.surface, borderColor: colors.border, color: colors.foreground, fontFamily: "Inter_400Regular" },
            ]}
            value={password}
            onChangeText={setPassword}
            placeholder="Create a password"
            placeholderTextColor={colors.mutedForeground}
            secureTextEntry={!showPassword}
          />
          <TouchableOpacity
            onPress={() => setShowPassword((v) => !v)}
            style={[styles.eyeBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
          >
            <Feather name={showPassword ? "eye-off" : "eye"} size={18} color={colors.mutedForeground} />
          </TouchableOpacity>
        </View>

        {!!error && (
          <View style={[styles.errorBanner, { backgroundColor: colors.rose + "15", borderColor: colors.rose + "30" }]}>
            <Feather name="alert-circle" size={14} color={colors.rose} />
            <Text style={[styles.errorText, { color: colors.rose, fontFamily: "Inter_400Regular" }]}>{error}</Text>
          </View>
        )}

        <TouchableOpacity
          onPress={handleSignUp}
          disabled={loading || !email || !password}
          style={[styles.primaryBtn, { backgroundColor: loading || !email || !password ? colors.primary + "60" : colors.primary }]}
        >
          {loading ? <ActivityIndicator color="#fff" /> : (
            <Text style={[styles.primaryBtnText, { fontFamily: "Inter_600SemiBold" }]}>Create Account</Text>
          )}
        </TouchableOpacity>

        <View style={styles.footer}>
          <Text style={[styles.footerText, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>
            Already have an account?{" "}
          </Text>
          <Link href="/(auth)/sign-in" asChild>
            <TouchableOpacity>
              <Text style={[styles.linkText, { color: colors.primary, fontFamily: "Inter_600SemiBold" }]}>Sign In</Text>
            </TouchableOpacity>
          </Link>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingHorizontal: 24, alignItems: "stretch" },
  iconBox: { width: 68, height: 68, borderRadius: 20, alignItems: "center", justifyContent: "center", marginBottom: 24, alignSelf: "center" },
  title: { fontSize: 28, textAlign: "center", marginBottom: 8 },
  subtitle: { fontSize: 15, textAlign: "center", marginBottom: 28, lineHeight: 22 },
  socialRow: { flexDirection: "row", gap: 12, marginBottom: 20 },
  socialBtn: { flex: 1, height: 52, borderRadius: 14, borderWidth: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  googleLetter: { width: 20, height: 20, borderRadius: 10, backgroundColor: "#fff", textAlign: "center", lineHeight: 20, fontSize: 12, fontWeight: "700", color: "#4285F4", overflow: "hidden" },
  socialBtnText: { fontSize: 15 },
  divider: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 20 },
  dividerLine: { flex: 1, height: 1 },
  dividerText: { fontSize: 12 },
  label: { fontSize: 13, marginBottom: 8 },
  input: { height: 50, borderRadius: 14, borderWidth: 1, paddingHorizontal: 14, fontSize: 16, marginBottom: 14 },
  passwordRow: { flexDirection: "row", gap: 8, marginBottom: 14 },
  passwordInput: { flex: 1, marginBottom: 0 },
  eyeBtn: { width: 50, height: 50, borderRadius: 14, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  errorBanner: { flexDirection: "row", gap: 8, alignItems: "center", borderRadius: 12, borderWidth: 1, padding: 12, marginBottom: 12 },
  errorText: { fontSize: 13, flex: 1 },
  primaryBtn: { height: 52, borderRadius: 14, alignItems: "center", justifyContent: "center", marginTop: 4 },
  primaryBtnText: { color: "#fff", fontSize: 17 },
  footer: { flexDirection: "row", justifyContent: "center", alignItems: "center", marginTop: 24 },
  footerText: { fontSize: 14 },
  linkText: { fontSize: 14 },
  resendBtn: { marginTop: 16, alignItems: "center" },
});
