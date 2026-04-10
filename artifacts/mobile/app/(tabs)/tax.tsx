import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import { Feather } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";
import { GlassCard } from "@/components/GlassCard";
import { ScreenWrapper } from "@/components/ScreenWrapper";

function formatINR(n: number): string {
  return "₹" + Math.round(n).toLocaleString("en-IN");
}

function computeNewRegimeTax(income: number): number {
  let t = income;
  if (t <= 400000) return 0;
  let tax = 0;
  if (t > 2400000) { tax += (t - 2400000) * 0.30; t = 2400000; }
  if (t > 2000000) { tax += (t - 2000000) * 0.25; t = 2000000; }
  if (t > 1600000) { tax += (t - 1600000) * 0.20; t = 1600000; }
  if (t > 1200000) { tax += (t - 1200000) * 0.15; t = 1200000; }
  if (t > 800000)  { tax += (t - 800000)  * 0.10; t = 800000;  }
  if (t > 400000)  { tax += (t - 400000)  * 0.05; }
  return tax;
}

function computeOldRegimeTax(income: number): number {
  let t = income;
  if (t <= 250000) return 0;
  let tax = 0;
  if (t > 1000000) { tax += (t - 1000000) * 0.30; t = 1000000; }
  if (t > 500000)  { tax += (t - 500000)  * 0.20; t = 500000;  }
  if (t > 250000)  { tax += (t - 250000)  * 0.05; }
  return tax;
}

interface TaxResult {
  grossIncome: number;
  standardDeduction: number;
  deduction80C: number;
  taxableIncome: number;
  baseTax: number;
  cess: number;
  totalTax: number;
  rebateApplied: boolean;
  effectiveTaxRate: number;
  regime: "new" | "old";
}

function computeTax(income: number, investments80C: number): { newResult: TaxResult; oldResult: TaxResult } {
  const stdNew = 75000;
  const stdOld = 50000;
  const ded80C = Math.min(investments80C, 150000);

  const taxableNew = Math.max(0, income - stdNew);
  let taxNew = computeNewRegimeTax(taxableNew);
  const newRebate = taxableNew <= 1200000;
  if (newRebate) taxNew = 0;
  const cessNew = Math.round(taxNew * 0.04);
  const totalNew = taxNew + cessNew;

  const taxableOld = Math.max(0, income - stdOld - ded80C);
  let taxOld = computeOldRegimeTax(taxableOld);
  const oldRebate = taxableOld <= 500000;
  if (oldRebate) taxOld = 0;
  const cessOld = Math.round(taxOld * 0.04);
  const totalOld = taxOld + cessOld;

  return {
    newResult: {
      grossIncome: income, standardDeduction: stdNew, deduction80C: 0,
      taxableIncome: taxableNew, baseTax: taxNew, cess: cessNew,
      totalTax: totalNew, rebateApplied: newRebate,
      effectiveTaxRate: income > 0 ? (totalNew / income) * 100 : 0,
      regime: "new",
    },
    oldResult: {
      grossIncome: income, standardDeduction: stdOld, deduction80C: ded80C,
      taxableIncome: taxableOld, baseTax: taxOld, cess: cessOld,
      totalTax: totalOld, rebateApplied: oldRebate,
      effectiveTaxRate: income > 0 ? (totalOld / income) * 100 : 0,
      regime: "old",
    },
  };
}

function TaxCard({ result, isBetter }: { result: TaxResult; isBetter: boolean }) {
  const colors = useColors();
  const label = result.regime === "new" ? "New Regime" : "Old Regime";
  return (
    <GlassCard
      style={[styles.taxCard, isBetter && { borderColor: colors.emerald + "50" }]}
      success={isBetter}
    >
      <View style={styles.taxCardHeader}>
        <Text style={[styles.taxCardTitle, { color: colors.foreground, fontFamily: "Inter_600SemiBold" }]}>
          {label}
        </Text>
        {isBetter && (
          <View style={[styles.badge, { backgroundColor: colors.emerald + "20" }]}>
            <Text style={[styles.badgeText, { color: colors.emerald, fontFamily: "Inter_600SemiBold" }]}>
              Better
            </Text>
          </View>
        )}
      </View>

      <View style={styles.taxRow}>
        <Text style={[styles.taxRowLabel, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>
          Gross Income
        </Text>
        <Text style={[styles.taxRowValue, { color: colors.foreground, fontFamily: "Inter_500Medium" }]}>
          {formatINR(result.grossIncome)}
        </Text>
      </View>
      <View style={styles.taxRow}>
        <Text style={[styles.taxRowLabel, { color: colors.emerald, fontFamily: "Inter_400Regular" }]}>
          Standard Deduction
        </Text>
        <Text style={[styles.taxRowValue, { color: colors.emerald, fontFamily: "Inter_500Medium" }]}>
          -{formatINR(result.standardDeduction)}
        </Text>
      </View>
      {result.regime === "old" && result.deduction80C > 0 && (
        <View style={styles.taxRow}>
          <Text style={[styles.taxRowLabel, { color: colors.emerald, fontFamily: "Inter_400Regular" }]}>
            80C Deductions
          </Text>
          <Text style={[styles.taxRowValue, { color: colors.emerald, fontFamily: "Inter_500Medium" }]}>
            -{formatINR(result.deduction80C)}
          </Text>
        </View>
      )}
      <View style={[styles.taxRow, styles.taxDivider, { borderColor: colors.border }]}>
        <Text style={[styles.taxRowLabel, { color: colors.foreground, fontFamily: "Inter_500Medium" }]}>
          Taxable Income
        </Text>
        <Text style={[styles.taxRowValue, { color: colors.foreground, fontFamily: "Inter_600SemiBold" }]}>
          {formatINR(result.taxableIncome)}
        </Text>
      </View>
      {result.rebateApplied && (
        <View style={styles.taxRow}>
          <Text style={[styles.taxRowLabel, { color: colors.emerald, fontFamily: "Inter_400Regular" }]}>
            Sec 87A Rebate
          </Text>
          <Text style={[styles.taxRowValue, { color: colors.emerald, fontFamily: "Inter_500Medium" }]}>
            Full Rebate
          </Text>
        </View>
      )}
      <View style={styles.taxRow}>
        <Text style={[styles.taxRowLabel, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>
          Effective Rate
        </Text>
        <Text style={[styles.taxRowValue, { color: colors.mutedForeground, fontFamily: "Inter_500Medium" }]}>
          {result.effectiveTaxRate.toFixed(1)}%
        </Text>
      </View>

      <View style={styles.totalBox}>
        <Text style={[styles.totalLabel, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>
          Total Tax (incl. 4% cess)
        </Text>
        <Text style={[styles.totalAmount, { color: isBetter ? colors.emerald : colors.foreground, fontFamily: "Inter_700Bold" }]}>
          {formatINR(result.totalTax)}
        </Text>
        {result.rebateApplied && result.grossIncome > 0 && (
          <View style={[styles.zeroTaxChip, { backgroundColor: colors.emerald + "20" }]}>
            <Text style={[styles.zeroTaxText, { color: colors.emerald, fontFamily: "Inter_600SemiBold" }]}>
              Zero Tax — 87A Rebate
            </Text>
          </View>
        )}
      </View>
    </GlassCard>
  );
}

export default function TaxScreen() {
  const colors = useColors();
  const [incomeText, setIncomeText] = useState("1000000");
  const [inv80CText, setInv80CText] = useState("0");

  const income = parseFloat(incomeText) || 0;
  const inv80C = parseFloat(inv80CText) || 0;
  const { newResult, oldResult } = computeTax(income, inv80C);
  const newIsBetter = newResult.totalTax <= oldResult.totalTax;
  const savings = Math.abs(newResult.totalTax - oldResult.totalTax);
  const newRebateApplied = newResult.rebateApplied && income > 0;

  return (
    <ScreenWrapper>
      <Animated.View entering={FadeInDown.delay(50).springify()}>
        <Text style={[styles.title, { color: colors.foreground, fontFamily: "Inter_700Bold" }]}>
          Tax Calculator
        </Text>
        <Text style={[styles.subtitle, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>
          Old vs New Regime · FY 2025-26
        </Text>
      </Animated.View>

      {newRebateApplied && (
        <Animated.View entering={FadeInDown.delay(80).springify()}>
          <GlassCard style={[styles.zeroBanner, { backgroundColor: colors.emerald + "10", borderColor: colors.emerald + "30" }]}>
            <Feather name="check-circle" size={20} color={colors.emerald} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.zeroBannerTitle, { color: colors.emerald, fontFamily: "Inter_600SemiBold" }]}>
                Zero Tax — Section 87A Rebate!
              </Text>
              <Text style={[styles.zeroBannerText, { color: colors.emerald + "cc", fontFamily: "Inter_400Regular" }]}>
                Net income under ₹12L = zero tax under New Regime.
              </Text>
            </View>
          </GlassCard>
        </Animated.View>
      )}

      <Animated.View entering={FadeInDown.delay(100).springify()}>
        <GlassCard style={styles.inputCard}>
          <Text style={[styles.inputLabel, { color: colors.mutedForeground, fontFamily: "Inter_500Medium" }]}>
            Annual Income (₹)
          </Text>
          <TextInput
            style={[styles.input, { backgroundColor: colors.surface, borderColor: colors.border, color: colors.foreground, fontFamily: "Inter_600SemiBold" }]}
            value={incomeText}
            onChangeText={setIncomeText}
            keyboardType="numeric"
            placeholder="e.g. 1000000"
            placeholderTextColor={colors.mutedForeground}
          />
          <Text style={[styles.inputLabel, { color: colors.mutedForeground, fontFamily: "Inter_500Medium" }]}>
            80C Investments (₹) — Old Regime only
          </Text>
          <TextInput
            style={[styles.input, { backgroundColor: colors.surface, borderColor: colors.border, color: colors.foreground, fontFamily: "Inter_400Regular" }]}
            value={inv80CText}
            onChangeText={setInv80CText}
            keyboardType="numeric"
            placeholder="Max ₹1.5L"
            placeholderTextColor={colors.mutedForeground}
          />
          {savings > 0 && (
            <View style={[styles.savingsBox, { backgroundColor: colors.primary + "15", borderColor: colors.primary + "30" }]}>
              <Text style={[styles.savingsText, { color: colors.primary, fontFamily: "Inter_500Medium" }]}>
                {newIsBetter ? "New" : "Old"} Regime saves you{" "}
                <Text style={{ fontFamily: "Inter_700Bold" }}>{formatINR(savings)}</Text> in taxes
              </Text>
            </View>
          )}
        </GlassCard>
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(150).springify()}>
        <TaxCard result={newResult} isBetter={newIsBetter} />
      </Animated.View>
      <Animated.View entering={FadeInDown.delay(200).springify()}>
        <TaxCard result={oldResult} isBetter={!newIsBetter} />
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(250).springify()}>
        <GlassCard style={[styles.infoCard, { backgroundColor: colors.indigo + "10", borderColor: colors.indigo + "25" }]}>
          <Feather name="info" size={16} color={colors.indigo} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.infoTitle, { color: colors.foreground, fontFamily: "Inter_600SemiBold" }]}>
              FY 2025-26 Key Changes
            </Text>
            <Text style={[styles.infoText, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>
              • Zero tax up to ₹12L net income (New Regime, 87A rebate){"\n"}
              • Salaried with gross ≤ ₹12.75L pay zero tax (incl. ₹75K std deduction){"\n"}
              • New slabs: 0%, 5%, 10%, 15%, 20%, 25%, 30%{"\n"}
              • Old regime unchanged — better with HRA, home loan deductions
            </Text>
          </View>
        </GlassCard>
      </Animated.View>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 26, marginBottom: 4 },
  subtitle: { fontSize: 14, marginBottom: 20 },
  zeroBanner: { flexDirection: "row", alignItems: "flex-start", gap: 12, marginBottom: 14, padding: 14 },
  zeroBannerTitle: { fontSize: 15, marginBottom: 2 },
  zeroBannerText: { fontSize: 13 },
  inputCard: { marginBottom: 16 },
  inputLabel: { fontSize: 13, marginBottom: 8 },
  input: { height: 48, borderRadius: 12, borderWidth: 1, paddingHorizontal: 14, fontSize: 18, marginBottom: 14 },
  savingsBox: { borderRadius: 12, borderWidth: 1, padding: 12, marginTop: 2 },
  savingsText: { fontSize: 14, textAlign: "center" },
  taxCard: { marginBottom: 12 },
  taxCardHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 12 },
  taxCardTitle: { fontSize: 17 },
  badge: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 10 },
  badgeText: { fontSize: 12 },
  taxRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 7 },
  taxDivider: { borderTopWidth: 1, marginTop: 4, paddingTop: 10 },
  taxRowLabel: { fontSize: 13 },
  taxRowValue: { fontSize: 13 },
  totalBox: { marginTop: 12, alignItems: "center" },
  totalLabel: { fontSize: 12, marginBottom: 4 },
  totalAmount: { fontSize: 32, marginBottom: 8 },
  zeroTaxChip: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: 12 },
  zeroTaxText: { fontSize: 12 },
  infoCard: { flexDirection: "row", gap: 12, alignItems: "flex-start", marginBottom: 12 },
  infoTitle: { fontSize: 14, marginBottom: 6 },
  infoText: { fontSize: 13, lineHeight: 21 },
});
