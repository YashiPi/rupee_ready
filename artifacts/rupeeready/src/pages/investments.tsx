import { useState } from "react";
import { formatINR, cn } from "@/lib/utils";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line } from 'recharts';
import {
  ShieldCheck, TrendingUp, Zap, Info, Landmark, Coins, ChevronRight,
  CheckCircle2, Circle, ExternalLink, BarChart2, Lock
} from "lucide-react";

/* ─── SIP Calculator ─── */
function SIPCalculator() {
  const [monthly, setMonthly] = useState(5000);
  const [rate, setRate] = useState(12);
  const [years, setYears] = useState(10);

  const months = years * 12;
  const r = rate / 12 / 100;
  const fv = monthly * ((Math.pow(1 + r, months) - 1) / r) * (1 + r);
  const invested = monthly * months;
  const returns = fv - invested;

  const chartData = Array.from({ length: years + 1 }).map((_, i) => {
    const m = i * 12;
    const v = i === 0 ? 0 : monthly * ((Math.pow(1 + r, m) - 1) / r) * (1 + r);
    return { year: `Yr ${i}`, Invested: Math.round(monthly * m), Value: Math.round(v) };
  });

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
      <div className="lg:col-span-4 space-y-6">
        <div className="glass-panel rounded-2xl p-6 space-y-6">
          <h2 className="text-xl font-semibold text-white">SIP Details</h2>
          {[
            { label: "Monthly Investment", val: formatINR(monthly), min: 500, max: 100000, step: 500, value: monthly, setter: setMonthly, color: "violet" },
            { label: "Expected Return (p.a)", val: `${rate}%`, min: 5, max: 25, step: 1, value: rate, setter: setRate, color: "emerald" },
            { label: "Time Period", val: `${years} Years`, min: 1, max: 40, step: 1, value: years, setter: setYears, color: "violet" },
          ].map(({ label, val, min, max, step, value, setter, color }) => (
            <div key={label}>
              <div className="flex justify-between mb-2">
                <span className="text-slate-300 text-sm">{label}</span>
                <span className={cn("font-bold", color === "emerald" ? "text-emerald-400" : "text-white")}>{val}</span>
              </div>
              <input type="range" min={min} max={max} step={step} value={value}
                onChange={e => setter(Number(e.target.value))}
                className={cn("w-full", color === "emerald" ? "accent-emerald-500" : "accent-violet-500")} />
            </div>
          ))}
        </div>
        <div className="glass-panel rounded-2xl p-6 bg-gradient-to-b from-violet-600/10 to-transparent">
          <p className="text-slate-300 text-sm mb-1">Future Value</p>
          <div className="text-4xl font-bold text-gradient mb-6">{formatINR(Math.round(fv))}</div>
          <div className="space-y-3">
            {[
              { label: "Total Invested", val: formatINR(invested), cls: "text-white" },
              { label: "Est. Returns", val: `+${formatINR(Math.round(returns))}`, cls: "text-emerald-400" },
            ].map(({ label, val, cls }) => (
              <div key={label} className="flex justify-between items-center text-sm pb-2 border-b border-white/5">
                <span className="text-slate-400">{label}</span>
                <span className={cn("font-medium", cls)}>{val}</span>
              </div>
            ))}
          </div>
          <p className="text-xs text-slate-500 mt-4 italic">
            Your returns are {((returns / invested) * 100).toFixed(0)}% of your actual investment — the magic of compounding.
          </p>
        </div>
      </div>
      <div className="lg:col-span-8">
        <div className="glass-panel rounded-2xl p-6 h-full min-h-[400px] flex flex-col">
          <h3 className="text-xl font-semibold text-white mb-6">Wealth Growth Over Time</h3>
          <div className="flex-1 w-full min-h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorVal" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="colorInv" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#94a3b8" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#94a3b8" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" vertical={false} />
                <XAxis dataKey="year" stroke="#94a3b8" tick={{ fill: '#94a3b8', fontSize: 11 }} tickLine={false} axisLine={false} />
                <YAxis stroke="#94a3b8" tick={{ fill: '#94a3b8', fontSize: 11 }}
                  tickFormatter={v => `₹${v >= 1e7 ? (v / 1e7).toFixed(1) + 'Cr' : v >= 1e5 ? (v / 1e5).toFixed(0) + 'L' : v}`}
                  tickLine={false} axisLine={false} width={70} />
                <Tooltip formatter={(v: number) => formatINR(v)}
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '8px' }} />
                <Area type="monotone" dataKey="Value" stroke="#8b5cf6" strokeWidth={3} fillOpacity={1} fill="url(#colorVal)" />
                <Area type="monotone" dataKey="Invested" stroke="#94a3b8" strokeWidth={2} fillOpacity={1} fill="url(#colorInv)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ─── Asset Classes ─── */
const ASSETS = [
  { name: "Index Funds (Nifty 50)", risk: "Moderate", riskLevel: 3, return: "10–14% p.a.", liquidity: "High", taxNote: "LTCG 10% >₹1L", lockIn: "None", desc: "Top 50 Indian companies. Best for long-term wealth. Low fees (0.1%).", icon: TrendingUp, color: "text-emerald-400", bg: "bg-emerald-500/10 border-emerald-500/20" },
  { name: "Fixed Deposits (FD)", risk: "Very Low", riskLevel: 1, return: "6–8% p.a.", liquidity: "Medium", taxNote: "Fully taxable", lockIn: "7d – 10yr", desc: "Safe, guaranteed returns. Good for emergency funds or short-term goals.", icon: ShieldCheck, color: "text-blue-400", bg: "bg-blue-500/10 border-blue-500/20" },
  { name: "PPF", risk: "Zero", riskLevel: 0, return: "~7.1% p.a.", liquidity: "Low", taxNote: "EEE — fully tax-free", lockIn: "15 years", desc: "Government-backed. Triple tax benefit (EEE). Ideal for safe long-term saving.", icon: Landmark, color: "text-amber-400", bg: "bg-amber-500/10 border-amber-500/20" },
  { name: "ELSS Mutual Funds", risk: "High", riskLevel: 4, return: "12–15% p.a.", liquidity: "Low", taxNote: "LTCG 10% + 80C benefit", lockIn: "3 years", desc: "Best 80C tax-saving option. Shortest lock-in among tax instruments.", icon: Zap, color: "text-violet-400", bg: "bg-violet-500/10 border-violet-500/20" },
  { name: "Gold (Digital/ETF)", risk: "Low–Moderate", riskLevel: 2, return: "8–10% p.a.", liquidity: "High", taxNote: "LTCG 20% with indexation", lockIn: "None", desc: "Hedge against inflation. Buy digitally via Sovereign Gold Bonds or Gold ETFs.", icon: Coins, color: "text-yellow-400", bg: "bg-yellow-500/10 border-yellow-500/20" },
  { name: "NPS (National Pension)", risk: "Low–Moderate", riskLevel: 2, return: "9–12% p.a.", liquidity: "Very Low", taxNote: "Additional ₹50K deduction (80CCD)", lockIn: "Till age 60", desc: "Retirement account with extra tax benefit beyond 80C. Lock-in until 60.", icon: Lock, color: "text-indigo-400", bg: "bg-indigo-500/10 border-indigo-500/20" },
  { name: "Crypto", risk: "Very High", riskLevel: 5, return: "Unpredictable", liquidity: "High", taxNote: "30% flat tax + 1% TDS", lockIn: "None", desc: "Highly speculative. 30% tax on gains with no loss offset. Max 5% of portfolio only.", icon: BarChart2, color: "text-rose-400", bg: "bg-rose-500/10 border-rose-500/20" },
];

const RISK_COLORS = ["bg-emerald-400", "bg-blue-400", "bg-yellow-400", "bg-orange-400", "bg-rose-400", "bg-red-600"];

function AssetClasses() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {ASSETS.map((asset, i) => (
          <div key={i} className={cn("glass-panel rounded-2xl p-5 border", asset.bg)}>
            <div className="flex items-center gap-3 mb-3">
              <div className="w-9 h-9 rounded-xl bg-black/20 flex items-center justify-center">
                <asset.icon className={cn("w-4 h-4", asset.color)} />
              </div>
              <div>
                <h3 className="font-bold text-white">{asset.name}</h3>
                <div className="flex items-center gap-1 mt-0.5">
                  {[0, 1, 2, 3, 4].map(j => (
                    <div key={j} className={cn("w-3 h-1.5 rounded-sm", j <= asset.riskLevel ? RISK_COLORS[asset.riskLevel] : "bg-white/10")} />
                  ))}
                  <span className="text-xs text-slate-400 ml-1">{asset.risk} risk</span>
                </div>
              </div>
            </div>
            <p className="text-slate-300 text-sm mb-4 leading-relaxed">{asset.desc}</p>
            <div className="grid grid-cols-2 gap-2 text-xs">
              {[
                { label: "Return", val: asset.return, cls: "text-emerald-400" },
                { label: "Liquidity", val: asset.liquidity, cls: "text-slate-200" },
                { label: "Tax", val: asset.taxNote, cls: "text-amber-300" },
                { label: "Lock-in", val: asset.lockIn, cls: "text-slate-200" },
              ].map(({ label, val, cls }) => (
                <div key={label} className="bg-black/20 rounded-lg p-2">
                  <span className="text-slate-500 block mb-0.5">{label}</span>
                  <span className={cn("font-medium", cls)}>{val}</span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="glass-panel rounded-2xl p-5 bg-indigo-500/10 border border-indigo-500/20 flex gap-3">
        <Info className="w-5 h-5 text-indigo-400 shrink-0 mt-0.5" />
        <p className="text-slate-300 text-sm leading-relaxed">
          <span className="text-white font-semibold">The Golden Rule: </span>
          Never invest money you need in the next 3 years in the stock market. Keep emergency funds in FDs or liquid funds. Use index fund SIPs for 5+ year goals to beat inflation.
        </p>
      </div>
    </div>
  );
}

/* ─── Risk Profile Quiz ─── */
const QUIZ_QUESTIONS = [
  {
    q: "You invest ₹1 lakh and it drops to ₹70,000 in 3 months. You:",
    options: ["Panic and sell everything", "Worry but hold", "Stay calm — markets recover", "Buy more at lower price", "Don't care — this was expected"],
    weights: [0, 1, 2, 3, 4],
  },
  {
    q: "Your investment time horizon is:",
    options: ["Less than 1 year", "1–3 years", "3–5 years", "5–10 years", "10+ years"],
    weights: [0, 1, 2, 3, 4],
  },
  {
    q: "Your primary financial goal with this investment is:",
    options: ["Capital preservation", "Stable income", "Balanced growth", "Long-term wealth", "Aggressive growth"],
    weights: [0, 1, 2, 3, 4],
  },
  {
    q: "What % of your monthly income can you afford to lose without affecting lifestyle?",
    options: ["0% — I need every rupee", "5%", "10–15%", "20–30%", ">30%"],
    weights: [0, 1, 2, 3, 4],
  },
  {
    q: "Your current financial situation:",
    options: ["In debt, no savings", "Barely managing", "Emergency fund + stable income", "Good savings + stable job", "Strong savings + multiple income sources"],
    weights: [0, 1, 2, 3, 4],
  },
];

type Profile = { label: string; desc: string; allocation: { type: string; pct: number; color: string }[]; color: string };

const PROFILES: Profile[] = [
  {
    label: "Conservative", color: "blue",
    desc: "You prioritize safety over returns. Ideal for short-term goals or low income flexibility.",
    allocation: [
      { type: "FD / Liquid Fund", pct: 50, color: "bg-blue-400" },
      { type: "PPF / Debt Fund", pct: 30, color: "bg-indigo-400" },
      { type: "Gold", pct: 15, color: "bg-yellow-400" },
      { type: "Index Fund", pct: 5, color: "bg-emerald-400" },
    ],
  },
  {
    label: "Moderate", color: "violet",
    desc: "Balanced approach — growth with manageable risk. Best for 3–7 year goals.",
    allocation: [
      { type: "Index Fund SIP", pct: 40, color: "bg-violet-400" },
      { type: "PPF / Debt Fund", pct: 25, color: "bg-indigo-400" },
      { type: "FD", pct: 20, color: "bg-blue-400" },
      { type: "Gold", pct: 15, color: "bg-yellow-400" },
    ],
  },
  {
    label: "Aggressive", color: "emerald",
    desc: "High growth focus. You can handle volatility and have a 7–10+ year runway.",
    allocation: [
      { type: "Index / ELSS Fund SIP", pct: 60, color: "bg-emerald-400" },
      { type: "PPF / NPS", pct: 20, color: "bg-indigo-400" },
      { type: "Gold ETF", pct: 10, color: "bg-yellow-400" },
      { type: "Crypto (optional)", pct: 10, color: "bg-rose-400" },
    ],
  },
];

function RiskQuiz() {
  const [answers, setAnswers] = useState<number[]>(Array(QUIZ_QUESTIONS.length).fill(-1));
  const [submitted, setSubmitted] = useState(false);

  const score = answers.reduce((sum, a, i) => sum + (a >= 0 ? QUIZ_QUESTIONS[i].weights[a] : 0), 0);
  const profile = score <= 7 ? PROFILES[0] : score <= 14 ? PROFILES[1] : PROFILES[2];
  const allAnswered = answers.every(a => a >= 0);

  const reset = () => { setAnswers(Array(QUIZ_QUESTIONS.length).fill(-1)); setSubmitted(false); };

  return (
    <div className="space-y-6">
      <div className="glass-panel rounded-2xl p-5">
        <h3 className="text-lg font-bold text-white mb-1">Risk Profile Quiz</h3>
        <p className="text-slate-400 text-sm">Answer 5 questions to get your personalized starter portfolio.</p>
      </div>

      {!submitted ? (
        <>
          {QUIZ_QUESTIONS.map((q, qi) => (
            <div key={qi} className="glass-panel rounded-2xl p-5">
              <p className="text-white font-medium mb-4 text-sm">
                <span className="text-violet-400 font-bold mr-2">Q{qi + 1}.</span>{q.q}
              </p>
              <div className="space-y-2">
                {q.options.map((opt, oi) => (
                  <button key={oi} onClick={() => {
                    const next = [...answers]; next[qi] = oi; setAnswers(next);
                  }}
                    className={cn(
                      "w-full text-left px-4 py-2.5 rounded-xl border text-sm transition-all",
                      answers[qi] === oi
                        ? "border-violet-500/60 bg-violet-500/20 text-violet-200"
                        : "border-white/10 text-slate-300 hover:border-violet-500/30 hover:bg-violet-500/5"
                    )}>
                    {opt}
                  </button>
                ))}
              </div>
            </div>
          ))}
          <button
            onClick={() => setSubmitted(true)}
            disabled={!allAnswered}
            className="w-full py-3 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 text-white font-semibold transition disabled:opacity-40 disabled:cursor-not-allowed hover:opacity-90"
          >
            See My Risk Profile
          </button>
        </>
      ) : (
        <div className="space-y-5">
          <div className="glass-panel rounded-2xl p-6 bg-gradient-to-br from-violet-600/15 to-indigo-600/10 border border-violet-500/30">
            <p className="text-slate-400 text-sm mb-1">Your Risk Profile</p>
            <h3 className="text-3xl font-bold text-white mb-2">{profile.label} Investor</h3>
            <p className="text-slate-300 text-sm leading-relaxed">{profile.desc}</p>
          </div>

          <div className="glass-panel rounded-2xl p-5">
            <h4 className="text-white font-semibold mb-4">Recommended Starter Portfolio</h4>
            <div className="space-y-3">
              {profile.allocation.map(({ type, pct, color }) => (
                <div key={type}>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-slate-300">{type}</span>
                    <span className="text-white font-medium">{pct}%</span>
                  </div>
                  <div className="w-full bg-white/5 rounded-full h-2">
                    <div className={cn("h-2 rounded-full transition-all duration-700", color)} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <button onClick={reset} className="w-full py-2.5 rounded-xl border border-white/10 text-slate-300 hover:border-white/20 hover:text-white transition text-sm">
            Retake Quiz
          </button>
        </div>
      )}
    </div>
  );
}

/* ─── Comparison Table ─── */
function ComparisonTable() {
  const rows = [
    { feature: "Returns (approx)", fd: "6–8%", mf: "10–14%", ppf: "~7.1%" },
    { feature: "Risk", fd: "None", mf: "Market risk", ppf: "None" },
    { feature: "Liquidity", fd: "Medium (penalty)", mf: "High (T+2)", ppf: "Low (15 yrs)" },
    { feature: "Lock-in", fd: "1 day to 10 years", mf: "None (ELSS: 3yr)", ppf: "15 years" },
    { feature: "Tax on returns", fd: "Fully taxable", mf: "LTCG 10% (>1L)", ppf: "Tax-FREE (EEE)" },
    { feature: "80C benefit", fd: "Only 5-yr FD", mf: "Only ELSS", ppf: "Yes (up to ₹1.5L)" },
    { feature: "Inflation beating?", fd: "Rarely", mf: "Yes (equity)", ppf: "Barely" },
    { feature: "Best for", fd: "Emergency fund, <3yr goals", mf: "Long-term wealth (5yr+)", ppf: "Safe retirement savings" },
  ];

  return (
    <div className="space-y-5">
      <div className="glass-panel rounded-2xl p-5">
        <h3 className="text-lg font-bold text-white mb-1">FD vs Mutual Fund vs PPF</h3>
        <p className="text-slate-400 text-sm">Plain English comparison of India's 3 most popular instruments.</p>
      </div>
      <div className="glass-panel rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-white/10">
                <th className="text-left p-4 text-slate-400 font-medium w-40">Feature</th>
                <th className="text-center p-4 text-blue-300 font-bold">Fixed Deposit</th>
                <th className="text-center p-4 text-violet-300 font-bold">Mutual Fund</th>
                <th className="text-center p-4 text-amber-300 font-bold">PPF</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, i) => (
                <tr key={i} className={cn("border-b border-white/5", i % 2 === 0 ? "bg-white/[0.01]" : "")}>
                  <td className="p-4 text-slate-400 font-medium">{row.feature}</td>
                  <td className="p-4 text-center text-slate-200">{row.fd}</td>
                  <td className="p-4 text-center text-slate-200">{row.mf}</td>
                  <td className="p-4 text-center text-slate-200">{row.ppf}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <div className="glass-panel rounded-2xl p-5 bg-emerald-500/10 border border-emerald-500/20">
        <p className="text-emerald-300 text-sm font-semibold mb-1">💡 The Smart Combo</p>
        <p className="text-slate-300 text-sm leading-relaxed">
          Emergency fund → FD/liquid fund. Tax saving → PPF + ELSS. Long-term wealth → Nifty 50 index fund SIP. Don't pick one — use all three for different goals.
        </p>
      </div>
    </div>
  );
}

/* ─── First Investment Checklist ─── */
const CHECKLIST_STEPS = [
  { id: "emergency", title: "Build emergency fund first", desc: "3–6 months of expenses in a savings account or liquid fund. Never invest before this.", link: null },
  { id: "insurance", title: "Get term + health insurance", desc: "₹1 crore term cover (~₹8K/yr) + ₹5 lakh health cover. Protect before you invest.", link: null },
  { id: "pan", title: "Complete KYC (PAN + Aadhaar)", desc: "You need PAN and Aadhaar linked for any investment. Do it at incometaxindiaefiling.gov.in.", link: "https://incometaxindiaefiling.gov.in" },
  { id: "account", title: "Open a Zerodha or Groww account", desc: "Free demat + trading account. Zerodha Coin or Groww for direct mutual funds (zero commission).", link: "https://groww.in" },
  { id: "sip500", title: "Start a ₹500 SIP in Nifty 50 index fund", desc: "Search 'Nifty 50 Index Fund' on Groww/Zerodha. Pick one with lowest expense ratio (0.1–0.2%).", link: null },
  { id: "ppf", title: "Open a PPF account", desc: "Walk into SBI/HDFC/ICICI or use their app. Deposit any amount from ₹500 to ₹1.5L/year.", link: null },
  { id: "automate", title: "Automate your SIPs", desc: "Set SIP date to 2–3 days after your salary credit. Out of sight = out of mind = disciplined saving.", link: null },
];

function FirstStepsChecklist() {
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const toggle = (id: string) => setChecked(prev => {
    const next = new Set(prev);
    next.has(id) ? next.delete(id) : next.add(id);
    return next;
  });

  return (
    <div className="space-y-5">
      <div className="glass-panel rounded-2xl p-5">
        <h3 className="text-lg font-bold text-white mb-1">Your First Investment Checklist</h3>
        <p className="text-slate-400 text-sm">Step-by-step guide from zero to first SIP. Follow in order.</p>
        <div className="mt-3 w-full bg-white/5 rounded-full h-1.5">
          <div className="h-1.5 rounded-full bg-gradient-to-r from-violet-600 to-emerald-500 transition-all duration-500"
            style={{ width: `${(checked.size / CHECKLIST_STEPS.length) * 100}%` }} />
        </div>
        <p className="text-xs text-slate-500 mt-1">{checked.size} of {CHECKLIST_STEPS.length} steps done</p>
      </div>

      <div className="space-y-3">
        {CHECKLIST_STEPS.map((step, i) => {
          const done = checked.has(step.id);
          return (
            <button key={step.id} onClick={() => toggle(step.id)}
              className={cn(
                "w-full text-left glass-panel rounded-2xl p-5 border transition-all flex gap-4",
                done ? "border-emerald-500/30 bg-emerald-500/5" : "border-white/5 hover:border-violet-500/20"
              )}>
              <div className="shrink-0 mt-0.5">
                {done
                  ? <CheckCircle2 className="w-6 h-6 text-emerald-400" />
                  : <div className="w-6 h-6 rounded-full border-2 border-slate-600 flex items-center justify-center text-slate-500 text-xs font-bold">{i + 1}</div>
                }
              </div>
              <div className="flex-1">
                <h4 className={cn("font-semibold text-sm mb-1", done ? "text-emerald-300 line-through opacity-60" : "text-white")}>{step.title}</h4>
                <p className="text-slate-400 text-xs leading-relaxed">{step.desc}</p>
                {step.link && !done && (
                  <a href={step.link} target="_blank" rel="noopener noreferrer"
                    onClick={e => e.stopPropagation()}
                    className="inline-flex items-center gap-1 text-xs text-violet-400 hover:text-violet-300 mt-1">
                    Open link <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ─── Compound Interest Visual ─── */
function CompoundVisual() {
  const [monthly, setMonthly] = useState(1000);
  const [rate, setRate] = useState(12);
  const ages = [22, 32, 42];
  const retirementAge = 60;

  const calcCorpus = (startAge: number) => {
    const yrs = retirementAge - startAge;
    const m = yrs * 12;
    const r = rate / 12 / 100;
    return Math.round(monthly * ((Math.pow(1 + r, m) - 1) / r) * (1 + r));
  };

  const corpuses = ages.map(a => ({ age: a, corpus: calcCorpus(a), invested: monthly * (retirementAge - a) * 12 }));
  const maxCorpus = Math.max(...corpuses.map(c => c.corpus));

  const chartData = Array.from({ length: retirementAge - 20 + 1 }, (_, i) => {
    const currentAge = 20 + i;
    const entry: Record<string, number | string> = { age: currentAge };
    ages.forEach(startAge => {
      if (currentAge >= startAge) {
        const m = (currentAge - startAge) * 12;
        const r = rate / 12 / 100;
        entry[`Start ${startAge}`] = Math.round(monthly * ((Math.pow(1 + r, m) - 1) / r) * (1 + r));
      }
    });
    return entry;
  });

  const lineColors = ["#8b5cf6", "#10b981", "#f59e0b"];

  return (
    <div className="space-y-6">
      <div className="glass-panel rounded-2xl p-5">
        <h3 className="text-lg font-bold text-white mb-1">The Cost of Waiting — Compound Interest Visual</h3>
        <p className="text-slate-400 text-sm">See how starting early at 22 vs 32 vs 42 changes your retirement corpus dramatically.</p>
      </div>

      <div className="glass-panel rounded-2xl p-5 space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <div className="flex justify-between mb-2">
              <span className="text-slate-300 text-sm">Monthly SIP</span>
              <span className="text-white font-bold">{formatINR(monthly)}</span>
            </div>
            <input type="range" min={500} max={50000} step={500} value={monthly}
              onChange={e => setMonthly(Number(e.target.value))} className="w-full accent-violet-500" />
          </div>
          <div>
            <div className="flex justify-between mb-2">
              <span className="text-slate-300 text-sm">Expected Return (p.a)</span>
              <span className="text-emerald-400 font-bold">{rate}%</span>
            </div>
            <input type="range" min={6} max={18} step={1} value={rate}
              onChange={e => setRate(Number(e.target.value))} className="w-full accent-emerald-500" />
          </div>
        </div>
      </div>

      {/* Corpus comparison cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {corpuses.map(({ age, corpus, invested }, i) => (
          <div key={age} className={cn(
            "glass-panel rounded-2xl p-5 border relative overflow-hidden",
            i === 0 ? "border-violet-500/40 bg-violet-500/10" : i === 1 ? "border-emerald-500/30" : "border-white/5"
          )}>
            {i === 0 && <div className="absolute top-3 right-3 text-xs bg-violet-600/40 text-violet-200 px-2 py-0.5 rounded-full font-medium">Best start</div>}
            <p className="text-slate-400 text-sm mb-1">Start investing at</p>
            <p className="text-3xl font-bold text-white mb-3">Age {age}</p>
            <p className="text-slate-400 text-xs mb-1">Corpus at 60</p>
            <p className={cn("text-2xl font-bold mb-3", i === 0 ? "text-violet-300" : i === 1 ? "text-emerald-300" : "text-amber-300")}>
              {formatINR(corpus)}
            </p>
            <div className="w-full bg-white/5 rounded-full h-1.5 mb-3">
              <div className={cn("h-1.5 rounded-full", lineColors[i] === "#8b5cf6" ? "bg-violet-400" : lineColors[i] === "#10b981" ? "bg-emerald-400" : "bg-amber-400")}
                style={{ width: `${(corpus / maxCorpus) * 100}%` }} />
            </div>
            <div className="text-xs text-slate-500">
              Invested: {formatINR(invested)} → <span className="text-emerald-400">Returns: {formatINR(corpus - invested)}</span>
            </div>
          </div>
        ))}
      </div>

      {/* Chart */}
      <div className="glass-panel rounded-2xl p-6 min-h-[320px]">
        <h4 className="text-white font-semibold mb-4 text-sm">Corpus Growth by Starting Age (to retirement at 60)</h4>
        <ResponsiveContainer width="100%" height={260}>
          <LineChart data={chartData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#334155" vertical={false} />
            <XAxis dataKey="age" stroke="#94a3b8" tick={{ fill: '#94a3b8', fontSize: 11 }} tickLine={false} axisLine={false}
              label={{ value: 'Age', position: 'insideBottomRight', offset: -10, fill: '#64748b', fontSize: 11 }} />
            <YAxis stroke="#94a3b8" tick={{ fill: '#94a3b8', fontSize: 11 }}
              tickFormatter={v => `₹${v >= 1e7 ? (v / 1e7).toFixed(0) + 'Cr' : v >= 1e5 ? (v / 1e5).toFixed(0) + 'L' : v}`}
              tickLine={false} axisLine={false} width={70} />
            <Tooltip formatter={(v: number) => formatINR(v)}
              contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '8px' }}
              labelFormatter={v => `Age ${v}`} />
            {ages.map((a, i) => (
              <Line key={a} type="monotone" dataKey={`Start ${a}`} stroke={lineColors[i]} strokeWidth={2.5}
                dot={false} connectNulls name={`Start at ${a}`} />
            ))}
          </LineChart>
        </ResponsiveContainer>
        <div className="flex gap-5 mt-2 justify-center">
          {ages.map((a, i) => (
            <div key={a} className="flex items-center gap-1.5">
              <div className="w-3 h-0.5 rounded" style={{ backgroundColor: lineColors[i] }} />
              <span className="text-xs text-slate-400">Start at {a}</span>
            </div>
          ))}
        </div>
      </div>

      {corpuses[0].corpus > 0 && (
        <div className="glass-panel rounded-2xl p-5 bg-amber-500/10 border border-amber-500/20">
          <p className="text-amber-300 font-semibold text-sm mb-1">⏰ The cost of waiting 10 years (22 → 32)</p>
          <p className="text-slate-300 text-sm">
            Starting at 22 instead of 32 gives you <span className="text-white font-bold">{formatINR(corpuses[0].corpus - corpuses[1].corpus)}</span> more at retirement — 
            with the exact same monthly SIP. That's the price of a 10-year delay.
          </p>
        </div>
      )}
    </div>
  );
}

/* ─── Main Page ─── */
export default function Investments() {
  return (
    <div className="p-4 md:p-8 max-w-7xl mx-auto space-y-8">
      <div>
        <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-white mb-2">Investments 101</h1>
        <p className="text-slate-400">Not a trading app — your education layer for putting your first rupee to work.</p>
      </div>

      <Tabs defaultValue="sip" className="w-full">
        <div className="overflow-x-auto pb-1">
          <TabsList className="glass border-white/10 p-1 rounded-xl mb-6 flex w-max min-w-full md:w-auto">
            {[
              { val: "sip", label: "SIP Calculator" },
              { val: "assets", label: "Asset Classes" },
              { val: "risk", label: "Risk Quiz" },
              { val: "compare", label: "FD vs MF vs PPF" },
              { val: "checklist", label: "First Steps" },
              { val: "compound", label: "Start Early" },
            ].map(({ val, label }) => (
              <TabsTrigger key={val} value={val}
                className="rounded-lg data-[state=active]:bg-violet-600/30 data-[state=active]:text-white whitespace-nowrap">
                {label}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>

        <TabsContent value="sip" className="animate-in fade-in"><SIPCalculator /></TabsContent>
        <TabsContent value="assets" className="animate-in fade-in"><AssetClasses /></TabsContent>
        <TabsContent value="risk" className="animate-in fade-in"><RiskQuiz /></TabsContent>
        <TabsContent value="compare" className="animate-in fade-in"><ComparisonTable /></TabsContent>
        <TabsContent value="checklist" className="animate-in fade-in"><FirstStepsChecklist /></TabsContent>
        <TabsContent value="compound" className="animate-in fade-in"><CompoundVisual /></TabsContent>
      </Tabs>
    </div>
  );
}
