import { useState } from "react";
import { useListIncome, getListIncomeQueryKey, useCreateIncome, useDeleteIncome, useGetIncomeSummary, getGetIncomeSummaryQueryKey } from "@workspace/api-client-react";
import { formatINR, cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { Trash2, Plus, Wallet, TrendingUp, Briefcase, Calendar } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { format, parseISO } from "date-fns";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, ResponsiveContainer, Tooltip as RechartsTooltip, Cell, PieChart, Pie, Legend } from "recharts";

export default function Income() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  // Form state
  const [amount, setAmount] = useState("");
  const [source, setSource] = useState("");
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [note, setNote] = useState("");
  const [isFixed, setIsFixed] = useState(true);
  
  const { data: incomes, isLoading: isLoadingIncome } = useListIncome({}, {
    query: { queryKey: getListIncomeQueryKey({}) }
  });
  
  const { data: summary, isLoading: isLoadingSummary } = useGetIncomeSummary({
    query: { queryKey: getGetIncomeSummaryQueryKey() }
  });

  const createMutation = useCreateIncome({
    mutation: {
      onSuccess: () => {
        toast({ title: "Income added successfully" });
        queryClient.invalidateQueries({ queryKey: getListIncomeQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetIncomeSummaryQueryKey() });
        // Reset form
        setAmount("");
        setSource("");
        setNote("");
      }
    }
  });

  const deleteMutation = useDeleteIncome({
    mutation: {
      onSuccess: () => {
        toast({ title: "Income deleted" });
        queryClient.invalidateQueries({ queryKey: getListIncomeQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetIncomeSummaryQueryKey() });
      }
    }
  });

  const handleAddIncome = (e: React.FormEvent) => {
    e.preventDefault();
    if (!amount || !source || !date) {
      toast({ title: "Please fill all required fields", variant: "destructive" });
      return;
    }
    createMutation.mutate({
      data: {
        amount: Number(amount),
        source,
        date: new Date(date).toISOString(),
        note: note || undefined,
        isFixed
      }
    });
  };

  const pieData = summary ? [
    { name: "Fixed", value: summary.fixedIncome, color: "#8b5cf6" }, // Violet
    { name: "Variable", value: summary.variableIncome, color: "#10b981" } // Emerald
  ] : [];

  return (
    <div className="p-4 md:p-8 max-w-7xl mx-auto space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-white mb-2">Income Manager</h1>
          <p className="text-slate-400">Track your salary, freelance gigs, and other income.</p>
        </div>
      </div>

      {/* Top Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="glass-panel rounded-2xl p-6">
          <p className="text-slate-400 mb-1 flex items-center gap-2">
            <Wallet className="w-4 h-4" /> Total Income (6m)
          </p>
          {isLoadingSummary ? <Skeleton className="h-8 w-32 mt-2 bg-white/10" /> : (
            <div className="text-3xl font-bold text-white mt-2">{formatINR(summary?.totalIncome || 0)}</div>
          )}
        </div>
        <div className="glass-panel rounded-2xl p-6">
          <p className="text-slate-400 mb-1 flex items-center gap-2">
            <Briefcase className="w-4 h-4 text-violet-400" /> Fixed Income
          </p>
          {isLoadingSummary ? <Skeleton className="h-8 w-32 mt-2 bg-white/10" /> : (
            <div className="text-3xl font-bold text-white mt-2">{formatINR(summary?.fixedIncome || 0)}</div>
          )}
        </div>
        <div className="glass-panel rounded-2xl p-6">
          <p className="text-slate-400 mb-1 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-emerald-400" /> Variable Income
          </p>
          {isLoadingSummary ? <Skeleton className="h-8 w-32 mt-2 bg-white/10" /> : (
            <div className="text-3xl font-bold text-emerald-400 mt-2">{formatINR(summary?.variableIncome || 0)}</div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column: Form */}
        <div className="lg:col-span-4 space-y-6">
          <div className="glass-panel rounded-2xl p-6">
            <h2 className="text-xl font-semibold text-white flex items-center gap-2 mb-6">
              <Plus className="w-5 h-5 text-emerald-400" />
              Add Income
            </h2>
            
            <form onSubmit={handleAddIncome} className="space-y-4">
              <div>
                <Label className="text-slate-300">Amount (₹)*</Label>
                <Input 
                  type="number" 
                  value={amount} 
                  onChange={(e) => setAmount(e.target.value)}
                  className="mt-2 bg-white/5 border-white/10 text-white h-12 text-lg font-medium focus-visible:ring-emerald-500"
                  placeholder="0.00"
                  required
                  min="1"
                />
              </div>
              
              <div>
                <Label className="text-slate-300">Source*</Label>
                <Input 
                  type="text" 
                  value={source} 
                  onChange={(e) => setSource(e.target.value)}
                  className="mt-2 bg-white/5 border-white/10 text-white h-11 focus-visible:ring-emerald-500"
                  placeholder="e.g. Salary, Upwork, Dividend"
                  required
                />
              </div>
              
              <div>
                <Label className="text-slate-300">Date*</Label>
                <Input 
                  type="date" 
                  value={date} 
                  onChange={(e) => setDate(e.target.value)}
                  className="mt-2 bg-white/5 border-white/10 text-white h-11 focus-visible:ring-emerald-500"
                  required
                />
              </div>
              
              <div>
                <Label className="text-slate-300">Note (Optional)</Label>
                <Input 
                  type="text" 
                  value={note} 
                  onChange={(e) => setNote(e.target.value)}
                  className="mt-2 bg-white/5 border-white/10 text-white h-11 focus-visible:ring-emerald-500"
                />
              </div>

              <div className="flex items-center justify-between py-2 border-t border-white/5 mt-4">
                <div className="space-y-0.5">
                  <Label className="text-slate-300">Fixed Income</Label>
                  <p className="text-xs text-slate-500">Regular predictable income like salary</p>
                </div>
                <Switch 
                  checked={isFixed} 
                  onCheckedChange={setIsFixed} 
                  className="data-[state=checked]:bg-violet-500"
                />
              </div>
              
              <Button 
                type="submit" 
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white h-12 rounded-xl mt-4"
                disabled={createMutation.isPending}
              >
                {createMutation.isPending ? "Adding..." : "Add Income"}
              </Button>
            </form>
          </div>

          {/* Type Chart */}
          <div className="glass-panel rounded-2xl p-6 h-64 flex flex-col">
            <h3 className="text-sm font-medium text-slate-400 mb-4">Fixed vs Variable</h3>
            {isLoadingSummary ? (
              <div className="flex-1 flex items-center justify-center"><Skeleton className="h-32 w-32 rounded-full bg-white/10" /></div>
            ) : pieData.some(d => d.value > 0) ? (
              <div className="flex-1">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieData}
                      cx="50%"
                      cy="50%"
                      innerRadius={50}
                      outerRadius={70}
                      paddingAngle={5}
                      dataKey="value"
                    >
                      {pieData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <RechartsTooltip 
                      formatter={(value: number) => formatINR(value)}
                      contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '8px' }}
                    />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            ) : (
               <div className="flex-1 flex items-center justify-center text-slate-500 text-sm">No data</div>
            )}
          </div>
        </div>

        {/* Right Column: Trend & List */}
        <div className="lg:col-span-8 space-y-6">
          {/* Bar Chart */}
          <div className="glass-panel rounded-2xl p-6">
            <h2 className="text-xl font-semibold text-white mb-6">Income Trend (6 Months)</h2>
            <div className="h-72 w-full">
              {isLoadingSummary ? (
                 <Skeleton className="h-full w-full bg-white/5 rounded-xl" />
              ) : summary?.monthlyBreakdown && summary.monthlyBreakdown.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={summary.monthlyBreakdown}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#334155" vertical={false} />
                    <XAxis 
                      dataKey="month" 
                      stroke="#94a3b8" 
                      tick={{fill: '#94a3b8', fontSize: 12}}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis 
                      stroke="#94a3b8" 
                      tick={{fill: '#94a3b8', fontSize: 12}}
                      tickFormatter={(value) => `₹${value/1000}k`}
                      tickLine={false}
                      axisLine={false}
                    />
                    <RechartsTooltip
                      formatter={(value: number) => formatINR(value)}
                      contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '8px' }}
                      cursor={{fill: 'rgba(255,255,255,0.05)'}}
                    />
                    <Legend />
                    <Bar dataKey="fixed" name="Fixed" stackId="a" fill="#8b5cf6" radius={[0, 0, 4, 4]} />
                    <Bar dataKey="variable" name="Variable" stackId="a" fill="#10b981" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                 <div className="h-full flex items-center justify-center text-slate-500 text-sm">No data available</div>
              )}
            </div>
          </div>

          {/* History */}
          <div className="glass-panel rounded-2xl p-6">
            <h2 className="text-xl font-semibold text-white flex items-center gap-2 mb-6">
              <Calendar className="w-5 h-5 text-violet-400" />
              Recent Income
            </h2>
            
            <div className="space-y-3">
              {isLoadingIncome ? (
                Array(4).fill(0).map((_, i) => <Skeleton key={i} className="h-16 w-full bg-white/5 rounded-xl" />)
              ) : incomes && incomes.length > 0 ? (
                incomes.map((income) => (
                  <div key={income.id} className="flex items-center justify-between p-4 rounded-xl bg-white/5 border border-white/5 hover:border-white/10 transition-colors group">
                    <div className="flex items-center gap-4">
                      <div className={cn(
                        "w-10 h-10 rounded-full flex items-center justify-center text-white",
                        income.isFixed ? "bg-violet-500/20 text-violet-400" : "bg-emerald-500/20 text-emerald-400"
                      )}>
                        {income.isFixed ? <Briefcase className="w-4 h-4" /> : <TrendingUp className="w-4 h-4" />}
                      </div>
                      <div>
                        <p className="font-medium text-slate-200">{income.source}</p>
                        <p className="text-xs text-slate-500">
                          {format(parseISO(income.date), "MMM d, yyyy")} {income.note ? `• ${income.note}` : ''}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-4">
                      <span className="font-semibold text-emerald-400">+{formatINR(income.amount)}</span>
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        className="h-8 w-8 text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 opacity-0 group-hover:opacity-100 transition-opacity"
                        onClick={() => {
                          if(confirm("Delete this income entry?")) {
                            deleteMutation.mutate({ id: income.id });
                          }
                        }}
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center py-8 text-slate-500">No income records found.</div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}