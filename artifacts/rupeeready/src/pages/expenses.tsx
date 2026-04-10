import { useState, useMemo } from "react";
import {
  useListExpenses, getListExpensesQueryKey,
  useCreateExpense, useDeleteExpense,
  useGetExpenseSummary, getGetExpenseSummaryQueryKey,
  useParseSms,
} from "@workspace/api-client-react";
import { formatINR, cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import {
  Trash2, Plus, Receipt, Search, Filter, AlertCircle,
  ShoppingBag, Coffee, Home, Car, Zap, HeartPulse,
  GraduationCap, Gift, MoreHorizontal, MessageSquare,
  Download, ChevronDown, ChevronUp, Sparkles, X, CheckCircle2,
  Flame, ArrowDownUp,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { format, parseISO, startOfWeek, isAfter, isBefore, endOfWeek } from "date-fns";
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip as RechartsTooltip, Legend } from "recharts";

const CATEGORIES = [
  { value: "Food", label: "Food & Dining", icon: Coffee, color: "#818cf8" },
  { value: "Rent", label: "Rent & Housing", icon: Home, color: "#a78bfa" },
  { value: "Travel", label: "Transportation", icon: Car, color: "#34d399" },
  { value: "Shopping", label: "Shopping", icon: ShoppingBag, color: "#fbbf24" },
  { value: "Entertainment", label: "Entertainment", icon: Gift, color: "#f472b6" },
  { value: "Subscriptions", label: "Subscriptions", icon: Zap, color: "#60a5fa" },
  { value: "Utilities", label: "Utilities", icon: Zap, color: "#9ca3af" },
  { value: "Education", label: "Education", icon: GraduationCap, color: "#fb923c" },
  { value: "Healthcare", label: "Healthcare", icon: HeartPulse, color: "#f87171" },
  { value: "Other", label: "Other", icon: MoreHorizontal, color: "#94a3b8" },
];

function getCategoryColor(catName: string) {
  return CATEGORIES.find(c => c.value === catName)?.color || "#94a3b8";
}

function getCategoryIcon(catName: string) {
  const CatIcon = CATEGORIES.find(c => c.value === catName)?.icon || MoreHorizontal;
  return <CatIcon className="w-4 h-4" />;
}

function exportToCSV(expenses: any[], filename: string) {
  const headers = ["Date", "Category", "Amount (₹)", "Payment Method", "Note"];
  const rows = expenses.map(e => [
    e.date.split("T")[0],
    e.category,
    e.amount,
    e.paymentMethod || "",
    (e.note || "").replace(/,/g, ";"),
  ]);
  const csvContent = [headers, ...rows].map(r => r.join(",")).join("\n");
  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function Expenses() {
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Basic form state
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("");
  const [date, setDate] = useState(new Date().toISOString().split("T")[0]);
  const [note, setNote] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("UPI");

  // Filters
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [minAmount, setMinAmount] = useState("");
  const [maxAmount, setMaxAmount] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);

  // SMS Parser state
  const [showSmsParser, setShowSmsParser] = useState(false);
  const [smsText, setSmsText] = useState("");
  const [parsedData, setParsedData] = useState<any>(null);

  const currentMonth = new Date().toISOString().slice(0, 7);

  const filterParams = {
    search: search || undefined,
    category: categoryFilter !== "all" ? categoryFilter : undefined,
    month: (!dateFrom && !dateTo) ? currentMonth : undefined,
    minAmount: minAmount ? Number(minAmount) : undefined,
    maxAmount: maxAmount ? Number(maxAmount) : undefined,
    dateFrom: dateFrom || undefined,
    dateTo: dateTo || undefined,
  };

  const { data: expenses, isLoading: isLoadingExpenses } = useListExpenses(filterParams, {
    query: { queryKey: getListExpensesQueryKey(filterParams) }
  });

  const { data: summary, isLoading: isLoadingSummary } = useGetExpenseSummary({ month: currentMonth }, {
    query: { queryKey: getGetExpenseSummaryQueryKey({ month: currentMonth }) }
  });

  // Biggest splurge THIS WEEK from loaded expenses
  const weekSplurge = useMemo(() => {
    if (!expenses || expenses.length === 0) return null;
    const weekStart = startOfWeek(new Date(), { weekStartsOn: 1 });
    const weekEnd = endOfWeek(new Date(), { weekStartsOn: 1 });
    const weekExpenses = expenses.filter(e => {
      const d = parseISO(e.date.split("T")[0]);
      return !isBefore(d, weekStart) && !isAfter(d, weekEnd);
    });
    if (weekExpenses.length === 0) return null;
    return weekExpenses.reduce((max, e) => e.amount > max.amount ? e : max, weekExpenses[0]);
  }, [expenses]);

  const createMutation = useCreateExpense({
    mutation: {
      onSuccess: () => {
        toast({ title: "Expense added successfully" });
        queryClient.invalidateQueries({ queryKey: getListExpensesQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetExpenseSummaryQueryKey() });
        setAmount(""); setCategory(""); setNote("");
      }
    }
  });

  const deleteMutation = useDeleteExpense({
    mutation: {
      onSuccess: () => {
        toast({ title: "Expense deleted" });
        queryClient.invalidateQueries({ queryKey: getListExpensesQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetExpenseSummaryQueryKey() });
      }
    }
  });

  const parseSmsMutation = useParseSms({
    mutation: {
      onSuccess: (data) => {
        if (data.error) {
          toast({ title: data.error, variant: "destructive" });
          return;
        }
        setParsedData(data);
      },
      onError: () => {
        toast({ title: "Could not reach AI. Check your API key or try again later.", variant: "destructive" });
      }
    }
  });

  const handleAddExpense = (e: React.FormEvent) => {
    e.preventDefault();
    if (!amount || !category || !date || !paymentMethod) {
      toast({ title: "Please fill all required fields", variant: "destructive" });
      return;
    }
    createMutation.mutate({
      data: { amount: Number(amount), category, date: new Date(date).toISOString(), note: note || undefined, paymentMethod }
    });
  };

  const applyParsedData = () => {
    if (!parsedData) return;
    if (parsedData.amount) setAmount(String(parsedData.amount));
    if (parsedData.category) setCategory(parsedData.category);
    if (parsedData.date) setDate(parsedData.date);
    if (parsedData.note) setNote(parsedData.note);
    if (parsedData.paymentMethod) setPaymentMethod(parsedData.paymentMethod);
    setShowSmsParser(false);
    setParsedData(null);
    setSmsText("");
    toast({ title: "Form filled from SMS! Review and save." });
  };

  const hasActiveFilters = search || categoryFilter !== "all" || minAmount || maxAmount || dateFrom || dateTo;

  const clearFilters = () => {
    setSearch(""); setCategoryFilter("all");
    setMinAmount(""); setMaxAmount("");
    setDateFrom(""); setDateTo("");
  };

  // Group by date
  const groupedExpenses = expenses?.reduce((acc, expense) => {
    const dateKey = expense.date.split("T")[0];
    if (!acc[dateKey]) acc[dateKey] = [];
    acc[dateKey].push(expense);
    return acc;
  }, {} as Record<string, typeof expenses>) || {};
  const sortedDates = Object.keys(groupedExpenses).sort((a, b) => b.localeCompare(a));

  const csvFilename = dateFrom && dateTo
    ? `expenses_${dateFrom}_to_${dateTo}.csv`
    : `expenses_${currentMonth}.csv`;

  return (
    <div className="p-4 md:p-8 max-w-7xl mx-auto space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-white mb-2">Expenses</h1>
          <p className="text-slate-400">Track and analyze where your money goes.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column: Form, SMS Parser, Splurge Alert */}
        <div className="lg:col-span-4 space-y-6">

          {/* UPI SMS Parser */}
          <div className="glass-panel rounded-2xl overflow-hidden">
            <button
              onClick={() => { setShowSmsParser(!showSmsParser); setParsedData(null); setSmsText(""); }}
              className="w-full p-4 flex items-center justify-between hover:bg-white/5 transition-colors"
            >
              <span className="flex items-center gap-2 text-violet-300 font-medium">
                <MessageSquare className="w-5 h-5" />
                UPI SMS Parser
                <span className="text-xs bg-violet-500/20 text-violet-300 px-2 py-0.5 rounded-full border border-violet-500/20">AI</span>
              </span>
              {showSmsParser ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
            </button>

            {showSmsParser && (
              <div className="p-4 pt-0 space-y-4 border-t border-white/5">
                <p className="text-xs text-slate-400">Paste any bank/UPI transaction SMS — AI will extract the details automatically.</p>

                {!parsedData ? (
                  <>
                    <Textarea
                      value={smsText}
                      onChange={(e) => setSmsText(e.target.value)}
                      placeholder="e.g. Rs.1840.00 debited from a/c XXXX1234 to Swiggy on 04-04-25. UPI Ref: 123456789."
                      className="bg-white/5 border-white/10 text-white text-sm min-h-[90px] resize-none placeholder:text-slate-600"
                    />
                    <Button
                      onClick={() => parseSmsMutation.mutate({ data: { sms: smsText } })}
                      disabled={!smsText.trim() || parseSmsMutation.isPending}
                      className="w-full bg-violet-600 hover:bg-violet-700 text-white h-10 rounded-xl"
                    >
                      {parseSmsMutation.isPending ? (
                        <span className="flex items-center gap-2"><Sparkles className="w-4 h-4 animate-spin" /> Parsing...</span>
                      ) : (
                        <span className="flex items-center gap-2"><Sparkles className="w-4 h-4" /> Parse with AI</span>
                      )}
                    </Button>
                  </>
                ) : (
                  <div className="space-y-3">
                    <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-3 space-y-2">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-emerald-300 text-xs font-semibold flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Parsed
                        </span>
                        <span className={cn("text-xs px-2 py-0.5 rounded-full border", parsedData.confidence === "high" ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/20" : parsedData.confidence === "medium" ? "bg-yellow-500/20 text-yellow-300 border-yellow-500/20" : "bg-red-500/20 text-red-300 border-red-500/20")}>
                          {parsedData.confidence} confidence
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
                        <span className="text-slate-400">Merchant</span>
                        <span className="text-white font-medium">{parsedData.merchant || "—"}</span>
                        <span className="text-slate-400">Amount</span>
                        <span className="text-emerald-400 font-bold">{parsedData.amount ? formatINR(parsedData.amount) : "—"}</span>
                        <span className="text-slate-400">Date</span>
                        <span className="text-white">{parsedData.date || "—"}</span>
                        <span className="text-slate-400">Category</span>
                        <span className="text-white">{parsedData.category || "—"}</span>
                        <span className="text-slate-400">Method</span>
                        <span className="text-white">{parsedData.paymentMethod || "—"}</span>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button onClick={applyParsedData} className="flex-1 bg-violet-600 hover:bg-violet-700 text-white h-9 rounded-xl text-sm">
                        Use This
                      </Button>
                      <Button onClick={() => setParsedData(null)} variant="ghost" className="h-9 px-3 text-slate-400 hover:text-white rounded-xl">
                        <X className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Quick Add Form */}
          <div className="glass-panel rounded-2xl p-6">
            <h2 className="text-xl font-semibold text-white flex items-center gap-2 mb-6">
              <Plus className="w-5 h-5 text-violet-400" />
              Quick Add
            </h2>

            <form onSubmit={handleAddExpense} className="space-y-4">
              <div>
                <Label className="text-slate-300">Amount (₹)*</Label>
                <Input
                  type="number"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="mt-2 bg-white/5 border-white/10 text-white h-12 text-lg font-medium"
                  placeholder="0.00"
                  required min="1"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="text-slate-300">Category*</Label>
                  <Select value={category} onValueChange={setCategory} required>
                    <SelectTrigger className="mt-2 bg-white/5 border-white/10 text-white h-11">
                      <SelectValue placeholder="Select..." />
                    </SelectTrigger>
                    <SelectContent className="bg-slate-900 border-white/10 text-white">
                      {CATEGORIES.map(c => (
                        <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-slate-300">Method*</Label>
                  <Select value={paymentMethod} onValueChange={setPaymentMethod} required>
                    <SelectTrigger className="mt-2 bg-white/5 border-white/10 text-white h-11">
                      <SelectValue placeholder="Method" />
                    </SelectTrigger>
                    <SelectContent className="bg-slate-900 border-white/10 text-white">
                      <SelectItem value="UPI">UPI</SelectItem>
                      <SelectItem value="Credit Card">Credit Card</SelectItem>
                      <SelectItem value="Debit Card">Debit Card</SelectItem>
                      <SelectItem value="Cash">Cash</SelectItem>
                      <SelectItem value="Net Banking">Net Banking</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div>
                <Label className="text-slate-300">Date*</Label>
                <Input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="mt-2 bg-white/5 border-white/10 text-white h-11"
                  required
                />
              </div>

              <div>
                <Label className="text-slate-300">Note / Merchant</Label>
                <Input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  className="mt-2 bg-white/5 border-white/10 text-white h-11"
                  placeholder="e.g. Swiggy, BigBazaar..."
                />
              </div>

              <Button
                type="submit"
                className="w-full bg-violet-600 hover:bg-violet-700 text-white h-12 rounded-xl mt-2"
                disabled={createMutation.isPending}
              >
                {createMutation.isPending ? "Adding..." : "Add Expense"}
              </Button>
            </form>
          </div>

          {/* Biggest Splurge This Week */}
          {weekSplurge && (
            <div className="glass-panel rounded-2xl p-5 bg-gradient-to-br from-rose-500/10 to-orange-500/10 border border-rose-500/25">
              <div className="flex items-center gap-2 mb-3">
                <Flame className="w-5 h-5 text-orange-400" />
                <span className="text-orange-300 font-semibold text-sm">Biggest Splurge This Week</span>
              </div>
              <div className="flex items-end justify-between">
                <div>
                  <div className="text-2xl font-bold text-white mb-0.5">{formatINR(weekSplurge.amount)}</div>
                  <p className="text-slate-300 text-sm">
                    {weekSplurge.note || weekSplurge.category}
                    <span className="text-slate-500 ml-1">· {weekSplurge.category}</span>
                  </p>
                  <p className="text-slate-500 text-xs mt-1">
                    {format(parseISO(weekSplurge.date.split("T")[0]), "EEE, MMM d")}
                  </p>
                </div>
                <div
                  className="w-12 h-12 rounded-full flex items-center justify-center"
                  style={{ backgroundColor: `${getCategoryColor(weekSplurge.category)}25`, color: getCategoryColor(weekSplurge.category) }}
                >
                  {getCategoryIcon(weekSplurge.category)}
                </div>
              </div>
            </div>
          )}

          {/* Monthly biggest splurge (if no weekly data) */}
          {!weekSplurge && !isLoadingSummary && summary?.biggestSplurge && (
            <div className="glass-panel rounded-2xl p-5 bg-gradient-to-br from-rose-500/10 to-orange-500/10 border border-rose-500/20">
              <h3 className="text-rose-400 font-medium mb-2 flex items-center gap-2">
                <AlertCircle className="w-5 h-5" />
                Biggest Splurge This Month
              </h3>
              <div className="text-2xl font-bold text-white mb-1">{formatINR(summary.biggestSplurge.amount)}</div>
              <p className="text-sm text-slate-300">
                {summary.biggestSplurge.note || summary.biggestSplurge.category}
                {" "}<span className="text-slate-500">· {summary.biggestSplurge.category}</span>
              </p>
            </div>
          )}
        </div>

        {/* Right Column: Chart & Transactions */}
        <div className="lg:col-span-8 space-y-6">
          {/* Summary Stats & Chart */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="md:col-span-1 glass-panel rounded-2xl p-6 flex flex-col justify-center">
              <p className="text-slate-400 mb-2">Total This Month</p>
              {isLoadingSummary ? (
                <Skeleton className="h-10 w-32 bg-white/10" />
              ) : (
                <>
                  <div className="text-3xl font-bold text-white mb-2">{formatINR(summary?.totalExpenses || 0)}</div>
                  {summary?.topCategory && (
                    <p className="text-xs text-slate-400">
                      Top: <span style={{ color: getCategoryColor(summary.topCategory) }}>{summary.topCategory}</span>
                    </p>
                  )}
                </>
              )}
            </div>

            <div className="md:col-span-2 glass-panel rounded-2xl p-4 h-64 flex items-center justify-center">
              {isLoadingSummary ? (
                <Skeleton className="h-48 w-48 rounded-full bg-white/10" />
              ) : summary?.byCategory && summary.byCategory.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={summary.byCategory} cx="50%" cy="50%" innerRadius={55} outerRadius={80} paddingAngle={4} dataKey="total" nameKey="category">
                      {summary.byCategory.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={getCategoryColor(entry.category)} />
                      ))}
                    </Pie>
                    <RechartsTooltip
                      formatter={(value: number) => formatINR(value)}
                      contentStyle={{ backgroundColor: "#0f172a", borderColor: "#334155", borderRadius: "8px" }}
                      itemStyle={{ color: "#f8fafc" }}
                    />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              ) : (
                <p className="text-slate-500">No data for chart</p>
              )}
            </div>
          </div>

          {/* Transactions List */}
          <div className="glass-panel rounded-2xl p-6">
            <div className="flex flex-col gap-4 mb-6">
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
                <h2 className="text-xl font-semibold text-white flex items-center gap-2">
                  <Receipt className="w-5 h-5 text-violet-400" />
                  Transactions
                  {expenses && (
                    <span className="text-sm text-slate-500 font-normal">({expenses.length})</span>
                  )}
                </h2>

                <div className="flex items-center gap-2">
                  {hasActiveFilters && (
                    <Button onClick={clearFilters} variant="ghost" size="sm" className="text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 h-9 px-3 rounded-xl text-xs">
                      <X className="w-3 h-3 mr-1" /> Clear Filters
                    </Button>
                  )}
                  {expenses && expenses.length > 0 && (
                    <Button
                      onClick={() => exportToCSV(expenses, csvFilename)}
                      variant="ghost"
                      size="sm"
                      className="text-emerald-400 hover:text-emerald-300 hover:bg-emerald-500/10 h-9 px-3 rounded-xl text-xs"
                    >
                      <Download className="w-3.5 h-3.5 mr-1.5" />
                      Export CSV
                    </Button>
                  )}
                </div>
              </div>

              {/* Search & Category Row */}
              <div className="flex items-center gap-3">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search by merchant/note..."
                    className="pl-9 bg-white/5 border-white/10 text-white h-10 w-full"
                  />
                </div>
                <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                  <SelectTrigger className="w-[140px] bg-white/5 border-white/10 text-white h-10 shrink-0">
                    <Filter className="w-4 h-4 mr-2 text-slate-400" />
                    <SelectValue placeholder="Category" />
                  </SelectTrigger>
                  <SelectContent className="bg-slate-900 border-white/10 text-white">
                    <SelectItem value="all">All Categories</SelectItem>
                    {CATEGORIES.map(c => (
                      <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button
                  onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
                  variant="ghost"
                  size="sm"
                  className={cn("h-10 px-3 rounded-xl shrink-0 transition-colors", showAdvancedFilters ? "bg-violet-500/20 text-violet-300" : "text-slate-400 hover:text-white hover:bg-white/5")}
                >
                  <ArrowDownUp className="w-4 h-4 mr-1" />
                  More
                </Button>
              </div>

              {/* Advanced Filters */}
              {showAdvancedFilters && (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 p-4 bg-white/3 rounded-xl border border-white/5 animate-in fade-in slide-in-from-top-2">
                  <div>
                    <Label className="text-slate-400 text-xs">Min Amount (₹)</Label>
                    <Input
                      type="number"
                      value={minAmount}
                      onChange={(e) => setMinAmount(e.target.value)}
                      placeholder="0"
                      className="mt-1.5 bg-white/5 border-white/10 text-white h-9 text-sm"
                    />
                  </div>
                  <div>
                    <Label className="text-slate-400 text-xs">Max Amount (₹)</Label>
                    <Input
                      type="number"
                      value={maxAmount}
                      onChange={(e) => setMaxAmount(e.target.value)}
                      placeholder="∞"
                      className="mt-1.5 bg-white/5 border-white/10 text-white h-9 text-sm"
                    />
                  </div>
                  <div>
                    <Label className="text-slate-400 text-xs">From Date</Label>
                    <Input
                      type="date"
                      value={dateFrom}
                      onChange={(e) => setDateFrom(e.target.value)}
                      className="mt-1.5 bg-white/5 border-white/10 text-white h-9 text-sm"
                    />
                  </div>
                  <div>
                    <Label className="text-slate-400 text-xs">To Date</Label>
                    <Input
                      type="date"
                      value={dateTo}
                      onChange={(e) => setDateTo(e.target.value)}
                      className="mt-1.5 bg-white/5 border-white/10 text-white h-9 text-sm"
                    />
                  </div>
                  <p className="col-span-2 md:col-span-4 text-xs text-slate-500">
                    Note: Date range overrides the default current-month filter.
                  </p>
                </div>
              )}
            </div>

            {/* Transaction List */}
            <div className="space-y-6">
              {isLoadingExpenses ? (
                <div className="space-y-4">
                  {[1,2,3].map(i => <Skeleton key={i} className="h-16 w-full bg-white/5 rounded-xl" />)}
                </div>
              ) : sortedDates.length > 0 ? (
                sortedDates.map((dateKey) => (
                  <div key={dateKey} className="space-y-2">
                    <div className="flex items-center justify-between border-b border-white/5 pb-2">
                      <h3 className="text-sm font-medium text-slate-400">
                        {format(parseISO(dateKey), "EEE, MMM d yyyy")}
                      </h3>
                      <span className="text-xs text-slate-500">
                        {formatINR(groupedExpenses[dateKey].reduce((s: number, e: any) => s + e.amount, 0))}
                      </span>
                    </div>
                    <div className="space-y-1">
                      {groupedExpenses[dateKey].map((expense: any) => (
                        <div
                          key={expense.id}
                          className="flex items-center justify-between p-3 rounded-xl hover:bg-white/5 transition-colors group border border-transparent hover:border-white/5"
                        >
                          <div className="flex items-center gap-3">
                            <div
                              className="w-10 h-10 rounded-full flex items-center justify-center shrink-0"
                              style={{ backgroundColor: `${getCategoryColor(expense.category)}25`, color: getCategoryColor(expense.category) }}
                            >
                              {getCategoryIcon(expense.category)}
                            </div>
                            <div>
                              <p className="font-medium text-slate-200 text-sm">
                                {expense.note || expense.category}
                              </p>
                              <p className="text-xs text-slate-500">
                                {expense.category} · {expense.paymentMethod}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="font-semibold text-white">{formatINR(expense.amount)}</span>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 opacity-0 group-hover:opacity-100 transition-opacity"
                              onClick={() => {
                                if (confirm("Delete this expense?")) {
                                  deleteMutation.mutate({ id: expense.id });
                                }
                              }}
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center py-12 text-slate-500">
                  {hasActiveFilters ? "No expenses match your filters." : "No expenses yet. Add your first one!"}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
