import { useState, useEffect, useCallback, useRef } from "react";
import { useAuth } from "@clerk/react";
import { formatINR, cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import {
  Plus, Trash2, Edit2, ChevronDown, ChevronUp, X, Skull, Zap, Calendar, Vault,
  TrendingDown, AlertTriangle, CheckCircle2, BarChart3, Layers, RefreshCw, Clock
} from "lucide-react";
import {
  PieChart, Pie, Cell, Tooltip, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid
} from "recharts";
import { format, differenceInDays, parseISO, addDays, isWithinInterval, startOfDay } from "date-fns";

const BASE_URL = import.meta.env.BASE_URL.replace(/\/$/, "");

type BillingCycle = "monthly" | "quarterly" | "annually";
type UsageFrequency = "daily" | "weekly" | "rarely" | "never";

interface Sub {
  id: number;
  name: string;
  amountInr: number;
  billingCycle: BillingCycle;
  nextBillingDate: string;
  category: string;
  isTrial: boolean;
  trialEndDate: string | null;
  usageFrequency: UsageFrequency;
  isShared: boolean;
  sharedWith: string | null;
  myShare: number | null;
  notes: string | null;
  createdAt: string;
  lastMarkedActive: string | null;
}

const CATEGORIES = [
  { value: "Entertainment", emoji: "🎬" },
  { value: "Productivity", emoji: "💼" },
  { value: "Health & Fitness", emoji: "💪" },
  { value: "Cloud Storage", emoji: "☁️" },
  { value: "Food & Delivery", emoji: "🍔" },
  { value: "Education", emoji: "📚" },
  { value: "Gaming", emoji: "🎮" },
  { value: "Other", emoji: "📦" },
];

const CATEGORY_COLORS: Record<string, string> = {
  Entertainment: "#7c3aed",
  Productivity: "#4f46e5",
  "Health & Fitness": "#10b981",
  "Cloud Storage": "#0ea5e9",
  "Food & Delivery": "#f59e0b",
  Education: "#06b6d4",
  Gaming: "#ec4899",
  Other: "#6b7280",
};

const POPULAR_SERVICES = [
  { name: "Netflix", amountInr: 649, category: "Entertainment" },
  { name: "Spotify", amountInr: 119, category: "Entertainment" },
  { name: "Amazon Prime", amountInr: 299, category: "Entertainment" },
  { name: "Hotstar", amountInr: 299, category: "Entertainment" },
  { name: "YouTube Premium", amountInr: 189, category: "Entertainment" },
  { name: "Adobe Creative Cloud", amountInr: 1675, category: "Productivity" },
  { name: "Microsoft 365", amountInr: 489, category: "Productivity" },
  { name: "Notion Pro", amountInr: 240, category: "Productivity" },
  { name: "Canva Pro", amountInr: 499, category: "Productivity" },
  { name: "Zomato Pro", amountInr: 149, category: "Food & Delivery" },
  { name: "Swiggy One", amountInr: 299, category: "Food & Delivery" },
  { name: "Cult.fit", amountInr: 899, category: "Health & Fitness" },
  { name: "Google One 100GB", amountInr: 130, category: "Cloud Storage" },
  { name: "iCloud 50GB", amountInr: 75, category: "Cloud Storage" },
  { name: "LinkedIn Premium", amountInr: 2599, category: "Education" },
  { name: "Coursera Plus", amountInr: 1999, category: "Education" },
];

interface SubCalcInput {
  amountInr: number;
  billingCycle: BillingCycle;
  usageFrequency?: UsageFrequency;
}

function monthlyAmount(sub: SubCalcInput): number {
  if (sub.billingCycle === "quarterly") return sub.amountInr / 3;
  if (sub.billingCycle === "annually") return sub.amountInr / 12;
  return sub.amountInr;
}

function getRoiScore(sub: SubCalcInput): { grade: string; color: string } {
  const monthly = monthlyAmount(sub);
  if (sub.usageFrequency === "daily") return { grade: "A+", color: "text-emerald-400" };
  if (sub.usageFrequency === "weekly") return { grade: "A", color: "text-emerald-300" };
  if (sub.usageFrequency === "rarely") {
    if (monthly > 1000) return { grade: "F", color: "text-rose-400" };
    return { grade: "C", color: "text-amber-400" };
  }
  return { grade: "F", color: "text-rose-400" };
}

function getRoiOrder(sub: Sub): number {
  const grades: Record<string, number> = { "A+": 0, A: 1, C: 2, F: 3 };
  return grades[getRoiScore(sub).grade] ?? 3;
}

function getCategoryEmoji(cat: string): string {
  return CATEGORIES.find((c) => c.value === cat)?.emoji ?? "📦";
}

function wastedSince(sub: Sub): number {
  if (!sub.createdAt) return 0;
  const days = differenceInDays(new Date(), parseISO(sub.createdAt));
  const months = days / 30;
  return monthlyAmount(sub) * months;
}

function savingsComparison(monthly: number): string {
  if (monthly < 500) return "a nice dinner every month";
  if (monthly < 2000) return "a weekend trip to Jaipur";
  if (monthly < 5000) return "flights to Goa and back";
  return "a Euro trip ✈️";
}

async function apiFetch(getToken: () => Promise<string | null>, path: string, options: RequestInit = {}) {
  const token = await getToken();
  const res = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });
  if (!res.ok) throw new Error(`API error ${res.status}`);
  return res.json();
}

const emptyForm = {
  name: "",
  amountInr: "",
  billingCycle: "monthly" as BillingCycle,
  nextBillingDate: "",
  category: "Entertainment",
  isTrial: false,
  trialEndDate: "",
  usageFrequency: "weekly" as UsageFrequency,
  isShared: false,
  sharedWith: "",
  myShare: "",
  notes: "",
};

export default function SubRadar() {
  const { getToken } = useAuth();
  const { toast } = useToast();
  const [subs, setSubs] = useState<Sub[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState("All");
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [editSub, setEditSub] = useState<Sub | null>(null);
  const [step, setStep] = useState(1);
  const [form, setForm] = useState({ ...emptyForm });
  const [nameInput, setNameInput] = useState("");
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [ripId, setRipId] = useState<number | null>(null);
  const [ripSaved, setRipSaved] = useState(0);
  const [purgeOpen, setPurgeOpen] = useState(false);
  const [purgeStep, setPurgeStep] = useState(0);
  const [purgeDecisions, setPurgeDecisions] = useState<Record<number, "keep" | "cancel" | "remind">>({});
  const [purgeComplete, setPurgeComplete] = useState(false);
  const [reminders, setReminders] = useState<Set<number>>(new Set());
  const nameRef = useRef<HTMLInputElement>(null);

  const fetchSubs = useCallback(async () => {
    try {
      const data = await apiFetch(getToken, "/api/subscriptions");
      setSubs(data);
    } catch {
      toast({ title: "Failed to load subscriptions", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [getToken]);

  useEffect(() => { fetchSubs(); }, [fetchSubs]);

  const totalMonthly = subs.reduce((s, sub) => s + monthlyAmount(sub), 0);
  const zombies = subs.filter((s) => s.usageFrequency === "never");
  const trials = subs.filter((s) => s.isTrial && s.trialEndDate);

  const today = startOfDay(new Date());
  const in30 = addDays(today, 30);
  const upcomingPayments = subs
    .filter((s) => {
      const d = parseISO(s.nextBillingDate);
      return isWithinInterval(d, { start: today, end: in30 });
    })
    .sort((a, b) => parseISO(a.nextBillingDate).getTime() - parseISO(b.nextBillingDate).getTime());

  const thisWeekPayments = upcomingPayments.filter((s) => differenceInDays(parseISO(s.nextBillingDate), today) < 7);
  const nextWeekPayments = upcomingPayments.filter((s) => {
    const d = differenceInDays(parseISO(s.nextBillingDate), today);
    return d >= 7 && d < 14;
  });
  const restPayments = upcomingPayments.filter((s) => differenceInDays(parseISO(s.nextBillingDate), today) >= 14);

  const thisWeekTotal = thisWeekPayments.reduce((s, x) => s + x.amountInr, 0);
  const thisMonthTotal = upcomingPayments.reduce((s, x) => s + x.amountInr, 0);

  const categoryBreakdown = CATEGORIES.map((cat) => {
    const catSubs = subs.filter((s) => s.category === cat.value);
    return {
      category: cat.value,
      emoji: cat.emoji,
      count: catSubs.length,
      monthly: catSubs.reduce((s, sub) => s + monthlyAmount(sub), 0),
    };
  }).filter((c) => c.count > 0).sort((a, b) => b.monthly - a.monthly);

  const totalCategoryMonthly = categoryBreakdown.reduce((s, c) => s + c.monthly, 0);
  const topCat = categoryBreakdown[0]?.category ?? null;

  const filteredSubs =
    activeCategory === "All" ? subs : subs.filter((s) => s.category === activeCategory);

  async function handleDelete(id: number) {
    if (!confirm("Delete this subscription?")) return;
    try {
      await apiFetch(getToken, `/api/subscriptions/${id}`, { method: "DELETE" });
      setSubs((prev) => prev.filter((s) => s.id !== id));
      toast({ title: "Subscription deleted" });
    } catch {
      toast({ title: "Delete failed", variant: "destructive" });
    }
  }

  async function handleBury(sub: Sub) {
    const saved = monthlyAmount(sub);
    setRipId(sub.id);
    setRipSaved(saved);
    setTimeout(async () => {
      try {
        await apiFetch(getToken, `/api/subscriptions/${sub.id}`, { method: "DELETE" });
        setSubs((prev) => prev.filter((s) => s.id !== sub.id));
      } catch {
        toast({ title: "Delete failed", variant: "destructive" });
      }
      setTimeout(() => setRipId(null), 2500);
    }, 800);
  }

  function openAdd() {
    setForm({ ...emptyForm });
    setNameInput("");
    setStep(1);
    setEditSub(null);
    setAddOpen(true);
  }

  function openEdit(sub: Sub) {
    setForm({
      name: sub.name,
      amountInr: String(sub.amountInr),
      billingCycle: sub.billingCycle,
      nextBillingDate: sub.nextBillingDate,
      category: sub.category,
      isTrial: sub.isTrial,
      trialEndDate: sub.trialEndDate ?? "",
      usageFrequency: sub.usageFrequency,
      isShared: sub.isShared,
      sharedWith: sub.sharedWith ?? "",
      myShare: sub.myShare != null ? String(sub.myShare) : "",
      notes: sub.notes ?? "",
    });
    setNameInput(sub.name);
    setStep(1);
    setEditSub(sub);
    setAddOpen(true);
  }

  async function handleSubmit() {
    if (!form.name || !form.amountInr || !form.nextBillingDate) {
      toast({ title: "Please fill required fields", variant: "destructive" });
      return;
    }
    setSubmitting(true);
    try {
      const body = {
        name: form.name,
        amountInr: parseFloat(form.amountInr),
        billingCycle: form.billingCycle,
        nextBillingDate: form.nextBillingDate,
        category: form.category,
        isTrial: form.isTrial,
        trialEndDate: form.isTrial && form.trialEndDate ? form.trialEndDate : null,
        usageFrequency: form.usageFrequency,
        isShared: form.isShared,
        sharedWith: form.isShared && form.sharedWith ? form.sharedWith : null,
        myShare: form.isShared && form.myShare ? parseFloat(form.myShare) : null,
        notes: form.notes || null,
      };
      if (editSub) {
        const updated = await apiFetch(getToken, `/api/subscriptions/${editSub.id}`, {
          method: "PATCH", body: JSON.stringify(body),
        });
        setSubs((prev) => prev.map((s) => (s.id === editSub.id ? updated : s)));
        toast({ title: "Subscription updated!" });
      } else {
        const created = await apiFetch(getToken, "/api/subscriptions", {
          method: "POST", body: JSON.stringify(body),
        });
        setSubs((prev) => [...prev, created]);
        toast({ title: "Added to the vault!" });
      }
      setAddOpen(false);
    } catch {
      toast({ title: "Failed to save", variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  }

  function selectSuggestion(svc: typeof POPULAR_SERVICES[0]) {
    setNameInput(svc.name);
    setForm((f) => ({ ...f, name: svc.name, amountInr: String(svc.amountInr), category: svc.category }));
    setShowSuggestions(false);
  }

  const purgeQueue = [...subs].sort((a, b) => getRoiOrder(b) - getRoiOrder(a));
  const currentPurgeSub = purgeQueue[purgeStep];

  function startPurge() {
    setPurgeDecisions({});
    setPurgeStep(0);
    setPurgeComplete(false);
    setPurgeOpen(true);
  }

  async function handlePurgeDecision(decision: "keep" | "cancel" | "remind") {
    const sub = currentPurgeSub;
    if (!sub) return;
    setPurgeDecisions((prev) => ({ ...prev, [sub.id]: decision }));
    if (purgeStep < purgeQueue.length - 1) {
      setPurgeStep((s) => s + 1);
    } else {
      const toCancel = purgeQueue.filter((s) => purgeDecisions[s.id] === "cancel" || decision === "cancel" && s.id === sub.id);
      for (const s of toCancel) {
        try {
          await apiFetch(getToken, `/api/subscriptions/${s.id}`, { method: "DELETE" });
        } catch {}
      }
      if (toCancel.length > 0) {
        setSubs((prev) => prev.filter((s) => !toCancel.find((t) => t.id === s.id)));
      }
      setPurgeComplete(true);
    }
  }

  const purgeCancel = purgeQueue.filter((s) => {
    const d = { ...purgeDecisions };
    return d[s.id] === "cancel";
  });
  const purgeSaved = purgeCancel.reduce((sum, s) => sum + monthlyAmount(s), 0);

  const roiInfo = currentPurgeSub ? getRoiScore(currentPurgeSub) : null;

  return (
    <div className="p-4 md:p-8 max-w-7xl mx-auto space-y-8 pb-24">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-white mb-2">
            📡 SubRadar
          </h1>
          <p className="text-slate-400">Track every recurring charge. Kill the zombies. Keep only what earns its keep.</p>
        </div>
        <Button
          onClick={startPurge}
          className="bg-rose-600/30 hover:bg-rose-600/50 text-rose-200 border border-rose-500/30 gap-2"
          disabled={subs.length === 0}
        >
          <Zap className="w-4 h-4" /> Run Purge Wizard
        </Button>
      </div>

      {/* SUMMARY STAT CARDS */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-panel rounded-2xl p-5 relative overflow-hidden">
          <p className="text-xs text-slate-400 mb-1 uppercase tracking-wider">Monthly Committed</p>
          <p className="text-2xl font-bold text-white">{formatINR(totalMonthly)}</p>
          <p className="text-xs text-slate-500 mt-1">auto-renewing</p>
        </div>
        <div className="glass-panel rounded-2xl p-5 relative overflow-hidden">
          <p className="text-xs text-slate-400 mb-1 uppercase tracking-wider">Annual Drain</p>
          <p className="text-2xl font-bold text-amber-400">{formatINR(totalMonthly * 12)}</p>
          <p className="text-xs text-slate-500 mt-1">per year</p>
        </div>
        <div className="glass-panel rounded-2xl p-5 relative overflow-hidden">
          <p className="text-xs text-slate-400 mb-1 uppercase tracking-wider">Active Subs</p>
          <p className="text-2xl font-bold text-violet-400">{subs.length}</p>
          <p className="text-xs text-slate-500 mt-1">subscriptions</p>
        </div>
        <div className={cn("glass-panel rounded-2xl p-5 relative overflow-hidden", zombies.length > 0 && "border border-rose-500/30 bg-rose-500/5")}>
          <p className="text-xs text-slate-400 mb-1 uppercase tracking-wider">Zombie Subs</p>
          <p className={cn("text-2xl font-bold", zombies.length > 0 ? "text-rose-400" : "text-emerald-400")}>
            {zombies.length}
          </p>
          <p className="text-xs text-slate-500 mt-1">{zombies.length > 0 ? "never used!" : "all clean"}</p>
        </div>
      </div>

      {/* TRIAL WATCHDOG */}
      {trials.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-rose-400" />
            <h2 className="text-xl font-bold text-white">Trial Watchdog</h2>
          </div>
          <div className="flex gap-4 overflow-x-auto pb-2 hide-scrollbar">
            {trials.map((sub) => {
              const daysLeft = differenceInDays(parseISO(sub.trialEndDate!), today);
              const urgency = daysLeft <= 3 ? "red" : daysLeft <= 7 ? "orange" : "yellow";
              const urgencyClass =
                urgency === "red"
                  ? "border-rose-500/50 bg-rose-500/10"
                  : urgency === "orange"
                  ? "border-amber-500/50 bg-amber-500/10"
                  : "border-yellow-500/50 bg-yellow-500/10";
              const textClass =
                urgency === "red"
                  ? "text-rose-300"
                  : urgency === "orange"
                  ? "text-amber-300"
                  : "text-yellow-300";
              return (
                <div
                  key={sub.id}
                  className={cn(
                    "flex-shrink-0 w-64 rounded-2xl border p-4 space-y-3",
                    urgencyClass,
                    urgency === "red" && "animate-pulse"
                  )}
                >
                  <div className="flex items-center gap-2">
                    <span className="text-xl">{getCategoryEmoji(sub.category)}</span>
                    <div>
                      <p className="font-semibold text-white text-sm">{sub.name}</p>
                      <p className="text-xs text-slate-400">{sub.category}</p>
                    </div>
                  </div>
                  <p className={cn("text-sm font-bold", textClass)}>
                    Trial ends in {daysLeft} day{daysLeft !== 1 ? "s" : ""}
                  </p>
                  <p className="text-xs text-slate-400">
                    Will charge {formatINR(sub.amountInr)}/{sub.billingCycle.slice(0, 2)}
                  </p>
                  <div className="flex gap-2">
                    <button
                      onClick={() => setReminders((r) => new Set([...r, sub.id]))}
                      className={cn(
                        "flex-1 text-xs py-1.5 rounded-lg border transition-all",
                        reminders.has(sub.id)
                          ? "bg-emerald-600/30 border-emerald-500/50 text-emerald-300"
                          : "border-white/10 text-slate-300 hover:bg-white/5"
                      )}
                    >
                      {reminders.has(sub.id) ? "✓ Reminded" : "Set Reminder"}
                    </button>
                    <button
                      onClick={() => {
                        toast({
                          title: `To cancel ${sub.name}:`,
                          description: `Go to ${sub.name} settings → Subscription → Cancel`,
                        });
                      }}
                      className="flex-1 text-xs py-1.5 rounded-lg border border-rose-500/30 text-rose-300 hover:bg-rose-500/10 transition-all"
                    >
                      Cancel Now
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* UPCOMING PAYMENTS */}
      <div className="glass-panel rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Calendar className="w-5 h-5 text-violet-400" />
            <h2 className="text-xl font-bold text-white">Upcoming Payments</h2>
          </div>
          <div className="text-sm text-slate-400">
            This week: <span className="text-white font-medium">{formatINR(thisWeekTotal)}</span>
            {" · "}This month: <span className="text-white font-medium">{formatINR(thisMonthTotal)}</span>
          </div>
        </div>

        {upcomingPayments.length === 0 ? (
          <p className="text-slate-500 text-sm py-4 text-center">No payments due in the next 30 days.</p>
        ) : (
          <div className="space-y-4">
            {[
              { label: "This Week", items: thisWeekPayments },
              { label: "Next Week", items: nextWeekPayments },
              { label: "Rest of Month", items: restPayments },
            ]
              .filter((g) => g.items.length > 0)
              .map((group) => (
                <div key={group.label}>
                  <p className="text-xs text-slate-500 uppercase tracking-wider mb-2">{group.label}</p>
                  <div className="space-y-2">
                    {group.items.map((sub) => {
                      const daysLeft = differenceInDays(parseISO(sub.nextBillingDate), today);
                      const dot =
                        sub.usageFrequency === "never"
                          ? "bg-rose-400"
                          : sub.isTrial
                          ? "bg-amber-400"
                          : "bg-emerald-400";
                      return (
                        <div key={sub.id} className="flex items-center gap-3 py-2 px-3 rounded-xl bg-white/5 hover:bg-white/8 transition-colors">
                          <div className={cn("w-2.5 h-2.5 rounded-full shrink-0", dot)} />
                          <span className="text-slate-400 text-sm w-16 shrink-0">
                            {format(parseISO(sub.nextBillingDate), "MMM d")}
                          </span>
                          <span className="text-sm">{getCategoryEmoji(sub.category)}</span>
                          <span className="text-sm font-medium text-white flex-1 truncate">{sub.name}</span>
                          <span className="text-xs text-slate-400">{daysLeft}d</span>
                          <span className="text-sm font-semibold text-white shrink-0">{formatINR(sub.amountInr)}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
          </div>
        )}
      </div>

      {/* SUBSCRIPTION VAULT */}
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <Vault className="w-5 h-5 text-violet-400" />
          <h2 className="text-xl font-bold text-white">Subscription Vault</h2>
        </div>

        {/* Filter tabs */}
        <div className="flex gap-2 overflow-x-auto hide-scrollbar pb-1">
          {["All", ...CATEGORIES.map((c) => c.value)].map((cat) => (
            <button
              key={cat}
              onClick={() => setActiveCategory(cat)}
              className={cn(
                "px-3 py-1.5 rounded-xl text-sm font-medium transition-all whitespace-nowrap",
                activeCategory === cat
                  ? "bg-violet-600/30 text-violet-200 border border-violet-500/40"
                  : "text-slate-400 border border-transparent hover:border-white/10 hover:text-slate-200"
              )}
            >
              {cat !== "All" && getCategoryEmoji(cat)} {cat}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-20 glass-panel rounded-2xl animate-pulse" />
            ))}
          </div>
        ) : filteredSubs.length === 0 ? (
          <div className="glass-panel rounded-2xl p-12 text-center text-slate-500">
            <Layers className="w-10 h-10 mx-auto mb-3 opacity-40" />
            <p>No subscriptions in this category yet.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredSubs.map((sub) => {
              const roi = getRoiScore(sub);
              const monthly = monthlyAmount(sub);
              const isExpanded = expandedId === sub.id;
              const daysUntilBilling = differenceInDays(parseISO(sub.nextBillingDate), today);
              const isAnnualBomb = sub.billingCycle === "annually" && daysUntilBilling <= 30;
              const usagePills: Record<UsageFrequency, { label: string; cls: string }> = {
                daily: { label: "Daily ✅", cls: "bg-emerald-500/20 text-emerald-300" },
                weekly: { label: "Weekly 🟡", cls: "bg-yellow-500/20 text-yellow-300" },
                rarely: { label: "Rarely 🔴", cls: "bg-rose-500/20 text-rose-300" },
                never: { label: "Never ☠️", cls: "bg-rose-900/30 text-rose-400" },
              };
              const usage = usagePills[sub.usageFrequency];
              return (
                <div key={sub.id} className="glass-panel rounded-2xl overflow-hidden">
                  <div
                    className="flex items-center gap-3 p-4 cursor-pointer hover:bg-white/5 transition-colors"
                    onClick={() => setExpandedId(isExpanded ? null : sub.id)}
                  >
                    <span className="text-2xl">{getCategoryEmoji(sub.category)}</span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-white">{sub.name}</span>
                        {sub.isTrial && (
                          <span className="text-xs bg-amber-500/20 text-amber-300 px-2 py-0.5 rounded-full">Trial</span>
                        )}
                        {isAnnualBomb && (
                          <span className="text-xs bg-rose-500/20 text-rose-300 px-2 py-0.5 rounded-full">🧨 Annual soon</span>
                        )}
                        {sub.isShared && (
                          <span className="text-xs bg-indigo-500/20 text-indigo-300 px-2 py-0.5 rounded-full">
                            Split {sub.sharedWith ? `with ${sub.sharedWith}` : ""}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-3 mt-1 flex-wrap">
                        <span className="text-sm text-slate-300 font-medium">{formatINR(monthly)}/mo</span>
                        <span className="text-xs text-slate-500 capitalize bg-white/5 px-2 py-0.5 rounded-full">
                          {sub.billingCycle}
                        </span>
                        <span className="text-xs text-slate-500">
                          Next: {format(parseISO(sub.nextBillingDate), "MMM d")}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className={cn("text-xs font-bold px-2 py-0.5 rounded-full", usage.cls)}>
                        {usage.label}
                      </span>
                      <span className={cn("text-sm font-bold w-8 text-center", roi.color)}>
                        {roi.grade}
                      </span>
                      <button
                        onClick={(e) => { e.stopPropagation(); openEdit(sub); }}
                        className="p-1.5 text-slate-500 hover:text-violet-400 transition-colors"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={(e) => { e.stopPropagation(); handleDelete(sub.id); }}
                        className="p-1.5 text-slate-500 hover:text-rose-400 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                      {isExpanded ? (
                        <ChevronUp className="w-4 h-4 text-slate-500" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-slate-500" />
                      )}
                    </div>
                  </div>
                  {isExpanded && (
                    <div className="px-4 pb-4 border-t border-white/5 pt-4 space-y-2 text-sm text-slate-300">
                      <div className="grid grid-cols-2 gap-3">
                        <div><span className="text-slate-500">Billing:</span> ₹{sub.amountInr}/{sub.billingCycle}</div>
                        <div><span className="text-slate-500">Category:</span> {sub.category}</div>
                        <div><span className="text-slate-500">ROI Score:</span> <span className={roi.color}>{roi.grade}</span></div>
                        <div><span className="text-slate-500">Usage:</span> {sub.usageFrequency}</div>
                        {sub.isTrial && sub.trialEndDate && (
                          <div><span className="text-slate-500">Trial ends:</span> {format(parseISO(sub.trialEndDate), "MMM d, yyyy")}</div>
                        )}
                        {sub.isShared && (
                          <div>
                            <span className="text-slate-500">Split with:</span> {sub.sharedWith || "someone"}
                            {sub.myShare && ` (my share: ${formatINR(sub.myShare)})`}
                          </div>
                        )}
                      </div>
                      {sub.notes && (
                        <div className="mt-2 text-slate-400 italic">{sub.notes}</div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* THE GRAVEYARD */}
      <div className="rounded-2xl overflow-hidden border border-rose-900/40" style={{ background: "#1a1a2e" }}>
        <div className="p-6">
          <div className="flex items-center gap-2 mb-4">
            <Skull className="w-5 h-5 text-rose-400" />
            <h2 className="text-xl font-bold text-white">The Graveyard</h2>
          </div>
          {zombies.length === 0 ? (
            <div className="py-6 text-center">
              <p className="text-emerald-300 font-medium">
                🎉 No zombies found! Your subscriptions are all alive and earning their keep.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {zombies.map((sub) => {
                const wasted = wastedSince(sub);
                const monthly = monthlyAmount(sub);
                const isRipping = ripId === sub.id;
                return (
                  <div
                    key={sub.id}
                    className={cn(
                      "rounded-xl border border-rose-900/40 p-4 transition-all duration-700",
                      isRipping ? "opacity-0 scale-90" : "opacity-100"
                    )}
                    style={{ background: "#0f0f1e" }}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="space-y-1">
                        <p className="font-semibold text-white text-lg">🪦 {sub.name}</p>
                        <p className="text-rose-300 text-sm">
                          You've paid {formatINR(wasted)} since you stopped using this
                        </p>
                        <p className="text-slate-400 text-sm">
                          This corpse costs you {formatINR(monthly)}/month
                        </p>
                      </div>
                      <button
                        onClick={() => handleBury(sub)}
                        disabled={isRipping}
                        className="shrink-0 bg-rose-600 hover:bg-rose-700 text-white font-bold px-4 py-2 rounded-xl text-sm transition-all disabled:opacity-50"
                      >
                        CANCEL & BURY IT
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* RIP Animation Overlay */}
      {ripId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center pointer-events-none">
          <div className="text-center animate-in fade-in zoom-in duration-300">
            <div className="text-6xl mb-4">🪦</div>
            <p className="text-2xl font-bold text-white mb-2">RIP. You won't be missed.</p>
            <p className="text-emerald-400 text-xl font-semibold">
              You just saved {formatINR(ripSaved)}/month 🎉
            </p>
          </div>
        </div>
      )}

      {/* CATEGORY BREAKDOWN */}
      {categoryBreakdown.length > 0 && (
        <div className="glass-panel rounded-2xl p-6 space-y-6">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-violet-400" />
            <h2 className="text-xl font-bold text-white">Category Breakdown</h2>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie
                  data={categoryBreakdown}
                  cx="50%"
                  cy="50%"
                  innerRadius={50}
                  outerRadius={80}
                  paddingAngle={3}
                  dataKey="monthly"
                  nameKey="category"
                >
                  {categoryBreakdown.map((entry) => (
                    <Cell key={entry.category} fill={CATEGORY_COLORS[entry.category] || "#6b7280"} />
                  ))}
                </Pie>
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const d = payload[0].payload;
                    return (
                      <div className="glass-panel px-3 py-2 rounded-xl text-sm border border-white/10">
                        <p className="font-semibold text-white">{d.emoji} {d.category}</p>
                        <p className="text-slate-300">{formatINR(d.monthly)}/mo</p>
                      </div>
                    );
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-white/10">
                    <th className="text-left py-2 text-slate-400 font-medium">Category</th>
                    <th className="text-right py-2 text-slate-400 font-medium">Subs</th>
                    <th className="text-right py-2 text-slate-400 font-medium">Monthly</th>
                    <th className="text-right py-2 text-slate-400 font-medium">%</th>
                  </tr>
                </thead>
                <tbody>
                  {categoryBreakdown.map((c) => (
                    <tr
                      key={c.category}
                      className={cn(
                        "border-b border-white/5",
                        c.category === topCat && "text-orange-300"
                      )}
                    >
                      <td className="py-2">
                        <div className="flex items-center gap-2">
                          <div
                            className="w-2.5 h-2.5 rounded-full"
                            style={{ background: CATEGORY_COLORS[c.category] || "#6b7280" }}
                          />
                          {c.emoji} {c.category}
                          {c.category === topCat && " 🔥"}
                        </div>
                      </td>
                      <td className="py-2 text-right text-slate-300">{c.count}</td>
                      <td className="py-2 text-right font-medium">{formatINR(c.monthly)}</td>
                      <td className="py-2 text-right text-slate-400">
                        {totalCategoryMonthly > 0 ? Math.round((c.monthly / totalCategoryMonthly) * 100) : 0}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* FLOATING ADD BUTTON */}
      <button
        onClick={openAdd}
        className="fixed bottom-24 right-6 z-40 w-14 h-14 rounded-full bg-gradient-to-br from-violet-600 to-indigo-600 flex items-center justify-center shadow-lg shadow-violet-500/30 hover:opacity-90 transition-all"
        aria-label="Add subscription"
      >
        <Plus className="w-6 h-6 text-white" />
      </button>

      {/* ADD / EDIT MODAL */}
      {addOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="glass-panel rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto border border-white/10">
            <div className="flex items-center justify-between p-6 border-b border-white/10">
              <div>
                <h2 className="text-xl font-bold text-white">{editSub ? "Edit Subscription" : "Add to Vault"}</h2>
                {!editSub && (
                  <div className="flex gap-2 mt-2">
                    {[1, 2, 3].map((s) => (
                      <div
                        key={s}
                        className={cn(
                          "h-1.5 rounded-full flex-1 transition-all",
                          step >= s ? "bg-violet-500" : "bg-white/10"
                        )}
                      />
                    ))}
                  </div>
                )}
              </div>
              <button onClick={() => setAddOpen(false)} className="text-slate-400 hover:text-white p-1">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              {(step === 1 || editSub) && (
                <>
                  {!editSub && <p className="text-slate-400 text-sm font-medium uppercase tracking-wider">Step 1 — Basic Info</p>}
                  {/* Name with autocomplete */}
                  <div className="relative">
                    <Label className="text-slate-300">Subscription Name *</Label>
                    <Input
                      ref={nameRef}
                      value={nameInput}
                      onChange={(e) => {
                        setNameInput(e.target.value);
                        setForm((f) => ({ ...f, name: e.target.value }));
                        setShowSuggestions(e.target.value.length > 0);
                      }}
                      onFocus={() => setShowSuggestions(nameInput.length > 0)}
                      onBlur={() => setTimeout(() => setShowSuggestions(false), 150)}
                      placeholder="e.g. Netflix"
                      className="mt-1 bg-black/20 border-white/10 text-white"
                    />
                    {showSuggestions && (
                      <div className="absolute z-10 left-0 right-0 top-full mt-1 glass-panel rounded-xl border border-white/10 max-h-48 overflow-y-auto">
                        {POPULAR_SERVICES.filter((s) =>
                          s.name.toLowerCase().includes(nameInput.toLowerCase())
                        ).map((svc) => (
                          <button
                            key={svc.name}
                            onMouseDown={() => selectSuggestion(svc)}
                            className="w-full text-left px-4 py-2 hover:bg-white/5 text-sm flex items-center justify-between"
                          >
                            <span className="text-white">{svc.name}</span>
                            <span className="text-slate-400">{formatINR(svc.amountInr)}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label className="text-slate-300">Amount (₹) *</Label>
                      <Input
                        type="number"
                        value={form.amountInr}
                        onChange={(e) => setForm((f) => ({ ...f, amountInr: e.target.value }))}
                        className="mt-1 bg-black/20 border-white/10 text-white"
                        placeholder="649"
                      />
                    </div>
                    <div>
                      <Label className="text-slate-300">Billing Cycle</Label>
                      <select
                        value={form.billingCycle}
                        onChange={(e) => setForm((f) => ({ ...f, billingCycle: e.target.value as BillingCycle }))}
                        className="mt-1 w-full h-9 rounded-md bg-black/20 border border-white/10 text-white text-sm px-3"
                      >
                        <option value="monthly">Monthly</option>
                        <option value="quarterly">Quarterly</option>
                        <option value="annually">Annually</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label className="text-slate-300">Next Billing Date *</Label>
                      <Input
                        type="date"
                        value={form.nextBillingDate}
                        onChange={(e) => setForm((f) => ({ ...f, nextBillingDate: e.target.value }))}
                        className="mt-1 bg-black/20 border-white/10 text-white"
                      />
                    </div>
                    <div>
                      <Label className="text-slate-300">Category</Label>
                      <select
                        value={form.category}
                        onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                        className="mt-1 w-full h-9 rounded-md bg-black/20 border border-white/10 text-white text-sm px-3"
                      >
                        {CATEGORIES.map((c) => (
                          <option key={c.value} value={c.value}>
                            {c.emoji} {c.value}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </>
              )}

              {(step === 2 || editSub) && (
                <>
                  {!editSub && <p className="text-slate-400 text-sm font-medium uppercase tracking-wider">Step 2 — Usage & Trial</p>}
                  {/* Trial toggle */}
                  <div className="flex items-center justify-between p-3 rounded-xl bg-white/5">
                    <span className="text-slate-300 text-sm">Free trial?</span>
                    <button
                      onClick={() => setForm((f) => ({ ...f, isTrial: !f.isTrial }))}
                      className={cn(
                        "w-10 h-5 rounded-full transition-all relative",
                        form.isTrial ? "bg-violet-500" : "bg-white/10"
                      )}
                    >
                      <div className={cn("w-4 h-4 bg-white rounded-full absolute top-0.5 transition-all", form.isTrial ? "left-5" : "left-0.5")} />
                    </button>
                  </div>
                  {form.isTrial && (
                    <div>
                      <Label className="text-slate-300">Trial End Date</Label>
                      <Input
                        type="date"
                        value={form.trialEndDate}
                        onChange={(e) => setForm((f) => ({ ...f, trialEndDate: e.target.value }))}
                        className="mt-1 bg-black/20 border-white/10 text-white"
                      />
                    </div>
                  )}

                  {/* Usage frequency */}
                  <div>
                    <Label className="text-slate-300 mb-2 block">How often do you use it?</Label>
                    <div className="grid grid-cols-4 gap-2">
                      {(["daily", "weekly", "rarely", "never"] as UsageFrequency[]).map((freq) => (
                        <button
                          key={freq}
                          onClick={() => setForm((f) => ({ ...f, usageFrequency: freq }))}
                          className={cn(
                            "py-2 rounded-xl text-sm font-medium border transition-all capitalize",
                            form.usageFrequency === freq
                              ? "border-violet-500 bg-violet-500/20 text-violet-200"
                              : "border-white/10 text-slate-400 hover:border-white/20"
                          )}
                        >
                          {freq === "daily" ? "Daily" : freq === "weekly" ? "Weekly" : freq === "rarely" ? "Rarely" : "Never"}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Shared toggle */}
                  <div className="flex items-center justify-between p-3 rounded-xl bg-white/5">
                    <span className="text-slate-300 text-sm">Split with someone?</span>
                    <button
                      onClick={() => setForm((f) => ({ ...f, isShared: !f.isShared }))}
                      className={cn(
                        "w-10 h-5 rounded-full transition-all relative",
                        form.isShared ? "bg-violet-500" : "bg-white/10"
                      )}
                    >
                      <div className={cn("w-4 h-4 bg-white rounded-full absolute top-0.5 transition-all", form.isShared ? "left-5" : "left-0.5")} />
                    </button>
                  </div>
                  {form.isShared && (
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <Label className="text-slate-300">Who with?</Label>
                        <Input
                          value={form.sharedWith}
                          onChange={(e) => setForm((f) => ({ ...f, sharedWith: e.target.value }))}
                          className="mt-1 bg-black/20 border-white/10 text-white"
                          placeholder="Roommate name"
                        />
                      </div>
                      <div>
                        <Label className="text-slate-300">My share (₹)</Label>
                        <Input
                          type="number"
                          value={form.myShare}
                          onChange={(e) => setForm((f) => ({ ...f, myShare: e.target.value }))}
                          className="mt-1 bg-black/20 border-white/10 text-white"
                        />
                      </div>
                    </div>
                  )}
                </>
              )}

              {(step === 3 || editSub) && (
                <>
                  {!editSub && (
                    <>
                      <p className="text-slate-400 text-sm font-medium uppercase tracking-wider">Step 3 — Confirm</p>
                      <div className="glass-panel rounded-xl p-4 space-y-2 border border-violet-500/20">
                        <div className="flex justify-between text-sm">
                          <span className="text-slate-400">Name</span>
                          <span className="text-white font-medium">{form.name}</span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span className="text-slate-400">Amount</span>
                          <span className="text-white">{formatINR(parseFloat(form.amountInr || "0"))}/{form.billingCycle.slice(0, 2)}</span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span className="text-slate-400">Monthly equivalent</span>
                          <span className="text-violet-300 font-semibold">
                            {formatINR(monthlyAmount({ amountInr: parseFloat(form.amountInr || "0"), billingCycle: form.billingCycle }))}
                          </span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span className="text-slate-400">ROI Score</span>
                          <span className={getRoiScore({ usageFrequency: form.usageFrequency, amountInr: parseFloat(form.amountInr || "0"), billingCycle: form.billingCycle }).color}>
                            {getRoiScore({ usageFrequency: form.usageFrequency, amountInr: parseFloat(form.amountInr || "0"), billingCycle: form.billingCycle }).grade}
                          </span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span className="text-slate-400">Category</span>
                          <span className="text-white">{getCategoryEmoji(form.category)} {form.category}</span>
                        </div>
                        {form.isTrial && (
                          <div className="flex justify-between text-sm">
                            <span className="text-slate-400">Trial ends</span>
                            <span className="text-amber-300">{form.trialEndDate || "—"}</span>
                          </div>
                        )}
                      </div>
                    </>
                  )}
                  {editSub && (
                    <div>
                      <Label className="text-slate-300">Notes (optional)</Label>
                      <Input
                        value={form.notes}
                        onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                        className="mt-1 bg-black/20 border-white/10 text-white"
                        placeholder="Any notes..."
                      />
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="flex items-center justify-between p-6 border-t border-white/10">
              {!editSub ? (
                <>
                  <Button
                    variant="ghost"
                    onClick={() => step > 1 ? setStep((s) => s - 1) : setAddOpen(false)}
                    className="text-slate-400 hover:text-white"
                  >
                    {step > 1 ? "Back" : "Cancel"}
                  </Button>
                  {step < 3 ? (
                    <Button
                      onClick={() => setStep((s) => s + 1)}
                      disabled={step === 1 && (!form.name || !form.amountInr || !form.nextBillingDate)}
                      className="bg-violet-600 hover:bg-violet-700 text-white"
                    >
                      Next
                    </Button>
                  ) : (
                    <Button
                      onClick={handleSubmit}
                      disabled={submitting}
                      className="bg-violet-600 hover:bg-violet-700 text-white"
                    >
                      {submitting ? "Adding..." : "Add to Vault"}
                    </Button>
                  )}
                </>
              ) : (
                <>
                  <Button variant="ghost" onClick={() => setAddOpen(false)} className="text-slate-400">Cancel</Button>
                  <Button onClick={handleSubmit} disabled={submitting} className="bg-violet-600 hover:bg-violet-700">
                    {submitting ? "Saving..." : "Save Changes"}
                  </Button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* PURGE WIZARD MODAL */}
      {purgeOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="glass-panel rounded-2xl w-full max-w-md border border-white/10">
            {!purgeComplete ? (
              <>
                {currentPurgeSub && (
                  <>
                    <div className="p-6 border-b border-white/10">
                      <div className="flex items-center justify-between">
                        <h2 className="text-xl font-bold text-white flex items-center gap-2">
                          <Zap className="w-5 h-5 text-rose-400" /> Purge Wizard
                        </h2>
                        <span className="text-slate-400 text-sm">{purgeStep + 1} / {purgeQueue.length}</span>
                      </div>
                      <div className="mt-3 h-1.5 bg-white/10 rounded-full">
                        <div
                          className="h-full bg-rose-500 rounded-full transition-all"
                          style={{ width: `${((purgeStep + 1) / purgeQueue.length) * 100}%` }}
                        />
                      </div>
                    </div>
                    <div className="p-6 space-y-4">
                      <div className="text-center">
                        <div className="text-4xl mb-2">{getCategoryEmoji(currentPurgeSub.category)}</div>
                        <h3 className="text-2xl font-bold text-white">{currentPurgeSub.name}</h3>
                        <p className="text-violet-300 text-lg font-semibold mt-1">
                          {formatINR(monthlyAmount(currentPurgeSub))}/month
                        </p>
                      </div>
                      <div className="glass-panel rounded-xl p-4 space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span className="text-slate-400">Usage</span>
                          <span className="text-white capitalize">{currentPurgeSub.usageFrequency}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-400">ROI Score</span>
                          <span className={roiInfo?.color}>{roiInfo?.grade}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-400">Total spent so far</span>
                          <span className="text-rose-300">{formatINR(wastedSince(currentPurgeSub))}</span>
                        </div>
                      </div>
                      <div className="grid grid-cols-3 gap-3 pt-2">
                        <button
                          onClick={() => handlePurgeDecision("keep")}
                          className="flex flex-col items-center gap-1 py-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/20 transition-all text-emerald-300"
                        >
                          <CheckCircle2 className="w-6 h-6" />
                          <span className="text-xs font-semibold">KEEP IT</span>
                        </button>
                        <button
                          onClick={() => handlePurgeDecision("cancel")}
                          className="flex flex-col items-center gap-1 py-4 rounded-xl border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 transition-all text-rose-300"
                        >
                          <X className="w-6 h-6" />
                          <span className="text-xs font-semibold">CANCEL IT</span>
                        </button>
                        <button
                          onClick={() => handlePurgeDecision("remind")}
                          className="flex flex-col items-center gap-1 py-4 rounded-xl border border-amber-500/30 bg-amber-500/10 hover:bg-amber-500/20 transition-all text-amber-300"
                        >
                          <Clock className="w-6 h-6" />
                          <span className="text-xs font-semibold">REMIND 30D</span>
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </>
            ) : (
              <div className="p-8 text-center space-y-4">
                <div className="text-5xl mb-2">🎉</div>
                <h3 className="text-2xl font-bold text-white">Purge Complete!</h3>
                {purgeCancel.length > 0 ? (
                  <>
                    <p className="text-slate-300">
                      You cancelled <span className="text-rose-300 font-bold">{purgeCancel.length}</span> subscriptions.
                    </p>
                    <p className="text-emerald-400 text-xl font-bold">
                      {formatINR(purgeSaved)}/month freed up
                    </p>
                    <p className="text-slate-400 text-sm">
                      That's {formatINR(purgeSaved * 12)}/year — enough for {savingsComparison(purgeSaved)}!
                    </p>
                  </>
                ) : (
                  <p className="text-slate-400">You decided to keep everything. No changes made.</p>
                )}
                <Button onClick={() => setPurgeOpen(false)} className="bg-violet-600 hover:bg-violet-700 mt-4">
                  Done
                </Button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
