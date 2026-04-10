import { useGetDashboardSummary, getGetDashboardSummaryQueryKey } from "@workspace/api-client-react";
import { formatINR } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import {
  ArrowUpRight, ArrowDownRight, Wallet, Target, Zap, TrendingUp,
  PlusCircle, Trophy, Radar, AlertTriangle, Calendar
} from "lucide-react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import {
  PieChart, Pie, Cell, Tooltip, ResponsiveContainer,
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Legend
} from "recharts";
import { useEffect, useState, useCallback } from "react";
import { useConfetti, ConfettiCanvas } from "@/components/Confetti";
import { useAuth } from "@clerk/react";
import { format, parseISO, differenceInDays, startOfDay } from "date-fns";

const BASE_URL = import.meta.env.BASE_URL.replace(/\/$/, "");

const DASH_CONFETTI_KEY = "rr_dash_confetti";

const CATEGORY_COLORS = [
  "#7c3aed", "#4f46e5", "#0ea5e9", "#10b981", "#f59e0b",
  "#ef4444", "#ec4899", "#8b5cf6", "#06b6d4", "#84cc16",
];

const CATEGORY_EMOJI: Record<string, string> = {
  Food: "🍜", Transport: "🚌", Entertainment: "🎮", Shopping: "🛍️",
  Health: "💊", Education: "📚", Utilities: "💡", Rent: "🏠",
  Travel: "✈️", Personal: "✂️", Subscriptions: "📱", Others: "📦",
};

function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center py-20 gap-6">
      <div className="w-24 h-24 rounded-3xl bg-violet-600/20 border border-violet-500/20 flex items-center justify-center">
        <TrendingUp className="w-12 h-12 text-violet-400" />
      </div>
      <div className="text-center space-y-2">
        <h2 className="text-2xl font-bold text-white">Your dashboard is empty</h2>
        <p className="text-slate-400 max-w-sm">
          Add your income and expenses to start tracking your financial health in real time.
        </p>
      </div>
      <div className="flex gap-3">
        <Link href="/income">
          <Button className="bg-violet-600 hover:bg-violet-700 text-white">
            <ArrowUpRight className="mr-2 h-4 w-4" />
            Add Income
          </Button>
        </Link>
        <Link href="/expenses">
          <Button variant="outline" className="glass hover:bg-white/10 text-white border-white/10">
            <ArrowDownRight className="mr-2 h-4 w-4" />
            Add Expense
          </Button>
        </Link>
      </div>
    </div>
  );
}

function CustomTooltip({ active, payload }: any) {
  if (active && payload && payload.length) {
    const d = payload[0].payload;
    return (
      <div className="glass-panel rounded-xl px-3 py-2 text-sm shadow-lg border border-white/10">
        <p className="font-semibold text-white">{d.category}</p>
        <p className="text-slate-300">{formatINR(d.total)} ({d.percentage}%)</p>
      </div>
    );
  }
  return null;
}

function BarTooltip({ active, payload, label }: any) {
  if (active && payload && payload.length) {
    return (
      <div className="glass-panel rounded-xl px-3 py-2 text-sm shadow-lg border border-white/10 space-y-1">
        <p className="font-semibold text-white">{label}</p>
        {payload.map((p: any) => (
          <p key={p.dataKey} style={{ color: p.color }}>{p.name}: {formatINR(p.value)}</p>
        ))}
      </div>
    );
  }
  return null;
}

interface SubSummary {
  monthlyTotal: number;
  nextPayment: { name: string; date: string; amount: number } | null;
  zombieCount: number;
}

function useSubRadarSummary() {
  const { getToken } = useAuth();
  const [data, setData] = useState<SubSummary | null>(null);

  const fetch = useCallback(async () => {
    try {
      const token = await getToken();
      const res = await window.fetch(`${BASE_URL}/api/subscriptions`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) return;
      const subs: any[] = await res.json();
      const monthly = (s: any) => {
        const a = s.amountInr;
        if (s.billingCycle === "quarterly") return a / 3;
        if (s.billingCycle === "annually") return a / 12;
        return a;
      };
      const totalMonthly = subs.reduce((sum, s) => sum + monthly(s), 0);
      const zombieCount = subs.filter((s) => s.usageFrequency === "never").length;
      const today = startOfDay(new Date());
      const upcoming = subs
        .filter((s) => {
          const d = parseISO(s.nextBillingDate);
          return d >= today;
        })
        .sort((a, b) => parseISO(a.nextBillingDate).getTime() - parseISO(b.nextBillingDate).getTime());
      const next = upcoming[0]
        ? { name: upcoming[0].name, date: upcoming[0].nextBillingDate, amount: upcoming[0].amountInr }
        : null;
      setData({ monthlyTotal: totalMonthly, nextPayment: next, zombieCount });
    } catch {}
  }, [getToken]);

  useEffect(() => { fetch(); }, [fetch]);
  return data;
}

export default function Dashboard() {
  const { data: summary, isLoading } = useGetDashboardSummary({
    query: { queryKey: getGetDashboardSummaryQueryKey() }
  });
  const { fire, fireRef } = useConfetti();
  const subSummary = useSubRadarSummary();

  useEffect(() => {
    if (!summary?.topGoals) return;
    const completedGoals = summary.topGoals.filter(g => g.pct >= 100);
    if (completedGoals.length === 0) return;
    const firedSet: string[] = JSON.parse(sessionStorage.getItem(DASH_CONFETTI_KEY) || "[]");
    const newlyCompleted = completedGoals.filter(g => !firedSet.includes(String(g.id)));
    if (newlyCompleted.length > 0) {
      sessionStorage.setItem(DASH_CONFETTI_KEY, JSON.stringify([...firedSet, ...newlyCompleted.map(g => String(g.id))]));
      setTimeout(() => fire(), 800);
    }
  }, [summary?.topGoals]);

  const healthColor =
    (summary?.healthScore ?? 0) >= 80 ? "text-emerald-400" :
    (summary?.healthScore ?? 0) >= 60 ? "text-amber-400" : "text-rose-400";

  return (
    <div className="p-4 md:p-8 max-w-7xl mx-auto space-y-8">
      <ConfettiCanvas fireRef={fireRef} />
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-white mb-2">Welcome Back!</h1>
          <p className="text-slate-400">Here's your financial snapshot for this month.</p>
        </div>
        <div className="flex gap-3 overflow-x-auto pb-2 md:pb-0 hide-scrollbar">
          <Link href="/expenses" className="flex-shrink-0">
            <Button variant="outline" className="glass hover:bg-white/10 text-white border-white/10">
              <ArrowDownRight className="mr-2 h-4 w-4 text-rose-400" />
              Add Expense
            </Button>
          </Link>
          <Link href="/income" className="flex-shrink-0">
            <Button variant="outline" className="glass hover:bg-white/10 text-white border-white/10">
              <ArrowUpRight className="mr-2 h-4 w-4 text-emerald-400" />
              Add Income
            </Button>
          </Link>
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-32 glass rounded-2xl" />
          ))}
        </div>
      ) : !summary?.hasData ? (
        <EmptyState />
      ) : (
        <>
          {/* Top Stats */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {/* Health Score */}
            <div className="glass-panel rounded-2xl p-6 relative overflow-hidden group">
              <div className="absolute top-0 right-0 p-4 opacity-10">
                <Target className="w-16 h-16" />
              </div>
              <div className="relative z-10">
                <p className="text-sm font-medium text-slate-400 mb-1">Financial Health</p>
                <div className="flex items-baseline gap-2">
                  <span className={`text-4xl font-bold ${healthColor}`}>{summary.healthScore}</span>
                  <span className="text-xl text-slate-500">/100</span>
                </div>
                <div className="mt-4 inline-flex items-center rounded-full bg-violet-500/20 px-2.5 py-0.5 text-xs font-semibold text-violet-300 border border-violet-500/20">
                  Grade {summary.healthGrade}
                </div>
              </div>
            </div>

            {/* Income */}
            <div className="glass-panel rounded-2xl p-6 relative overflow-hidden">
              <div className="absolute top-0 right-0 p-4 opacity-10">
                <Wallet className="w-16 h-16" />
              </div>
              <div className="relative z-10">
                <p className="text-sm font-medium text-slate-400 mb-1">Income (This Month)</p>
                <div className="text-3xl font-bold text-white mt-2">
                  {formatINR(summary.currentMonth.income)}
                </div>
              </div>
            </div>

            {/* Expenses */}
            <div className="glass-panel rounded-2xl p-6 relative overflow-hidden">
              <div className="absolute top-0 right-0 p-4 opacity-10">
                <ArrowDownRight className="w-16 h-16" />
              </div>
              <div className="relative z-10">
                <p className="text-sm font-medium text-slate-400 mb-1">Expenses</p>
                <div className="text-3xl font-bold text-white mt-2">
                  {formatINR(summary.currentMonth.expenses)}
                </div>
                {summary.budgetAdherence < 100 && (
                  <p className="text-xs text-rose-400 mt-2">
                    Budget adherence: {Math.round(summary.budgetAdherence)}%
                  </p>
                )}
              </div>
            </div>

            {/* Savings */}
            <div className="glass-panel rounded-2xl p-6 relative overflow-hidden">
              <div className="absolute top-0 right-0 p-4 opacity-10">
                <ArrowUpRight className="w-16 h-16" />
              </div>
              <div className="relative z-10">
                <p className="text-sm font-medium text-slate-400 mb-1">Savings</p>
                <div className={`text-3xl font-bold mt-2 ${summary.currentMonth.savings >= 0 ? "text-white" : "text-rose-400"}`}>
                  {formatINR(summary.currentMonth.savings)}
                </div>
                <div className="mt-4 flex items-center gap-2">
                  <div className="h-1.5 w-full bg-white/10 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 rounded-full"
                      style={{ width: `${Math.min(100, Math.max(0, summary.currentMonth.savingsRate))}%` }}
                    />
                  </div>
                  <span className="text-xs font-medium text-emerald-400 whitespace-nowrap">
                    {summary.currentMonth.savingsRate.toFixed(1)}%
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Charts Row */}
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
            {/* Expense Donut Chart */}
            <div className="lg:col-span-2 glass-panel rounded-2xl p-6 flex flex-col">
              <h3 className="text-lg font-semibold text-white mb-1">Expenses by Category</h3>
              <p className="text-sm text-slate-400 mb-4">This month's breakdown</p>
              {summary.expensesByCategory.length === 0 ? (
                <div className="flex-1 flex items-center justify-center text-slate-500 text-sm">
                  No expenses this month
                </div>
              ) : (
                <div className="flex flex-col gap-4">
                  <ResponsiveContainer width="100%" height={200}>
                    <PieChart>
                      <Pie
                        data={summary.expensesByCategory}
                        cx="50%"
                        cy="50%"
                        innerRadius={55}
                        outerRadius={85}
                        paddingAngle={3}
                        dataKey="total"
                      >
                        {summary.expensesByCategory.map((entry, index) => (
                          <Cell
                            key={entry.category}
                            fill={CATEGORY_COLORS[index % CATEGORY_COLORS.length]}
                          />
                        ))}
                      </Pie>
                      <Tooltip content={<CustomTooltip />} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                    {summary.expensesByCategory.map((item, index) => (
                      <div key={item.category} className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <div
                            className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                            style={{ background: CATEGORY_COLORS[index % CATEGORY_COLORS.length] }}
                          />
                          <span className="text-sm text-slate-300 truncate">
                            {CATEGORY_EMOJI[item.category] ?? "📦"} {item.category}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-xs text-slate-400">{item.percentage}%</span>
                          <span className="text-sm font-medium text-white">{formatINR(item.total)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Money Flow Bar Chart */}
            <div className="lg:col-span-3 glass-panel rounded-2xl p-6 flex flex-col">
              <h3 className="text-lg font-semibold text-white mb-1">Money Flow</h3>
              <p className="text-sm text-slate-400 mb-4">Income vs. expenses — last 6 months</p>
              <div className="flex-1 min-h-0">
                <ResponsiveContainer width="100%" height={260}>
                  <BarChart data={summary.monthlyFlow} barGap={4}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                    <XAxis
                      dataKey="month"
                      tick={{ fill: "#94a3b8", fontSize: 12 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fill: "#94a3b8", fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}k`}
                    />
                    <Tooltip content={<BarTooltip />} cursor={{ fill: "rgba(255,255,255,0.04)" }} />
                    <Legend
                      wrapperStyle={{ fontSize: 12, color: "#94a3b8" }}
                      formatter={(value) => <span style={{ color: "#94a3b8" }}>{value}</span>}
                    />
                    <Bar dataKey="income" name="Income" fill="#10b981" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="expenses" name="Expenses" fill="#7c3aed" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* SubRadar Widget */}
          {subSummary && (
            <Link href="/subrador">
              <div className="glass-panel rounded-2xl p-5 border border-violet-500/10 hover:border-violet-500/30 transition-all cursor-pointer group">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <Radar className="w-5 h-5 text-violet-400" />
                    <h3 className="text-lg font-semibold text-white">SubRadar</h3>
                  </div>
                  <span className="text-xs text-violet-400 group-hover:text-violet-300 transition-colors">View all →</span>
                </div>
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <p className="text-xs text-slate-500 mb-1">Monthly</p>
                    <p className="text-lg font-bold text-white">{formatINR(subSummary.monthlyTotal)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500 mb-1 flex items-center gap-1">
                      <Calendar className="w-3 h-3" /> Next
                    </p>
                    {subSummary.nextPayment ? (
                      <div>
                        <p className="text-sm font-semibold text-white truncate">{subSummary.nextPayment.name}</p>
                        <p className="text-xs text-slate-400">
                          {format(parseISO(subSummary.nextPayment.date), "MMM d")} · {formatINR(subSummary.nextPayment.amount)}
                        </p>
                      </div>
                    ) : (
                      <p className="text-sm text-slate-500">—</p>
                    )}
                  </div>
                  <div>
                    {subSummary.zombieCount > 0 ? (
                      <div className="flex items-start gap-1.5">
                        <AlertTriangle className="w-4 h-4 text-rose-400 mt-0.5 shrink-0" />
                        <div>
                          <p className="text-sm font-bold text-rose-400">{subSummary.zombieCount} zombie{subSummary.zombieCount > 1 ? "s" : ""}</p>
                          <p className="text-xs text-slate-500">unused subs</p>
                        </div>
                      </div>
                    ) : (
                      <div>
                        <p className="text-sm font-bold text-emerald-400">All clear!</p>
                        <p className="text-xs text-slate-500">no zombies</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </Link>
          )}

          {/* Bottom Row */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Smart Insight */}
            <div className="lg:col-span-2 glass-panel rounded-2xl p-6 relative overflow-hidden flex flex-col justify-center min-h-[160px]">
              <div className="absolute inset-0 bg-gradient-to-r from-violet-600/10 to-indigo-600/10" />
              <div className="relative z-10 flex gap-4">
                <div className="w-12 h-12 rounded-xl bg-violet-600/20 border border-violet-500/30 flex items-center justify-center shrink-0">
                  <Zap className="w-6 h-6 text-violet-400" />
                </div>
                <div>
                  <h3 className="text-lg font-semibold text-white mb-2">Smart Insight</h3>
                  <p className="text-slate-300 leading-relaxed">{summary.aiNudge}</p>
                </div>
              </div>
            </div>

            {/* Top Goals */}
            <div className="glass-panel rounded-2xl p-6 flex flex-col">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-white flex items-center gap-2">
                  <Trophy className="w-5 h-5 text-amber-400" />
                  Savings Goals
                </h3>
                <Link href="/goals">
                  <button className="text-xs text-violet-400 hover:text-violet-300 transition-colors">View all →</button>
                </Link>
              </div>

              {summary.topGoals.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center gap-3 text-center py-4">
                  <p className="text-slate-400 text-sm">No active goals yet</p>
                  <Link href="/goals">
                    <Button size="sm" variant="outline" className="glass text-white border-white/10 hover:bg-white/10">
                      <PlusCircle className="mr-2 h-4 w-4" />
                      Add Goal
                    </Button>
                  </Link>
                </div>
              ) : (
                <div className="flex-1 space-y-5">
                  {summary.topGoals.map((goal) => (
                    <div key={goal.id}>
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-sm font-medium text-white truncate mr-2">
                          {goal.icon ? `${goal.icon} ` : ""}{goal.name}
                        </span>
                        <span className="text-xs text-violet-400 shrink-0">{goal.pct}%</span>
                      </div>
                      <div className="h-2 w-full bg-white/10 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-violet-600 to-indigo-500 transition-all"
                          style={{ width: `${goal.pct}%` }}
                        />
                      </div>
                      <div className="flex justify-between mt-1">
                        <span className="text-xs text-slate-500">{formatINR(goal.savedAmount)}</span>
                        <span className="text-xs text-slate-500">{formatINR(goal.targetAmount)}</span>
                      </div>
                    </div>
                  ))}
                  {summary.activeGoals > 3 && (
                    <p className="text-xs text-slate-500 text-center">+{summary.activeGoals - 3} more goals</p>
                  )}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
