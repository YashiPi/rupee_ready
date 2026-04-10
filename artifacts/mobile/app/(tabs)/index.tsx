import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Modal,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  TouchableWithoutFeedback,
  ActivityIndicator,
  RefreshControl,
} from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import { Feather } from "@expo/vector-icons";
import Svg, { G, Path, Rect, Text as SvgText, Line } from "react-native-svg";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useUser } from "@clerk/expo";
import { useColors } from "@/hooks/useColors";
import { GlassCard } from "@/components/GlassCard";
import { ScreenWrapper } from "@/components/ScreenWrapper";
import {
  getGetDashboardSummaryQueryOptions,
  useCreateExpense,
  useCreateIncome,
} from "@workspace/api-client-react";
import type {
  DashboardTopGoalItem,
  DashboardExpensesByCategoryItem,
  DashboardMonthlyFlowItem,
} from "@workspace/api-client-react";

function formatINR(n: number): string {
  if (n >= 100000) return `₹${(n / 100000).toFixed(1)}L`;
  if (n >= 1000) return `₹${(n / 1000).toFixed(1)}K`;
  return `₹${Math.round(n)}`;
}

// ─── Donut Chart ─────────────────────────────────────────────────────────────

const DONUT_COLORS = ["#8b5cf6", "#06b6d4", "#f59e0b", "#10b981", "#f43f5e", "#6366f1", "#ec4899", "#84cc16"];

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function donutSlice(cx: number, cy: number, outerR: number, innerR: number, startDeg: number, endDeg: number): string {
  const o1 = polarToCartesian(cx, cy, outerR, startDeg);
  const o2 = polarToCartesian(cx, cy, outerR, endDeg);
  const i1 = polarToCartesian(cx, cy, innerR, endDeg);
  const i2 = polarToCartesian(cx, cy, innerR, startDeg);
  const large = endDeg - startDeg > 180 ? 1 : 0;
  return [
    `M ${o1.x} ${o1.y}`,
    `A ${outerR} ${outerR} 0 ${large} 1 ${o2.x} ${o2.y}`,
    `L ${i1.x} ${i1.y}`,
    `A ${innerR} ${innerR} 0 ${large} 0 ${i2.x} ${i2.y}`,
    "Z",
  ].join(" ");
}

function CategoryDonutChart({ data, total }: { data: DashboardExpensesByCategoryItem[]; total: number }) {
  const colors = useColors();
  const cx = 80; const cy = 80; const outerR = 72; const innerR = 46;
  let angle = 0;
  const slices = data.slice(0, 6).map((d, i) => {
    const sweep = (d.total / total) * 360;
    const path = donutSlice(cx, cy, outerR, innerR, angle, angle + sweep - 1);
    angle += sweep;
    return { ...d, path, color: DONUT_COLORS[i % DONUT_COLORS.length] };
  });

  return (
    <View style={dc.wrap}>
      <Svg width={160} height={160}>
        <G>
          {slices.map((s, i) => <Path key={i} d={s.path} fill={s.color} />)}
        </G>
        <SvgText x={cx} y={cy - 6} fill={colors.foreground} fontSize={18} fontWeight="700" textAnchor="middle">{formatINR(total)}</SvgText>
        <SvgText x={cx} y={cy + 12} fill={colors.mutedForeground} fontSize={10} textAnchor="middle">this month</SvgText>
      </Svg>
      <View style={dc.legend}>
        {slices.map((s, i) => (
          <View key={i} style={dc.legendRow}>
            <View style={[dc.dot, { backgroundColor: s.color }]} />
            <Text style={[dc.legendLabel, { color: colors.mutedForeground }]} numberOfLines={1}>{s.category}</Text>
            <Text style={[dc.legendValue, { color: colors.foreground }]}>{s.percentage}%</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const dc = StyleSheet.create({
  wrap: { flexDirection: "row", alignItems: "center", gap: 12 },
  legend: { flex: 1, gap: 7 },
  legendRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4, flexShrink: 0 },
  legendLabel: { flex: 1, fontSize: 12, fontFamily: "Inter_400Regular" },
  legendValue: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
});

// ─── Monthly Flow Chart ───────────────────────────────────────────────────────

function MonthlyFlowChart({ data }: { data: DashboardMonthlyFlowItem[] }) {
  const colors = useColors();
  const W = 300; const H = 140; const padL = 36; const padB = 24; const padT = 10;
  const chartW = W - padL - 8;
  const chartH = H - padB - padT;
  const maxVal = Math.max(...data.flatMap((d) => [d.income, d.expenses]), 1);
  const barW = (chartW / data.length) * 0.35;
  const gap = (chartW / data.length) * 0.1;

  return (
    <View style={{ alignItems: "center" }}>
      <Svg width={W} height={H}>
        {/* Y-axis gridlines */}
        {[0, 0.5, 1].map((f) => {
          const y = padT + chartH * (1 - f);
          return (
            <G key={f}>
              <Line x1={padL} y1={y} x2={padL + chartW} y2={y} stroke={colors.border} strokeWidth={0.5} strokeDasharray="3 3" />
              <SvgText x={padL - 4} y={y + 4} fill={colors.mutedForeground} fontSize={8} textAnchor="end">{formatINR(maxVal * f)}</SvgText>
            </G>
          );
        })}

        {data.map((d, i) => {
          const slotW = chartW / data.length;
          const slotX = padL + i * slotW;
          const incH = Math.max((d.income / maxVal) * chartH, 1);
          const expH = Math.max((d.expenses / maxVal) * chartH, 1);
          const incX = slotX + gap;
          const expX = incX + barW + gap;

          return (
            <G key={i}>
              <Rect x={incX} y={padT + chartH - incH} width={barW} height={incH} fill={colors.emerald} opacity={0.85} rx={2} />
              <Rect x={expX} y={padT + chartH - expH} width={barW} height={expH} fill={colors.rose} opacity={0.85} rx={2} />
              <SvgText x={slotX + slotW / 2} y={H - 6} fill={colors.mutedForeground} fontSize={9} textAnchor="middle">{d.month}</SvgText>
            </G>
          );
        })}
      </Svg>

      {/* Legend */}
      <View style={{ flexDirection: "row", gap: 20, marginTop: 4 }}>
        {[{ label: "Income", color: colors.emerald }, { label: "Expenses", color: colors.rose }].map((l) => (
          <View key={l.label} style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
            <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: l.color }} />
            <Text style={{ fontSize: 11, color: colors.mutedForeground, fontFamily: "Inter_400Regular" }}>{l.label}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

// ─── Savings Rate Ring ────────────────────────────────────────────────────────

function SavingsRing({ rate, income, savings }: { rate: number; income: number; savings: number }) {
  const colors = useColors();
  const cx = 60; const cy = 60; const R = 50; const r = 34;
  const clamped = Math.max(0, Math.min(100, rate));
  const endDeg = clamped * 3.599;
  const path = clamped >= 99.9 ? donutSlice(cx, cy, R, r, 0, 359.9) : donutSlice(cx, cy, R, r, 0, endDeg);
  const trackPath = donutSlice(cx, cy, R, r, 0, 359.9);
  const color = rate >= 20 ? colors.emerald : rate >= 10 ? colors.amber : colors.rose;

  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 16 }}>
      <Svg width={120} height={120}>
        <Path d={trackPath} fill={colors.surface} />
        {clamped > 0 && <Path d={path} fill={color} />}
        <SvgText x={cx} y={cy - 6} fill={colors.foreground} fontSize={18} fontWeight="700" textAnchor="middle">{Math.round(rate)}%</SvgText>
        <SvgText x={cx} y={cy + 10} fill={colors.mutedForeground} fontSize={9} textAnchor="middle">saved</SvgText>
      </Svg>
      <View style={{ flex: 1, gap: 10 }}>
        <View>
          <Text style={{ fontSize: 11, color: colors.mutedForeground, fontFamily: "Inter_400Regular", marginBottom: 2 }}>Monthly Income</Text>
          <Text style={{ fontSize: 16, color: colors.emerald, fontFamily: "Inter_700Bold" }}>{formatINR(income)}</Text>
        </View>
        <View>
          <Text style={{ fontSize: 11, color: colors.mutedForeground, fontFamily: "Inter_400Regular", marginBottom: 2 }}>{savings >= 0 ? "Net Savings" : "Deficit"}</Text>
          <Text style={{ fontSize: 16, color: savings >= 0 ? colors.emerald : colors.rose, fontFamily: "Inter_700Bold" }}>{formatINR(Math.abs(savings))}</Text>
        </View>
        <View style={[{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: 20, alignSelf: "flex-start", backgroundColor: color + "20" }]}>
          <Text style={{ fontSize: 11, color, fontFamily: "Inter_600SemiBold" }}>
            {rate >= 20 ? "On Track" : rate >= 10 ? "Could be better" : "Save more"}
          </Text>
        </View>
      </View>
    </View>
  );
}

// ─── Health Ring ─────────────────────────────────────────────────────────────

function HealthRing({ score, grade }: { score: number; grade: string }) {
  const colors = useColors();
  const color =
    score === 0 ? colors.mutedForeground :
    score >= 80 ? colors.emerald : score >= 60 ? colors.amber : colors.rose;

  return (
    <View style={styles.ringContainer}>
      <View style={[styles.ring, { borderColor: color + "30" }]}>
        <View style={[styles.ringInner, { borderColor: score === 0 ? colors.border : color }]}>
          <Text style={[styles.scoreText, { color, fontFamily: "Inter_700Bold" }]}>
            {score === 0 ? "—" : score}
          </Text>
          <Text style={[styles.scoreGrade, { color: colors.mutedForeground, fontFamily: "Inter_500Medium" }]}>
            {score === 0 ? "No data" : `Grade ${grade}`}
          </Text>
        </View>
      </View>
    </View>
  );
}

// ─── Main ─────────────────────────────────────────────────────────────────────

type AddType = "expense" | "income";
const EXPENSE_CATEGORIES = ["Food", "Travel", "Shopping", "Entertainment", "Subscriptions", "Utilities", "Education", "Healthcare", "Rent", "Other"];
const INCOME_SOURCES = ["Salary", "Freelance", "Business", "Investment", "Gift", "Other"];

export default function DashboardScreen() {
  const colors = useColors();
  const qc = useQueryClient();
  const { user } = useUser();

  const { data, isLoading, isError, refetch, isFetching } = useQuery(getGetDashboardSummaryQueryOptions());
  const createExpense = useCreateExpense();
  const createIncome = useCreateIncome();

  const [modalVisible, setModalVisible] = useState(false);
  const [addType, setAddType] = useState<AddType>("expense");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [category, setCategory] = useState("Food");

  const today = new Date().toISOString().split("T")[0];

  function openAdd(type: AddType) {
    setAddType(type);
    setAmount("");
    setNote("");
    setCategory(type === "expense" ? "Food" : "Salary");
    setModalVisible(true);
  }

  async function saveTransaction() {
    const amt = parseFloat(amount);
    if (!amt || amt <= 0) return;
    if (addType === "expense") {
      await createExpense.mutateAsync({ amount: amt, category, note: note || category, date: today, paymentMethod: "UPI" });
    } else {
      await createIncome.mutateAsync({ amount: amt, source: category, note: note || category, date: today, isFixed: false });
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    qc.invalidateQueries({ queryKey: getGetDashboardSummaryQueryOptions().queryKey });
    setModalVisible(false);
  }

  const isSaving = createExpense.isPending || createIncome.isPending;
  const categories = addType === "expense" ? EXPENSE_CATEGORIES : INCOME_SOURCES;

  const healthScore = data?.healthScore ?? 0;
  const healthGrade = data?.healthGrade ?? "—";
  const income = data?.currentMonth?.income ?? 0;
  const expenses = data?.currentMonth?.expenses ?? 0;
  const savings = data?.currentMonth?.savings ?? 0;
  const savingsRate = data?.currentMonth?.savingsRate ?? 0;
  const nudge = data?.aiNudge ?? "Loading your financial snapshot…";
  const hasData = data?.hasData ?? false;
  const firstName = user?.firstName ?? "";
  const expensesByCategory: DashboardExpensesByCategoryItem[] = data?.expensesByCategory ?? [];
  const monthlyFlow: DashboardMonthlyFlowItem[] = data?.monthlyFlow ?? [];

  return (
    <ScreenWrapper scrollable refreshControl={
      <RefreshControl refreshing={isFetching && !isLoading} onRefresh={refetch} tintColor={colors.primary} />
    }>
      <Animated.View entering={FadeInDown.delay(50).springify()}>
        <View style={styles.header}>
          <View>
            <Text style={[styles.greeting, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>
              {firstName ? `Hello, ${firstName}` : "Good morning"}
            </Text>
            <Text style={[styles.title, { color: colors.foreground, fontFamily: "Inter_700Bold" }]}>RupeeReady</Text>
          </View>
          <View style={styles.headerBtns}>
            <TouchableOpacity onPress={() => openAdd("income")} style={[styles.iconBtn, { backgroundColor: colors.emerald + "20", borderColor: colors.emerald + "40" }]}>
              <Feather name="plus" size={18} color={colors.emerald} />
            </TouchableOpacity>
            <TouchableOpacity onPress={() => openAdd("expense")} style={[styles.iconBtn, { backgroundColor: colors.rose + "20", borderColor: colors.rose + "40" }]}>
              <Feather name="minus" size={18} color={colors.rose} />
            </TouchableOpacity>
          </View>
        </View>
      </Animated.View>

      {isLoading ? (
        <View style={styles.loadingBox}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={[styles.loadingText, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>Loading your data…</Text>
        </View>
      ) : isError ? (
        <GlassCard style={styles.errorCard} danger>
          <Feather name="alert-circle" size={24} color={colors.rose} />
          <Text style={[styles.errorTitle, { color: colors.foreground, fontFamily: "Inter_600SemiBold" }]}>Couldn't load data</Text>
          <TouchableOpacity onPress={() => refetch()} style={[styles.retryBtn, { backgroundColor: colors.primary }]}>
            <Text style={[styles.retryBtnText, { fontFamily: "Inter_500Medium" }]}>Retry</Text>
          </TouchableOpacity>
        </GlassCard>
      ) : (
        <>
          {/* Financial Health */}
          <Animated.View entering={FadeInDown.delay(100).springify()}>
            <GlassCard style={styles.healthCard} highlight>
              <Text style={[styles.sectionLabel, { color: colors.mutedForeground, fontFamily: "Inter_500Medium" }]}>FINANCIAL HEALTH SCORE</Text>
              <View style={styles.healthRow}>
                <HealthRing score={healthScore} grade={healthGrade} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.healthTitle, { color: colors.foreground, fontFamily: "Inter_700Bold" }]}>
                    {healthScore === 0 ? "No data yet" : healthScore >= 80 ? "Excellent" : healthScore >= 70 ? "Good" : healthScore >= 60 ? "Average" : "Needs work"}
                  </Text>
                  <Text style={[styles.healthSub, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>
                    {!hasData ? "Add income or expenses to start" : `${savingsRate.toFixed(0)}% savings rate`}
                  </Text>
                  {savings > 0 && (
                    <View style={[styles.savingsChip, { backgroundColor: colors.emerald + "20" }]}>
                      <Text style={[styles.savingsChipText, { color: colors.emerald, fontFamily: "Inter_600SemiBold" }]}>Saving {formatINR(savings)}/mo</Text>
                    </View>
                  )}
                </View>
              </View>
            </GlassCard>
          </Animated.View>

          {/* Stats Row */}
          <Animated.View entering={FadeInDown.delay(130).springify()}>
            <View style={styles.statsRow}>
              {[
                { icon: "trending-up" as const, value: income, label: "Income", color: colors.emerald },
                { icon: "trending-down" as const, value: expenses, label: "Expenses", color: colors.rose },
                { icon: "star" as const, value: Math.abs(savings), label: savings >= 0 ? "Saved" : "Deficit", color: savings >= 0 ? colors.emerald : colors.rose },
              ].map(({ icon, value, label, color }) => (
                <GlassCard key={label} style={styles.statCard}>
                  <Feather name={icon} size={18} color={color} />
                  <Text style={[styles.statValue, { color: colors.foreground, fontFamily: "Inter_700Bold" }]}>{formatINR(value)}</Text>
                  <Text style={[styles.statLabel, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>{label}</Text>
                </GlassCard>
              ))}
            </View>
          </Animated.View>

          {/* Savings Rate Ring */}
          {hasData && (
            <Animated.View entering={FadeInDown.delay(155).springify()}>
              <GlassCard style={styles.card}>
                <Text style={[styles.sectionLabel, { color: colors.mutedForeground, fontFamily: "Inter_500Medium" }]}>SAVINGS RATE</Text>
                <SavingsRing rate={savingsRate} income={income} savings={savings} />
              </GlassCard>
            </Animated.View>
          )}

          {/* Spending by Category Donut */}
          {expensesByCategory.length > 0 && (
            <Animated.View entering={FadeInDown.delay(175).springify()}>
              <GlassCard style={styles.card}>
                <Text style={[styles.sectionLabel, { color: colors.mutedForeground, fontFamily: "Inter_500Medium" }]}>SPENDING BY CATEGORY</Text>
                <CategoryDonutChart data={expensesByCategory} total={expenses} />
              </GlassCard>
            </Animated.View>
          )}

          {/* 6-Month Flow Chart */}
          {monthlyFlow.some((m) => m.income > 0 || m.expenses > 0) && (
            <Animated.View entering={FadeInDown.delay(195).springify()}>
              <GlassCard style={styles.card}>
                <Text style={[styles.sectionLabel, { color: colors.mutedForeground, fontFamily: "Inter_500Medium" }]}>6-MONTH INCOME vs EXPENSES</Text>
                <MonthlyFlowChart data={monthlyFlow} />
              </GlassCard>
            </Animated.View>
          )}

          {/* AI Nudge */}
          <Animated.View entering={FadeInDown.delay(215).springify()}>
            <GlassCard style={[styles.card, { padding: 14 }]}>
              <View style={styles.nudgeRow}>
                <View style={[styles.nudgeIcon, { backgroundColor: colors.indigo + "20" }]}>
                  <Feather name="zap" size={16} color={colors.indigo} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.nudgeLabel, { color: colors.indigo, fontFamily: "Inter_600SemiBold" }]}>AI Nudge</Text>
                  <Text style={[styles.nudgeText, { color: colors.foreground, fontFamily: "Inter_400Regular" }]}>{nudge}</Text>
                </View>
              </View>
            </GlassCard>
          </Animated.View>

          {/* Savings Goals */}
          {(data?.topGoals?.length ?? 0) > 0 && (
            <Animated.View entering={FadeInDown.delay(235).springify()}>
              <GlassCard style={styles.card}>
                <Text style={[styles.sectionLabel, { color: colors.mutedForeground, fontFamily: "Inter_500Medium" }]}>SAVINGS GOALS</Text>
                {data!.topGoals.map((g: DashboardTopGoalItem) => (
                  <View key={g.id} style={styles.goalRow}>
                    <Text style={[styles.goalName, { color: colors.foreground, fontFamily: "Inter_500Medium" }]}>{g.name}</Text>
                    <View style={[styles.goalTrack, { backgroundColor: colors.surface }]}>
                      <View style={{ flex: g.pct, height: 6, borderRadius: 3, backgroundColor: colors.primary }} />
                      <View style={{ flex: Math.max(100 - g.pct, 0) }} />
                    </View>
                    <Text style={[styles.goalPct, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>{g.pct}%</Text>
                  </View>
                ))}
              </GlassCard>
            </Animated.View>
          )}
        </>
      )}

      {/* Add Transaction Modal */}
      <Modal visible={modalVisible} transparent animationType="slide">
        <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
          <View style={styles.overlay}>
            <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"}>
              <View style={[styles.sheet, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <View style={styles.sheetHeader}>
                  <View style={styles.typeToggle}>
                    {(["expense", "income"] as AddType[]).map((t) => (
                      <TouchableOpacity
                        key={t}
                        onPress={() => setAddType(t)}
                        style={[styles.typeBtn, { backgroundColor: addType === t ? (t === "expense" ? colors.rose : colors.emerald) : colors.surface }]}
                      >
                        <Text style={[styles.typeBtnText, { color: addType === t ? "#fff" : colors.mutedForeground, fontFamily: "Inter_600SemiBold" }]}>
                          {t === "expense" ? "Expense" : "Income"}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                  <TouchableOpacity onPress={() => setModalVisible(false)}>
                    <Feather name="x" size={22} color={colors.mutedForeground} />
                  </TouchableOpacity>
                </View>

                <Text style={[styles.sheetLabel, { color: colors.mutedForeground, fontFamily: "Inter_500Medium" }]}>Amount (₹)</Text>
                <TextInput
                  style={[styles.sheetInput, { backgroundColor: colors.surface, borderColor: colors.border, color: colors.foreground, fontFamily: "Inter_600SemiBold", fontSize: 20 }]}
                  value={amount}
                  onChangeText={setAmount}
                  placeholder="0"
                  placeholderTextColor={colors.mutedForeground}
                  keyboardType="numeric"
                  autoFocus
                />

                <Text style={[styles.sheetLabel, { color: colors.mutedForeground, fontFamily: "Inter_500Medium" }]}>
                  {addType === "expense" ? "Category" : "Source"}
                </Text>
                <View style={styles.catGrid}>
                  {categories.slice(0, 6).map((c) => (
                    <TouchableOpacity
                      key={c}
                      onPress={() => setCategory(c)}
                      style={[styles.catChip, { backgroundColor: category === c ? colors.primary + "25" : colors.surface, borderColor: category === c ? colors.primary + "50" : colors.border }]}
                    >
                      <Text style={[styles.catText, { color: category === c ? colors.primary : colors.mutedForeground, fontFamily: "Inter_500Medium" }]}>{c}</Text>
                    </TouchableOpacity>
                  ))}
                </View>

                <Text style={[styles.sheetLabel, { color: colors.mutedForeground, fontFamily: "Inter_500Medium" }]}>Note (optional)</Text>
                <TextInput
                  style={[styles.sheetInput, { backgroundColor: colors.surface, borderColor: colors.border, color: colors.foreground, fontFamily: "Inter_400Regular" }]}
                  value={note}
                  onChangeText={setNote}
                  placeholder="Add a note"
                  placeholderTextColor={colors.mutedForeground}
                />

                <TouchableOpacity
                  onPress={saveTransaction}
                  disabled={isSaving || !amount}
                  style={[styles.saveBtn, { backgroundColor: !amount || isSaving ? colors.primary + "60" : addType === "expense" ? colors.rose : colors.emerald }]}
                >
                  {isSaving ? <ActivityIndicator color="#fff" /> : (
                    <Text style={[styles.saveBtnText, { fontFamily: "Inter_600SemiBold" }]}>Add {addType === "expense" ? "Expense" : "Income"}</Text>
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
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 20 },
  greeting: { fontSize: 14, marginBottom: 2 },
  title: { fontSize: 28 },
  headerBtns: { flexDirection: "row", gap: 8 },
  iconBtn: { width: 40, height: 40, borderRadius: 12, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  loadingBox: { alignItems: "center", paddingVertical: 60, gap: 16 },
  loadingText: { fontSize: 14 },
  errorCard: { alignItems: "center", gap: 12, paddingVertical: 32 },
  errorTitle: { fontSize: 16 },
  retryBtn: { paddingHorizontal: 24, paddingVertical: 10, borderRadius: 10 },
  retryBtnText: { color: "#fff", fontSize: 14 },
  healthCard: { marginBottom: 12 },
  card: { marginBottom: 12 },
  sectionLabel: { fontSize: 11, letterSpacing: 1.2, marginBottom: 12 },
  healthRow: { flexDirection: "row", alignItems: "center", gap: 16 },
  ringContainer: { alignItems: "center", justifyContent: "center" },
  ring: { width: 90, height: 90, borderRadius: 45, borderWidth: 6, alignItems: "center", justifyContent: "center" },
  ringInner: { width: 72, height: 72, borderRadius: 36, borderWidth: 3, alignItems: "center", justifyContent: "center" },
  scoreText: { fontSize: 24 },
  scoreGrade: { fontSize: 11, marginTop: 1 },
  healthTitle: { fontSize: 20, marginBottom: 4 },
  healthSub: { fontSize: 13, marginBottom: 8 },
  savingsChip: { alignSelf: "flex-start", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
  savingsChipText: { fontSize: 12 },
  nudgeRow: { flexDirection: "row", gap: 12, alignItems: "flex-start" },
  nudgeIcon: { width: 34, height: 34, borderRadius: 10, alignItems: "center", justifyContent: "center", marginTop: 2 },
  nudgeLabel: { fontSize: 11, letterSpacing: 0.5, marginBottom: 4 },
  nudgeText: { fontSize: 14, lineHeight: 20 },
  statsRow: { flexDirection: "row", gap: 10, marginBottom: 12 },
  statCard: { flex: 1, alignItems: "center", gap: 5, padding: 14 },
  statValue: { fontSize: 15 },
  statLabel: { fontSize: 11 },
  goalRow: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 10 },
  goalName: { fontSize: 13, width: 90 },
  goalTrack: { flex: 1, height: 6, borderRadius: 3, overflow: "hidden", flexDirection: "row" },
  goalPct: { fontSize: 12, width: 34, textAlign: "right" },
  overlay: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(0,0,0,0.6)" },
  sheet: { borderRadius: 24, borderWidth: 1, padding: 20, margin: 12, marginBottom: 32 },
  sheetHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 20 },
  typeToggle: { flexDirection: "row", gap: 8 },
  typeBtn: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 10 },
  typeBtnText: { fontSize: 14 },
  sheetLabel: { fontSize: 12, marginBottom: 8 },
  sheetInput: { height: 48, borderRadius: 12, borderWidth: 1, paddingHorizontal: 14, fontSize: 16, marginBottom: 14 },
  catGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 14 },
  catChip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10, borderWidth: 1 },
  catText: { fontSize: 12 },
  saveBtn: { height: 50, borderRadius: 14, alignItems: "center", justifyContent: "center", marginTop: 4 },
  saveBtnText: { color: "#fff", fontSize: 16 },
});
