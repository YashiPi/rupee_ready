import { useState } from "react";
import { formatINR } from "@/lib/utils";
import {
  Calculator,
  Info,
  Building2,
  Landmark,
  HelpCircle,
  TrendingUp,
  Gift,
  Briefcase,
  Star,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from "@/components/ui/accordion";

// ─── Tax calculation ───────────────────────────────────────────────────────────

function computeNewTax(taxableIncome: number): number {
  let t = taxableIncome;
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

function taxWithCess(taxableIncome: number): number {
  const tax = computeNewTax(taxableIncome);
  // Sec 87A rebate: 0 tax up to ₹12L net income (new regime)
  if (taxableIncome <= 1200000) return 0;
  return Math.round(tax * 1.04); // 4% cess
}

// ─── Types ─────────────────────────────────────────────────────────────────────

interface SimpleInputs {
  ctc: number;
  isMetro: boolean;
  includeBonus: boolean;
  bonusPercentage: number;
}

interface AdvancedInputs {
  baseCTC: number;
  isMetro: boolean;
  joiningBonus: number;
  rsuGrantValue: number;
  rsuCurrency: "INR" | "USD";
  usdToInr: number;
  vestingSchedule: "equal1" | "equal2" | "equal3" | "equal4" | "cliff1monthly";
  perfBonusType: "percent" | "fixed";
  perfBonusPercent: number;
  perfBonusFixed: number;
  mealVoucher: number;
  internetReimb: number;
  wellnessAllowance: number;
  ltaPerYear: number;
}

interface YearBreakdown {
  year: number;
  baseSalary: number;
  rsuVested: number;
  rsuTax: number;
  perfBonus: number;
  perfBonusTax: number;
  joiningBonus: number;
  joiningBonusTax: number;
  taxableIncome: number;
  totalTax: number;
  pfEmployee: number;
  ptAnnual: number;
  monthlyInHand: number;
  annualInHand: number;
  mealVoucherAnnual: number;
  mealTaxableAnnual: number;
  internetReimbAnnual: number;
  wellnessAnnual: number;
  ltaAnnual: number;
  taxExemptBenefits: number;
  notes: string[];
}

// ─── Calculation engine ────────────────────────────────────────────────────────

function computeSimple(inputs: SimpleInputs) {
  const { ctc, isMetro, includeBonus, bonusPercentage } = inputs;
  const bonusAmount = includeBonus ? ctc * (bonusPercentage / 100) : 0;
  const fixedPay = ctc - bonusAmount;

  const basic = fixedPay * 0.5;
  const hra = basic * (isMetro ? 0.5 : 0.4);
  const pfEmployer = basic * 0.12;
  const gratuity = basic * (4.81 / 100);
  const pfEmployee = basic * 0.12;
  const specialAllowance = fixedPay - (basic + hra + pfEmployer + gratuity);
  const grossSalary = basic + hra + specialAllowance;

  const standardDeduction = 75000;
  const taxableAnnual = Math.max(0, grossSalary - standardDeduction);
  const annualTax = taxWithCess(taxableAnnual);

  const monthlyGross = grossSalary / 12;
  const monthlyPfEmployee = pfEmployee / 12;
  const monthlyProfessionalTax = 200;
  const monthlyTax = annualTax / 12;
  const monthlyInHand = monthlyGross - monthlyPfEmployee - monthlyProfessionalTax - monthlyTax;

  return {
    bonusAmount,
    fixedPay,
    basic,
    hra,
    pfEmployee,
    pfEmployer,
    gratuity,
    specialAllowance,
    grossSalary,
    taxableAnnual,
    annualTax,
    monthlyGross,
    monthlyBasic: basic / 12,
    monthlyHra: hra / 12,
    monthlySpecial: specialAllowance / 12,
    monthlyPfEmployee,
    monthlyProfessionalTax,
    monthlyTax,
    monthlyInHand,
  };
}

function computeAdvanced(inputs: AdvancedInputs): YearBreakdown[] {
  const {
    baseCTC,
    isMetro,
    joiningBonus,
    rsuGrantValue,
    rsuCurrency,
    usdToInr,
    vestingSchedule,
    perfBonusType,
    perfBonusPercent,
    perfBonusFixed,
    mealVoucher,
    internetReimb,
    wellnessAllowance,
    ltaPerYear,
  } = inputs;

  const rsuValueINR = rsuCurrency === "USD" ? rsuGrantValue * usdToInr : rsuGrantValue;

  function getRsuVestedPerYear(year: number): number {
    if (rsuValueINR <= 0) return 0;
    if (vestingSchedule === "equal1") return year === 1 ? rsuValueINR : 0;
    if (vestingSchedule === "equal2") return year <= 2 ? rsuValueINR / 2 : 0;
    if (vestingSchedule === "equal3") return year <= 3 ? rsuValueINR / 3 : 0;
    if (vestingSchedule === "equal4") return year <= 4 ? rsuValueINR / 4 : 0;
    if (vestingSchedule === "cliff1monthly") {
      // 1-year cliff (25%), then remaining 75% spread equally over years 2-4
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
  const grossFixedSalary = basic + hra + specialAllowance;

  const ptAnnual = 200 * 12;

  const annualPerfBonus =
    perfBonusType === "percent" ? (baseCTC * perfBonusPercent) / 100 : perfBonusFixed;

  const mealVoucherAnnualReceived = mealVoucher * 12;
  const internetReimbAnnualReceived = internetReimb * 12;
  const wellnessAnnualReceived = wellnessAllowance * 12;
  const mealExemptAnnual = Math.min(mealVoucher, 2200) * 12;
  const mealTaxableAnnual = mealVoucherAnnualReceived - mealExemptAnnual;
  const internetExemptAnnual = internetReimbAnnualReceived;
  const standardDeduction = 75000;

  const years: YearBreakdown[] = [];

  for (let year = 1; year <= 4; year++) {
    const rsuVested = getRsuVestedPerYear(year);
    const jb = year === 1 ? joiningBonus : 0;
    const ltaExempt = (year === 1 || year === 3) ? ltaPerYear : 0;

    // Cash earnings: all amounts received as actual cash (RSU is non-cash stock, excluded)
    const cashEarnings =
      grossFixedSalary
      + mealVoucherAnnualReceived
      + internetReimbAnnualReceived
      + wellnessAnnualReceived
      + ltaExempt
      + annualPerfBonus
      + jb;

    // Taxable income: fixed salary + taxable allowances + RSU perquisite + cash bonuses - standard deduction
    // (internet reimbursement, LTA, and meal up to ₹2,200/month are exempt)
    const taxable = Math.max(
      0,
      grossFixedSalary + wellnessAnnualReceived + mealTaxableAnnual + annualPerfBonus + jb + rsuVested - standardDeduction
    );

    const totalTax = taxWithCess(taxable);

    // Incremental tax attribution per component
    const taxBase = Math.max(0, grossFixedSalary + wellnessAnnualReceived + mealTaxableAnnual - standardDeduction);
    const taxAfterBase = taxWithCess(taxBase);
    const taxAfterBaseAndRSU = taxWithCess(taxBase + rsuVested);
    const taxAfterBaseRSUAndPerf = taxWithCess(taxBase + rsuVested + annualPerfBonus);

    const rsuTaxActual = taxAfterBaseAndRSU - taxAfterBase;
    const perfBonusTax = taxAfterBaseRSUAndPerf - taxAfterBaseAndRSU;
    const joiningBonusTax = totalTax - taxAfterBaseRSUAndPerf;

    // In-hand = cash received minus PF, PT, total TDS (RSU perquisite tax reduces payslip even though RSU is non-cash)
    const annualInHand = cashEarnings - pfEmployee - ptAnnual - totalTax;
    const monthlyInHand = annualInHand / 12;

    const notes: string[] = [];
    if (year === 1 && jb > 0) notes.push(`Includes joining bonus of ${formatINR(jb)}`);
    if (rsuVested > 0) notes.push(`RSU vesting: ${formatINR(rsuVested)} (taxed as perquisite, reduces cash in-hand)`);
    if (ltaExempt > 0) notes.push("LTA exemption applied");

    years.push({
      year,
      baseSalary: grossFixedSalary,
      rsuVested,
      rsuTax: rsuTaxActual,
      perfBonus: annualPerfBonus,
      perfBonusTax,
      joiningBonus: jb,
      joiningBonusTax,
      taxableIncome: taxable,
      totalTax,
      pfEmployee,
      ptAnnual,
      monthlyInHand,
      annualInHand,
      mealVoucherAnnual: mealExemptAnnual,
      mealTaxableAnnual,
      internetReimbAnnual: internetExemptAnnual,
      wellnessAnnual: wellnessAnnualReceived,
      ltaAnnual: ltaExempt,
      taxExemptBenefits: mealExemptAnnual + internetExemptAnnual + ltaExempt,
      notes,
    });
  }

  return years;
}

// ─── Tooltip helper ────────────────────────────────────────────────────────────
function InfoTip({ children }: { children: React.ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Info className="w-4 h-4 text-slate-500 cursor-help inline" />
      </TooltipTrigger>
      <TooltipContent className="max-w-xs">{children}</TooltipContent>
    </Tooltip>
  );
}

// ─── Main component ────────────────────────────────────────────────────────────

export default function SalaryDecoder() {
  const [mode, setMode] = useState<"simple" | "advanced">("simple");

  // Simple mode state
  const [ctc, setCtc] = useState<number>(1200000);
  const [isMetro, setIsMetro] = useState(true);
  const [includeBonus, setIncludeBonus] = useState(true);
  const [bonusPercentage, setBonusPercentage] = useState(10);

  // Advanced mode state
  const [baseCTC, setBaseCTC] = useState<number>(2000000);
  const [advMetro, setAdvMetro] = useState(true);
  const [joiningBonus, setJoiningBonus] = useState<number>(500000);
  const [rsuGrantValue, setRsuGrantValue] = useState<number>(0);
  const [rsuCurrency, setRsuCurrency] = useState<"INR" | "USD">("USD");
  const [usdToInr, setUsdToInr] = useState<number>(84);
  const [vestingSchedule, setVestingSchedule] = useState<"equal1" | "equal2" | "equal3" | "equal4" | "cliff1monthly">("equal4");
  const [perfBonusType, setPerfBonusType] = useState<"percent" | "fixed">("percent");
  const [perfBonusPercent, setPerfBonusPercent] = useState<number>(15);
  const [perfBonusFixed, setPerfBonusFixed] = useState<number>(0);
  const [mealVoucher, setMealVoucher] = useState<number>(2200);
  const [internetReimb, setInternetReimb] = useState<number>(1000);
  const [wellnessAllowance, setWellnessAllowance] = useState<number>(0);
  const [ltaPerYear, setLtaPerYear] = useState<number>(0);
  const [activeYear, setActiveYear] = useState(1);

  // Simple calculations
  const simple = computeSimple({ ctc, isMetro, includeBonus, bonusPercentage });

  // Advanced calculations
  const advInputs: AdvancedInputs = {
    baseCTC,
    isMetro: advMetro,
    joiningBonus,
    rsuGrantValue,
    rsuCurrency,
    usdToInr,
    vestingSchedule,
    perfBonusType,
    perfBonusPercent,
    perfBonusFixed,
    mealVoucher,
    internetReimb,
    wellnessAllowance,
    ltaPerYear,
  };
  const yearBreakdowns = computeAdvanced(advInputs);
  const currentYear = yearBreakdowns[activeYear - 1];

  // Total comp summary
  const rsuValueINR = rsuCurrency === "USD" ? rsuGrantValue * usdToInr : rsuGrantValue;
  const annualPerfBonus = perfBonusType === "percent" ? (baseCTC * perfBonusPercent) / 100 : perfBonusFixed;
  const totalBaseOver4 = baseCTC * 4;
  const totalRSU = rsuValueINR;
  const totalBonuses = joiningBonus + annualPerfBonus * 4;
  const totalBenefits = (mealVoucher + internetReimb + wellnessAllowance) * 12 * 4 + ltaPerYear * 2;
  const grandTotal4Year = totalBaseOver4 + totalRSU + totalBonuses + totalBenefits;

  return (
    <div className="p-4 md:p-8 max-w-6xl mx-auto space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-white mb-2">Salary Decoder</h1>
          <p className="text-slate-400">Break down your CTC into what actually hits your bank account.</p>
        </div>

        {/* Mode toggle */}
        <div className="flex items-center gap-3 glass-panel rounded-xl px-4 py-2 self-start md:self-auto">
          <span className={`text-sm font-medium transition-colors ${mode === "simple" ? "text-white" : "text-slate-500"}`}>Simple</span>
          <Switch
            checked={mode === "advanced"}
            onCheckedChange={(v) => setMode(v ? "advanced" : "simple")}
          />
          <span className={`text-sm font-medium transition-colors ${mode === "advanced" ? "text-violet-300" : "text-slate-500"}`}>
            Advanced (RSU + Bonus)
          </span>
        </div>
      </div>

      {/* ─── SIMPLE MODE ─── */}
      {mode === "simple" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Input Panel */}
          <div className="lg:col-span-4 space-y-6">
            <div className="glass-panel rounded-2xl p-6 space-y-6">
              <h2 className="text-xl font-semibold text-white flex items-center gap-2">
                <Calculator className="w-5 h-5 text-violet-400" />
                Offer Details
              </h2>

              <div className="space-y-4">
                <div>
                  <Label className="text-slate-300">Annual CTC (₹)</Label>
                  <Input
                    type="number"
                    value={ctc}
                    onChange={(e) => setCtc(Number(e.target.value) || 0)}
                    className="mt-2 bg-white/5 border-white/10 text-white text-lg h-12 font-medium"
                  />
                </div>

                <div className="flex items-center justify-between py-2 border-b border-white/5">
                  <div className="space-y-0.5">
                    <Label className="text-slate-300">Metro City</Label>
                    <p className="text-xs text-slate-500">Delhi, Mumbai, Kolkata, Chennai</p>
                  </div>
                  <Switch checked={isMetro} onCheckedChange={setIsMetro} />
                </div>

                <div className="flex items-center justify-between py-2 border-b border-white/5">
                  <Label className="text-slate-300">Includes Variable/Bonus</Label>
                  <Switch checked={includeBonus} onCheckedChange={setIncludeBonus} />
                </div>

                {includeBonus && (
                  <div className="animate-in fade-in slide-in-from-top-2">
                    <Label className="text-slate-300">Variable % of CTC</Label>
                    <div className="flex items-center gap-4 mt-2">
                      <input
                        type="range"
                        min="0" max="30" step="5"
                        value={bonusPercentage}
                        onChange={(e) => setBonusPercentage(Number(e.target.value))}
                        className="flex-1 accent-violet-500"
                      />
                      <span className="text-white font-medium w-12 text-right">{bonusPercentage}%</span>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="glass-panel rounded-2xl p-6 bg-gradient-to-br from-violet-600/10 to-indigo-600/10 border-violet-500/20 text-center">
              <h3 className="text-slate-300 mb-2 font-medium">Estimated Monthly In-Hand</h3>
              <div className="text-4xl lg:text-5xl font-bold text-white text-gradient mb-2">
                {formatINR(simple.monthlyInHand)}
              </div>
              <p className="text-xs text-slate-400">New Regime (FY 2025-26) · After PF, PT & tax</p>
            </div>
          </div>

          {/* Output Panel */}
          <div className="lg:col-span-8 space-y-6">
            <Tabs defaultValue="monthly" className="w-full">
              <TabsList className="glass border-white/10 w-full grid grid-cols-2 p-1 rounded-xl h-12">
                <TabsTrigger value="monthly" className="rounded-lg data-[state=active]:bg-violet-600/30 data-[state=active]:text-white">Monthly View</TabsTrigger>
                <TabsTrigger value="annual" className="rounded-lg data-[state=active]:bg-violet-600/30 data-[state=active]:text-white">Annual View</TabsTrigger>
              </TabsList>

              <TabsContent value="monthly" className="mt-6 space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="glass-panel rounded-2xl p-6">
                    <h3 className="text-lg font-semibold text-emerald-400 flex items-center gap-2 mb-4">
                      <Building2 className="w-5 h-5" />Earnings (Gross)
                    </h3>
                    <div className="space-y-4">
                      {[
                        { label: "Basic Pay", value: simple.monthlyBasic, tip: "Fixed core component. Taxable." },
                        { label: "HRA", value: simple.monthlyHra, tip: "Partially tax exempt if you pay rent." },
                        { label: "Special Allowance", value: simple.monthlySpecial },
                      ].map((row) => (
                        <div key={row.label} className="flex justify-between items-center pb-2 border-b border-white/5">
                          <div className="flex items-center gap-2">
                            <span className="text-slate-300">{row.label}</span>
                            {row.tip && <InfoTip>{row.tip}</InfoTip>}
                          </div>
                          <span className="text-white font-medium">{formatINR(row.value)}</span>
                        </div>
                      ))}
                      <div className="flex justify-between items-center pt-2">
                        <span className="text-white font-semibold">Total Gross</span>
                        <span className="text-emerald-400 font-bold">{formatINR(simple.monthlyGross)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="glass-panel rounded-2xl p-6">
                    <h3 className="text-lg font-semibold text-rose-400 flex items-center gap-2 mb-4">
                      <Landmark className="w-5 h-5" />Deductions
                    </h3>
                    <div className="space-y-4">
                      {[
                        { label: "EPF (Employee)", value: simple.monthlyPfEmployee, tip: "12% of Basic toward Provident Fund" },
                        { label: "Professional Tax", value: simple.monthlyProfessionalTax },
                        { label: "Estimated TDS (Tax)", value: simple.monthlyTax },
                      ].map((row) => (
                        <div key={row.label} className="flex justify-between items-center pb-2 border-b border-white/5">
                          <div className="flex items-center gap-2">
                            <span className="text-slate-300">{row.label}</span>
                            {row.tip && <InfoTip>{row.tip}</InfoTip>}
                          </div>
                          <span className="text-white font-medium">{formatINR(row.value)}</span>
                        </div>
                      ))}
                      <div className="flex justify-between items-center pt-2">
                        <span className="text-white font-semibold">Total Deductions</span>
                        <span className="text-rose-400 font-bold">
                          {formatINR(simple.monthlyPfEmployee + simple.monthlyProfessionalTax + simple.monthlyTax)}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="annual" className="mt-6 space-y-6">
                <div className="glass-panel rounded-2xl p-6">
                  <h3 className="text-lg font-semibold text-white mb-6">Annual CTC Breakdown</h3>
                  <div className="space-y-1">
                    {[
                      { label: "Basic", value: simple.basic, color: "text-white" },
                      { label: "HRA", value: simple.hra, color: "text-white" },
                      { label: "Special Allowance", value: simple.specialAllowance, color: "text-white" },
                    ].map((row) => (
                      <div key={row.label} className="flex justify-between py-3 border-b border-white/5">
                        <span className="text-slate-300">{row.label}</span>
                        <span className={row.color}>{formatINR(row.value)}</span>
                      </div>
                    ))}
                    <div className="flex justify-between py-3 border-b border-white/5 bg-white/5 px-2 rounded">
                      <span className="text-white font-medium">Gross Fixed Salary</span>
                      <span className="text-emerald-400 font-medium">{formatINR(simple.grossSalary)}</span>
                    </div>
                    <div className="flex justify-between py-3 border-b border-white/5">
                      <span className="text-slate-300">Employer PF Contribution</span>
                      <span className="text-slate-400">{formatINR(simple.pfEmployer)}</span>
                    </div>
                    <div className="flex justify-between py-3 border-b border-white/5">
                      <span className="text-slate-300">Gratuity (Accrued)</span>
                      <span className="text-slate-400">{formatINR(simple.gratuity)}</span>
                    </div>
                    {includeBonus && (
                      <div className="flex justify-between py-3 border-b border-white/5">
                        <span className="text-slate-300">Variable / Bonus</span>
                        <span className="text-violet-400">{formatINR(simple.bonusAmount)}</span>
                      </div>
                    )}
                    <div className="flex justify-between py-4 mt-2">
                      <span className="text-xl font-bold text-white">Total CTC</span>
                      <span className="text-xl font-bold text-white">{formatINR(ctc)}</span>
                    </div>
                  </div>
                </div>
              </TabsContent>
            </Tabs>

            <EducationalAccordion advanced={false} />
          </div>
        </div>
      )}

      {/* ─── ADVANCED MODE ─── */}
      {mode === "advanced" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Input Panel */}
          <div className="lg:col-span-5 space-y-4">
            {/* Base CTC */}
            <div className="glass-panel rounded-2xl p-6 space-y-4">
              <h2 className="text-lg font-semibold text-white flex items-center gap-2">
                <Briefcase className="w-5 h-5 text-violet-400" />
                Base Salary
              </h2>
              <div>
                <Label className="text-slate-300">Annual Base CTC (₹)</Label>
                <Input
                  type="number"
                  value={baseCTC}
                  onChange={(e) => setBaseCTC(Number(e.target.value) || 0)}
                  className="mt-2 bg-white/5 border-white/10 text-white text-lg h-12 font-medium"
                />
              </div>
              <div className="flex items-center justify-between py-1">
                <div>
                  <Label className="text-slate-300">Metro City</Label>
                  <p className="text-xs text-slate-500">Delhi, Mumbai, Kolkata, Chennai</p>
                </div>
                <Switch checked={advMetro} onCheckedChange={setAdvMetro} />
              </div>
            </div>

            {/* Joining Bonus */}
            <div className="glass-panel rounded-2xl p-6 space-y-4">
              <h2 className="text-lg font-semibold text-white flex items-center gap-2">
                <Gift className="w-5 h-5 text-amber-400" />
                Joining Bonus <InfoTip>One-time payment in Year 1. Taxed as salary income at your marginal slab.</InfoTip>
              </h2>
              <div>
                <Label className="text-slate-300">Joining Bonus (₹)</Label>
                <Input
                  type="number"
                  value={joiningBonus}
                  onChange={(e) => setJoiningBonus(Number(e.target.value) || 0)}
                  className="mt-2 bg-white/5 border-white/10 text-white h-11"
                />
              </div>
            </div>

            {/* RSU Grant */}
            <div className="glass-panel rounded-2xl p-6 space-y-4">
              <h2 className="text-lg font-semibold text-white flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-emerald-400" />
                RSU Grant <InfoTip>Restricted Stock Units. Taxed as perquisite income (salary) when they vest.</InfoTip>
              </h2>
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <Label className="text-slate-300">Total Grant Value</Label>
                  <div className="flex items-center gap-1 ml-auto">
                    <button
                      onClick={() => setRsuCurrency("INR")}
                      className={`px-2 py-1 rounded text-xs font-medium transition-colors ${rsuCurrency === "INR" ? "bg-violet-600 text-white" : "text-slate-400 hover:text-white"}`}
                    >₹ INR</button>
                    <button
                      onClick={() => setRsuCurrency("USD")}
                      className={`px-2 py-1 rounded text-xs font-medium transition-colors ${rsuCurrency === "USD" ? "bg-violet-600 text-white" : "text-slate-400 hover:text-white"}`}
                    >$ USD</button>
                  </div>
                </div>
                <Input
                  type="number"
                  value={rsuGrantValue}
                  onChange={(e) => setRsuGrantValue(Number(e.target.value) || 0)}
                  className="bg-white/5 border-white/10 text-white h-11"
                  placeholder={rsuCurrency === "USD" ? "e.g. 100000" : "e.g. 8400000"}
                />
              </div>
              {rsuCurrency === "USD" && (
                <div>
                  <Label className="text-slate-300 text-xs">USD → INR Rate</Label>
                  <Input
                    type="number"
                    value={usdToInr}
                    onChange={(e) => setUsdToInr(Number(e.target.value) || 84)}
                    className="mt-1 bg-white/5 border-white/10 text-white h-9 text-sm"
                  />
                  {rsuGrantValue > 0 && (
                    <p className="text-xs text-slate-400 mt-1">
                      = {formatINR(rsuGrantValue * usdToInr)} total grant
                    </p>
                  )}
                </div>
              )}
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <Label className="text-slate-300">Vesting Schedule</Label>
                  <InfoTip>Percentages shown are annual approximations. The cliff+monthly option applies 25% in Year 1 and 25% per year thereafter (annualized).</InfoTip>
                </div>
                <select
                  value={vestingSchedule}
                  onChange={(e) => setVestingSchedule(e.target.value as typeof vestingSchedule)}
                  className="mt-2 w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:ring-1 focus:ring-violet-500"
                >
                  <option value="equal1">100% in Year 1 (immediate)</option>
                  <option value="equal2">Equal annual over 2 years (50% each)</option>
                  <option value="equal3">Equal annual over 3 years (33% each)</option>
                  <option value="equal4">Equal annual over 4 years (25% each)</option>
                  <option value="cliff1monthly">1-year cliff (25%), equal 25%/yr years 2–4</option>
                </select>
              </div>
            </div>

            {/* Performance Bonus */}
            <div className="glass-panel rounded-2xl p-6 space-y-4">
              <h2 className="text-lg font-semibold text-white flex items-center gap-2">
                <Star className="w-5 h-5 text-violet-400" />
                Performance Bonus <InfoTip>Annual variable pay. Taxed at your marginal slab rate.</InfoTip>
              </h2>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setPerfBonusType("percent")}
                  className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${perfBonusType === "percent" ? "bg-violet-600 text-white" : "text-slate-400 hover:text-white bg-white/5"}`}
                >% of Base</button>
                <button
                  onClick={() => setPerfBonusType("fixed")}
                  className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${perfBonusType === "fixed" ? "bg-violet-600 text-white" : "text-slate-400 hover:text-white bg-white/5"}`}
                >Fixed ₹</button>
              </div>
              {perfBonusType === "percent" ? (
                <div>
                  <Label className="text-slate-300">Bonus % of Base CTC</Label>
                  <div className="flex items-center gap-4 mt-2">
                    <input
                      type="range" min="0" max="50" step="5"
                      value={perfBonusPercent}
                      onChange={(e) => setPerfBonusPercent(Number(e.target.value))}
                      className="flex-1 accent-violet-500"
                    />
                    <span className="text-white font-medium w-12 text-right">{perfBonusPercent}%</span>
                  </div>
                  <p className="text-xs text-slate-400 mt-1">= {formatINR((baseCTC * perfBonusPercent) / 100)} / year</p>
                </div>
              ) : (
                <div>
                  <Label className="text-slate-300">Annual Bonus (₹)</Label>
                  <Input
                    type="number"
                    value={perfBonusFixed}
                    onChange={(e) => setPerfBonusFixed(Number(e.target.value) || 0)}
                    className="mt-2 bg-white/5 border-white/10 text-white h-11"
                  />
                </div>
              )}
            </div>

            {/* Benefits */}
            <div className="glass-panel rounded-2xl p-6 space-y-4">
              <h2 className="text-lg font-semibold text-white flex items-center gap-2">
                <Building2 className="w-5 h-5 text-cyan-400" />
                Benefits & Allowances
              </h2>
              <div className="space-y-3">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <Label className="text-slate-300 text-sm">Meal Vouchers (₹/month)</Label>
                    <InfoTip>Up to ₹2,200/month is tax-free under the new regime via meal vouchers/sodexo.</InfoTip>
                  </div>
                  <Input
                    type="number"
                    value={mealVoucher}
                    onChange={(e) => setMealVoucher(Number(e.target.value) || 0)}
                    className="bg-white/5 border-white/10 text-white h-9 text-sm"
                  />
                  {mealVoucher > 2200 && (
                    <p className="text-xs text-amber-400 mt-1">Only ₹2,200/month is tax-exempt; excess is taxable.</p>
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <Label className="text-slate-300 text-sm">Internet/Phone Reimbursement (₹/month)</Label>
                    <InfoTip>Fully tax-free with supporting bills. Usually covers internet + phone bills.</InfoTip>
                  </div>
                  <Input
                    type="number"
                    value={internetReimb}
                    onChange={(e) => setInternetReimb(Number(e.target.value) || 0)}
                    className="bg-white/5 border-white/10 text-white h-9 text-sm"
                  />
                </div>
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <Label className="text-slate-300 text-sm">Wellness/Gym Allowance (₹/month)</Label>
                    <InfoTip>Taxable benefit — adds to your gross income.</InfoTip>
                  </div>
                  <Input
                    type="number"
                    value={wellnessAllowance}
                    onChange={(e) => setWellnessAllowance(Number(e.target.value) || 0)}
                    className="bg-white/5 border-white/10 text-white h-9 text-sm"
                  />
                </div>
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <Label className="text-slate-300 text-sm">LTA (₹/year)</Label>
                    <InfoTip>Leave Travel Allowance. Exempt for 2 journeys in a 4-year block (applied in Year 1 & 3).</InfoTip>
                  </div>
                  <Input
                    type="number"
                    value={ltaPerYear}
                    onChange={(e) => setLtaPerYear(Number(e.target.value) || 0)}
                    className="bg-white/5 border-white/10 text-white h-9 text-sm"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Output Panel */}
          <div className="lg:col-span-7 space-y-6">
            {/* Total Comp Summary Card */}
            <div className="glass-panel rounded-2xl p-6 bg-gradient-to-br from-violet-600/15 to-indigo-600/15 border-violet-500/20">
              <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-violet-300" />
                4-Year Total Compensation
                <InfoTip>Cumulative value of all compensation components over 4 years. Use this to compare competing offers.</InfoTip>
              </h3>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
                {[
                  { label: "Base Pay", value: totalBaseOver4, color: "text-white" },
                  { label: "RSU Grant", value: totalRSU, color: "text-emerald-400" },
                  { label: "Bonuses", value: totalBonuses, color: "text-amber-400" },
                  { label: "Benefits", value: totalBenefits, color: "text-cyan-400" },
                ].map((item) => (
                  <div key={item.label} className="bg-white/5 rounded-xl p-3 text-center">
                    <p className="text-xs text-slate-400 mb-1">{item.label}</p>
                    <p className={`text-sm font-bold ${item.color}`}>{formatINR(item.value)}</p>
                  </div>
                ))}
              </div>
              <div className="border-t border-white/10 pt-4 text-center">
                <p className="text-xs text-slate-500 mb-3">RSU vesting and LTA are annualized approximations. RSU is non-cash stock value; actual cash in-hand may differ.</p>
                <p className="text-slate-400 text-sm mb-1">Grand Total (4 Years)</p>
                <p className="text-4xl font-bold text-white text-gradient">{formatINR(grandTotal4Year)}</p>
              </div>
            </div>

            {/* Monthly In-Hand for selected year */}
            <div className="glass-panel rounded-2xl p-4 bg-gradient-to-br from-violet-600/10 to-indigo-600/10 border-violet-500/20 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h3 className="text-slate-300 mb-1 font-medium">Monthly In-Hand — Year {activeYear}</h3>
                <div className="text-4xl font-bold text-white text-gradient">
                  {formatINR(currentYear.monthlyInHand)}
                </div>
                <p className="text-xs text-slate-400 mt-1">New Regime · After PF, PT, TDS</p>
              </div>
              {currentYear.notes.length > 0 && (
                <div className="text-xs text-slate-400 space-y-1 md:max-w-[200px]">
                  {currentYear.notes.map((n, i) => (
                    <p key={i} className="flex items-start gap-1"><span className="text-violet-400 mt-0.5">•</span>{n}</p>
                  ))}
                </div>
              )}
            </div>

            {/* Year selector + breakdown */}
            <div>
              <div className="glass border border-white/10 w-full grid grid-cols-4 p-1 rounded-xl h-11 mb-6">
                {[1, 2, 3, 4].map((y) => (
                  <button
                    key={y}
                    onClick={() => setActiveYear(y)}
                    className={`rounded-lg text-sm font-medium transition-all px-2 py-1.5 ${activeYear === y ? "bg-violet-600/40 text-white" : "text-slate-400 hover:text-white"}`}
                  >
                    Year {y}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Earnings */}
                <div className="glass-panel rounded-2xl p-6">
                  <h3 className="text-lg font-semibold text-emerald-400 flex items-center gap-2 mb-4">
                    <Building2 className="w-5 h-5" />Earnings
                  </h3>
                  <div className="space-y-3 text-sm">
                    <Row label="Base Salary" value={currentYear.baseSalary} tip="Gross fixed salary (annual)" />
                    {annualPerfBonus > 0 && (
                      <Row label="Performance Bonus" value={annualPerfBonus} color="text-amber-400" tip="Annual cash bonus — taxed at your slab rate" />
                    )}
                    {currentYear.joiningBonus > 0 && (
                      <Row label="Joining Bonus" value={currentYear.joiningBonus} color="text-amber-400" tip="One-time cash bonus in Year 1" />
                    )}
                    {currentYear.wellnessAnnual > 0 && (
                      <Row label="Wellness Allowance (taxable)" value={currentYear.wellnessAnnual} color="text-slate-300" tip="Taxable perquisite — included in your gross salary" />
                    )}
                    {currentYear.mealVoucherAnnual > 0 && (
                      <Row label="Meal Vouchers (exempt)" value={currentYear.mealVoucherAnnual} color="text-cyan-400" tip="Up to ₹2,200/month is tax-free" />
                    )}
                    {currentYear.mealTaxableAnnual > 0 && (
                      <Row label="Meal Vouchers (taxable excess)" value={currentYear.mealTaxableAnnual} color="text-slate-300" tip="Amount above ₹2,200/month cap — taxable at your slab" />
                    )}
                    {currentYear.internetReimbAnnual > 0 && (
                      <Row label="Internet/Phone (exempt)" value={currentYear.internetReimbAnnual} color="text-cyan-400" tip="Fully exempt with supporting bills" />
                    )}
                    {currentYear.ltaAnnual > 0 && (
                      <Row label="LTA (exempt)" value={currentYear.ltaAnnual} color="text-cyan-400" tip="Exempt in Year 1 and Year 3 (2 journeys per 4-year block)" />
                    )}
                    {currentYear.rsuVested > 0 && (
                      <div className="pt-1 pb-2 border-b border-white/5">
                        <p className="text-xs text-slate-500 mb-1.5">RSU Perquisite (non-cash — adds to TDS)</p>
                        <div className="flex justify-between">
                          <span className="text-slate-300 text-xs">Shares vested (FMV)</span>
                          <span className="text-violet-300 font-medium">{formatINR(currentYear.rsuVested)}</span>
                        </div>
                        <div className="flex justify-between mt-1">
                          <span className="text-slate-400 text-xs">Extra TDS on RSU</span>
                          <span className="text-rose-400 text-xs">−{formatINR(currentYear.rsuTax)}</span>
                        </div>
                      </div>
                    )}
                    <div className="flex justify-between items-center pt-2 border-t border-white/10">
                      <span className="font-semibold text-white">Annual In-Hand</span>
                      <span className="font-bold text-emerald-400">{formatINR(currentYear.annualInHand)}</span>
                    </div>
                  </div>
                </div>

                {/* Deductions */}
                <div className="glass-panel rounded-2xl p-6">
                  <h3 className="text-lg font-semibold text-rose-400 flex items-center gap-2 mb-4">
                    <Landmark className="w-5 h-5" />Deductions
                  </h3>
                  <div className="space-y-3 text-sm">
                    <Row label="EPF (Employee 12%)" value={currentYear.pfEmployee} tip="Your contribution to Provident Fund" />
                    <Row label="Professional Tax" value={currentYear.ptAnnual} />
                    <Row label="Estimated TDS" value={currentYear.totalTax} tip="Income tax deducted at source (includes RSU perquisite tax)" />
                    <div className="flex justify-between items-center pt-2 border-t border-white/10">
                      <span className="font-semibold text-white">Total Deductions</span>
                      <span className="font-bold text-rose-400">
                        {formatINR(currentYear.pfEmployee + currentYear.ptAnnual + currentYear.totalTax)}
                      </span>
                    </div>
                    <div className="mt-3 pt-3 border-t border-white/5 space-y-1">
                      <p className="text-xs text-slate-500 font-medium">Tax breakdown</p>
                      <p className="text-xs text-slate-400 flex justify-between">
                        <span>On base salary</span>
                        <span>{formatINR(currentYear.totalTax - currentYear.rsuTax - currentYear.perfBonusTax - currentYear.joiningBonusTax)}</span>
                      </p>
                      {currentYear.rsuTax > 0 && (
                        <p className="text-xs text-slate-400 flex justify-between">
                          <span>On RSU perquisite</span><span>{formatINR(currentYear.rsuTax)}</span>
                        </p>
                      )}
                      {currentYear.perfBonusTax > 0 && (
                        <p className="text-xs text-slate-400 flex justify-between">
                          <span>On performance bonus</span><span>{formatINR(currentYear.perfBonusTax)}</span>
                        </p>
                      )}
                      {currentYear.joiningBonusTax > 0 && (
                        <p className="text-xs text-slate-400 flex justify-between">
                          <span>On joining bonus</span><span>{formatINR(currentYear.joiningBonusTax)}</span>
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <EducationalAccordion advanced={true} />
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Row helper ────────────────────────────────────────────────────────────────
function Row({
  label,
  value,
  color = "text-white",
  tip,
}: {
  label: string;
  value: number;
  color?: string;
  tip?: string;
}) {
  return (
    <div className="flex justify-between items-center pb-2 border-b border-white/5">
      <div className="flex items-center gap-1.5">
        <span className="text-slate-300">{label}</span>
        {tip && <InfoTip>{tip}</InfoTip>}
      </div>
      <span className={`font-medium ${color}`}>{formatINR(Math.abs(value))}{value < 0 ? " ↑tax" : ""}</span>
    </div>
  );
}

// ─── Educational Accordion ─────────────────────────────────────────────────────
function EducationalAccordion({ advanced }: { advanced: boolean }) {
  return (
    <div className="glass-panel rounded-2xl p-6">
      <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
        <HelpCircle className="w-5 h-5 text-indigo-400" />
        What are these terms?
      </h3>
      <Accordion type="single" collapsible className="w-full">
        <AccordionItem value="basic" className="border-white/10">
          <AccordionTrigger className="text-slate-200 hover:text-white">Basic Pay</AccordionTrigger>
          <AccordionContent className="text-slate-400">
            The core of your salary — usually 40–50% of your CTC. Fully taxable. EPF and Gratuity are calculated based on this amount.
          </AccordionContent>
        </AccordionItem>
        <AccordionItem value="hra" className="border-white/10">
          <AccordionTrigger className="text-slate-200 hover:text-white">HRA (House Rent Allowance)</AccordionTrigger>
          <AccordionContent className="text-slate-400">
            Given to meet housing expenses. If you pay rent, you can claim tax exemption under the Old Tax Regime. Metro city residents get up to 50% of Basic, non-metro 40%.
          </AccordionContent>
        </AccordionItem>
        <AccordionItem value="pf" className="border-white/10">
          <AccordionTrigger className="text-slate-200 hover:text-white">Provident Fund (EPF)</AccordionTrigger>
          <AccordionContent className="text-slate-400">
            A mandatory retirement savings scheme. 12% of your Basic is deducted from gross (your contribution), and another 12% is paid by the employer (usually included in your CTC).
          </AccordionContent>
        </AccordionItem>
        <AccordionItem value="gratuity" className="border-white/10">
          <AccordionTrigger className="text-slate-200 hover:text-white">Gratuity</AccordionTrigger>
          <AccordionContent className="text-slate-400">
            A lump sum paid by the employer as a token of appreciation, payable only after 5 years with the company. Included in CTC but you don't receive it monthly.
          </AccordionContent>
        </AccordionItem>
        {advanced && (
          <>
            <AccordionItem value="rsus" className="border-white/10">
              <AccordionTrigger className="text-slate-200 hover:text-white">What are RSUs and how does vesting work?</AccordionTrigger>
              <AccordionContent className="text-slate-400 space-y-2">
                <p>RSUs (Restricted Stock Units) are company shares granted to you as part of your compensation. You don't own them immediately — they "vest" (become yours) on a schedule.</p>
                <p><strong className="text-slate-200">Common schedules:</strong> 4-year equal vesting means 25% of your grant vests each year. A "cliff" means nothing vests for the first year, then the rest vests gradually.</p>
                <p>Once vested, you can hold or sell the shares. The market value on the vesting date is treated as income.</p>
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="rsu-tax" className="border-white/10">
              <AccordionTrigger className="text-slate-200 hover:text-white">How are RSUs taxed in India?</AccordionTrigger>
              <AccordionContent className="text-slate-400 space-y-2">
                <p>When RSUs vest, the fair market value (FMV) is treated as a <strong className="text-slate-200">perquisite</strong> — additional salary income. Your employer is required to deduct TDS on this amount at your marginal income tax slab.</p>
                <p>This can significantly increase your TDS in vesting years. Your payslip will show a higher "perquisite" component, but you won't see the actual shares as cash — unless you sell them.</p>
                <p>Capital gains tax applies separately only when you sell the shares (not modeled here).</p>
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="tax-exempt" className="border-white/10">
              <AccordionTrigger className="text-slate-200 hover:text-white">Tax-exempt allowances and their limits</AccordionTrigger>
              <AccordionContent className="text-slate-400 space-y-2">
                <p><strong className="text-slate-200">Meal Vouchers:</strong> Up to ₹2,200/month (₹26,400/year) is tax-free. Sodexo, Zeta, and similar vouchers qualify.</p>
                <p><strong className="text-slate-200">Internet/Phone Reimbursement:</strong> Fully tax-free with supporting bills. Usually covers your actual internet and mobile bills.</p>
                <p><strong className="text-slate-200">LTA (Leave Travel Allowance):</strong> Exempt for 2 journeys in every 4-year block. Only domestic travel by the shortest route qualifies. Requires actual bills.</p>
                <p><strong className="text-slate-200">Wellness Allowance:</strong> Not tax-exempt — it's treated as taxable perquisite income.</p>
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="compare" className="border-white/10">
              <AccordionTrigger className="text-slate-200 hover:text-white">How to compare two offers using the 4-year total</AccordionTrigger>
              <AccordionContent className="text-slate-400 space-y-2">
                <p>Headline CTC often hides the true value of an offer. A ₹30L CTC with ₹1Cr RSU over 4 years is worth far more than a ₹40L CTC with no stock.</p>
                <p><strong className="text-slate-200">Steps to compare:</strong></p>
                <ol className="list-decimal list-inside space-y-1 ml-2">
                  <li>Enter all components of Offer A and note the 4-Year Grand Total.</li>
                  <li>Enter all components of Offer B and note its 4-Year Grand Total.</li>
                  <li>The higher total usually wins — but also check Year 1 in-hand if you need immediate cash flow.</li>
                  <li>Factor in joining bonus timing — it inflates Year 1 cash but doesn't recur.</li>
                </ol>
              </AccordionContent>
            </AccordionItem>
          </>
        )}
      </Accordion>
    </div>
  );
}
