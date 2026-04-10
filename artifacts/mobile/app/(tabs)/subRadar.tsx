import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Modal,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  TouchableWithoutFeedback,
  Keyboard,
  Alert,
  ActivityIndicator,
  RefreshControl,
} from "react-native";
import Animated, { FadeInDown, FadeInRight } from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import { Feather } from "@expo/vector-icons";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useColors } from "@/hooks/useColors";
import { GlassCard } from "@/components/GlassCard";
import { ScreenWrapper } from "@/components/ScreenWrapper";
import { customFetch } from "@workspace/api-client-react";

interface Subscription {
  id: number;
  userId: string;
  name: string;
  amountInr: number;
  billingCycle: "monthly" | "quarterly" | "annually";
  category: string;
  isTrial: boolean;
  trialEndDate: string | null;
  usageFrequency: "daily" | "weekly" | "rarely" | "never";
  isShared: boolean;
  lastMarkedActive: string | null;
  nextBillingDate: string;
  notes: string | null;
  createdAt: string;
}

function formatINR(n: number): string {
  return "₹" + Math.round(n).toLocaleString("en-IN");
}

function monthlyAmount(sub: Subscription): number {
  if (sub.billingCycle === "quarterly") return sub.amountInr / 3;
  if (sub.billingCycle === "annually") return sub.amountInr / 12;
  return sub.amountInr;
}

function isZombie(sub: Subscription): boolean {
  if (sub.usageFrequency === "never") return true;
  if (!sub.lastMarkedActive) {
    const created = new Date(sub.createdAt).getTime();
    const days = (Date.now() - created) / (1000 * 60 * 60 * 24);
    return days > 30 && sub.usageFrequency === "rarely";
  }
  const days = (Date.now() - new Date(sub.lastMarkedActive).getTime()) / (1000 * 60 * 60 * 24);
  return days > 30;
}

const CYCLE_LABELS: Record<string, string> = { monthly: "/mo", quarterly: "/qtr", annually: "/yr" };

const POPULAR = [
  { name: "Netflix", amount: 649, category: "Entertainment" },
  { name: "Spotify", amount: 119, category: "Entertainment" },
  { name: "Amazon Prime", amount: 299, category: "Entertainment" },
  { name: "Hotstar", amount: 299, category: "Entertainment" },
  { name: "YouTube Premium", amount: 189, category: "Entertainment" },
  { name: "Notion Pro", amount: 240, category: "Productivity" },
  { name: "Canva Pro", amount: 499, category: "Productivity" },
  { name: "Google One 100GB", amount: 130, category: "Cloud" },
  { name: "LinkedIn Premium", amount: 2599, category: "Education" },
];

const SUBS_QUERY_KEY = ["/api/subscriptions"] as const;

function useSubscriptions() {
  return useQuery<Subscription[]>({
    queryKey: SUBS_QUERY_KEY,
    queryFn: () => customFetch("/api/subscriptions"),
  });
}

function useDeleteSubscription() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => customFetch(`/api/subscriptions/${id}`, { method: "DELETE" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: SUBS_QUERY_KEY }),
  });
}

function useMarkSubActive() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      customFetch(`/api/subscriptions/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ usageFrequency: "weekly" }),
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: SUBS_QUERY_KEY }),
  });
}

function useAddSubscription() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: object) =>
      customFetch("/api/subscriptions", { method: "POST", body: JSON.stringify(body) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: SUBS_QUERY_KEY }),
  });
}

interface AddSubForm {
  name: string;
  amount: string;
  billingCycle: "monthly" | "quarterly" | "annually";
  category: string;
}

function SubItem({ sub, onDelete, onMarkUsed }: { sub: Subscription; onDelete: () => void; onMarkUsed: () => void }) {
  const colors = useColors();
  const zombie = isZombie(sub);
  const monthly = monthlyAmount(sub);

  return (
    <Animated.View entering={FadeInRight.springify()}>
      <GlassCard style={[styles.subItem, zombie && { borderColor: colors.rose + "40" }]}>
        <View style={styles.subRow}>
          <View style={[styles.subIcon, { backgroundColor: zombie ? colors.rose + "20" : colors.primary + "20" }]}>
            <Feather name={zombie ? "alert-triangle" : "credit-card"} size={16} color={zombie ? colors.rose : colors.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <View style={styles.subNameRow}>
              <Text style={[styles.subName, { color: colors.foreground, fontFamily: "Inter_600SemiBold" }]}>
                {sub.name}
              </Text>
              {zombie && (
                <View style={[styles.zombieChip, { backgroundColor: colors.rose + "20" }]}>
                  <Text style={[styles.zombieText, { color: colors.rose, fontFamily: "Inter_600SemiBold" }]}>Zombie</Text>
                </View>
              )}
              {sub.isTrial && (
                <View style={[styles.zombieChip, { backgroundColor: colors.amber + "20" }]}>
                  <Text style={[styles.zombieText, { color: colors.amber, fontFamily: "Inter_600SemiBold" }]}>Trial</Text>
                </View>
              )}
            </View>
            <Text style={[styles.subCat, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>
              {sub.category} · {sub.billingCycle} · {sub.usageFrequency}
            </Text>
          </View>
          <View style={styles.subAmounts}>
            <Text style={[styles.subAmount, { color: colors.foreground, fontFamily: "Inter_700Bold" }]}>
              {formatINR(sub.amountInr)}{CYCLE_LABELS[sub.billingCycle]}
            </Text>
            <Text style={[styles.subMonthly, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>
              {formatINR(monthly)}/mo
            </Text>
          </View>
        </View>
        <View style={styles.subActions}>
          <TouchableOpacity
            onPress={onMarkUsed}
            style={[styles.actionBtn, { backgroundColor: colors.emerald + "15", borderColor: colors.emerald + "30" }]}
          >
            <Feather name="check" size={14} color={colors.emerald} />
            <Text style={[styles.actionBtnText, { color: colors.emerald, fontFamily: "Inter_500Medium" }]}>Used</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={onDelete}
            style={[styles.actionBtn, { backgroundColor: colors.rose + "15", borderColor: colors.rose + "30" }]}
          >
            <Feather name="trash-2" size={14} color={colors.rose} />
            <Text style={[styles.actionBtnText, { color: colors.rose, fontFamily: "Inter_500Medium" }]}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </GlassCard>
    </Animated.View>
  );
}

export default function SubRadarScreen() {
  const colors = useColors();
  const { data: subscriptions = [], isLoading, isFetching, refetch } = useSubscriptions();
  const deleteSub = useDeleteSubscription();
  const markActive = useMarkSubActive();
  const addSub = useAddSubscription();

  const [modalVisible, setModalVisible] = useState(false);
  const [form, setForm] = useState<AddSubForm>({ name: "", amount: "", billingCycle: "monthly", category: "Entertainment" });

  const totalMonthly = subscriptions.reduce((s, sub) => s + monthlyAmount(sub), 0);
  const annualDrain = totalMonthly * 12;
  const zombies = subscriptions.filter(isZombie);

  function openModal() {
    setForm({ name: "", amount: "", billingCycle: "monthly", category: "Entertainment" });
    setModalVisible(true);
  }

  async function handleAdd() {
    if (!form.name || !form.amount) return;
    const today = new Date();
    today.setMonth(today.getMonth() + 1);
    await addSub.mutateAsync({
      name: form.name,
      amountInr: parseFloat(form.amount) || 0,
      billingCycle: form.billingCycle,
      category: form.category,
      isTrial: false,
      trialEndDate: null,
      usageFrequency: "daily",
      isShared: false,
      sharedWith: null,
      myShare: null,
      notes: null,
      nextBillingDate: today.toISOString().split("T")[0],
    });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setModalVisible(false);
  }

  function confirmDelete(id: number, name: string) {
    Alert.alert("Cancel Subscription", `Remove ${name} from SubRadar?`, [
      { text: "Keep", style: "cancel" },
      {
        text: "Remove", style: "destructive",
        onPress: () => {
          deleteSub.mutate(id);
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        },
      },
    ]);
  }

  function selectPopular(p: typeof POPULAR[0]) {
    setForm((f) => ({ ...f, name: p.name, amount: String(p.amount), category: p.category }));
  }

  return (
    <ScreenWrapper refreshControl={
      <RefreshControl refreshing={isFetching && !isLoading} onRefresh={refetch} tintColor={colors.primary} />
    }>
      <Animated.View entering={FadeInDown.delay(50).springify()}>
        <View style={styles.header}>
          <View>
            <Text style={[styles.title, { color: colors.foreground, fontFamily: "Inter_700Bold" }]}>SubRadar</Text>
            <Text style={[styles.subtitle, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>Hunt zombie subscriptions</Text>
          </View>
          <TouchableOpacity onPress={openModal} style={[styles.addBtn, { backgroundColor: colors.primary }]}>
            <Feather name="plus" size={22} color="#fff" />
          </TouchableOpacity>
        </View>
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(100).springify()}>
        <View style={styles.statsRow}>
          <GlassCard style={styles.stat}>
            <Text style={[styles.statVal, { color: colors.foreground, fontFamily: "Inter_700Bold" }]}>{formatINR(totalMonthly)}</Text>
            <Text style={[styles.statLbl, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>/month</Text>
          </GlassCard>
          <GlassCard style={styles.stat}>
            <Text style={[styles.statVal, { color: colors.amber, fontFamily: "Inter_700Bold" }]}>{formatINR(annualDrain)}</Text>
            <Text style={[styles.statLbl, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>annual drain</Text>
          </GlassCard>
          <GlassCard style={[styles.stat, zombies.length > 0 && { borderColor: colors.rose + "50" }]}>
            <Text style={[styles.statVal, { color: zombies.length > 0 ? colors.rose : colors.emerald, fontFamily: "Inter_700Bold" }]}>{zombies.length}</Text>
            <Text style={[styles.statLbl, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>zombies</Text>
          </GlassCard>
        </View>
      </Animated.View>

      {isLoading ? (
        <View style={styles.loadingBox}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : subscriptions.length === 0 ? (
        <Animated.View entering={FadeInDown.delay(150).springify()}>
          <GlassCard style={styles.emptyCard}>
            <Feather name="radio" size={36} color={colors.mutedForeground} />
            <Text style={[styles.emptyTitle, { color: colors.foreground, fontFamily: "Inter_600SemiBold" }]}>No subscriptions tracked</Text>
            <Text style={[styles.emptyText, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>Add subscriptions to track monthly drain</Text>
            <TouchableOpacity onPress={openModal} style={[styles.emptyBtn, { backgroundColor: colors.primary }]}>
              <Text style={[styles.emptyBtnText, { fontFamily: "Inter_600SemiBold" }]}>Add First Subscription</Text>
            </TouchableOpacity>
          </GlassCard>
        </Animated.View>
      ) : (
        subscriptions.map((sub) => (
          <SubItem
            key={sub.id}
            sub={sub}
            onDelete={() => confirmDelete(sub.id, sub.name)}
            onMarkUsed={() => {
              markActive.mutate(sub.id);
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            }}
          />
        ))
      )}

      <Modal visible={modalVisible} transparent animationType="slide">
        <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
          <View style={styles.overlay}>
            <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"}>
              <View style={[styles.sheet, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <View style={styles.sheetHeader}>
                  <Text style={[styles.sheetTitle, { color: colors.foreground, fontFamily: "Inter_700Bold" }]}>Add Subscription</Text>
                  <TouchableOpacity onPress={() => setModalVisible(false)}>
                    <Feather name="x" size={22} color={colors.mutedForeground} />
                  </TouchableOpacity>
                </View>

                <Text style={[styles.sheetLabel, { color: colors.mutedForeground, fontFamily: "Inter_500Medium" }]}>Quick Add</Text>
                <FlatList
                  data={POPULAR}
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  keyExtractor={(_, i) => String(i)}
                  renderItem={({ item }) => (
                    <TouchableOpacity
                      onPress={() => selectPopular(item)}
                      style={[styles.popularChip, {
                        backgroundColor: form.name === item.name ? colors.primary + "30" : colors.surface,
                        borderColor: form.name === item.name ? colors.primary + "60" : colors.border,
                      }]}
                    >
                      <Text style={[styles.popularChipText, { color: form.name === item.name ? colors.primary : colors.foreground, fontFamily: "Inter_500Medium" }]}>
                        {item.name}
                      </Text>
                    </TouchableOpacity>
                  )}
                  contentContainerStyle={{ paddingBottom: 12 }}
                />

                <Text style={[styles.sheetLabel, { color: colors.mutedForeground, fontFamily: "Inter_500Medium" }]}>Name</Text>
                <TextInput
                  style={[styles.sheetInput, { backgroundColor: colors.surface, borderColor: colors.border, color: colors.foreground, fontFamily: "Inter_400Regular" }]}
                  value={form.name}
                  onChangeText={(t) => setForm((f) => ({ ...f, name: t }))}
                  placeholder="e.g. Spotify"
                  placeholderTextColor={colors.mutedForeground}
                />

                <View style={styles.twoCol}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.sheetLabel, { color: colors.mutedForeground, fontFamily: "Inter_500Medium" }]}>Amount (₹)</Text>
                    <TextInput
                      style={[styles.sheetInput, { backgroundColor: colors.surface, borderColor: colors.border, color: colors.foreground, fontFamily: "Inter_400Regular" }]}
                      value={form.amount}
                      onChangeText={(t) => setForm((f) => ({ ...f, amount: t }))}
                      keyboardType="numeric"
                      placeholder="119"
                      placeholderTextColor={colors.mutedForeground}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.sheetLabel, { color: colors.mutedForeground, fontFamily: "Inter_500Medium" }]}>Billing</Text>
                    <View style={styles.cycleRow}>
                      {(["monthly", "quarterly", "annually"] as const).map((c) => (
                        <TouchableOpacity
                          key={c}
                          onPress={() => setForm((f) => ({ ...f, billingCycle: c }))}
                          style={[styles.cycleBtn, {
                            backgroundColor: form.billingCycle === c ? colors.primary + "25" : colors.surface,
                            borderColor: form.billingCycle === c ? colors.primary + "50" : colors.border,
                          }]}
                        >
                          <Text style={[styles.cycleBtnText, { color: form.billingCycle === c ? colors.primary : colors.mutedForeground, fontFamily: "Inter_500Medium" }]}>
                            {c[0].toUpperCase() + c.slice(1, 3)}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </View>
                </View>

                <TouchableOpacity
                  onPress={handleAdd}
                  disabled={addSub.isPending || !form.name || !form.amount}
                  style={[styles.addSubBtn, { backgroundColor: (!form.name || !form.amount || addSub.isPending) ? colors.primary + "60" : colors.primary }]}
                >
                  {addSub.isPending ? <ActivityIndicator color="#fff" /> : (
                    <Text style={[styles.addSubBtnText, { fontFamily: "Inter_600SemiBold" }]}>Add to Vault</Text>
                  )}
                </TouchableOpacity>
              </View>
            </KeyboardAvoidingView>
          </View>
        </TouchableWithoutFeedback>
      </Modal>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 20 },
  title: { fontSize: 26, marginBottom: 4 },
  subtitle: { fontSize: 14 },
  addBtn: { width: 44, height: 44, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  statsRow: { flexDirection: "row", gap: 10, marginBottom: 16 },
  stat: { flex: 1, alignItems: "center", paddingVertical: 14 },
  statVal: { fontSize: 16, textAlign: "center" },
  statLbl: { fontSize: 11, textAlign: "center", marginTop: 2 },
  loadingBox: { alignItems: "center", paddingVertical: 60 },
  emptyCard: { alignItems: "center", gap: 12, paddingVertical: 36 },
  emptyTitle: { fontSize: 17 },
  emptyText: { fontSize: 14, textAlign: "center" },
  emptyBtn: { paddingHorizontal: 24, paddingVertical: 12, borderRadius: 12, marginTop: 8 },
  emptyBtnText: { color: "#fff", fontSize: 15 },
  subItem: { marginBottom: 10 },
  subRow: { flexDirection: "row", alignItems: "flex-start", gap: 12, marginBottom: 10 },
  subIcon: { width: 36, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  subNameRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 2, flexWrap: "wrap" },
  subName: { fontSize: 15 },
  zombieChip: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 8 },
  zombieText: { fontSize: 10 },
  subCat: { fontSize: 12 },
  subAmounts: { alignItems: "flex-end" },
  subAmount: { fontSize: 15 },
  subMonthly: { fontSize: 11, marginTop: 2 },
  subActions: { flexDirection: "row", gap: 8 },
  actionBtn: { flex: 1, height: 34, borderRadius: 10, borderWidth: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
  actionBtnText: { fontSize: 13 },
  overlay: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.6)" },
  sheet: { borderRadius: 24, borderWidth: 1, padding: 20, margin: 12, marginBottom: 32 },
  sheetHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 16 },
  sheetTitle: { fontSize: 18 },
  sheetLabel: { fontSize: 12, marginBottom: 6 },
  sheetInput: { height: 44, borderRadius: 12, borderWidth: 1, paddingHorizontal: 12, fontSize: 15, marginBottom: 12 },
  twoCol: { flexDirection: "row", gap: 12 },
  cycleRow: { flexDirection: "row", gap: 6, marginBottom: 12 },
  cycleBtn: { flex: 1, paddingVertical: 10, borderRadius: 10, borderWidth: 1, alignItems: "center" },
  cycleBtnText: { fontSize: 11 },
  popularChip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10, borderWidth: 1, marginRight: 8 },
  popularChipText: { fontSize: 13 },
  addSubBtn: { height: 50, borderRadius: 14, alignItems: "center", justifyContent: "center", marginTop: 4 },
  addSubBtnText: { color: "#fff", fontSize: 16 },
});
