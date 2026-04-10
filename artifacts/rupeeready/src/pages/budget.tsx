import { useState, useEffect, useCallback } from "react";
import { useListBudgets, getListBudgetsQueryKey, useCreateOrUpdateBudget } from "@workspace/api-client-react";
import { formatINR, cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { Calculator, AlertTriangle, CheckCircle2, PieChart as PieChartIcon, RotateCcw, Table2, Radar } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { Link } from "wouter";
import { useAuth } from "@clerk/react";

const BASE_URL = import.meta.env.BASE_URL.replace(/\/$/, "");

const CATEGORIES = [
  "Food", "Rent", "Travel", "Shopping", "Entertainment",
  "Subscriptions", "Utilities", "Education", "Healthcare", "Other"
];

const ROLLOVER_KEY = "rr_budget_rollover";

function getBudgetProgressColor(spent: number, limit: number) {
  if (limit === 0) return "bg-slate-500";
  const pct = (spent / limit) * 100;
  if (pct >= 100) return "bg-rose-500";
  if (pct >= 80) return "bg-amber-500";
  return "bg-emerald-500";
}

function useSubsMonthly() {
  const { getToken } = useAuth();
  const [monthly, setMonthly] = useState<number | null>(null);
  const load = useCallback(async () => {
    try {
      const token = await getToken();
      const res = await window.fetch(`${BASE_URL}/api/subscriptions`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (!res.ok) return;
      const subs: any[] = await res.json();
      const total = subs.reduce((sum, s) => {
        const a = s.amountInr;
        if (s.billingCycle === "quarterly") return sum + a / 3;
        if (s.billingCycle === "annually") return sum + a / 12;
        return sum + a;
      }, 0);
      setMonthly(total);
    } catch {}
  }, [getToken]);
  useEffect(() => { load(); }, [load]);
  return monthly;
}

export default function Budget() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const currentMonth = new Date().toISOString().slice(0, 7);
  const subsMonthly = useSubsMonthly();
  const prevMonthDate = new Date();
  prevMonthDate.setMonth(prevMonthDate.getMonth() - 1);
  const prevMonth = prevMonthDate.toISOString().slice(0, 7);

  const [salary, setSalary] = useState<number>(50000);
  const [editingCategory, setEditingCategory] = useState<string | null>(null);
  const [editLimit, setEditLimit] = useState<string>("");
  const [view, setView] = useState<"cards" | "table">("cards");
  const [rolloverCategories, setRolloverCategories] = useState<Set<string>>(() => {
    try { return new Set(JSON.parse(localStorage.getItem(ROLLOVER_KEY) || "[]")); }
    catch { return new Set(); }
  });

  const { data: budgets, isLoading } = useListBudgets({ month: currentMonth }, {
    query: { queryKey: getListBudgetsQueryKey({ month: currentMonth }) }
  });
  const { data: prevBudgets } = useListBudgets({ month: prevMonth }, {
    query: { queryKey: getListBudgetsQueryKey({ month: prevMonth }) }
  });

  const upsertMutation = useCreateOrUpdateBudget({
    mutation: {
      onSuccess: () => {
        toast({ title: "Budget updated" });
        queryClient.invalidateQueries({ queryKey: getListBudgetsQueryKey({ month: currentMonth }) });
        setEditingCategory(null);
      }
    }
  });

  const handleSaveBudget = (category: string) => {
    const limit = Number(editLimit);
    if (limit < 0) return;
    upsertMutation.mutate({ data: { category, limit, month: currentMonth } });
  };

  const toggleRollover = (cat: string) => {
    setRolloverCategories(prev => {
      const next = new Set(prev);
      next.has(cat) ? next.delete(cat) : next.add(cat);
      localStorage.setItem(ROLLOVER_KEY, JSON.stringify([...next]));
      return next;
    });
  };

  const applyRollover = () => {
    if (!prevBudgets) return;
    let count = 0;
    prevBudgets.forEach(pb => {
      if (!rolloverCategories.has(pb.category)) return;
      const unused = pb.limit - pb.spent;
      if (unused <= 0) return;
      const currentBudget = budgets?.find(b => b.category === pb.category);
      const newLimit = (currentBudget?.limit || 0) + unused;
      upsertMutation.mutate({ data: { category: pb.category, limit: newLimit, month: currentMonth } });
      count++;
    });
    if (count > 0) toast({ title: `Rolled over unused budget for ${count} categor${count > 1 ? "ies" : "y"}!` });
    else toast({ title: "No unused budget to rollover." });
  };

  const needs = salary * 0.5;
  const wants = salary * 0.3;
  const savings = salary * 0.2;

  const displayBudgets = CATEGORIES.map(cat => {
    const existing = budgets?.find(b => b.category === cat);
    return existing || { id: 0, category: cat, limit: 0, spent: 0, month: currentMonth, createdAt: "" };
  }).sort((a, b) => b.limit - a.limit);

  const totalBudgeted = budgets?.reduce((acc, b) => acc + b.limit, 0) || 0;
  const totalSpent = budgets?.reduce((acc, b) => acc + b.spent, 0) || 0;

  const rolloverAvailable = prevBudgets?.some(pb => rolloverCategories.has(pb.category) && (pb.limit - pb.spent) > 0);

  return (
    <div className="p-4 md:p-8 max-w-7xl mx-auto space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-white mb-2">Budget Planner</h1>
          <p className="text-slate-400">Set limits, track spending, stay disciplined.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setView("cards")}
            className={cn("px-4 py-2 rounded-xl border text-sm font-medium transition-all flex items-center gap-1.5",
              view === "cards" ? "border-violet-500/60 bg-violet-500/20 text-violet-200" : "border-white/10 text-slate-400 hover:border-white/20")}>
            <PieChartIcon className="w-4 h-4" /> Cards
          </button>
          <button onClick={() => setView("table")}
            className={cn("px-4 py-2 rounded-xl border text-sm font-medium transition-all flex items-center gap-1.5",
              view === "table" ? "border-violet-500/60 bg-violet-500/20 text-violet-200" : "border-white/10 text-slate-400 hover:border-white/20")}>
            <Table2 className="w-4 h-4" /> Table
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column */}
        <div className="lg:col-span-4 space-y-6">
          {/* 50/30/20 Calculator */}
          <div className="glass-panel rounded-2xl p-6 bg-gradient-to-b from-indigo-500/10 to-transparent">
            <h2 className="text-xl font-semibold text-white flex items-center gap-2 mb-4">
              <Calculator className="w-5 h-5 text-indigo-400" /> 50/30/20 Rule
            </h2>
            <div className="mb-6">
              <Label className="text-slate-300">Monthly In-Hand Salary</Label>
              <Input type="number" value={salary} onChange={e => setSalary(Number(e.target.value) || 0)}
                className="mt-2 bg-white/5 border-white/10 text-white h-11 font-medium focus-visible:ring-indigo-500" />
            </div>
            <div className="space-y-4">
              {[
                { label: "50% Needs", sub: "Rent, Groceries, EMI", val: needs, pct: 50, color: "bg-indigo-500" },
                { label: "30% Wants", sub: "Dining, Shopping, Movies", val: wants, pct: 30, color: "bg-pink-500" },
                { label: "20% Savings", sub: "Investments, Emergency", val: savings, pct: 20, color: "bg-emerald-500", highlight: true },
              ].map(({ label, sub, val, pct, color, highlight }) => (
                <div key={label}>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-slate-300">{label} <span className="text-slate-500 text-xs">({sub})</span></span>
                    <span className={cn("font-semibold", highlight ? "text-emerald-400" : "text-white")}>{formatINR(val)}</span>
                  </div>
                  <div className="h-2 w-full bg-white/5 rounded-full overflow-hidden">
                    <div className={cn("h-full rounded-full", color)} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Overview */}
          <div className="glass-panel rounded-2xl p-6">
            <h3 className="text-slate-300 font-medium mb-4 flex items-center gap-2">
              <PieChartIcon className="w-4 h-4" /> This Month Overview
            </h3>
            <div className="space-y-4">
              <div>
                <p className="text-xs text-slate-400 uppercase tracking-wider mb-1">Total Budgeted</p>
                <p className="text-2xl font-bold text-white">{formatINR(totalBudgeted)}</p>
              </div>
              <div className="pt-4 border-t border-white/10">
                <p className="text-xs text-slate-400 uppercase tracking-wider mb-1">Spent vs Budget</p>
                <div className="flex items-end gap-2 mb-2">
                  <span className="text-2xl font-bold text-white">{formatINR(totalSpent)}</span>
                  <span className="text-sm text-slate-500 pb-1">/ {formatINR(totalBudgeted)}</span>
                </div>
                <Progress
                  value={totalBudgeted > 0 ? Math.min((totalSpent / totalBudgeted) * 100, 100) : 0}
                  className="h-2 bg-white/10"
                  indicatorColor={getBudgetProgressColor(totalSpent, totalBudgeted).replace('bg-', '')}
                />
              </div>
            </div>
          </div>

          {/* SubRadar Callout */}
          {subsMonthly != null && subsMonthly > 0 && (
            <Link href="/subrador">
              <div className="glass-panel rounded-2xl p-5 bg-violet-500/5 border border-violet-500/20 hover:border-violet-500/40 transition-all cursor-pointer">
                <div className="flex items-center gap-2 mb-2">
                  <Radar className="w-4 h-4 text-violet-400" />
                  <h3 className="text-white font-semibold text-sm">SubRadar Insight</h3>
                </div>
                <p className="text-slate-400 text-xs mb-3 leading-relaxed">
                  Your subscriptions commit <span className="text-violet-300 font-semibold">{formatINR(subsMonthly)}/month</span> before you even start spending. Factor this into your budget.
                </p>
                <p className="text-violet-400 text-xs hover:text-violet-300 transition-colors">
                  Manage subscriptions →
                </p>
              </div>
            </Link>
          )}

          {/* Rollover Panel */}
          <div className="glass-panel rounded-2xl p-5 bg-amber-500/5 border border-amber-500/20">
            <div className="flex items-center gap-2 mb-3">
              <RotateCcw className="w-4 h-4 text-amber-400" />
              <h3 className="text-white font-semibold text-sm">Rollover Unused Budget</h3>
            </div>
            <p className="text-slate-400 text-xs mb-4 leading-relaxed">
              Toggle rollover for categories. Any unspent budget from last month will carry forward when you click Apply.
            </p>
            <div className="space-y-2 mb-4">
              {CATEGORIES.map(cat => {
                const prev = prevBudgets?.find(b => b.category === cat);
                const unused = prev ? Math.max(0, prev.limit - prev.spent) : 0;
                return (
                  <div key={cat} className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => toggleRollover(cat)}
                        className={cn(
                          "w-4 h-4 rounded border transition-all shrink-0",
                          rolloverCategories.has(cat) ? "bg-amber-500 border-amber-500" : "border-white/20 bg-transparent"
                        )}
                      >
                        {rolloverCategories.has(cat) && <CheckCircle2 className="w-3 h-3 text-white" />}
                      </button>
                      <span className="text-slate-300 text-xs">{cat}</span>
                    </div>
                    {unused > 0 && (
                      <span className="text-amber-400 text-xs font-medium">+{formatINR(unused)}</span>
                    )}
                  </div>
                );
              })}
            </div>
            {rolloverAvailable && (
              <Button size="sm" onClick={applyRollover}
                className="w-full bg-amber-600/30 hover:bg-amber-600/50 text-amber-200 border border-amber-500/30 text-xs h-8">
                Apply Rollover to This Month
              </Button>
            )}
          </div>
        </div>

        {/* Right Column */}
        <div className="lg:col-span-8">
          {view === "cards" ? (
            <div className="glass-panel rounded-2xl p-6">
              <h2 className="text-xl font-semibold text-white mb-6">Category Budgets</h2>
              <div className="space-y-6">
                {isLoading ? (
                  Array(5).fill(0).map((_, i) => <Skeleton key={i} className="h-20 w-full bg-white/5 rounded-xl" />)
                ) : (
                  displayBudgets.map((budget) => {
                    const isEditing = editingCategory === budget.category;
                    const percentUsed = budget.limit > 0 ? (budget.spent / budget.limit) * 100 : 0;
                    const isOverLimit = percentUsed > 100;
                    return (
                      <div key={budget.category} className="p-4 rounded-xl bg-white/5 border border-white/5 group">
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-3">
                          <div className="flex items-center gap-2">
                            <h3 className="font-semibold text-slate-200">{budget.category}</h3>
                            {isOverLimit && <AlertTriangle className="w-4 h-4 text-rose-500" />}
                            {budget.limit > 0 && !isOverLimit && percentUsed >= 80 && <AlertTriangle className="w-4 h-4 text-amber-500" />}
                            {budget.limit > 0 && percentUsed < 80 && <CheckCircle2 className="w-4 h-4 text-emerald-500" />}
                          </div>
                          {isEditing ? (
                            <div className="flex items-center gap-2">
                              <Input type="number" value={editLimit} onChange={e => setEditLimit(e.target.value)}
                                className="w-24 h-8 bg-black/20 border-white/10 text-white text-right" placeholder="Limit" autoFocus
                                onKeyDown={e => e.key === "Enter" && handleSaveBudget(budget.category)} />
                              <Button size="sm" onClick={() => handleSaveBudget(budget.category)} disabled={upsertMutation.isPending}
                                className="h-8 bg-violet-600 hover:bg-violet-700">Save</Button>
                              <Button size="sm" variant="ghost" onClick={() => setEditingCategory(null)} className="h-8">Cancel</Button>
                            </div>
                          ) : (
                            <div className="flex items-center gap-4">
                              <div className="text-right">
                                <span className="font-medium text-white">{formatINR(budget.spent)}</span>
                                <span className="text-slate-500 text-sm"> / {formatINR(budget.limit)}</span>
                              </div>
                              <Button variant="outline" size="sm"
                                className="h-8 opacity-0 group-hover:opacity-100 transition-opacity border-white/10 glass text-white"
                                onClick={() => { setEditingCategory(budget.category); setEditLimit(budget.limit > 0 ? budget.limit.toString() : ""); }}>
                                {budget.limit > 0 ? "Edit" : "Set Limit"}
                              </Button>
                            </div>
                          )}
                        </div>
                        {budget.limit > 0 && (
                          <div className="space-y-1">
                            <div className="h-2 w-full bg-white/5 rounded-full overflow-hidden">
                              <div className={cn("h-full transition-all duration-500", getBudgetProgressColor(budget.spent, budget.limit))}
                                style={{ width: `${Math.min(percentUsed, 100)}%` }} />
                            </div>
                            {isOverLimit ? (
                              <p className="text-xs text-rose-400 text-right">Over budget by {formatINR(budget.spent - budget.limit)}</p>
                            ) : (
                              <p className="text-xs text-slate-500 text-right">{percentUsed.toFixed(0)}% used • {formatINR(budget.limit - budget.spent)} left</p>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          ) : (
            /* Budget vs Actual Table */
            <div className="glass-panel rounded-2xl p-6">
              <h2 className="text-xl font-semibold text-white mb-2">Budget vs Actual</h2>
              <p className="text-slate-400 text-sm mb-6">Month-end comparison of budgeted vs actual spending per category.</p>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-white/10">
                      <th className="text-left py-3 px-2 text-slate-400 font-medium">Category</th>
                      <th className="text-right py-3 px-2 text-slate-400 font-medium">Budgeted</th>
                      <th className="text-right py-3 px-2 text-slate-400 font-medium">Actual</th>
                      <th className="text-right py-3 px-2 text-slate-400 font-medium">Variance</th>
                      <th className="text-center py-3 px-2 text-slate-400 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {isLoading ? (
                      Array(8).fill(0).map((_, i) => (
                        <tr key={i}>
                          {Array(5).fill(0).map((_, j) => (
                            <td key={j} className="py-3 px-2"><Skeleton className="h-4 w-full bg-white/5 rounded" /></td>
                          ))}
                        </tr>
                      ))
                    ) : (
                      displayBudgets.map((b, i) => {
                        const variance = b.limit - b.spent;
                        const pct = b.limit > 0 ? (b.spent / b.limit) * 100 : 0;
                        const isOver = variance < 0;
                        const isUnset = b.limit === 0;
                        return (
                          <tr key={b.category} className={cn("border-b border-white/5", i % 2 === 0 ? "bg-white/[0.01]" : "")}>
                            <td className="py-3 px-2 text-slate-200 font-medium">{b.category}</td>
                            <td className="py-3 px-2 text-right text-slate-300">
                              {isUnset ? <span className="text-slate-600 italic text-xs">Not set</span> : formatINR(b.limit)}
                            </td>
                            <td className="py-3 px-2 text-right text-white font-medium">{formatINR(b.spent)}</td>
                            <td className={cn("py-3 px-2 text-right font-semibold", isUnset ? "text-slate-600" : isOver ? "text-rose-400" : "text-emerald-400")}>
                              {isUnset ? "—" : (isOver ? "-" : "+") + formatINR(Math.abs(variance))}
                            </td>
                            <td className="py-3 px-2 text-center">
                              {isUnset ? (
                                <span className="text-xs text-slate-600">—</span>
                              ) : isOver ? (
                                <span className="inline-flex items-center gap-1 text-xs bg-rose-500/15 text-rose-300 px-2 py-0.5 rounded-full">
                                  <AlertTriangle className="w-3 h-3" /> Over
                                </span>
                              ) : pct >= 80 ? (
                                <span className="inline-flex items-center gap-1 text-xs bg-amber-500/15 text-amber-300 px-2 py-0.5 rounded-full">
                                  ⚠ Near limit
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-xs bg-emerald-500/15 text-emerald-300 px-2 py-0.5 rounded-full">
                                  <CheckCircle2 className="w-3 h-3" /> On track
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                  <tfoot>
                    <tr className="border-t border-white/20 bg-white/5">
                      <td className="py-3 px-2 text-white font-bold">Total</td>
                      <td className="py-3 px-2 text-right text-white font-bold">{formatINR(totalBudgeted)}</td>
                      <td className="py-3 px-2 text-right text-white font-bold">{formatINR(totalSpent)}</td>
                      <td className={cn("py-3 px-2 text-right font-bold",
                        totalSpent > totalBudgeted ? "text-rose-400" : "text-emerald-400")}>
                        {totalSpent > totalBudgeted ? "-" : "+"}{formatINR(Math.abs(totalBudgeted - totalSpent))}
                      </td>
                      <td className="py-3 px-2 text-center text-xs text-slate-400">
                        {totalBudgeted > 0 ? `${Math.round((totalSpent / totalBudgeted) * 100)}% used` : "—"}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
              {totalBudgeted > 0 && totalSpent < totalBudgeted && (
                <div className="mt-5 p-4 bg-emerald-500/10 border border-emerald-500/20 rounded-xl">
                  <p className="text-emerald-300 text-sm font-semibold">
                    🎯 You have {formatINR(totalBudgeted - totalSpent)} unspent budget this month.
                  </p>
                  <p className="text-slate-400 text-xs mt-1">Enable rollover to carry this forward to next month.</p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
