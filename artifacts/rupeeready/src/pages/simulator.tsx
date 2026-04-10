import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from "recharts";
import { cn } from "@/lib/utils";
import {
  TrendingUp, TrendingDown, Zap, Shield, Coins, Rocket, Bitcoin,
  RotateCcw, Newspaper, Play, Trophy, ArrowRight, BookOpen, ChevronRight,
  Minus, Target, Sliders, LogOut, Brain,
} from "lucide-react";

const BASE_URL = import.meta.env.BASE_URL.replace(/\/$/, "");

function formatINR(n: number) {
  if (Math.abs(n) >= 1e7) return `₹${(n / 1e7).toFixed(2)}Cr`;
  if (Math.abs(n) >= 1e5) return `₹${(n / 1e5).toFixed(2)}L`;
  if (Math.abs(n) >= 1e3) return `₹${(n / 1e3).toFixed(1)}K`;
  return `₹${Math.round(n).toLocaleString("en-IN")}`;
}

const ASSETS = [
  { id: "nifty50", name: "Nifty 50", icon: TrendingUp, color: "#3b82f6", accent: "text-blue-400", bg: "bg-blue-500/10 border-blue-500/30", risk: "Moderate", range: "10–14%", category: "equity" },
  { id: "midcap",  name: "Mid-Cap",  icon: Zap,        color: "#f97316", accent: "text-orange-400", bg: "bg-orange-500/10 border-orange-500/30", risk: "High", range: "12–18%", category: "equity" },
  { id: "gold",    name: "Gold",     icon: Coins,      color: "#eab308", accent: "text-yellow-400", bg: "bg-yellow-500/10 border-yellow-500/30", risk: "Low-Med", range: "7–11%", category: "safe" },
  { id: "fd",      name: "FD",       icon: Shield,     color: "#22c55e", accent: "text-green-400",  bg: "bg-green-500/10 border-green-500/30",  risk: "Very Low", range: "6–8%", category: "safe" },
  { id: "crypto",  name: "Crypto",   icon: Bitcoin,    color: "#ef4444", accent: "text-red-400",    bg: "bg-red-500/10 border-red-500/30",    risk: "Very High", range: "−50%–+200%", category: "equity" },
  { id: "startup", name: "Startup",  icon: Rocket,     color: "#a855f7", accent: "text-purple-400", bg: "bg-purple-500/10 border-purple-500/30", risk: "Extreme", range: "0% or 10x+", category: "equity" },
];

const EVENTS = [
  { id: "rbi_hike",       name: "RBI Hikes Repo Rate by 50bps",             desc: "The Reserve Bank of India unexpectedly raises interest rates to combat rising inflation, rattling bond markets and sending borrowing costs higher across the economy.",                                     returns: { nifty50: -0.04, midcap: -0.06, gold: 0.02, fd: 0.007, crypto: -0.08, startup: -0.10 }, positive: false },
  { id: "budget",         name: "Union Budget: Tax Cuts & Capex Boom",       desc: "The Finance Minister announces sweeping income tax cuts and a record ₹10 lakh crore capital expenditure push, sending Dalal Street into a buying frenzy.",                                                returns: { nifty50: 0.08,  midcap: 0.12,  gold: -0.01, fd: 0.005, crypto: 0.05,  startup: 0.15  }, positive: true  },
  { id: "recession",      name: "US Recession Fear Triggers FII Sell-Off",   desc: "Fears of a deep US recession cause Foreign Institutional Investors to dump Indian equities aggressively, triggering a sharp broad-market selloff overnight.",                                            returns: { nifty50: -0.07, midcap: -0.11, gold: 0.05, fd: 0.006, crypto: -0.15, startup: -0.12 }, positive: false },
  { id: "ipo_frenzy",     name: "Mega IPO Season: D-Street Euphoria",        desc: "Three blockbuster IPOs drop simultaneously, driving record retail participation. Mid-cap stocks surge on spillover enthusiasm and startup valuations go parabolic.",                                      returns: { nifty50: 0.03,  midcap: 0.09,  gold: -0.02, fd: 0.005, crypto: 0.04,  startup: 0.25  }, positive: true  },
  { id: "inflation",      name: "Inflation Spikes to 8% — Panic Sets In",    desc: "CPI inflation hits an 8-year high, shocking markets and triggering emergency RBI deliberations. Equities slide hard while gold rallies as a safe-haven.",                                               returns: { nifty50: -0.05, midcap: -0.07, gold: 0.08, fd: 0.006, crypto: -0.06, startup: -0.08 }, positive: false },
  { id: "china",          name: "China Slowdown Rattles Emerging Markets",   desc: "China's GDP growth disappoints badly, triggering a wave of risk-off selling across all emerging markets. India is caught in the crossfire despite strong domestic fundamentals.",                         returns: { nifty50: -0.06, midcap: -0.09, gold: 0.03, fd: 0.005, crypto: -0.10, startup: -0.07 }, positive: false },
  { id: "bull_run",       name: "Nifty Crosses 25,000 — Bull Run Ignites!", desc: "Strong corporate earnings and a record ₹2.1 lakh crore GST collection fuel a broad-based rally. Sentiment is euphoric and every sector is participating.",                                            returns: { nifty50: 0.06,  midcap: 0.10,  gold: 0.01, fd: 0.005, crypto: 0.08,  startup: 0.12  }, positive: true  },
  { id: "crypto_ban",     name: "Govt Signals Crypto Regulation Crackdown", desc: "A leaked draft bill proposes a 30% flat tax on crypto profits and threatens to ban certain exchanges, triggering a panic selloff across all digital assets.",                                             returns: { nifty50: -0.01, midcap: -0.02, gold: 0.04, fd: 0.006, crypto: -0.35, startup: -0.05 }, positive: false },
  { id: "rupee",          name: "Rupee Crashes to All-Time Low vs Dollar",   desc: "The INR touches ₹90 per dollar — a historic low — squeezing corporate import margins. Gold rises as a dollar-denominated safe haven.",                                                                   returns: { nifty50: -0.03, midcap: -0.05, gold: 0.06, fd: 0.005, crypto: 0.03,  startup: -0.04 }, positive: false },
  { id: "rate_cut",       name: "RBI Surprises with Off-Cycle Rate Cut",     desc: "In an unexpected off-cycle move, RBI slashes rates by 25bps to support slowing growth, lifting equities and triggering a sharp bond market rally.",                                                       returns: { nifty50: 0.05,  midcap: 0.08,  gold: -0.01, fd: -0.003, crypto: 0.06, startup: 0.09 }, positive: true  },
  { id: "geopolitics",    name: "India-Pakistan Border Tensions Escalate",   desc: "Geopolitical risk spikes sharply as border tensions flare. Defense stocks rally hard but the broader market turns decisively risk-off.",                                                                  returns: { nifty50: -0.04, midcap: -0.06, gold: 0.07, fd: 0.006, crypto: -0.05, startup: -0.08 }, positive: false },
  { id: "unicorns",       name: "5 Indian Unicorns Born in a Single Month!", desc: "Five startups hit $1B+ valuation in 30 days, reigniting investor excitement for early-stage bets and pushing VC funding to a two-year high.",                                                            returns: { nifty50: 0.02,  midcap: 0.04,  gold: -0.01, fd: 0.005, crypto: 0.05,  startup: 0.30  }, positive: true  },
  { id: "monsoon",        name: "Monsoon Deficit at 30% — Rural Crisis",     desc: "A brutal monsoon deficit hammers agricultural output and rural incomes, sending FMCG stocks sharply lower and raising food inflation concerns.",                                                          returns: { nifty50: -0.03, midcap: -0.05, gold: 0.02, fd: 0.005, crypto: -0.02, startup: -0.03 }, positive: false },
  { id: "ai_boom",        name: "Global AI Boom Lifts Indian Tech Stocks",   desc: "The global AI revolution turbocharges IT outsourcing demand. Indian mid-cap tech firms rally hard, and crypto rides the enthusiasm wave.",                                                               returns: { nifty50: 0.05,  midcap: 0.09,  gold: -0.02, fd: 0.005, crypto: 0.12,  startup: 0.18  }, positive: true  },
  { id: "oil_shock",      name: "Crude Spikes to $120/barrel",               desc: "Middle East conflict pushes crude oil to $120, raising India's import costs sharply and threatening to blow out the current account deficit.",                                                            returns: { nifty50: -0.05, midcap: -0.07, gold: 0.04, fd: 0.005, crypto: -0.04, startup: -0.06 }, positive: false },
  { id: "fraud",          name: "🚨 Unicorn Startup Caught in Mega Fraud",   desc: "A celebrated unicorn startup is exposed for falsifying revenue by ₹8,000 crore. Founders arrested. The entire startup ecosystem is shaken.",                                                           returns: { nifty50: -0.02, midcap: -0.04, gold: 0.02, fd: 0.005, crypto: -0.05, startup: -0.45 }, positive: false },
  { id: "recession_wb",   name: "🌍 World Bank Declares Global Recession",   desc: "The World Bank officially declares a global recession for the first time since 2008. Every risk asset sells off brutally. Gold and FDs become the only safe harbors.",                                  returns: { nifty50: -0.10, midcap: -0.15, gold: 0.10, fd: 0.007, crypto: -0.25, startup: -0.20 }, positive: false },
];

const TOTAL_ROUNDS = 12;

type GamePhase = "setup" | "allocation" | "event" | "result" | "gameover";
type DecisionType = "hold" | "safe" | "aggressive" | "rebalance" | "exit_worst";

const DECISIONS: { type: DecisionType; label: string; desc: string; icon: any; border: string; accent: string }[] = [
  { type: "hold",       label: "Hold Steady",     desc: "Do nothing — trust your current strategy",  icon: Minus,   border: "border-blue-500/40 bg-blue-500/10 hover:border-blue-400",   accent: "text-blue-400"   },
  { type: "safe",       label: "Move to Safety",  desc: "Shift 30% of equity into Gold + FD",        icon: Shield,  border: "border-green-500/40 bg-green-500/10 hover:border-green-400", accent: "text-green-400"  },
  { type: "aggressive", label: "Go Aggressive",   desc: "Shift 30% of Gold/FD into Midcap + Crypto", icon: Target,  border: "border-red-500/40 bg-red-500/10 hover:border-red-400",       accent: "text-red-400"    },
  { type: "rebalance",  label: "Rebalance",        desc: "Fully customize your allocation now",        icon: Sliders, border: "border-violet-500/40 bg-violet-500/10 hover:border-violet-400", accent: "text-violet-400" },
  { type: "exit_worst", label: "Exit Weakest",    desc: "Move your smallest holding entirely to FD", icon: LogOut,  border: "border-orange-500/40 bg-orange-500/10 hover:border-orange-400", accent: "text-orange-400" },
];

interface RoundRecord {
  round: number;
  event: typeof EVENTS[0];
  decision: DecisionType;
  portfolioBefore: Record<string, number>;
  portfolioAfterEvent: Record<string, number>;
  gainLoss: number;
  gainLossPct: number;
  holdGainLoss: number;
  headline: string;
  explanation: string;
  lesson: string;
}

interface Behavior {
  holdCount: number; safeCount: number; aggressiveCount: number;
  rebalanceCount: number; exitCount: number;
  smartMoves: number; panicMoves: number; reactiveRisk: number;
}

function applyDecision(p: Record<string, number>, decision: DecisionType, custom?: Record<string, number>): Record<string, number> {
  const result = { ...p };
  const total = Object.values(p).reduce((a, b) => a + b, 0);

  if (decision === "safe") {
    const riskIds = ["nifty50", "midcap", "crypto"];
    const toMove = riskIds.reduce((s, id) => s + (p[id] || 0), 0) * 0.3;
    riskIds.forEach(id => { result[id] = (p[id] || 0) * 0.7; });
    result.gold = (p.gold || 0) + toMove / 2;
    result.fd   = (p.fd   || 0) + toMove / 2;
  } else if (decision === "aggressive") {
    const safeIds = ["gold", "fd"];
    const toMove = safeIds.reduce((s, id) => s + (p[id] || 0), 0) * 0.3;
    safeIds.forEach(id => { result[id] = (p[id] || 0) * 0.7; });
    result.midcap = (p.midcap || 0) + toMove / 2;
    result.crypto = (p.crypto || 0) + toMove / 2;
  } else if (decision === "rebalance" && custom) {
    ASSETS.forEach(a => { result[a.id] = (custom[a.id] / 100) * total; });
  } else if (decision === "exit_worst") {
    const candidates = ASSETS.filter(a => a.id !== "fd").map(a => ({ id: a.id, val: p[a.id] || 0 }));
    const worst = candidates.reduce((a, b) => a.val < b.val ? a : b);
    result[worst.id] = 0;
    result.fd = (p.fd || 0) + worst.val;
  }
  return result;
}

function applyEvent(p: Record<string, number>, event: typeof EVENTS[0]): Record<string, number> {
  const result: Record<string, number> = {};
  ASSETS.forEach(a => {
    const ret = event.returns[a.id as keyof typeof event.returns] || 0;
    result[a.id] = (p[a.id] || 0) * (1 + ret);
  });
  return result;
}

function generateLesson(decision: DecisionType, gainLoss: number, holdGainLoss: number, event: typeof EVENTS[0]): string {
  const beatHold = gainLoss > holdGainLoss;
  const diff = formatINR(Math.abs(gainLoss - holdGainLoss));

  if (decision === "hold") {
    if (gainLoss >= 0)
      return `✅ Patience paid off! You held steady and the market rewarded you. This is exactly what disciplined investors do — they don't react to every headline. Most losses come from selling at the wrong moment.`;
    return `📉 The market dipped, but you didn't panic-sell. That's a win in itself. Unrealized losses aren't real losses — they only lock in when you sell. Long-term investors stay invested through the noise.`;
  }
  if (decision === "safe") {
    if (!event.positive && beatHold)
      return `🛡️ Smart defensive move! Shifting to safety before the downturn earned you ${diff} more vs. just holding. This is risk management in action — protecting your capital during uncertainty is a core investing skill.`;
    if (!event.positive)
      return `🛡️ Good instinct to be defensive, but even Gold and FD took some heat in this broad downturn. True diversification means holding assets that truly don't move together — not just different names.`;
    return `⚠️ You played it safe — but markets actually rallied this month! You left ${diff} on the table vs. holding. Lesson: not every scary headline is a market-moving crisis. Avoid overreacting to noise.`;
  }
  if (decision === "aggressive") {
    if (event.positive && beatHold)
      return `🚀 Bold and rewarded! Going aggressive in an upswing earned you ${diff} more than holding. High conviction bets pay off — but remember, this sword cuts both ways. Always protect your core savings.`;
    if (!event.positive)
      return `⚡ Going aggressive during a downturn amplified your losses by ${diff} vs. holding. This is called "catching a falling knife." Smart investors reduce risk exposure when signals turn negative, not increase it.`;
    return `📈 You bet on the upswing and were right! Gains were positive even if not dramatic. Calculated risk-taking based on market signals — not just emotion — is a learnable skill.`;
  }
  if (decision === "rebalance") {
    if (beatHold)
      return `⚖️ Your active rebalancing outperformed holding by ${diff}! When you adjust allocations based on logic and risk tolerance — not fear — active management genuinely adds value.`;
    return `⚖️ Your rebalancing underperformed holding by ${diff} this round — and that's okay. Rebalancing is about maintaining the right risk level, not maximizing returns every single month. Consistency beats perfection.`;
  }
  if (decision === "exit_worst") {
    if (beatHold)
      return `✂️ Sharp cut! Exiting your weakest position protected you — earning ${diff} more vs. holding. Stop-loss discipline (knowing when to exit a losing position) is one of the most valuable investing habits you can build.`;
    return `✂️ You exited your weakest asset, but it partially recovered this month (${diff} less than holding). Before exiting, ask: has the fundamental investment thesis changed, or just the short-term price?`;
  }
  return `Every market cycle teaches something valuable. Keep reviewing: was this decision driven by logic or emotion?`;
}

function getProfile(b: Behavior, startAmt: number, finalVal: number) {
  const total = (b.holdCount + b.safeCount + b.aggressiveCount + b.rebalanceCount + b.exitCount) || 1;
  if (b.reactiveRisk >= 3) return {
    title: "The Contrarian Gambler", emoji: "😤",
    desc: "You went aggressive even during downturns — classic high-risk, high-stress style. Your conviction is admirable but needs calibration.",
    tips: ["Before going aggressive, ask: is this a temporary dip or a structural collapse?", "Keep high-risk assets (crypto + startups) under 20% of your total portfolio", "Develop a written rule for when you will and won't increase risk"],
  };
  if (b.panicMoves >= 3) return {
    title: "The Emotional Reactor", emoji: "😰",
    desc: "You moved to safety often — even when events weren't actually bad for your portfolio. Headline anxiety led to missed gains.",
    tips: ["Read beyond the headline — understand which assets are actually impacted by each event", "Set a rule: only rebalance if your allocation drifts more than 10% from target", "Practice 'sleeping on it' — wait 24 hours before any major portfolio change"],
  };
  if (b.holdCount / total > 0.6) return {
    title: "The Patient Long-Hauler", emoji: "🧘",
    desc: "You rarely reacted to news — you trusted your initial strategy and let compounding work. This is the mindset of successful index fund investors.",
    tips: ["Consider rebalancing once a year to maintain your target allocation", "As your income grows, gradually increase your equity exposure", "You're built for SIPs and passive index investing — start one today"],
  };
  if (b.safeCount / total > 0.5) return {
    title: "The Cautious Defender", emoji: "🛡️",
    desc: "You prioritized protecting capital over growing it. This limited your losses — but also your gains. A bit more equity would serve you well.",
    tips: ["Keep at least 40% in equities for long-term wealth creation — they beat inflation over time", "Not every scary headline needs a portfolio reaction — most dips recover within months", "Gold and FD are great buffers, not wealth-builders"],
  };
  if (b.aggressiveCount / total > 0.5) return {
    title: "The Bold Speculator", emoji: "🚀",
    desc: "You love the high-risk, high-reward game. Your aggressive bets meant bigger highs — and steeper drops. You have strong conviction.",
    tips: ["Always maintain an emergency fund (6 months of expenses) in FD — never touch it", "Limit crypto + startups to under 20% of your investment portfolio", "Learn to read market signals — aggression in bull markets isn't the same as a strategy"],
  };
  return {
    title: "The Balanced Strategist", emoji: "⚖️",
    desc: "You mixed holding, safety, and aggression thoughtfully across different market events. This balanced approach is exactly what financial advisors recommend.",
    tips: ["Write down your investment strategy — it helps you stay consistent under pressure", "Annual rebalancing (once a year) is a great habit to formalize", "Keep learning — understanding each asset class deeply is your biggest edge"],
  };
}

function StatCard({ label, value, accent = "text-white", sub }: { label: string; value: string; accent?: string; sub?: string }) {
  return (
    <div className="rounded-xl bg-slate-800/60 border border-slate-700/50 p-3">
      <div className="text-slate-500 text-xs mb-1">{label}</div>
      <div className={cn("text-lg font-bold leading-tight", accent)}>{value}</div>
      {sub && <div className="text-slate-400 text-xs mt-0.5">{sub}</div>}
    </div>
  );
}

export default function Simulator() {
  const [phase, setPhase] = useState<GamePhase>("setup");
  const [startAmt, setStartAmt] = useState(100000);
  const [initAlloc, setInitAlloc] = useState<Record<string, number>>({ nifty50: 40, midcap: 20, gold: 15, fd: 15, crypto: 5, startup: 5 });
  const [portfolio, setPortfolio] = useState<Record<string, number>>({});
  const [totalValue, setTotalValue] = useState(0);
  const [round, setRound] = useState(0);
  const [records, setRecords] = useState<RoundRecord[]>([]);
  const [currentEvent, setCurrentEvent] = useState<typeof EVENTS[0] | null>(null);
  const [headline, setHeadline] = useState("");
  const [explanation, setExplanation] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [selectedDecision, setSelectedDecision] = useState<DecisionType | null>(null);
  const [rebalAlloc, setRebalAlloc] = useState<Record<string, number>>({ nifty50: 40, midcap: 20, gold: 15, fd: 15, crypto: 5, startup: 5 });
  const [currentRecord, setCurrentRecord] = useState<RoundRecord | null>(null);
  const [usedIds, setUsedIds] = useState<Set<string>>(new Set());
  const [chartData, setChartData] = useState<{ m: string; v: number }[]>([]);
  const [behavior, setBehavior] = useState<Behavior>({ holdCount: 0, safeCount: 0, aggressiveCount: 0, rebalanceCount: 0, exitCount: 0, smartMoves: 0, panicMoves: 0, reactiveRisk: 0 });

  const allocTotal  = Object.values(initAlloc).reduce((a, b) => a + b, 0);
  const rebalTotal  = Object.values(rebalAlloc).reduce((a, b) => a + b, 0);
  const totalGainLoss    = totalValue - startAmt;
  const totalGainLossPct = startAmt > 0 ? ((totalGainLoss / startAmt) * 100).toFixed(1) : "0.0";

  async function beginNextRound(currentPortfolio: Record<string, number>, used: Set<string>) {
    const available = EVENTS.filter(e => !used.has(e.id));
    const pool = available.length > 0 ? available : EVENTS;
    const event = pool[Math.floor(Math.random() * pool.length)];

    setCurrentEvent(event);
    setHeadline(event.name);
    setExplanation(event.desc);
    setSelectedDecision(null);

    const total = Object.values(currentPortfolio).reduce((a, b) => a + b, 0);
    const currPct: Record<string, number> = {};
    ASSETS.forEach(a => { currPct[a.id] = Math.round(((currentPortfolio[a.id] || 0) / total) * 100); });
    setRebalAlloc(currPct);

    setPhase("event");

    setAiLoading(true);
    try {
      const res = await fetch(`${BASE_URL}/api/simulator/story`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ eventName: event.name, eventDescription: event.desc, assetReturns: event.returns }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.headline)    setHeadline(data.headline);
        if (data.explanation) setExplanation(data.explanation);
      }
    } catch { /* use defaults */ }
    setAiLoading(false);
  }

  function startGame() {
    const p: Record<string, number> = {};
    ASSETS.forEach(a => { p[a.id] = (initAlloc[a.id] / 100) * startAmt; });
    setPortfolio(p);
    setTotalValue(startAmt);
    setChartData([{ m: "Start", v: startAmt }]);
    setRound(0);
    setRecords([]);
    setCurrentRecord(null);
    setUsedIds(new Set());
    setBehavior({ holdCount: 0, safeCount: 0, aggressiveCount: 0, rebalanceCount: 0, exitCount: 0, smartMoves: 0, panicMoves: 0, reactiveRisk: 0 });
    beginNextRound(p, new Set());
  }

  function confirmDecision() {
    if (!selectedDecision || !currentEvent) return;

    const afterDecision = applyDecision(portfolio, selectedDecision, selectedDecision === "rebalance" ? rebalAlloc : undefined);
    const afterEvent    = applyEvent(afterDecision, currentEvent);
    const newTotal      = Object.values(afterEvent).reduce((a, b) => a + b, 0);
    const gainLoss      = newTotal - totalValue;
    const gainLossPct   = (gainLoss / totalValue) * 100;

    const holdResult  = applyEvent(portfolio, currentEvent);
    const holdTotal   = Object.values(holdResult).reduce((a, b) => a + b, 0);
    const holdGainLoss = holdTotal - totalValue;

    const lesson = generateLesson(selectedDecision, gainLoss, holdGainLoss, currentEvent);
    const newRound = round + 1;

    const record: RoundRecord = {
      round: newRound,
      event: currentEvent,
      decision: selectedDecision,
      portfolioBefore: portfolio,
      portfolioAfterEvent: afterEvent,
      gainLoss,
      gainLossPct,
      holdGainLoss,
      headline,
      explanation,
      lesson,
    };

    setBehavior(prev => {
      const b = { ...prev };
      if (selectedDecision === "hold")       { b.holdCount++;       }
      if (selectedDecision === "safe")       { b.safeCount++;       if (!currentEvent.positive) b.smartMoves++; else b.panicMoves++; }
      if (selectedDecision === "aggressive") { b.aggressiveCount++; if (!currentEvent.positive) b.reactiveRisk++; }
      if (selectedDecision === "rebalance")  { b.rebalanceCount++;  }
      if (selectedDecision === "exit_worst") { b.exitCount++;       }
      return b;
    });

    const newUsed = new Set([...usedIds, currentEvent.id]);
    setPortfolio(afterEvent);
    setTotalValue(newTotal);
    setRound(newRound);
    setRecords(prev => [...prev, record]);
    setCurrentRecord(record);
    setChartData(prev => [...prev, { m: `M${newRound}`, v: Math.round(newTotal) }]);
    setUsedIds(newUsed);
    setPhase("result");

    if (newRound >= TOTAL_ROUNDS) {
      setTimeout(() => setPhase("gameover"), 1800);
    }
  }

  function nextRound() {
    if (round >= TOTAL_ROUNDS) { setPhase("gameover"); return; }
    beginNextRound(portfolio, usedIds);
  }

  function resetGame() {
    setPhase("setup"); setRound(0); setRecords([]); setCurrentRecord(null);
    setChartData([]); setPortfolio({}); setCurrentEvent(null);
    setInitAlloc({ nifty50: 40, midcap: 20, gold: 15, fd: 15, crypto: 5, startup: 5 });
  }

  const profile     = phase === "gameover" ? getProfile(behavior, startAmt, totalValue) : null;
  const bestRecord  = records.length > 0 ? records.reduce((b, r) => r.gainLoss > b.gainLoss ? r : b) : null;
  const worstRecord = records.length > 0 ? records.reduce((w, r) => r.gainLoss < w.gainLoss ? r : w) : null;

  return (
    <div className="min-h-screen bg-[#050a14] text-white">
      <div className="max-w-4xl mx-auto px-4 py-6">

        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <div className="flex items-center gap-3 mb-1">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center shadow-[0_0_20px_rgba(6,182,212,0.5)]">
                <Zap className="w-5 h-5 text-white" />
              </div>
              <h1 className="text-3xl font-black tracking-tight bg-gradient-to-r from-cyan-400 via-blue-400 to-violet-400 bg-clip-text text-transparent">
                Investment Simulator
              </h1>
            </div>
            <p className="text-slate-500 ml-[52px] text-sm">Practice with virtual ₹ — make real decisions in real Indian market events</p>
          </div>
          {phase !== "setup" && phase !== "allocation" && (
            <button onClick={resetGame} className="flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-300 hover:text-white hover:border-slate-500 transition-all text-sm">
              <RotateCcw className="w-4 h-4" /> New Game
            </button>
          )}
        </div>

        <AnimatePresence mode="wait">

          {/* ── SETUP ── */}
          {phase === "setup" && (
            <motion.div key="setup" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="max-w-lg mx-auto">
              <div className="rounded-2xl border border-cyan-500/20 bg-gradient-to-b from-cyan-500/5 to-transparent p-8 text-center">
                <div className="w-20 h-20 mx-auto mb-6 rounded-2xl bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center shadow-[0_0_40px_rgba(6,182,212,0.4)]">
                  <Play className="w-10 h-10 text-white" />
                </div>
                <h2 className="text-2xl font-bold mb-2">Ready to Play?</h2>
                <p className="text-slate-400 mb-6 text-sm leading-relaxed">
                  Each month, a real Indian market event unfolds. Read the news, make a decision, see the consequences — and learn from every move.
                </p>

                <div className="rounded-xl bg-slate-800/50 border border-slate-700 p-4 mb-6 text-left space-y-2">
                  {[
                    { n: 1, t: "Breaking news hits — read what happened" },
                    { n: 2, t: "Choose your reaction: hold, shift, or rebalance" },
                    { n: 3, t: "See how your decision played out vs. the market" },
                    { n: 4, t: "Learn what a smart investor would consider" },
                  ].map(({ n, t }) => (
                    <div key={n} className="flex items-center gap-3 text-sm text-slate-300">
                      <span className="w-5 h-5 rounded-full bg-cyan-500/20 text-cyan-400 text-xs font-bold flex items-center justify-center shrink-0">{n}</span>
                      {t}
                    </div>
                  ))}
                </div>

                <div className="mb-8">
                  <label className="block text-slate-400 text-sm mb-3">Starting Virtual Amount</label>
                  <div className="text-3xl font-black text-cyan-400 mb-4">₹{startAmt.toLocaleString("en-IN")}</div>
                  <input type="range" min="10000" max="1000000" step="10000" value={startAmt}
                    onChange={e => setStartAmt(Number(e.target.value))} className="w-full accent-cyan-500" />
                  <div className="flex justify-between text-xs text-slate-600 mt-1"><span>₹10K</span><span>₹10L</span></div>
                </div>

                <button onClick={() => setPhase("allocation")} className="w-full py-4 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 text-white font-bold text-lg hover:opacity-90 active:scale-95 transition-all shadow-[0_0_20px_rgba(6,182,212,0.4)]">
                  Build Your Portfolio →
                </button>
              </div>
            </motion.div>
          )}

          {/* ── ALLOCATION ── */}
          {phase === "allocation" && (
            <motion.div key="allocation" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}>
              <div className="mb-6 flex items-center justify-between">
                <h2 className="text-xl font-bold">Allocate <span className="text-cyan-400">₹{startAmt.toLocaleString("en-IN")}</span></h2>
                <div className={cn("text-sm font-bold px-4 py-2 rounded-full border transition-all", allocTotal === 100 ? "text-green-400 border-green-500/50 bg-green-500/10" : "text-red-400 border-red-500/50 bg-red-500/10")}>
                  {allocTotal}% / 100%
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
                {ASSETS.map(asset => (
                  <div key={asset.id} className={cn("rounded-xl border p-4", asset.bg)}>
                    <div className="flex items-center gap-2 mb-3">
                      <asset.icon className={cn("w-5 h-5", asset.accent)} />
                      <div className="flex-1 min-w-0">
                        <div className="font-semibold text-sm text-white">{asset.name}</div>
                        <div className={cn("text-xs", asset.accent)}>{asset.risk} · {asset.range}</div>
                      </div>
                      <div className="text-lg font-bold text-white">{initAlloc[asset.id]}%</div>
                    </div>
                    <input type="range" min="0" max="100" value={initAlloc[asset.id]}
                      onChange={e => setInitAlloc(prev => ({ ...prev, [asset.id]: Number(e.target.value) }))}
                      className="w-full" style={{ accentColor: asset.color }} />
                    <div className="text-slate-400 text-xs mt-1">
                      ₹{Math.round((initAlloc[asset.id] / 100) * startAmt).toLocaleString("en-IN")}
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex gap-4">
                <button onClick={() => setPhase("setup")} className="px-6 py-3 rounded-xl bg-slate-800 border border-slate-700 text-slate-300 hover:text-white transition-all">← Back</button>
                <button disabled={allocTotal !== 100} onClick={startGame} className={cn("flex-1 py-3 rounded-xl font-bold text-lg transition-all", allocTotal === 100 ? "bg-gradient-to-r from-cyan-500 to-blue-600 text-white hover:opacity-90 shadow-[0_0_20px_rgba(6,182,212,0.4)]" : "bg-slate-800 text-slate-600 cursor-not-allowed border border-slate-700")}>
                  {allocTotal === 100 ? "Start Simulation! →" : `Need ${100 - allocTotal}% more`}
                </button>
              </div>
            </motion.div>
          )}

          {/* ── EVENT + DECISION ── */}
          {phase === "event" && currentEvent && (
            <motion.div key={`event-${round}`} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}>

              {/* Stats */}
              <div className="grid grid-cols-3 gap-3 mb-6">
                <StatCard label="Portfolio Value" value={formatINR(totalValue)} accent="text-white" />
                <StatCard label="Total Return" value={`${totalGainLoss >= 0 ? "+" : ""}${totalGainLossPct}%`} accent={totalGainLoss >= 0 ? "text-emerald-400" : "text-red-400"} sub={`${totalGainLoss >= 0 ? "+" : ""}${formatINR(totalGainLoss)}`} />
                <StatCard label="Month" value={`${round + 1} / ${TOTAL_ROUNDS}`} accent="text-cyan-400" />
              </div>

              {/* Breaking News */}
              <div className="rounded-2xl border border-yellow-500/30 bg-gradient-to-b from-yellow-500/8 to-transparent p-6 mb-5">
                <div className="flex items-center gap-2 mb-3">
                  <Newspaper className="w-4 h-4 text-yellow-400" />
                  <span className="text-yellow-400 text-xs font-bold uppercase tracking-widest">Breaking News</span>
                  {aiLoading && <span className="ml-auto text-slate-600 text-xs animate-pulse">Generating story...</span>}
                </div>
                <h2 className="text-2xl font-black text-white mb-3 leading-tight">{headline}</h2>
                <p className="text-slate-300 text-sm leading-relaxed">{explanation}</p>
              </div>

              {/* Decision Panel */}
              <div className="rounded-2xl border border-slate-700/50 bg-slate-800/30 p-6">
                <div className="flex items-center gap-2 mb-4">
                  <Brain className="w-4 h-4 text-violet-400" />
                  <span className="text-violet-400 text-sm font-bold uppercase tracking-widest">What will you do?</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 mb-5">
                  {DECISIONS.map(opt => (
                    <button key={opt.type} onClick={() => setSelectedDecision(opt.type)}
                      className={cn("rounded-xl border p-4 text-left transition-all", opt.border, selectedDecision === opt.type ? "ring-2 ring-white/30 scale-[1.02]" : "opacity-75 hover:opacity-100")}>
                      <div className="flex items-center gap-2 mb-1.5">
                        <opt.icon className={cn("w-4 h-4", opt.accent)} />
                        <span className={cn("font-bold text-sm", opt.accent)}>{opt.label}</span>
                        {selectedDecision === opt.type && <span className="ml-auto text-white text-xs">✓ Selected</span>}
                      </div>
                      <p className="text-slate-400 text-xs leading-snug">{opt.desc}</p>
                    </button>
                  ))}
                </div>

                {/* Rebalance sliders — inline */}
                <AnimatePresence>
                  {selectedDecision === "rebalance" && (
                    <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
                      <div className="rounded-xl border border-violet-500/20 bg-violet-500/5 p-4 mb-4">
                        <div className="flex items-center justify-between mb-3">
                          <span className="text-violet-300 text-sm font-semibold">Adjust Your Allocation</span>
                          <span className={cn("text-xs font-bold px-3 py-1 rounded-full", rebalTotal === 100 ? "text-green-400 bg-green-500/10 border border-green-500/20" : "text-red-400 bg-red-500/10 border border-red-500/20")}>
                            {rebalTotal}% {rebalTotal === 100 ? "✓" : `— need ${100 - rebalTotal}% more`}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                          {ASSETS.map(asset => (
                            <div key={asset.id}>
                              <div className="flex justify-between mb-1">
                                <span className={cn("text-xs font-medium", asset.accent)}>{asset.name}</span>
                                <span className="text-xs text-white font-bold">{rebalAlloc[asset.id]}%</span>
                              </div>
                              <input type="range" min="0" max="100" value={rebalAlloc[asset.id]}
                                onChange={e => setRebalAlloc(prev => ({ ...prev, [asset.id]: Number(e.target.value) }))}
                                className="w-full" style={{ accentColor: asset.color }} />
                              <div className="text-slate-600 text-xs mt-0.5">
                                {formatINR((rebalAlloc[asset.id] / 100) * totalValue)}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                <button
                  disabled={!selectedDecision || (selectedDecision === "rebalance" && rebalTotal !== 100)}
                  onClick={confirmDecision}
                  className={cn("w-full py-3.5 rounded-xl font-bold text-base transition-all",
                    selectedDecision && (selectedDecision !== "rebalance" || rebalTotal === 100)
                      ? "bg-gradient-to-r from-cyan-500 to-blue-600 text-white hover:opacity-90 shadow-[0_0_15px_rgba(6,182,212,0.3)]"
                      : "bg-slate-700/50 text-slate-500 cursor-not-allowed"
                  )}>
                  {!selectedDecision
                    ? "Pick a decision above to continue"
                    : `Confirm: ${DECISIONS.find(d => d.type === selectedDecision)?.label} →`}
                </button>
              </div>
            </motion.div>
          )}

          {/* ── RESULT + LEARNING ── */}
          {phase === "result" && currentRecord && (
            <motion.div key={`result-${round}`} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}>

              {/* Stats */}
              <div className="grid grid-cols-3 gap-3 mb-6">
                <StatCard label="Portfolio Value" value={formatINR(totalValue)} accent="text-white" />
                <StatCard label="This Month" value={`${currentRecord.gainLoss >= 0 ? "+" : ""}${formatINR(currentRecord.gainLoss)}`} accent={currentRecord.gainLoss >= 0 ? "text-emerald-400" : "text-red-400"} sub={`${currentRecord.gainLoss >= 0 ? "+" : ""}${currentRecord.gainLossPct.toFixed(1)}%`} />
                <StatCard label="Month" value={`${round} / ${TOTAL_ROUNDS}`} accent="text-cyan-400" />
              </div>

              {/* Decision + Event Impact */}
              <div className="rounded-2xl border border-slate-700/50 bg-slate-800/30 p-6 mb-4">
                <div className="flex items-center gap-2 mb-4">
                  <span className="text-slate-500 text-sm">Month {currentRecord.round} ·</span>
                  <span className={cn("text-sm font-bold px-2.5 py-0.5 rounded-lg bg-white/5", DECISIONS.find(d => d.type === currentRecord.decision)?.accent)}>
                    You: {DECISIONS.find(d => d.type === currentRecord.decision)?.label}
                  </span>
                </div>

                {/* Per-asset returns */}
                <div className="grid grid-cols-3 md:grid-cols-6 gap-2 mb-5">
                  {ASSETS.map(asset => {
                    const ret = currentRecord.event.returns[asset.id as keyof typeof currentRecord.event.returns] || 0;
                    const pos = ret >= 0;
                    return (
                      <div key={asset.id} className={cn("rounded-lg p-2 text-center", pos ? "bg-emerald-500/10 border border-emerald-500/20" : "bg-red-500/10 border border-red-500/20")}>
                        <asset.icon className={cn("w-4 h-4 mx-auto mb-1", asset.accent)} />
                        <div className={cn("text-xs font-bold", pos ? "text-emerald-400" : "text-red-400")}>
                          {pos ? "+" : ""}{(ret * 100).toFixed(1)}%
                        </div>
                        <div className="text-slate-500 text-xs">{asset.name}</div>
                      </div>
                    );
                  })}
                </div>

                {/* Your result vs. holding */}
                <div className="grid grid-cols-2 gap-3 mb-3">
                  <div className={cn("rounded-xl p-3 border text-center", currentRecord.gainLoss >= 0 ? "bg-emerald-500/10 border-emerald-500/20" : "bg-red-500/10 border-red-500/20")}>
                    <div className="text-xs text-slate-400 mb-1">Your Result</div>
                    <div className={cn("text-xl font-black", currentRecord.gainLoss >= 0 ? "text-emerald-400" : "text-red-400")}>
                      {currentRecord.gainLoss >= 0 ? "+" : ""}{formatINR(currentRecord.gainLoss)}
                    </div>
                  </div>
                  <div className="rounded-xl p-3 border border-slate-700/50 bg-slate-700/30 text-center">
                    <div className="text-xs text-slate-400 mb-1">If you had held</div>
                    <div className={cn("text-xl font-black", currentRecord.holdGainLoss >= 0 ? "text-slate-300" : "text-slate-400")}>
                      {currentRecord.holdGainLoss >= 0 ? "+" : ""}{formatINR(currentRecord.holdGainLoss)}
                    </div>
                  </div>
                </div>

                {/* Better/worse comparison banner */}
                {Math.abs(currentRecord.gainLoss - currentRecord.holdGainLoss) > 10 && (() => {
                  const diff = currentRecord.gainLoss - currentRecord.holdGainLoss;
                  const better = diff > 0;
                  return (
                    <div className={cn("flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium border", better ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400" : "bg-red-500/10 border-red-500/20 text-red-400")}>
                      {better ? <TrendingUp className="w-4 h-4 shrink-0" /> : <TrendingDown className="w-4 h-4 shrink-0" />}
                      {better ? `Your decision earned ${formatINR(diff)} more than holding` : `Holding would have saved you ${formatINR(Math.abs(diff))}`}
                    </div>
                  );
                })()}
              </div>

              {/* Micro-Learning Panel */}
              <div className="rounded-2xl border border-violet-500/20 bg-violet-500/5 p-5 mb-5">
                <div className="flex items-center gap-2 mb-3">
                  <BookOpen className="w-4 h-4 text-violet-400" />
                  <span className="text-violet-400 text-sm font-bold uppercase tracking-widest">What you learned</span>
                </div>
                <p className="text-slate-200 text-sm leading-relaxed">{currentRecord.lesson}</p>
              </div>

              {/* Mini chart */}
              {chartData.length > 1 && (
                <div className="rounded-2xl border border-slate-700/50 bg-slate-800/30 p-4 mb-5">
                  <div className="text-xs text-slate-500 mb-3">Portfolio Journey So Far</div>
                  <ResponsiveContainer width="100%" height={90}>
                    <LineChart data={chartData}>
                      <Line type="monotone" dataKey="v" stroke="#06b6d4" strokeWidth={2} dot={false} />
                      <Tooltip formatter={(v: number) => [formatINR(v), "Value"]} contentStyle={{ background: "#1e293b", border: "1px solid #334155", borderRadius: "8px", fontSize: "11px" }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}

              <button onClick={nextRound} className="w-full py-4 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 text-white font-bold text-lg hover:opacity-90 transition-all shadow-[0_0_15px_rgba(6,182,212,0.3)]">
                {round >= TOTAL_ROUNDS ? "See Final Report →" : `Next Round: Month ${round + 1} →`}
              </button>
            </motion.div>
          )}

          {/* ── GAME OVER ── */}
          {phase === "gameover" && profile && (
            <motion.div key="gameover" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>

              {/* Hero */}
              <div className="rounded-2xl border border-yellow-500/30 bg-gradient-to-b from-yellow-500/8 to-transparent p-8 text-center mb-6">
                <Trophy className="w-14 h-14 text-yellow-400 mx-auto mb-4 drop-shadow-[0_0_20px_rgba(234,179,8,0.5)]" />
                <h2 className="text-3xl font-black mb-3">12 Months Complete!</h2>
                <div className={cn("text-4xl font-black mb-1", totalGainLoss >= 0 ? "text-emerald-400" : "text-red-400")}>
                  {formatINR(totalValue)}
                </div>
                <div className={cn("text-xl font-bold", totalGainLoss >= 0 ? "text-emerald-300" : "text-red-300")}>
                  {totalGainLoss >= 0 ? "+" : ""}{formatINR(totalGainLoss)} ({totalGainLoss >= 0 ? "+" : ""}{totalGainLossPct}%)
                </div>
                <div className="text-slate-500 text-sm mt-1">Started with {formatINR(startAmt)}</div>
              </div>

              {/* Player Profile */}
              <div className="rounded-2xl border border-violet-500/30 bg-violet-500/5 p-6 mb-6">
                <div className="flex items-center gap-4 mb-4">
                  <div className="text-5xl">{profile.emoji}</div>
                  <div>
                    <div className="text-xs text-violet-400 font-bold uppercase tracking-wider mb-1">Your Investor Profile</div>
                    <div className="text-2xl font-black text-white">{profile.title}</div>
                  </div>
                </div>
                <p className="text-slate-300 text-sm leading-relaxed mb-5">{profile.desc}</p>

                {/* Behavior breakdown */}
                <div className="grid grid-cols-5 gap-2 mb-5">
                  {[
                    { label: "Held", value: behavior.holdCount, color: "text-blue-400", bg: "bg-blue-500/10" },
                    { label: "Safety", value: behavior.safeCount, color: "text-green-400", bg: "bg-green-500/10" },
                    { label: "Aggressive", value: behavior.aggressiveCount, color: "text-red-400", bg: "bg-red-500/10" },
                    { label: "Rebalanced", value: behavior.rebalanceCount, color: "text-violet-400", bg: "bg-violet-500/10" },
                    { label: "Exited", value: behavior.exitCount, color: "text-orange-400", bg: "bg-orange-500/10" },
                  ].map(({ label, value, color, bg }) => (
                    <div key={label} className={cn("rounded-xl p-3 text-center", bg)}>
                      <div className={cn("text-2xl font-black", color)}>{value}</div>
                      <div className="text-slate-500 text-xs mt-0.5">{label}</div>
                    </div>
                  ))}
                </div>

                <div className="border-t border-violet-500/20 pt-4">
                  <div className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">3 Personalized Tips for You</div>
                  <div className="space-y-2.5">
                    {profile.tips.map((tip, i) => (
                      <div key={i} className="flex items-start gap-3 text-sm text-slate-300">
                        <span className="w-5 h-5 rounded-full bg-cyan-500/20 text-cyan-400 text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">{i + 1}</span>
                        <span>{tip}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Best & Worst moments */}
              {bestRecord && worstRecord && (
                <div className="grid grid-cols-2 gap-4 mb-6">
                  <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/5 p-4">
                    <div className="text-xs text-emerald-400 font-bold uppercase tracking-wider mb-2">Best Month</div>
                    <div className="text-xl font-black text-emerald-400 mb-1">+{formatINR(bestRecord.gainLoss)}</div>
                    <div className="text-sm text-slate-300 line-clamp-2">{bestRecord.headline}</div>
                    <div className="text-xs text-slate-500 mt-2">Decision: {DECISIONS.find(d => d.type === bestRecord.decision)?.label}</div>
                  </div>
                  <div className="rounded-2xl border border-red-500/20 bg-red-500/5 p-4">
                    <div className="text-xs text-red-400 font-bold uppercase tracking-wider mb-2">Worst Month</div>
                    <div className="text-xl font-black text-red-400 mb-1">{formatINR(worstRecord.gainLoss)}</div>
                    <div className="text-sm text-slate-300 line-clamp-2">{worstRecord.headline}</div>
                    <div className="text-xs text-slate-500 mt-2">Decision: {DECISIONS.find(d => d.type === worstRecord.decision)?.label}</div>
                  </div>
                </div>
              )}

              {/* Full portfolio journey */}
              {chartData.length > 1 && (
                <div className="rounded-2xl border border-slate-700/50 bg-slate-800/30 p-5 mb-6">
                  <div className="text-sm font-semibold text-slate-300 mb-4">Your 12-Month Portfolio Journey</div>
                  <ResponsiveContainer width="100%" height={160}>
                    <LineChart data={chartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                      <XAxis dataKey="m" tick={{ fill: "#64748b", fontSize: 11 }} tickLine={false} axisLine={false} />
                      <YAxis tickFormatter={v => formatINR(v)} tick={{ fill: "#64748b", fontSize: 10 }} width={62} tickLine={false} axisLine={false} />
                      <Tooltip formatter={(v: number) => [formatINR(v), "Portfolio"]} contentStyle={{ background: "#1e293b", border: "1px solid #334155", borderRadius: "8px", fontSize: "12px" }} />
                      <Line type="monotone" dataKey="v" stroke="#06b6d4" strokeWidth={2.5} dot={{ fill: "#06b6d4", r: 3 }} activeDot={{ r: 5 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}

              <button onClick={resetGame} className="w-full py-4 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 text-white font-bold text-lg hover:opacity-90 transition-all shadow-[0_0_20px_rgba(6,182,212,0.4)]">
                <RotateCcw className="w-5 h-5 inline mr-2" />Play Again
              </button>
            </motion.div>
          )}

        </AnimatePresence>
      </div>
    </div>
  );
}
