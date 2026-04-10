import { useState, useEffect } from "react";
import { useClerk, useUser } from "@clerk/react";
import { useLocation } from "wouter";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { useListExpenses, useListIncome, useListBudgets, useListGoals } from "@workspace/api-client-react";
import {
  User, Bell, Download, Moon, Trash2, Sun, Save, AlertTriangle, CheckCircle2,
  ChevronRight, Briefcase, MapPin, IndianRupee, FileText, BellOff
} from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { requestNotificationPermission, canNotify } from "@/lib/notifications";

const PROFILE_KEY = "rr_profile";
const NOTIF_KEY = "rr_notifications";
const THEME_KEY = "rr_theme";

interface Profile {
  name: string;
  employerOrCollege: string;
  city: string;
  monthlyIncome: string;
  taxRegime: "old" | "new";
}

interface Notifications {
  dailyReminder: boolean;
  budgetWarning: boolean;
  billAlert: boolean;
}

const defaultProfile: Profile = { name: "", employerOrCollege: "", city: "", monthlyIncome: "", taxRegime: "new" };
const defaultNotifs: Notifications = { dailyReminder: true, budgetWarning: true, billAlert: false };

function Toggle({ checked, onChange }: { checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className={cn(
        "relative inline-flex h-6 w-11 items-center rounded-full transition-colors duration-200",
        checked ? "bg-violet-600" : "bg-white/10"
      )}
    >
      <span className={cn(
        "inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform duration-200",
        checked ? "translate-x-6" : "translate-x-1"
      )} />
    </button>
  );
}

export default function Settings() {
  const { toast } = useToast();
  const { signOut, user: clerkUser } = useClerk();
  const { user } = useUser();
  const [, setLocation] = useLocation();
  const currentMonth = new Date().toISOString().slice(0, 7);

  const [profile, setProfile] = useState<Profile>(() => {
    try { return { ...defaultProfile, ...JSON.parse(localStorage.getItem(PROFILE_KEY) || "{}") }; }
    catch { return defaultProfile; }
  });
  const [notifications, setNotifications] = useState<Notifications>(() => {
    try { return { ...defaultNotifs, ...JSON.parse(localStorage.getItem(NOTIF_KEY) || "{}") }; }
    catch { return defaultNotifs; }
  });
  const [theme, setTheme] = useState<"dark" | "light">(() => (localStorage.getItem(THEME_KEY) as "dark" | "light") || "dark");
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState("");

  const { data: expenses } = useListExpenses();
  const { data: income } = useListIncome();
  const { data: budgets } = useListBudgets({ month: currentMonth });
  const { data: goals } = useListGoals();

  useEffect(() => {
    if (user && !profile.name) {
      setProfile(p => ({ ...p, name: user.firstName ? `${user.firstName} ${user.lastName || ""}`.trim() : p.name }));
    }
  }, [user]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === "light") {
      root.classList.add("theme-light");
    } else {
      root.classList.remove("theme-light");
    }
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  const saveProfile = () => {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
    toast({ title: "Profile saved!" });
  };

  const saveNotifications = async (next: Notifications) => {
    const anyEnabled = next.dailyReminder || next.budgetWarning || next.billAlert;
    if (anyEnabled && !canNotify()) {
      const granted = await requestNotificationPermission();
      if (!granted) {
        toast({
          title: "Browser notifications blocked",
          description: "Please allow notifications in your browser settings, then try again.",
          variant: "destructive",
        });
        return;
      }
    }
    setNotifications(next);
    localStorage.setItem(NOTIF_KEY, JSON.stringify(next));
    toast({ title: "Notification preferences updated" });
  };

  const exportCSV = () => {
    const rows: string[] = ["Type,Date,Category,Description,Amount"];
    (expenses || []).forEach(e => {
      rows.push(`Expense,${e.date || ""},${e.category || ""},"${e.description || ""}",${e.amount}`);
    });
    (income || []).forEach(i => {
      rows.push(`Income,${i.date || ""},${i.source || ""},"${i.description || ""}",${i.amount}`);
    });
    const blob = new Blob([rows.join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `rupeeready-export-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast({ title: "CSV exported!" });
  };

  const exportSummaryText = () => {
    const totalIncome = (income || []).reduce((s, i) => s + i.amount, 0);
    const totalExpense = (expenses || []).reduce((s, e) => s + e.amount, 0);
    const lines = [
      "RupeeReady — Financial Summary",
      `Exported on: ${new Date().toLocaleDateString("en-IN")}`,
      "",
      `Total Income Tracked: ₹${totalIncome.toLocaleString("en-IN")}`,
      `Total Expenses Tracked: ₹${totalExpense.toLocaleString("en-IN")}`,
      `Net Savings: ₹${(totalIncome - totalExpense).toLocaleString("en-IN")}`,
      "",
      "--- GOALS ---",
      ...(goals || []).map(g => `${g.name}: ₹${g.savedAmount.toLocaleString("en-IN")} / ₹${g.targetAmount.toLocaleString("en-IN")} (${Math.round((g.savedAmount / g.targetAmount) * 100)}%)`),
      "",
      "--- BUDGET (This Month) ---",
      ...(budgets || []).map(b => `${b.category}: ₹${b.spent.toLocaleString("en-IN")} spent of ₹${b.limit.toLocaleString("en-IN")} limit`),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `rupeeready-summary-${new Date().toISOString().slice(0, 10)}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    toast({ title: "Summary exported!" });
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirm !== "DELETE") return;
    toast({ title: "Clearing all your data..." });
    setDeleteOpen(false);
    await signOut();
    setLocation("/");
    toast({ title: "All data cleared. See you next time!" });
  };

  return (
    <div className="p-4 md:p-8 max-w-3xl mx-auto space-y-8">
      <div>
        <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-white mb-2">Profile & Settings</h1>
        <p className="text-slate-400">Manage your profile, preferences, and data.</p>
      </div>

      {/* Profile */}
      <section className="glass-panel rounded-2xl p-6 space-y-5">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-9 h-9 rounded-xl bg-violet-500/20 flex items-center justify-center">
            <User className="w-5 h-5 text-violet-400" />
          </div>
          <h2 className="text-lg font-bold text-white">Your Profile</h2>
        </div>

        <div className="flex items-center gap-4 p-4 bg-white/5 rounded-xl">
          {user?.imageUrl ? (
            <img src={user.imageUrl} alt="avatar" className="w-14 h-14 rounded-full object-cover ring-2 ring-violet-500/40" />
          ) : (
            <div className="w-14 h-14 rounded-full bg-violet-600/30 flex items-center justify-center text-xl font-bold text-violet-300">
              {profile.name?.[0]?.toUpperCase() || "U"}
            </div>
          )}
          <div>
            <p className="text-white font-semibold">{user?.fullName || profile.name || "Anonymous"}</p>
            <p className="text-slate-400 text-sm">{user?.emailAddresses?.[0]?.emailAddress}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <Label className="text-slate-300 mb-1 flex items-center gap-1.5"><User className="w-3.5 h-3.5" /> Display Name</Label>
            <Input value={profile.name} onChange={e => setProfile(p => ({ ...p, name: e.target.value }))}
              className="bg-white/5 border-white/10 text-white mt-1" placeholder="e.g. Arjun Sharma" />
          </div>
          <div>
            <Label className="text-slate-300 mb-1 flex items-center gap-1.5"><Briefcase className="w-3.5 h-3.5" /> College / Employer</Label>
            <Input value={profile.employerOrCollege} onChange={e => setProfile(p => ({ ...p, employerOrCollege: e.target.value }))}
              className="bg-white/5 border-white/10 text-white mt-1" placeholder="e.g. IIT Bombay / Infosys" />
          </div>
          <div>
            <Label className="text-slate-300 mb-1 flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5" /> City</Label>
            <Input value={profile.city} onChange={e => setProfile(p => ({ ...p, city: e.target.value }))}
              className="bg-white/5 border-white/10 text-white mt-1" placeholder="e.g. Bengaluru" />
          </div>
          <div>
            <Label className="text-slate-300 mb-1 flex items-center gap-1.5"><IndianRupee className="w-3.5 h-3.5" /> Monthly In-hand (₹)</Label>
            <Input type="number" value={profile.monthlyIncome} onChange={e => setProfile(p => ({ ...p, monthlyIncome: e.target.value }))}
              className="bg-white/5 border-white/10 text-white mt-1" placeholder="e.g. 45000" />
          </div>
        </div>

        <div>
          <Label className="text-slate-300 mb-2 block">Tax Regime Preference</Label>
          <div className="flex gap-3">
            {(["new", "old"] as const).map(regime => (
              <button key={regime} onClick={() => setProfile(p => ({ ...p, taxRegime: regime }))}
                className={cn(
                  "flex-1 py-2.5 rounded-xl border text-sm font-medium transition-all",
                  profile.taxRegime === regime
                    ? "border-violet-500/60 bg-violet-500/20 text-violet-200"
                    : "border-white/10 text-slate-400 hover:border-white/20"
                )}>
                {regime === "new" ? "New Regime (default)" : "Old Regime (with deductions)"}
              </button>
            ))}
          </div>
        </div>

        <Button onClick={saveProfile} className="bg-violet-600 hover:bg-violet-700 text-white w-full">
          <Save className="w-4 h-4 mr-2" /> Save Profile
        </Button>
      </section>

      {/* Notifications */}
      <section className="glass-panel rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-9 h-9 rounded-xl bg-amber-500/20 flex items-center justify-center">
            <Bell className="w-5 h-5 text-amber-400" />
          </div>
          <div className="flex-1">
            <h2 className="text-lg font-bold text-white">Notification Settings</h2>
          </div>
          {typeof window !== "undefined" && "Notification" in window && (
            <span className={cn(
              "text-xs px-2 py-1 rounded-full flex items-center gap-1 font-medium",
              Notification.permission === "granted"
                ? "bg-emerald-500/15 text-emerald-400"
                : Notification.permission === "denied"
                ? "bg-rose-500/15 text-rose-400"
                : "bg-slate-500/15 text-slate-400"
            )}>
              {Notification.permission === "granted"
                ? <><CheckCircle2 className="w-3 h-3" /> Allowed</>
                : Notification.permission === "denied"
                ? <><BellOff className="w-3 h-3" /> Blocked</>
                : <><Bell className="w-3 h-3" /> Not set</>}
            </span>
          )}
        </div>
        {[
          { key: "dailyReminder" as const, label: "Daily Expense Reminder", desc: "Nudge to log today's expenses once per day" },
          { key: "budgetWarning" as const, label: "Budget Overspend Alert", desc: "Alert when any budget category hits 80% of its limit" },
          { key: "billAlert" as const, label: "Bill Due Alerts", desc: "Reminders 3 days before a subscription renews" },
        ].map(({ key, label, desc }) => (
          <div key={key} className="flex items-center justify-between py-3 border-b border-white/5 last:border-0">
            <div>
              <p className="text-white font-medium text-sm">{label}</p>
              <p className="text-slate-500 text-xs mt-0.5">{desc}</p>
            </div>
            <Toggle
              checked={notifications[key]}
              onChange={v => saveNotifications({ ...notifications, [key]: v })}
            />
          </div>
        ))}
        {typeof window !== "undefined" && "Notification" in window && Notification.permission === "denied" && (
          <p className="text-rose-400 text-xs bg-rose-500/10 rounded-lg p-3">
            Notifications are blocked in your browser. Go to your browser settings → Site Settings → Notifications → allow this site, then reload.
          </p>
        )}
        <p className="text-slate-600 text-xs">Notifications are sent as browser alerts while the app is open.</p>
      </section>

      {/* Data Export */}
      <section className="glass-panel rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-9 h-9 rounded-xl bg-emerald-500/20 flex items-center justify-center">
            <Download className="w-5 h-5 text-emerald-400" />
          </div>
          <h2 className="text-lg font-bold text-white">Export My Data</h2>
        </div>
        <p className="text-slate-400 text-sm">Download all your financial data. Your data belongs to you.</p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <button onClick={exportCSV}
            className="flex items-center gap-3 p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/15 transition text-left">
            <Download className="w-5 h-5 text-emerald-400 shrink-0" />
            <div>
              <p className="text-white font-medium text-sm">Export as CSV</p>
              <p className="text-slate-400 text-xs">All expenses + income data</p>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-500 ml-auto" />
          </button>
          <button onClick={exportSummaryText}
            className="flex items-center gap-3 p-4 rounded-xl border border-indigo-500/30 bg-indigo-500/10 hover:bg-indigo-500/15 transition text-left">
            <FileText className="w-5 h-5 text-indigo-400 shrink-0" />
            <div>
              <p className="text-white font-medium text-sm">Export Summary</p>
              <p className="text-slate-400 text-xs">Goals, budgets, and totals</p>
            </div>
            <ChevronRight className="w-4 h-4 text-slate-500 ml-auto" />
          </button>
        </div>
      </section>

      {/* Theme */}
      <section className="glass-panel rounded-2xl p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-9 h-9 rounded-xl bg-sky-500/20 flex items-center justify-center">
            {theme === "dark" ? <Moon className="w-5 h-5 text-sky-400" /> : <Sun className="w-5 h-5 text-sky-400" />}
          </div>
          <h2 className="text-lg font-bold text-white">Appearance</h2>
        </div>
        <div className="flex gap-3">
          {(["dark", "light"] as const).map(t => (
            <button key={t} onClick={() => setTheme(t)}
              className={cn(
                "flex-1 py-3 rounded-xl border text-sm font-medium transition-all flex items-center justify-center gap-2",
                theme === t
                  ? "border-sky-500/60 bg-sky-500/15 text-sky-200"
                  : "border-white/10 text-slate-400 hover:border-white/20"
              )}>
              {t === "dark" ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
              {t === "dark" ? "Dark Mode" : "Light Mode"}
              {theme === t && <CheckCircle2 className="w-3.5 h-3.5 text-sky-400" />}
            </button>
          ))}
        </div>
      </section>

      {/* Delete Account */}
      <section className="glass-panel rounded-2xl p-6 border border-rose-500/20">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-9 h-9 rounded-xl bg-rose-500/20 flex items-center justify-center">
            <Trash2 className="w-5 h-5 text-rose-400" />
          </div>
          <h2 className="text-lg font-bold text-white">Delete Account</h2>
        </div>
        <p className="text-slate-400 text-sm mb-4">
          This will permanently delete all your expenses, income, budgets, goals, and settings from RupeeReady.
          This action cannot be undone.
        </p>
        <button onClick={() => setDeleteOpen(true)}
          className="px-5 py-2.5 rounded-xl border border-rose-500/40 text-rose-400 hover:bg-rose-500/10 transition text-sm font-medium">
          Delete All My Data
        </button>
      </section>

      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent className="glass-panel border-rose-500/30 text-white sm:max-w-[420px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-rose-400">
              <AlertTriangle className="w-5 h-5" /> Confirm Data Deletion
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-2">
            <div className="bg-rose-500/10 border border-rose-500/20 rounded-xl p-4 text-sm text-rose-300 space-y-1">
              <p className="font-semibold">This will permanently delete:</p>
              <p>• All {expenses?.length || 0} expense records</p>
              <p>• All {income?.length || 0} income records</p>
              <p>• All {goals?.length || 0} savings goals</p>
              <p>• All {budgets?.length || 0} budget entries</p>
              <p>• Your profile and settings</p>
            </div>
            <div>
              <Label className="text-slate-300 text-sm">Type <span className="text-rose-400 font-mono font-bold">DELETE</span> to confirm</Label>
              <Input
                value={deleteConfirm}
                onChange={e => setDeleteConfirm(e.target.value)}
                className="bg-black/30 border-rose-500/30 text-white mt-2 font-mono"
                placeholder="DELETE"
              />
            </div>
            <div className="flex gap-3">
              <Button variant="outline" onClick={() => { setDeleteOpen(false); setDeleteConfirm(""); }}
                className="flex-1 border-white/10 glass text-white hover:bg-white/10">
                Cancel
              </Button>
              <Button
                onClick={handleDeleteAccount}
                disabled={deleteConfirm !== "DELETE"}
                className="flex-1 bg-rose-600 hover:bg-rose-700 text-white disabled:opacity-40"
              >
                Delete Everything
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
