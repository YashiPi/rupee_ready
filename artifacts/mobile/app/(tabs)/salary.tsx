import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
} from "react-native";
import Animated, { FadeInDown } from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import { Feather } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";
import { GlassCard } from "@/components/GlassCard";
import { ScreenWrapper } from "@/components/ScreenWrapper";

function formatINR(n: number): string {
  return "₹" + Math.round(n).toLocaleString("en-IN");
}

function computeNewTax(t: number): number {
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

function taxWithCess(income: number): number {
  const tax = computeNewTax(income);
  if (income <= 1200000) return 0;
  return Math.round(tax * 1.04);
}

// ─── SIMPLE MODE ─────────────────────────────────────────────────────────────

function computeSimple(ctc: number, isMetro: boolean, includeBonus: boolean, bonusPct: number) {
  const bonusAmount = includeBonus ? ctc * (bonusPct / 100) : 0;
  const fixedPay = ctc - bonusAmount;
  const basic = fixedPay * 0.5;
  const hra = basic * (isMetro ? 0.5 : 0.4);
  const pfEmployer = basic * 0.12;
  const gratuity = basic * (4.81 / 100);
  const pfEmployee = basic * 0.12;
  const specialAllowance = fixedPay - (basic + hra + pfEmployer + gratuity);
  const grossSalary = basic + hra + specialAllowance;
  const taxableAnnual = Math.max(0, grossSalary - 75000);
  const annualTax = taxWithCess(taxableAnnual);
  const monthlyGross = grossSalary / 12;
  const monthlyPfEmployee = pfEmployee / 12;
  const monthlyTax = annualTax / 12;
  const monthlyInHand = monthlyGross - monthlyPfEmployee - 200 - monthlyTax;
  return { bonusAmount, basic, hra, pfEmployee, pfEmployer, gratuity, specialAllowance, grossSalary, taxableAnnual, annualTax, monthlyGross, monthlyBasic: basic / 12, monthlyHra: hra / 12, monthlySpecial: specialAllowance / 12, monthlyPfEmployee, monthlyTax, monthlyInHand };
}

// ─── ADVANCED MODE ───────────────────────────────────────────────────────────

interface YearBreakdown {
  year: number;
  baseSalary: number;
  rsuVested: number; rsuTax: number;
  perfBonus: number; perfBonusTax: number;
  joiningBonus: number; joiningBonusTax: number;
  taxableIncome: number; totalTax: number;
  pfEmployee: number; ptAnnual: number;
  monthlyInHand: number; annualInHand: number;
  taxExemptBenefits: number;
  notes: string[];
}

function computeAdvanced(
  baseCTC: number, isMetro: boolean,
  joiningBonus: number, rsuGrantValue: number, rsuCurrency: "INR" | "USD", usdToInr: number,
  vestingSchedule: string, perfBonusType: string, perfBonusPercent: number, perfBonusFixed: number,
  mealVoucher: number, internetReimb: number, wellnessAllowance: number, ltaPerYear: number,
): YearBreakdown[] {
  const rsuValueINR = rsuCurrency === "USD" ? rsuGrantValue * usdToInr : rsuGrantValue;
  function getRsu(year: number): number {
    if (rsuValueINR <= 0) return 0;
    if (vestingSchedule === "equal1") return year === 1 ? rsuValueINR : 0;
    if (vestingSchedule === "equal2") return year <= 2 ? rsuValueINR / 2 : 0;
    if (vestingSchedule === "equal3") return year <= 3 ? rsuValueINR / 3 : 0;
    if (vestingSchedule === "equal4") return year <= 4 ? rsuValueINR / 4 : 0;
    if (vestingSchedule === "cliff1monthly") {
      if (year === 1) return rsuValueINR * 0.25;
      if (year <= 4) return (rsuValueINR * 0.75) / 3;
    }
    return 0;
  }
  const basic = baseCTC * 0.5;
  const pfEmployee = basic * 0.12;
  const pfEmployer = basic * 0.12;
  const gratuity = basic * (4.81 / 100);
  const hra = basic * (isMetro ? 0.5 : 0.4);
  const specialAllowance = baseCTC - (basic + hra + pfEmployer + gratuity);
  const grossFixed = basic + hra + specialAllowance;
  const ptAnnual = 200 * 12;
  const annualPerfBonus = perfBonusType === "percent" ? (baseCTC * perfBonusPercent) / 100 : perfBonusFixed;
  const mealRecvAnnual = mealVoucher * 12;
  const internetRecvAnnual = internetReimb * 12;
  const wellnessRecvAnnual = wellnessAllowance * 12;
  const mealExemptAnnual = Math.min(mealVoucher, 2200) * 12;
  const mealTaxableAnnual = mealRecvAnnual - mealExemptAnnual;

  return Array.from({ length: 4 }, (_, i) => {
    const year = i + 1;
    const rsuVested = getRsu(year);
    const jb = year === 1 ? joiningBonus : 0;
    const ltaExempt = (year === 1 || year === 3) ? ltaPerYear : 0;
    const cashEarnings = grossFixed + mealRecvAnnual + internetRecvAnnual + wellnessRecvAnnual + ltaExempt + annualPerfBonus + jb;
    const taxable = Math.max(0, grossFixed + wellnessRecvAnnual + mealTaxableAnnual + annualPerfBonus + jb + rsuVested - 75000);
    const totalTax = taxWithCess(taxable);
    const taxBase = Math.max(0, grossFixed + wellnessRecvAnnual + mealTaxableAnnual - 75000);
    const taxAfterBase = taxWithCess(taxBase);
    const taxAfterBaseRSU = taxWithCess(taxBase + rsuVested);
    const taxAfterAll = taxWithCess(taxBase + rsuVested + annualPerfBonus);
    const rsuTax = taxAfterBaseRSU - taxAfterBase;
    const perfBonusTax = taxAfterAll - taxAfterBaseRSU;
    const joiningBonusTax = totalTax - taxAfterAll;
    const annualInHand = cashEarnings - pfEmployee - ptAnnual - totalTax;
    const notes: string[] = [];
    if (year === 1 && jb > 0) notes.push(`Joining bonus: ${formatINR(jb)}`);
    if (rsuVested > 0) notes.push(`RSU vesting: ${formatINR(rsuVested)}`);
    if (ltaExempt > 0) notes.push("LTA exemption applied");
    return {
      year, baseSalary: grossFixed, rsuVested, rsuTax, perfBonus: annualPerfBonus, perfBonusTax,
      joiningBonus: jb, joiningBonusTax, taxableIncome: taxable, totalTax, pfEmployee, ptAnnual,
      monthlyInHand: annualInHand / 12, annualInHand,
      taxExemptBenefits: mealExemptAnnual + internetRecvAnnual + ltaExempt, notes,
    };
  });
}

// ─── SHARED COMPONENTS ───────────────────────────────────────────────────────

function BreakdownRow({ label, value, color, sub }: { label: string; value: number; color?: string; sub?: boolean }) {
  const colors = useColors();
  return (
    <View style={S.bRow}>
      <Text style={[S.bLabel, { color: sub ? colors.mutedForeground : colors.foreground, fontFamily: "Inter_400Regular", fontSize: sub ? 13 : 14 }]}>{label}</Text>
      <Text style={[S.bValue, { color: color ?? colors.foreground, fontFamily: "Inter_600SemiBold", fontSize: sub ? 13 : 14 }]}>{formatINR(value)}</Text>
    </View>
  );
}

function Toggle({ value, onToggle }: { value: boolean; onToggle: () => void }) {
  const colors = useColors();
  return (
    <TouchableOpacity onPress={onToggle} style={[S.toggle, { backgroundColor: value ? colors.primary : colors.surface, borderColor: colors.border }]}>
      <View style={[S.toggleThumb, { transform: [{ translateX: value ? 20 : 2 }] }]} />
    </TouchableOpacity>
  );
}

function FieldRow({ label, sub, children }: { label: string; sub?: string; children: React.ReactNode }) {
  const colors = useColors();
  return (
    <View style={S.fieldRow}>
      <View style={{ flex: 1 }}>
        <Text style={[S.fieldLabel, { color: colors.foreground, fontFamily: "Inter_500Medium" }]}>{label}</Text>
        {sub && <Text style={[S.fieldSub, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>{sub}</Text>}
      </View>
      <View style={S.fieldRight}>{children}</View>
    </View>
  );
}

function NumberInput({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  const colors = useColors();
  return (
    <TextInput
      style={[S.numInput, { backgroundColor: colors.surface, borderColor: colors.border, color: colors.foreground, fontFamily: "Inter_500Medium" }]}
      value={value}
      onChangeText={onChange}
      keyboardType="numeric"
      placeholder={placeholder ?? "0"}
      placeholderTextColor={colors.mutedForeground}
    />
  );
}

function SelectChips({ options, value, onChange }: { options: { label: string; value: string }[]; value: string; onChange: (v: string) => void }) {
  const colors = useColors();
  return (
    <View style={S.chips}>
      {options.map((o) => (
        <TouchableOpacity
          key={o.value}
          onPress={() => onChange(o.value)}
          style={[S.chip, { backgroundColor: value === o.value ? colors.primary + "25" : colors.surface, borderColor: value === o.value ? colors.primary + "60" : colors.border }]}
        >
          <Text style={[S.chipText, { color: value === o.value ? colors.primary : colors.mutedForeground, fontFamily: "Inter_500Medium" }]}>{o.label}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

// ─── MAIN ─────────────────────────────────────────────────────────────────────

export default function SalaryScreen() {
  const colors = useColors();
  const [mode, setMode] = useState<"simple" | "advanced">("simple");

  // Simple state
  const [ctcText, setCtcText] = useState("1200000");
  const [isMetro, setIsMetro] = useState(true);
  const [includeBonus, setIncludeBonus] = useState(false);
  const [bonusPct, setBonusPct] = useState("10");
  const [simpleResult, setSimpleResult] = useState<ReturnType<typeof computeSimple> | null>(null);
  const [simpleView, setSimpleView] = useState<"monthly" | "annual">("monthly");

  // Advanced state
  const [baseCTCText, setBaseCTCText] = useState("2000000");
  const [advMetro, setAdvMetro] = useState(true);
  const [joiningBonusText, setJoiningBonusText] = useState("500000");
  const [rsuText, setRsuText] = useState("0");
  const [rsuCurrency, setRsuCurrency] = useState<"INR" | "USD">("USD");
  const [usdToInrText, setUsdToInrText] = useState("84");
  const [vestingSchedule, setVestingSchedule] = useState("equal4");
  const [perfBonusType, setPerfBonusType] = useState("percent");
  const [perfBonusPctText, setPerfBonusPctText] = useState("15");
  const [perfBonusFixedText, setPerfBonusFixedText] = useState("0");
  const [mealVoucherText, setMealVoucherText] = useState("2200");
  const [internetText, setInternetText] = useState("1000");
  const [wellnessText, setWellnessText] = useState("0");
  const [ltaText, setLtaText] = useState("0");
  const [activeYear, setActiveYear] = useState(1);
  const [advancedDecoded, setAdvancedDecoded] = useState(false);
  const [yearData, setYearData] = useState<YearBreakdown[] | null>(null);

  function decodeSimple() {
    const ctc = parseFloat(ctcText) || 0;
    if (ctc <= 0) return;
    setSimpleResult(computeSimple(ctc, isMetro, includeBonus, parseFloat(bonusPct) || 0));
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }

  function decodeAdvanced() {
    const baseCTC = parseFloat(baseCTCText) || 0;
    if (baseCTC <= 0) return;
    const data = computeAdvanced(
      baseCTC, advMetro,
      parseFloat(joiningBonusText) || 0,
      parseFloat(rsuText) || 0, rsuCurrency,
      parseFloat(usdToInrText) || 84,
      vestingSchedule, perfBonusType,
      parseFloat(perfBonusPctText) || 0,
      parseFloat(perfBonusFixedText) || 0,
      parseFloat(mealVoucherText) || 0,
      parseFloat(internetText) || 0,
      parseFloat(wellnessText) || 0,
      parseFloat(ltaText) || 0,
    );
    setYearData(data);
    setAdvancedDecoded(true);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  }

  const cur = yearData?.[activeYear - 1] ?? null;

  return (
    <ScreenWrapper>
      <Animated.View entering={FadeInDown.delay(50).springify()}>
        <Text style={[S.title, { color: colors.foreground, fontFamily: "Inter_700Bold" }]}>Salary Decoder</Text>
        <Text style={[S.subtitle, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>Break down your CTC into actual take-home</Text>
      </Animated.View>

      {/* Mode toggle */}
      <Animated.View entering={FadeInDown.delay(80).springify()}>
        <View style={[S.modeBar, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          {(["simple", "advanced"] as const).map((m) => (
            <TouchableOpacity
              key={m}
              onPress={() => setMode(m)}
              style={[S.modeBtn, { backgroundColor: mode === m ? colors.primary : "transparent" }]}
            >
              <Text style={[S.modeBtnText, { color: mode === m ? "#fff" : colors.mutedForeground, fontFamily: "Inter_600SemiBold" }]}>
                {m === "simple" ? "Simple" : "Advanced (RSU + Bonus)"}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </Animated.View>

      {/* ── SIMPLE MODE ── */}
      {mode === "simple" && (
        <>
          <Animated.View entering={FadeInDown.delay(100).springify()}>
            <GlassCard>
              <Text style={[S.cardHeader, { color: colors.foreground, fontFamily: "Inter_600SemiBold" }]}>Offer Details</Text>

              <Text style={[S.inputLabel, { color: colors.mutedForeground, fontFamily: "Inter_500Medium" }]}>Annual CTC (₹)</Text>
              <TextInput
                style={[S.bigInput, { backgroundColor: colors.surface, borderColor: colors.border, color: colors.foreground, fontFamily: "Inter_600SemiBold" }]}
                value={ctcText}
                onChangeText={setCtcText}
                keyboardType="numeric"
                placeholder="Enter your CTC"
                placeholderTextColor={colors.mutedForeground}
              />

              <FieldRow label="Metro City" sub="Delhi, Mumbai, Kolkata, Chennai">
                <Toggle value={isMetro} onToggle={() => setIsMetro(!isMetro)} />
              </FieldRow>
              <FieldRow label="Includes Variable / Bonus">
                <Toggle value={includeBonus} onToggle={() => setIncludeBonus(!includeBonus)} />
              </FieldRow>

              {includeBonus && (
                <View style={S.bonusRow}>
                  <Text style={[S.inputLabel, { color: colors.mutedForeground, fontFamily: "Inter_500Medium" }]}>Variable % of CTC</Text>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                    <NumberInput value={bonusPct} onChange={setBonusPct} placeholder="10" />
                    <Text style={[{ color: colors.foreground, fontFamily: "Inter_600SemiBold", fontSize: 16 }]}>%</Text>
                  </View>
                </View>
              )}

              <TouchableOpacity onPress={decodeSimple} style={[S.decodeBtn, { backgroundColor: colors.primary }]}>
                <Feather name="unlock" size={18} color="#fff" />
                <Text style={[S.decodeBtnText, { fontFamily: "Inter_600SemiBold" }]}>Decode Salary</Text>
              </TouchableOpacity>
            </GlassCard>
          </Animated.View>

          {simpleResult && (
            <>
              <Animated.View entering={FadeInDown.delay(50).springify()}>
                <GlassCard style={{ backgroundColor: colors.primary + "15", borderColor: colors.primary + "40" }}>
                  <Text style={[S.inHandLabel, { color: colors.mutedForeground, fontFamily: "Inter_500Medium" }]}>MONTHLY IN-HAND</Text>
                  <Text style={[S.inHandAmount, { color: colors.primary, fontFamily: "Inter_700Bold" }]}>{formatINR(simpleResult.monthlyInHand)}</Text>
                  <Text style={[S.inHandSub, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>New Regime (FY 2025-26) · After PF, PT & tax</Text>
                </GlassCard>
              </Animated.View>

              <Animated.View entering={FadeInDown.delay(80).springify()}>
                <View style={[S.tabBar, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                  {(["monthly", "annual"] as const).map((v) => (
                    <TouchableOpacity key={v} onPress={() => setSimpleView(v)} style={[S.tabBtn, { backgroundColor: simpleView === v ? colors.primary + "25" : "transparent" }]}>
                      <Text style={[S.tabBtnText, { color: simpleView === v ? colors.primary : colors.mutedForeground, fontFamily: "Inter_600SemiBold" }]}>
                        {v === "monthly" ? "Monthly" : "Annual"}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </Animated.View>

              {simpleView === "monthly" ? (
                <Animated.View entering={FadeInDown.delay(100).springify()}>
                  <GlassCard>
                    <Text style={[S.groupLabel, { color: colors.emerald, fontFamily: "Inter_600SemiBold" }]}>Earnings</Text>
                    <BreakdownRow label="Basic Pay" value={simpleResult.monthlyBasic} sub />
                    <BreakdownRow label="HRA" value={simpleResult.monthlyHra} sub />
                    <BreakdownRow label="Special Allowance" value={simpleResult.monthlySpecial} sub />
                    <BreakdownRow label="Total Gross" value={simpleResult.monthlyGross} color={colors.emerald} />
                    <View style={S.divider} />
                    <Text style={[S.groupLabel, { color: colors.rose, fontFamily: "Inter_600SemiBold" }]}>Deductions</Text>
                    <BreakdownRow label="EPF (Employee 12%)" value={simpleResult.monthlyPfEmployee} sub />
                    <BreakdownRow label="Professional Tax" value={200} sub />
                    <BreakdownRow label="Estimated TDS" value={simpleResult.monthlyTax} sub />
                    <View style={S.divider} />
                    <BreakdownRow label="Net In-Hand" value={simpleResult.monthlyInHand} color={colors.primary} />
                  </GlassCard>
                </Animated.View>
              ) : (
                <Animated.View entering={FadeInDown.delay(100).springify()}>
                  <GlassCard>
                    <Text style={[S.cardHeader, { color: colors.foreground, fontFamily: "Inter_600SemiBold" }]}>Annual CTC Components</Text>
                    <BreakdownRow label="Basic Pay" value={simpleResult.basic} sub />
                    <BreakdownRow label="HRA" value={simpleResult.hra} sub />
                    <BreakdownRow label="Special Allowance" value={simpleResult.specialAllowance} sub />
                    <BreakdownRow label="Employer PF" value={simpleResult.pfEmployer} sub />
                    <BreakdownRow label="Gratuity (Accrued)" value={simpleResult.gratuity} sub />
                    {includeBonus && <BreakdownRow label="Variable / Bonus" value={simpleResult.bonusAmount} color={colors.amber} sub />}
                    <View style={S.divider} />
                    <BreakdownRow label="Employee PF (Annual)" value={simpleResult.pfEmployee} color={colors.rose} />
                    <BreakdownRow label="Tax (Annual)" value={simpleResult.annualTax} color={colors.rose} />
                    <View style={S.divider} />
                    <BreakdownRow label="Annual In-Hand" value={simpleResult.monthlyInHand * 12} color={colors.primary} />
                  </GlassCard>
                </Animated.View>
              )}

              <Animated.View entering={FadeInDown.delay(150).springify()}>
                <GlassCard style={{ backgroundColor: colors.indigo + "10", borderColor: colors.indigo + "30" }}>
                  <View style={{ flexDirection: "row", gap: 10 }}>
                    <Feather name="info" size={16} color={colors.indigo} style={{ marginTop: 2 }} />
                    <Text style={[{ flex: 1, fontSize: 13, lineHeight: 19, color: colors.foreground, fontFamily: "Inter_400Regular" }]}>
                      <Text style={{ fontFamily: "Inter_600SemiBold" }}>New Regime FY 2025-26: </Text>
                      Zero tax up to ₹12L net income. ₹75,000 standard deduction applied. 4% health & education cess on tax.
                    </Text>
                  </View>
                </GlassCard>
              </Animated.View>
            </>
          )}
        </>
      )}

      {/* ── ADVANCED MODE ── */}
      {mode === "advanced" && (
        <>
          {/* Base Salary */}
          <Animated.View entering={FadeInDown.delay(100).springify()}>
            <GlassCard>
              <Text style={[S.cardHeader, { color: colors.foreground, fontFamily: "Inter_600SemiBold" }]}>
                <Feather name="briefcase" size={14} color={colors.primary} />{"  "}Base Salary
              </Text>
              <Text style={[S.inputLabel, { color: colors.mutedForeground, fontFamily: "Inter_500Medium" }]}>Annual CTC (₹)</Text>
              <TextInput
                style={[S.bigInput, { backgroundColor: colors.surface, borderColor: colors.border, color: colors.foreground, fontFamily: "Inter_600SemiBold" }]}
                value={baseCTCText}
                onChangeText={setBaseCTCText}
                keyboardType="numeric"
                placeholder="e.g. 2000000"
                placeholderTextColor={colors.mutedForeground}
              />
              <FieldRow label="Metro City" sub="Delhi, Mumbai, Kolkata, Chennai">
                <Toggle value={advMetro} onToggle={() => setAdvMetro(!advMetro)} />
              </FieldRow>
            </GlassCard>
          </Animated.View>

          {/* Joining Bonus */}
          <Animated.View entering={FadeInDown.delay(120).springify()}>
            <GlassCard>
              <Text style={[S.cardHeader, { color: colors.foreground, fontFamily: "Inter_600SemiBold" }]}>
                <Feather name="gift" size={14} color={colors.amber} />{"  "}Joining Bonus
              </Text>
              <Text style={[S.inputLabel, { color: colors.mutedForeground, fontFamily: "Inter_500Medium" }]}>One-time joining bonus (₹, Year 1 only)</Text>
              <NumberInput value={joiningBonusText} onChange={setJoiningBonusText} placeholder="500000" />
            </GlassCard>
          </Animated.View>

          {/* RSU */}
          <Animated.View entering={FadeInDown.delay(140).springify()}>
            <GlassCard>
              <Text style={[S.cardHeader, { color: colors.foreground, fontFamily: "Inter_600SemiBold" }]}>
                <Feather name="trending-up" size={14} color={colors.emerald} />{"  "}RSU Grant
              </Text>
              <View style={{ flexDirection: "row", gap: 10, marginBottom: 12 }}>
                <View style={{ flex: 1 }}>
                  <Text style={[S.inputLabel, { color: colors.mutedForeground, fontFamily: "Inter_500Medium" }]}>Total Grant Value</Text>
                  <NumberInput value={rsuText} onChange={setRsuText} placeholder="0" />
                </View>
                <View style={{ width: 80 }}>
                  <Text style={[S.inputLabel, { color: colors.mutedForeground, fontFamily: "Inter_500Medium" }]}>Currency</Text>
                  <View style={{ gap: 6 }}>
                    {(["USD", "INR"] as const).map((c) => (
                      <TouchableOpacity
                        key={c}
                        onPress={() => setRsuCurrency(c)}
                        style={[S.chip, { backgroundColor: rsuCurrency === c ? colors.primary + "25" : colors.surface, borderColor: rsuCurrency === c ? colors.primary + "60" : colors.border }]}
                      >
                        <Text style={[S.chipText, { color: rsuCurrency === c ? colors.primary : colors.mutedForeground, fontFamily: "Inter_500Medium" }]}>{c}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              </View>

              {rsuCurrency === "USD" && (
                <>
                  <Text style={[S.inputLabel, { color: colors.mutedForeground, fontFamily: "Inter_500Medium" }]}>USD → INR rate</Text>
                  <NumberInput value={usdToInrText} onChange={setUsdToInrText} placeholder="84" />
                </>
              )}

              <Text style={[S.inputLabel, { color: colors.mutedForeground, fontFamily: "Inter_500Medium", marginTop: 8 }]}>Vesting Schedule</Text>
              <SelectChips
                value={vestingSchedule}
                onChange={setVestingSchedule}
                options={[
                  { label: "1yr", value: "equal1" },
                  { label: "2yr", value: "equal2" },
                  { label: "3yr", value: "equal3" },
                  { label: "4yr Equal", value: "equal4" },
                  { label: "1yr Cliff", value: "cliff1monthly" },
                ]}
              />
              <Text style={[{ fontSize: 11, color: colors.mutedForeground, fontFamily: "Inter_400Regular", marginTop: 6 }]}>
                {vestingSchedule === "cliff1monthly" ? "25% after 1yr, then 25%/yr for 3yrs" : `Equal vesting over ${vestingSchedule.replace("equal", "")} year(s)`}
              </Text>
            </GlassCard>
          </Animated.View>

          {/* Perf Bonus */}
          <Animated.View entering={FadeInDown.delay(160).springify()}>
            <GlassCard>
              <Text style={[S.cardHeader, { color: colors.foreground, fontFamily: "Inter_600SemiBold" }]}>
                <Feather name="star" size={14} color={colors.primary} />{"  "}Performance Bonus
              </Text>
              <SelectChips
                value={perfBonusType}
                onChange={setPerfBonusType}
                options={[{ label: "% of CTC", value: "percent" }, { label: "Fixed ₹", value: "fixed" }]}
              />
              <View style={{ marginTop: 12 }}>
                {perfBonusType === "percent" ? (
                  <>
                    <Text style={[S.inputLabel, { color: colors.mutedForeground, fontFamily: "Inter_500Medium" }]}>Bonus % of CTC</Text>
                    <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
                      <NumberInput value={perfBonusPctText} onChange={setPerfBonusPctText} placeholder="15" />
                      <Text style={[{ color: colors.foreground, fontFamily: "Inter_600SemiBold" }]}>%</Text>
                    </View>
                  </>
                ) : (
                  <>
                    <Text style={[S.inputLabel, { color: colors.mutedForeground, fontFamily: "Inter_500Medium" }]}>Fixed Bonus Amount (₹)</Text>
                    <NumberInput value={perfBonusFixedText} onChange={setPerfBonusFixedText} placeholder="0" />
                  </>
                )}
              </View>
            </GlassCard>
          </Animated.View>

          {/* Benefits */}
          <Animated.View entering={FadeInDown.delay(180).springify()}>
            <GlassCard>
              <Text style={[S.cardHeader, { color: colors.foreground, fontFamily: "Inter_600SemiBold" }]}>
                <Feather name="package" size={14} color={colors.indigo} />{"  "}Monthly Benefits
              </Text>
              <Text style={[{ fontSize: 11, color: colors.mutedForeground, fontFamily: "Inter_400Regular", marginBottom: 12 }]}>Leave fields blank / 0 if not applicable</Text>

              {[
                { label: "Meal Voucher / Sodexo (₹/mo)", sub: "Up to ₹2,200/mo exempt", val: mealVoucherText, set: setMealVoucherText },
                { label: "Internet Reimbursement (₹/mo)", sub: "Fully exempt", val: internetText, set: setInternetText },
                { label: "Wellness Allowance (₹/mo)", sub: "Taxable", val: wellnessText, set: setWellnessText },
                { label: "LTA Per Year (₹)", sub: "Exempt in Year 1 & 3", val: ltaText, set: setLtaText },
              ].map((f) => (
                <View key={f.label} style={{ marginBottom: 12 }}>
                  <Text style={[S.inputLabel, { color: colors.mutedForeground, fontFamily: "Inter_500Medium" }]}>{f.label}</Text>
                  {f.sub && <Text style={[{ fontSize: 11, color: colors.mutedForeground, fontFamily: "Inter_400Regular", marginBottom: 4 }]}>{f.sub}</Text>}
                  <NumberInput value={f.val} onChange={f.set} placeholder="0" />
                </View>
              ))}
            </GlassCard>
          </Animated.View>

          <Animated.View entering={FadeInDown.delay(200).springify()}>
            <TouchableOpacity onPress={decodeAdvanced} style={[S.decodeBtn, { backgroundColor: colors.primary }]}>
              <Feather name="zap" size={18} color="#fff" />
              <Text style={[S.decodeBtnText, { fontFamily: "Inter_600SemiBold" }]}>Calculate 4-Year Breakdown</Text>
            </TouchableOpacity>
          </Animated.View>

          {advancedDecoded && yearData && cur && (
            <>
              {/* Year Selector */}
              <Animated.View entering={FadeInDown.delay(50).springify()}>
                <View style={[S.tabBar, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                  {[1, 2, 3, 4].map((y) => (
                    <TouchableOpacity key={y} onPress={() => setActiveYear(y)} style={[S.tabBtn, { backgroundColor: activeYear === y ? colors.primary + "25" : "transparent" }]}>
                      <Text style={[S.tabBtnText, { color: activeYear === y ? colors.primary : colors.mutedForeground, fontFamily: "Inter_600SemiBold" }]}>Year {y}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </Animated.View>

              {/* In-Hand Hero */}
              <Animated.View entering={FadeInDown.delay(80).springify()}>
                <GlassCard style={{ backgroundColor: colors.primary + "15", borderColor: colors.primary + "40" }}>
                  <Text style={[S.inHandLabel, { color: colors.mutedForeground, fontFamily: "Inter_500Medium" }]}>YEAR {activeYear} · MONTHLY IN-HAND</Text>
                  <Text style={[S.inHandAmount, { color: colors.primary, fontFamily: "Inter_700Bold" }]}>{formatINR(cur.monthlyInHand)}</Text>
                  <Text style={[S.inHandSub, { color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>Annual: {formatINR(cur.annualInHand)}</Text>
                  {cur.notes.map((n, i) => (
                    <View key={i} style={[{ flexDirection: "row", gap: 6, marginTop: 6, alignItems: "flex-start" }]}>
                      <Feather name="info" size={12} color={colors.amber} style={{ marginTop: 2 }} />
                      <Text style={[{ fontSize: 12, color: colors.amber, fontFamily: "Inter_400Regular", flex: 1 }]}>{n}</Text>
                    </View>
                  ))}
                </GlassCard>
              </Animated.View>

              {/* Earnings Breakdown */}
              <Animated.View entering={FadeInDown.delay(110).springify()}>
                <GlassCard>
                  <Text style={[S.cardHeader, { color: colors.foreground, fontFamily: "Inter_600SemiBold" }]}>Year {activeYear} Earnings</Text>
                  <BreakdownRow label="Base Salary (Annual)" value={cur.baseSalary} color={colors.emerald} />
                  {cur.rsuVested > 0 && <BreakdownRow label="RSU Vested" value={cur.rsuVested} color={colors.primary} sub />}
                  {cur.perfBonus > 0 && <BreakdownRow label="Perf. Bonus" value={cur.perfBonus} color={colors.amber} sub />}
                  {cur.joiningBonus > 0 && <BreakdownRow label="Joining Bonus" value={cur.joiningBonus} color={colors.amber} sub />}
                  {cur.taxExemptBenefits > 0 && <BreakdownRow label="Tax-Exempt Benefits" value={cur.taxExemptBenefits} color={colors.emerald} sub />}
                </GlassCard>
              </Animated.View>

              {/* Tax Breakdown */}
              <Animated.View entering={FadeInDown.delay(130).springify()}>
                <GlassCard>
                  <Text style={[S.cardHeader, { color: colors.foreground, fontFamily: "Inter_600SemiBold" }]}>Tax & Deductions</Text>
                  <BreakdownRow label="Taxable Income" value={cur.taxableIncome} sub />
                  <BreakdownRow label="Total Tax (incl. 4% cess)" value={cur.totalTax} color={colors.rose} />
                  {cur.rsuTax > 0 && <BreakdownRow label="  ↳ Tax on RSU" value={cur.rsuTax} color={colors.rose} sub />}
                  {cur.perfBonusTax > 0 && <BreakdownRow label="  ↳ Tax on Perf. Bonus" value={cur.perfBonusTax} color={colors.rose} sub />}
                  <BreakdownRow label="PF (Employee 12%)" value={cur.pfEmployee} color={colors.rose} sub />
                  <BreakdownRow label="Professional Tax" value={cur.ptAnnual} color={colors.rose} sub />
                </GlassCard>
              </Animated.View>

              {/* 4-Year Summary */}
              <Animated.View entering={FadeInDown.delay(150).springify()}>
                <GlassCard>
                  <Text style={[S.cardHeader, { color: colors.foreground, fontFamily: "Inter_600SemiBold" }]}>4-Year In-Hand Summary</Text>
                  {yearData.map((y) => (
                    <View key={y.year} style={[S.bRow, { paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.border + "40" }]}>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                        <View style={[{ width: 26, height: 26, borderRadius: 8, alignItems: "center", justifyContent: "center", backgroundColor: y.year === activeYear ? colors.primary + "30" : colors.surface }]}>
                          <Text style={[{ fontSize: 12, fontFamily: "Inter_700Bold", color: y.year === activeYear ? colors.primary : colors.mutedForeground }]}>{y.year}</Text>
                        </View>
                        <Text style={[{ fontSize: 13, color: colors.foreground, fontFamily: "Inter_400Regular" }]}>Year {y.year}</Text>
                      </View>
                      <View style={{ alignItems: "flex-end" }}>
                        <Text style={[{ fontSize: 14, color: colors.primary, fontFamily: "Inter_700Bold" }]}>{formatINR(y.monthlyInHand)}/mo</Text>
                        <Text style={[{ fontSize: 11, color: colors.mutedForeground, fontFamily: "Inter_400Regular" }]}>{formatINR(y.annualInHand)} annual</Text>
                      </View>
                    </View>
                  ))}
                </GlassCard>
              </Animated.View>

              <Animated.View entering={FadeInDown.delay(170).springify()}>
                <GlassCard style={{ backgroundColor: colors.indigo + "10", borderColor: colors.indigo + "30" }}>
                  <View style={{ flexDirection: "row", gap: 10 }}>
                    <Feather name="info" size={16} color={colors.indigo} style={{ marginTop: 2 }} />
                    <Text style={[{ flex: 1, fontSize: 12, lineHeight: 18, color: colors.foreground, fontFamily: "Inter_400Regular" }]}>
                      RSU vesting is taxed as a perquisite and reduces cash in-hand even though it's non-cash stock. LTA exemption applies in Year 1 & 3 only. All figures use New Regime FY 2025-26.
                    </Text>
                  </View>
                </GlassCard>
              </Animated.View>
            </>
          )}
        </>
      )}
    </ScreenWrapper>
  );
}

const S = StyleSheet.create({
  title: { fontSize: 26, marginBottom: 4 },
  subtitle: { fontSize: 14, marginBottom: 16 },
  modeBar: { flexDirection: "row", borderRadius: 14, borderWidth: 1, padding: 4, marginBottom: 12, gap: 4 },
  modeBtn: { flex: 1, paddingVertical: 9, paddingHorizontal: 10, borderRadius: 10, alignItems: "center" },
  modeBtnText: { fontSize: 13 },
  cardHeader: { fontSize: 15, marginBottom: 14 },
  inputLabel: { fontSize: 12, marginBottom: 6 },
  bigInput: { height: 54, borderRadius: 14, borderWidth: 1, paddingHorizontal: 14, fontSize: 20, marginBottom: 14 },
  numInput: { height: 46, borderRadius: 12, borderWidth: 1, paddingHorizontal: 14, fontSize: 16, minWidth: 100 },
  fieldRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: "rgba(255,255,255,0.06)" },
  fieldLabel: { fontSize: 14 },
  fieldSub: { fontSize: 11, marginTop: 1 },
  fieldRight: {},
  bonusRow: { marginTop: 10 },
  toggle: { width: 46, height: 26, borderRadius: 13, borderWidth: 1, justifyContent: "center" },
  toggleThumb: { width: 20, height: 20, borderRadius: 10, backgroundColor: "#fff" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10, borderWidth: 1 },
  chipText: { fontSize: 12 },
  decodeBtn: { height: 50, borderRadius: 14, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, marginTop: 4 },
  decodeBtnText: { color: "#fff", fontSize: 16 },
  inHandLabel: { fontSize: 11, letterSpacing: 1.2, marginBottom: 8 },
  inHandAmount: { fontSize: 38, marginBottom: 4 },
  inHandSub: { fontSize: 12 },
  tabBar: { flexDirection: "row", borderRadius: 12, borderWidth: 1, padding: 3, marginBottom: 10, gap: 3 },
  tabBtn: { flex: 1, paddingVertical: 8, borderRadius: 9, alignItems: "center" },
  tabBtnText: { fontSize: 12 },
  divider: { height: 1, backgroundColor: "rgba(255,255,255,0.08)", marginVertical: 8 },
  groupLabel: { fontSize: 11, letterSpacing: 0.5, marginBottom: 8 },
  bRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 4 },
  bLabel: {},
  bValue: {},
});
