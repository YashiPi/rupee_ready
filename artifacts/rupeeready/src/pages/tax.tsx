import { useState } from "react";
import { formatINR } from "@/lib/utils";
import { Calculator, CheckCircle2, ShieldAlert, Info } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

// FY 2025-26 New Regime Slabs (Budget 2025)
function computeNewRegimeTax(taxableIncome: number): number {
  if (taxableIncome <= 400000) return 0;
  let tax = 0;
  if (taxableIncome > 2400000) {
    tax += (taxableIncome - 2400000) * 0.30;
    taxableIncome = 2400000;
  }
  if (taxableIncome > 2000000) {
    tax += (taxableIncome - 2000000) * 0.25;
    taxableIncome = 2000000;
  }
  if (taxableIncome > 1600000) {
    tax += (taxableIncome - 1600000) * 0.20;
    taxableIncome = 1600000;
  }
  if (taxableIncome > 1200000) {
    tax += (taxableIncome - 1200000) * 0.15;
    taxableIncome = 1200000;
  }
  if (taxableIncome > 800000) {
    tax += (taxableIncome - 800000) * 0.10;
    taxableIncome = 800000;
  }
  if (taxableIncome > 400000) {
    tax += (taxableIncome - 400000) * 0.05;
  }
  return tax;
}

// FY 2025-26 Old Regime Slabs (unchanged)
function computeOldRegimeTax(taxableIncome: number): number {
  if (taxableIncome <= 250000) return 0;
  let tax = 0;
  if (taxableIncome > 1000000) {
    tax += (taxableIncome - 1000000) * 0.30;
    taxableIncome = 1000000;
  }
  if (taxableIncome > 500000) {
    tax += (taxableIncome - 500000) * 0.20;
    taxableIncome = 500000;
  }
  if (taxableIncome > 250000) {
    tax += (taxableIncome - 250000) * 0.05;
  }
  return tax;
}

const newSlabs = [
  { range: "₹0 – ₹4L", rate: "0%", color: "text-emerald-400" },
  { range: "₹4L – ₹8L", rate: "5%", color: "text-yellow-400" },
  { range: "₹8L – ₹12L", rate: "10%", color: "text-orange-400" },
  { range: "₹12L – ₹16L", rate: "15%", color: "text-orange-500" },
  { range: "₹16L – ₹20L", rate: "20%", color: "text-red-400" },
  { range: "₹20L – ₹24L", rate: "25%", color: "text-red-500" },
  { range: "Above ₹24L", rate: "30%", color: "text-red-600" },
];

const oldSlabs = [
  { range: "₹0 – ₹2.5L", rate: "0%", color: "text-emerald-400" },
  { range: "₹2.5L – ₹5L", rate: "5%", color: "text-yellow-400" },
  { range: "₹5L – ₹10L", rate: "20%", color: "text-orange-500" },
  { range: "Above ₹10L", rate: "30%", color: "text-red-600" },
];

export default function TaxCalculator() {
  const [income, setIncome] = useState<number>(1000000);
  const [investments80C, setInvestments80C] = useState<number>(0);
  const [showSlabs, setShowSlabs] = useState(false);

  const standardDeductionOld = 50000;
  const standardDeductionNew = 75000;
  const deduction80C = Math.min(investments80C, 150000);

  // Old Regime
  const taxableOld = Math.max(0, income - standardDeductionOld - deduction80C);
  let taxOld = computeOldRegimeTax(taxableOld);
  if (taxableOld <= 500000) taxOld = 0; // Sec 87A rebate: full rebate if taxable ≤ 5L
  const totalTaxOld = Math.round(taxOld * 1.04); // 4% cess

  // New Regime FY 2025-26
  const taxableNew = Math.max(0, income - standardDeductionNew);
  let taxNew = computeNewRegimeTax(taxableNew);
  if (taxableNew <= 1200000) taxNew = 0; // Sec 87A rebate: 0 tax if net income ≤ 12L
  const totalTaxNew = Math.round(taxNew * 1.04); // 4% cess

  const betterRegime = totalTaxNew <= totalTaxOld ? "New Regime" : "Old Regime";
  const savings = Math.abs(totalTaxOld - totalTaxNew);

  const newRebateApplied = taxableNew <= 1200000 && income > 0;
  const oldRebateApplied = taxableOld <= 500000 && income > 0;

  const effectiveTaxRateNew = income > 0 ? ((totalTaxNew / income) * 100).toFixed(1) : "0";
  const effectiveTaxRateOld = income > 0 ? ((totalTaxOld / income) * 100).toFixed(1) : "0";

  return (
    <div className="p-4 md:p-8 max-w-6xl mx-auto space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-white mb-2">Tax Calculator</h1>
          <p className="text-slate-400">Old vs New Regime — FY 2025-26 (Budget 2025)</p>
        </div>
      </div>

      {/* Zero Tax Banner */}
      {newRebateApplied && income > 0 && (
        <div className="glass-panel rounded-2xl p-4 bg-emerald-500/10 border border-emerald-500/30 flex items-center gap-4">
          <CheckCircle2 className="w-8 h-8 text-emerald-400 shrink-0" />
          <div>
            <p className="text-emerald-300 font-semibold text-lg">Zero Tax — Section 87A Rebate Applied!</p>
            <p className="text-emerald-400/70 text-sm mt-0.5">
              Under the New Regime (FY 2025-26), net income up to ₹12,00,000 attracts zero tax thanks to the full Section 87A rebate.
              Salaried employees earning up to ₹12,75,000 CTC also pay zero tax (₹75,000 standard deduction included).
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-4 space-y-6">
          <div className="glass-panel rounded-2xl p-6 space-y-6">
            <div>
              <Label className="text-slate-300">Annual Income (₹)</Label>
              <Input
                type="number"
                value={income}
                onChange={(e) => setIncome(Number(e.target.value) || 0)}
                className="mt-2 bg-white/5 border-white/10 text-white h-12 text-lg font-medium"
              />
            </div>
            <div>
              <Label className="text-slate-300">80C Investments (₹)</Label>
              <Input
                type="number"
                value={investments80C}
                onChange={(e) => setInvestments80C(Number(e.target.value) || 0)}
                className="mt-2 bg-white/5 border-white/10 text-white"
              />
              <p className="text-xs text-slate-500 mt-2">Max ₹1.5L. Only applies in Old Regime (not available in New).</p>
            </div>
          </div>

          <div className="glass-panel rounded-2xl p-6 bg-gradient-to-br from-emerald-600/10 to-teal-600/10 border-emerald-500/20 text-center">
            <h3 className="text-emerald-400 font-medium mb-2 flex items-center justify-center gap-2">
              <CheckCircle2 className="w-5 h-5" />
              Better Choice
            </h3>
            <div className="text-2xl font-bold text-white mb-1">{betterRegime}</div>
            {savings > 0 && (
              <p className="text-sm text-slate-400">
                Saves you <span className="text-emerald-400 font-semibold">{formatINR(savings)}</span> in taxes
              </p>
            )}
            {savings === 0 && <p className="text-sm text-slate-400">Both regimes equal for your income</p>}
          </div>

          {/* Tax Slab reference toggle */}
          <button
            onClick={() => setShowSlabs(!showSlabs)}
            className="w-full glass-panel rounded-2xl p-4 text-left flex items-center justify-between hover:bg-white/5 transition-colors"
          >
            <span className="text-slate-300 font-medium flex items-center gap-2">
              <Info className="w-4 h-4 text-indigo-400" />
              View Tax Slabs FY 2025-26
            </span>
            <span className="text-slate-500 text-sm">{showSlabs ? "Hide" : "Show"}</span>
          </button>

          {showSlabs && (
            <div className="glass-panel rounded-2xl p-5 space-y-4">
              <div>
                <p className="text-violet-300 font-semibold text-sm mb-2">New Regime</p>
                <div className="space-y-1">
                  {newSlabs.map((s) => (
                    <div key={s.range} className="flex justify-between text-xs">
                      <span className="text-slate-400">{s.range}</span>
                      <span className={s.color + " font-medium"}>{s.rate}</span>
                    </div>
                  ))}
                </div>
                <p className="text-xs text-emerald-400/80 mt-2">+ 87A: Zero tax if net income ≤ ₹12L</p>
              </div>
              <div className="border-t border-white/5 pt-4">
                <p className="text-orange-300 font-semibold text-sm mb-2">Old Regime</p>
                <div className="space-y-1">
                  {oldSlabs.map((s) => (
                    <div key={s.range} className="flex justify-between text-xs">
                      <span className="text-slate-400">{s.range}</span>
                      <span className={s.color + " font-medium"}>{s.rate}</span>
                    </div>
                  ))}
                </div>
                <p className="text-xs text-emerald-400/80 mt-2">+ 87A: Zero tax if taxable income ≤ ₹5L</p>
              </div>
              <p className="text-xs text-slate-500">+ 4% Health & Education Cess on all tax</p>
            </div>
          )}
        </div>

        <div className="lg:col-span-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* New Regime Card */}
            <div className={`glass-panel rounded-2xl p-6 border-2 transition-colors ${betterRegime === "New Regime" ? "border-emerald-500/50 shadow-[0_0_20px_rgba(16,185,129,0.15)]" : "border-transparent"}`}>
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-xl font-semibold text-white">New Regime</h3>
                {betterRegime === "New Regime" && (
                  <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-300 text-xs rounded-full border border-emerald-500/20">Recommended</span>
                )}
              </div>
              <div className="space-y-3">
                <div className="flex justify-between items-center pb-3 border-b border-white/5">
                  <span className="text-slate-400">Gross Income</span>
                  <span className="text-white">{formatINR(income)}</span>
                </div>
                <div className="flex justify-between items-center pb-3 border-b border-white/5 text-emerald-400/80">
                  <span>Standard Deduction</span>
                  <span>-{formatINR(standardDeductionNew)}</span>
                </div>
                <div className="flex justify-between items-center pb-3 border-b border-white/5">
                  <span className="text-slate-300 font-medium">Net Taxable Income</span>
                  <span className="text-white font-medium">{formatINR(taxableNew)}</span>
                </div>
                {newRebateApplied && (
                  <div className="flex justify-between items-center pb-3 border-b border-white/5 text-emerald-400/80">
                    <span>Sec 87A Rebate</span>
                    <span>Full rebate</span>
                  </div>
                )}
                <div className="flex justify-between items-center pb-3 border-b border-white/5">
                  <span className="text-slate-400 text-sm">Effective Tax Rate</span>
                  <span className="text-slate-300 text-sm">{effectiveTaxRateNew}%</span>
                </div>
                <div className="pt-4 text-center">
                  <p className="text-sm text-slate-400 mb-1">Total Tax (incl. 4% cess)</p>
                  <p className="text-4xl font-bold text-white">{formatINR(totalTaxNew)}</p>
                  {newRebateApplied && income > 0 && (
                    <span className="inline-block mt-2 px-3 py-1 bg-emerald-500/20 text-emerald-300 text-xs rounded-full border border-emerald-500/20">
                      Zero Tax — 87A Rebate
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Old Regime Card */}
            <div className={`glass-panel rounded-2xl p-6 border-2 transition-colors ${betterRegime === "Old Regime" ? "border-emerald-500/50 shadow-[0_0_20px_rgba(16,185,129,0.15)]" : "border-transparent"}`}>
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-xl font-semibold text-white">Old Regime</h3>
                {betterRegime === "Old Regime" && (
                  <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-300 text-xs rounded-full border border-emerald-500/20">Recommended</span>
                )}
              </div>
              <div className="space-y-3">
                <div className="flex justify-between items-center pb-3 border-b border-white/5">
                  <span className="text-slate-400">Gross Income</span>
                  <span className="text-white">{formatINR(income)}</span>
                </div>
                <div className="flex justify-between items-center pb-3 border-b border-white/5 text-emerald-400/80">
                  <span>Standard Deduction</span>
                  <span>-{formatINR(standardDeductionOld)}</span>
                </div>
                <div className="flex justify-between items-center pb-3 border-b border-white/5 text-emerald-400/80">
                  <span>80C Deductions</span>
                  <span>-{formatINR(deduction80C)}</span>
                </div>
                <div className="flex justify-between items-center pb-3 border-b border-white/5">
                  <span className="text-slate-300 font-medium">Net Taxable Income</span>
                  <span className="text-white font-medium">{formatINR(taxableOld)}</span>
                </div>
                <div className="flex justify-between items-center pb-3 border-b border-white/5">
                  <span className="text-slate-400 text-sm">Effective Tax Rate</span>
                  <span className="text-slate-300 text-sm">{effectiveTaxRateOld}%</span>
                </div>
                <div className="pt-4 text-center">
                  <p className="text-sm text-slate-400 mb-1">Total Tax (incl. 4% cess)</p>
                  <p className="text-4xl font-bold text-white">{formatINR(totalTaxOld)}</p>
                  {oldRebateApplied && income > 0 && (
                    <span className="inline-block mt-2 px-3 py-1 bg-emerald-500/20 text-emerald-300 text-xs rounded-full border border-emerald-500/20">
                      Zero Tax — 87A Rebate
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Key insight box */}
          <div className="mt-6 glass-panel rounded-2xl p-6 flex gap-4 items-start bg-indigo-500/10 border-indigo-500/20">
            <ShieldAlert className="w-6 h-6 text-indigo-400 shrink-0 mt-1" />
            <div>
              <h4 className="text-white font-medium mb-2">FY 2025-26 Key Changes (Budget 2025)</h4>
              <ul className="text-slate-400 text-sm leading-relaxed space-y-1.5">
                <li>• <span className="text-emerald-300">Zero tax up to ₹12,00,000</span> net income under New Regime via enhanced Section 87A rebate</li>
                <li>• Salaried employees with gross income up to <span className="text-emerald-300">₹12,75,000</span> pay zero tax (₹75K standard deduction)</li>
                <li>• New slabs revised: 0%, 5%, 10%, 15%, 20%, 25%, 30% across 7 brackets starting from ₹4L</li>
                <li>• Old Regime slabs <span className="text-slate-300">unchanged</span> — still beneficial if you have HRA, 80C, home loan deductions</li>
                <li>• New Regime remains the <span className="text-slate-300">default</span>; opt into Old Regime while filing ITR</li>
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
