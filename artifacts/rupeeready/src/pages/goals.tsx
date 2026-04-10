import { useState, useEffect } from "react";
import { useListGoals, getListGoalsQueryKey, useCreateGoal, useUpdateGoal, useDeleteGoal } from "@workspace/api-client-react";
import { formatINR, cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { useQueryClient } from "@tanstack/react-query";
import { Target, Plus, Smartphone, Plane, GraduationCap, Car, Heart, Landmark, PlusCircle, Trash2 } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { format, differenceInMonths, parseISO } from "date-fns";
import { useConfetti, ConfettiCanvas } from "@/components/Confetti";

const CATEGORIES = [
  { value: "Emergency Fund", icon: Landmark },
  { value: "Gadget", icon: Smartphone },
  { value: "Trip", icon: Plane },
  { value: "MBA/Higher Education", icon: GraduationCap },
  { value: "Vehicle", icon: Car },
  { value: "Wedding", icon: Heart },
  { value: "Other", icon: Target },
];

const CONFETTI_KEY = "rr_confetti_goals";

export default function Goals() {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { fire, fireRef } = useConfetti();
  
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isUpdateOpen, setIsUpdateOpen] = useState(false);
  const [selectedGoal, setSelectedGoal] = useState<any>(null);
  const [celebratingGoal, setCelebratingGoal] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [targetAmount, setTargetAmount] = useState("");
  const [deadline, setDeadline] = useState("");
  const [category, setCategory] = useState("");
  const [addAmount, setAddAmount] = useState("");

  const { data: goals, isLoading } = useListGoals({
    query: { queryKey: getListGoalsQueryKey() }
  });

  // Fire confetti for already-completed goals once per session
  useEffect(() => {
    if (!goals) return;
    const firedSet: string[] = JSON.parse(sessionStorage.getItem(CONFETTI_KEY) || "[]");
    const completedGoals = goals.filter(g => g.isCompleted);
    const newlyCompleted = completedGoals.filter(g => !firedSet.includes(String(g.id)));
    if (newlyCompleted.length > 0) {
      const updated = [...firedSet, ...newlyCompleted.map(g => String(g.id))];
      sessionStorage.setItem(CONFETTI_KEY, JSON.stringify(updated));
      setTimeout(() => fire(), 400);
    }
  }, [goals]);

  const createMutation = useCreateGoal({
    mutation: {
      onSuccess: () => {
        toast({ title: "Goal created!" });
        queryClient.invalidateQueries({ queryKey: getListGoalsQueryKey() });
        setIsAddOpen(false);
        setName(""); setTargetAmount(""); setDeadline(""); setCategory("");
      }
    }
  });

  const updateMutation = useUpdateGoal({
    mutation: {
      onSuccess: (data) => {
        const isNowComplete = data?.isCompleted;
        if (isNowComplete) {
          setCelebratingGoal(data?.name || "Goal");
          fire();
          // Mark as fired
          const firedSet: string[] = JSON.parse(sessionStorage.getItem(CONFETTI_KEY) || "[]");
          if (!firedSet.includes(String(data?.id))) {
            sessionStorage.setItem(CONFETTI_KEY, JSON.stringify([...firedSet, String(data?.id)]));
          }
          setTimeout(() => setCelebratingGoal(null), 5000);
        }
        toast({ title: isNowComplete ? "🎉 Goal completed!" : "Progress updated!" });
        queryClient.invalidateQueries({ queryKey: getListGoalsQueryKey() });
        setIsUpdateOpen(false);
        setAddAmount("");
        setSelectedGoal(null);
      }
    }
  });

  const deleteMutation = useDeleteGoal({
    mutation: {
      onSuccess: () => {
        toast({ title: "Goal deleted" });
        queryClient.invalidateQueries({ queryKey: getListGoalsQueryKey() });
      }
    }
  });

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    createMutation.mutate({ data: { name, targetAmount: Number(targetAmount), deadline: new Date(deadline).toISOString(), category, savedAmount: 0 } });
  };

  const handleAddProgress = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedGoal || !addAmount) return;
    const newTotal = selectedGoal.savedAmount + Number(addAmount);
    updateMutation.mutate({ id: selectedGoal.id, data: { savedAmount: newTotal, isCompleted: newTotal >= selectedGoal.targetAmount } });
  };

  const getCategoryIcon = (catName: string) => {
    const found = CATEGORIES.find(c => c.value === catName);
    const Icon = found ? found.icon : Target;
    return <Icon className="w-5 h-5" />;
  };

  return (
    <div className="p-4 md:p-8 max-w-7xl mx-auto space-y-8">
      <ConfettiCanvas fireRef={fireRef} />

      {/* Goal achieved banner */}
      {celebratingGoal && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 animate-in fade-in slide-in-from-top-4 duration-500">
          <div className="bg-gradient-to-r from-emerald-600 to-violet-600 text-white px-8 py-4 rounded-2xl shadow-2xl font-bold text-center text-lg flex items-center gap-3">
            🎉 {celebratingGoal} — Goal Reached!
          </div>
        </div>
      )}

      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-white mb-2">Savings Goals</h1>
          <p className="text-slate-400">Track progress towards your big purchases.</p>
        </div>

        <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
          <DialogTrigger asChild>
            <Button className="bg-violet-600 hover:bg-violet-700 text-white rounded-xl">
              <Plus className="w-4 h-4 mr-2" /> Create Goal
            </Button>
          </DialogTrigger>
          <DialogContent className="glass-panel border-white/10 text-white sm:max-w-[425px]">
            <DialogHeader><DialogTitle>New Savings Goal</DialogTitle></DialogHeader>
            <form onSubmit={handleCreate} className="space-y-4 pt-4">
              <div>
                <Label>Goal Name</Label>
                <Input value={name} onChange={e => setName(e.target.value)} required className="bg-black/20 border-white/10 mt-1" placeholder="e.g. MacBook Pro" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Target Amount (₹)</Label>
                  <Input type="number" value={targetAmount} onChange={e => setTargetAmount(e.target.value)} required min="1" className="bg-black/20 border-white/10 mt-1" />
                </div>
                <div>
                  <Label>Category</Label>
                  <Select value={category} onValueChange={setCategory} required>
                    <SelectTrigger className="bg-black/20 border-white/10 mt-1"><SelectValue placeholder="Select..." /></SelectTrigger>
                    <SelectContent className="bg-slate-900 border-white/10 text-white">
                      {CATEGORIES.map(c => <SelectItem key={c.value} value={c.value}>{c.value}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div>
                <Label>Target Date</Label>
                <Input type="date" value={deadline} onChange={e => setDeadline(e.target.value)} required className="bg-black/20 border-white/10 mt-1" />
              </div>
              <Button type="submit" className="w-full bg-violet-600 hover:bg-violet-700 mt-2" disabled={createMutation.isPending}>Save Goal</Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Goals Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {isLoading ? (
          Array(3).fill(0).map((_, i) => <Skeleton key={i} className="h-64 w-full glass rounded-2xl" />)
        ) : goals && goals.length > 0 ? (
          goals.map((goal) => {
            const percent = Math.min((goal.savedAmount / goal.targetAmount) * 100, 100);
            const monthsLeft = differenceInMonths(parseISO(goal.deadline), new Date());
            const monthlyNeeded = monthsLeft > 0 ? (goal.targetAmount - goal.savedAmount) / monthsLeft : 0;

            return (
              <div key={goal.id} className={cn(
                "glass-panel rounded-2xl p-6 relative overflow-hidden group",
                goal.isCompleted ? "border border-emerald-500/30" : ""
              )}>
                {goal.isCompleted && (
                  <div className="absolute top-0 right-0 bg-emerald-500 text-white text-xs font-bold px-3 py-1 rounded-bl-lg">
                    ✓ COMPLETED
                  </div>
                )}

                <div className="flex justify-between items-start mb-6">
                  <div className="flex items-center gap-3">
                    <div className={cn(
                      "w-12 h-12 rounded-xl flex items-center justify-center text-white shadow-lg",
                      goal.isCompleted ? "bg-emerald-500 shadow-emerald-500/20" : "bg-gradient-to-br from-violet-500 to-indigo-600 shadow-violet-500/20"
                    )}>
                      {getCategoryIcon(goal.category)}
                    </div>
                    <div>
                      <h3 className="font-bold text-lg text-white leading-tight">{goal.name}</h3>
                      <p className="text-xs text-slate-400">{goal.category}</p>
                    </div>
                  </div>
                  <Button variant="ghost" size="icon"
                    className="h-8 w-8 text-slate-500 hover:text-rose-400 opacity-0 group-hover:opacity-100 transition-opacity"
                    onClick={() => { if (confirm("Delete this goal?")) deleteMutation.mutate({ id: goal.id }); }}>
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>

                <div className="space-y-4">
                  <div>
                    <div className="flex justify-between items-end mb-2">
                      <span className="text-2xl font-bold text-white">{formatINR(goal.savedAmount)}</span>
                      <span className="text-sm text-slate-400">of {formatINR(goal.targetAmount)}</span>
                    </div>
                    <Progress value={percent} className="h-2.5 bg-black/40" indicatorColor={goal.isCompleted ? "emerald-500" : "violet-500"} />
                  </div>

                  <div className="flex justify-between pt-2 text-sm text-slate-400">
                    <span>{percent.toFixed(0)}% reached</span>
                    <span>{format(parseISO(goal.deadline), "MMM yyyy")}</span>
                  </div>

                  {!goal.isCompleted && (
                    <div className="pt-4 border-t border-white/5 flex items-center justify-between">
                      <div className="text-xs">
                        <span className="text-slate-400">Need to save: </span>
                        <span className="font-semibold text-slate-300">{formatINR(monthlyNeeded)}/mo</span>
                      </div>
                      <Button size="sm" variant="secondary"
                        className="h-8 bg-white/10 hover:bg-white/20 text-white"
                        onClick={() => { setSelectedGoal(goal); setIsUpdateOpen(true); }}>
                        <PlusCircle className="w-3 h-3 mr-1" /> Add Funds
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            );
          })
        ) : (
          <div className="col-span-full py-16 text-center text-slate-500 glass-panel rounded-2xl">
            <Target className="w-12 h-12 mx-auto mb-4 opacity-50" />
            <h3 className="text-lg font-medium text-slate-300 mb-1">No goals set yet</h3>
            <p>Define what you are saving for to stay motivated.</p>
          </div>
        )}
      </div>

      {/* Update Progress Dialog */}
      <Dialog open={isUpdateOpen} onOpenChange={setIsUpdateOpen}>
        <DialogContent className="glass-panel border-white/10 text-white sm:max-w-[400px]">
          <DialogHeader><DialogTitle>Update Progress</DialogTitle></DialogHeader>
          {selectedGoal && (
            <form onSubmit={handleAddProgress} className="space-y-4 pt-4">
              <div className="bg-black/20 p-4 rounded-lg text-center mb-4">
                <p className="text-sm text-slate-400 mb-1">Current Saved</p>
                <p className="text-2xl font-bold text-white">{formatINR(selectedGoal.savedAmount)}</p>
                <p className="text-xs text-slate-500 mt-1">Target: {formatINR(selectedGoal.targetAmount)}</p>
              </div>
              <div>
                <Label>Add Amount (₹)</Label>
                <Input type="number" value={addAmount} onChange={e => setAddAmount(e.target.value)}
                  required min="1" className="bg-black/20 border-white/10 mt-1 text-lg h-12 font-medium" placeholder="0" />
              </div>
              {selectedGoal.savedAmount + Number(addAmount || 0) >= selectedGoal.targetAmount && (
                <div className="bg-emerald-500/15 border border-emerald-500/30 rounded-xl p-3 text-emerald-300 text-sm font-medium text-center">
                  🎉 This will complete your goal!
                </div>
              )}
              <Button type="submit" className="w-full bg-violet-600 hover:bg-violet-700 mt-2" disabled={updateMutation.isPending}>
                Update Savings
              </Button>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
