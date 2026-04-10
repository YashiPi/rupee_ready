import { Switch, Route, Router as WouterRouter, Link, useLocation, Redirect } from "wouter";
import { QueryClient, QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { LayoutDashboard, Receipt, Wallet, PieChart, Calculator, FileText, Target, BookOpen, GraduationCap, Menu, X, ShieldCheck, LogOut, User, Gamepad2, Settings as SettingsIcon, Radar } from "lucide-react";
import { useState, useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import { ClerkProvider, SignIn, SignUp, Show, useClerk, useUser, useAuth } from "@clerk/react";
import { runNotificationChecks, canNotify } from "@/lib/notifications";
import { ClerkAuthSetup } from "@/components/ClerkAuthSetup";
import { AIChatBuddy } from "@/components/AIChatBuddy";

import NotFound from "@/pages/not-found";
import Dashboard from "@/pages/dashboard";
import Expenses from "@/pages/expenses";
import Income from "@/pages/income";
import Budget from "@/pages/budget";
import SalaryDecoder from "@/pages/salary-decoder";
import TaxCalculator from "@/pages/tax";
import Goals from "@/pages/goals";
import Investments from "@/pages/investments";
import Credit from "@/pages/credit";
import Learn from "@/pages/learn";
import Simulator from "@/pages/simulator";
import SettingsPage from "@/pages/settings";
import SubRadar from "@/pages/subrador";

const clerkPubKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;
const clerkProxyUrl = import.meta.env.VITE_CLERK_PROXY_URL;
const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

function stripBase(path: string): string {
  return basePath && path.startsWith(basePath)
    ? path.slice(basePath.length) || "/"
    : path;
}

if (!clerkPubKey) {
  throw new Error("Missing VITE_CLERK_PUBLISHABLE_KEY");
}

const queryClient = new QueryClient();

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/expenses", label: "Expenses", icon: Receipt },
  { href: "/income", label: "Income", icon: Wallet },
  { href: "/budget", label: "Budget", icon: PieChart },
  { href: "/subrador", label: "SubRadar", icon: Radar },
  { href: "/salary-decoder", label: "Salary Decoder", icon: Calculator },
  { href: "/tax", label: "Tax", icon: FileText },
  { href: "/goals", label: "Goals", icon: Target },
  { href: "/investments", label: "Investments 101", icon: GraduationCap },
  { href: "/credit", label: "Credit Score", icon: ShieldCheck },
  { href: "/learn", label: "Learn", icon: BookOpen },
  { href: "/simulator", label: "Simulator", icon: Gamepad2 },
  { href: "/settings", label: "Settings", icon: SettingsIcon },
];

function ClerkQueryClientCacheInvalidator() {
  const { addListener } = useClerk();
  const qc = useQueryClient();
  const prevUserIdRef = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    const unsubscribe = addListener(({ user }) => {
      const userId = user?.id ?? null;
      if (prevUserIdRef.current !== undefined && prevUserIdRef.current !== userId) {
        qc.clear();
      }
      prevUserIdRef.current = userId;
    });
    return unsubscribe;
  }, [addListener, qc]);

  return null;
}

function SignInPage() {
  return (
    <div className="min-h-screen flex items-center justify-center" style={{ background: "linear-gradient(135deg, #0a0015 0%, #0d0a2e 50%, #0a0015 100%)" }}>
      <div className="w-full max-w-md">
        <div className="flex items-center gap-3 justify-center mb-8">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-600 to-indigo-600 flex items-center justify-center font-bold text-white text-xl shadow-[0_0_20px_rgba(124,58,237,0.5)]">
            ₹
          </div>
          <span className="text-2xl font-bold tracking-tight text-white">Rupee<span className="text-gradient">Ready</span></span>
        </div>
        <SignIn routing="path" path={`${basePath}/sign-in`} signUpUrl={`${basePath}/sign-up`} />
      </div>
    </div>
  );
}

function SignUpPage() {
  return (
    <div className="min-h-screen flex items-center justify-center" style={{ background: "linear-gradient(135deg, #0a0015 0%, #0d0a2e 50%, #0a0015 100%)" }}>
      <div className="w-full max-w-md">
        <div className="flex items-center gap-3 justify-center mb-8">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-600 to-indigo-600 flex items-center justify-center font-bold text-white text-xl shadow-[0_0_20px_rgba(124,58,237,0.5)]">
            ₹
          </div>
          <span className="text-2xl font-bold tracking-tight text-white">Rupee<span className="text-gradient">Ready</span></span>
        </div>
        <SignUp routing="path" path={`${basePath}/sign-up`} signInUrl={`${basePath}/sign-in`} />
      </div>
    </div>
  );
}

function LandingPage() {
  const [, setLocation] = useLocation();
  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-6 text-center" style={{ background: "linear-gradient(135deg, #0a0015 0%, #0d0a2e 50%, #0a0015 100%)" }}>
      <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-violet-600 to-indigo-600 flex items-center justify-center font-bold text-white text-3xl shadow-[0_0_30px_rgba(124,58,237,0.6)] mb-6">
        ₹
      </div>
      <h1 className="text-5xl font-bold mb-4 text-white">Rupee<span className="text-gradient">Ready</span></h1>
      <p className="text-slate-400 text-xl mb-2 max-w-lg">Your personal finance OS — built for Indian students & fresh grads.</p>
      <p className="text-slate-500 text-base mb-10 max-w-md">Track expenses, decode your salary, plan taxes, set goals, and level up your money game.</p>
      <div className="flex gap-4">
        <button
          onClick={() => setLocation("/sign-up")}
          className="px-8 py-3 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 text-white font-semibold text-lg hover:opacity-90 transition shadow-[0_0_20px_rgba(124,58,237,0.4)]"
        >
          Get Started Free
        </button>
        <button
          onClick={() => setLocation("/sign-in")}
          className="px-8 py-3 rounded-xl border border-violet-500/40 text-violet-300 font-semibold text-lg hover:bg-violet-600/10 transition"
        >
          Sign In
        </button>
      </div>
      <div className="mt-16 grid grid-cols-3 gap-8 text-center max-w-md">
        {[
          { emoji: "💸", label: "Track Expenses" },
          { emoji: "🎯", label: "Set Goals" },
          { emoji: "📊", label: "Plan Budgets" },
        ].map(({ emoji, label }) => (
          <div key={label} className="glass-panel p-4 rounded-xl">
            <div className="text-2xl mb-2">{emoji}</div>
            <div className="text-sm text-slate-400">{label}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

function HomeRedirect() {
  return (
    <>
      <Show when="signed-in">
        <Redirect to="/dashboard" />
      </Show>
      <Show when="signed-out">
        <LandingPage />
      </Show>
    </>
  );
}

function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { signOut } = useClerk();
  const { user } = useUser();
  const [, setLocation] = useLocation();
  const { getToken } = useAuth();

  useEffect(() => {
    if (canNotify()) {
      runNotificationChecks(getToken);
    }
  }, [getToken]);

  return (
    <div className="flex h-screen w-full overflow-hidden text-slate-100">
      <aside className="hidden md:flex flex-col w-64 glass-panel border-r border-white/10 z-20">
        <div className="p-6">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-violet-600 to-indigo-600 flex items-center justify-center font-bold text-white shadow-[0_0_15px_rgba(124,58,237,0.5)]">
              ₹
            </div>
            <span className="text-xl font-bold tracking-tight">Rupee<span className="text-gradient">Ready</span></span>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const isActive = location === item.href;
            return (
              <Link key={item.href} href={item.href} className={cn(
                "flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200",
                isActive
                  ? "bg-violet-600/20 text-violet-300 font-medium"
                  : "text-slate-400 hover:bg-white/5 hover:text-slate-200"
              )}>
                <item.icon className={cn("w-5 h-5", isActive ? "text-violet-400" : "text-slate-500")} />
                {item.label}
              </Link>
            );
          })}
        </div>
        <div className="p-4 border-t border-white/10">
          <div className="flex items-center gap-3 mb-3">
            {user?.imageUrl ? (
              <img src={user.imageUrl} alt="avatar" className="w-8 h-8 rounded-full object-cover ring-2 ring-violet-500/40" />
            ) : (
              <div className="w-8 h-8 rounded-full bg-violet-600/30 flex items-center justify-center">
                <User className="w-4 h-4 text-violet-400" />
              </div>
            )}
            <div className="flex-1 min-w-0">
              <div className="text-sm font-medium text-slate-200 truncate">{user?.firstName || user?.emailAddresses?.[0]?.emailAddress?.split("@")[0]}</div>
              <div className="text-xs text-slate-500 truncate">{user?.emailAddresses?.[0]?.emailAddress}</div>
            </div>
          </div>
          <button
            onClick={() => signOut().then(() => setLocation("/"))}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-slate-400 hover:bg-white/5 hover:text-slate-200 transition text-sm"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </aside>

      <div className="md:hidden fixed top-0 left-0 right-0 h-16 glass z-30 flex items-center justify-between px-4">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded bg-gradient-to-br from-violet-600 to-indigo-600 flex items-center justify-center font-bold text-white text-sm">
            ₹
          </div>
          <span className="text-lg font-bold tracking-tight">Rupee<span className="text-gradient">Ready</span></span>
        </div>
        <button onClick={() => setMobileMenuOpen(!mobileMenuOpen)} className="p-2 text-slate-300 hover:text-white">
          {mobileMenuOpen ? <X /> : <Menu />}
        </button>
      </div>

      {mobileMenuOpen && (
        <div className="md:hidden fixed inset-0 z-20 pt-16 bg-background/95 backdrop-blur-xl">
          <div className="p-4 space-y-2">
            {NAV_ITEMS.map((item) => {
              const isActive = location === item.href;
              return (
                <Link key={item.href} href={item.href} onClick={() => setMobileMenuOpen(false)} className={cn(
                  "flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 text-lg",
                  isActive
                    ? "bg-violet-600/20 text-violet-300 font-medium border border-violet-500/20"
                    : "text-slate-300 hover:bg-white/5"
                )}>
                  <item.icon className={cn("w-6 h-6", isActive ? "text-violet-400" : "text-slate-500")} />
                  {item.label}
                </Link>
              );
            })}
            <button
              onClick={() => signOut().then(() => setLocation("/"))}
              className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-slate-400 hover:bg-white/5 text-lg"
            >
              <LogOut className="w-6 h-6" />
              Sign Out
            </button>
          </div>
        </div>
      )}

      <main className="flex-1 overflow-y-auto relative z-10 pt-16 md:pt-0">
        {children}
      </main>
      <AIChatBuddy />
    </div>
  );
}

function ProtectedRoute({ component: Component }: { component: React.ComponentType }) {
  return (
    <>
      <Show when="signed-in">
        <Layout>
          <Component />
        </Layout>
      </Show>
      <Show when="signed-out">
        <Redirect to="/" />
      </Show>
    </>
  );
}

function ClerkProviderWithRoutes() {
  const [, setLocation] = useLocation();

  return (
    <ClerkProvider
      publishableKey={clerkPubKey}
      proxyUrl={clerkProxyUrl}
      routerPush={(to) => setLocation(stripBase(to))}
      routerReplace={(to) => setLocation(stripBase(to), { replace: true })}
    >
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <ClerkQueryClientCacheInvalidator />
          <ClerkAuthSetup />
          <Switch>
            <Route path="/" component={HomeRedirect} />
            <Route path="/sign-in/*?" component={SignInPage} />
            <Route path="/sign-up/*?" component={SignUpPage} />
            <Route path="/dashboard" component={() => <ProtectedRoute component={Dashboard} />} />
            <Route path="/expenses" component={() => <ProtectedRoute component={Expenses} />} />
            <Route path="/income" component={() => <ProtectedRoute component={Income} />} />
            <Route path="/budget" component={() => <ProtectedRoute component={Budget} />} />
            <Route path="/salary-decoder" component={() => <ProtectedRoute component={SalaryDecoder} />} />
            <Route path="/tax" component={() => <ProtectedRoute component={TaxCalculator} />} />
            <Route path="/goals" component={() => <ProtectedRoute component={Goals} />} />
            <Route path="/investments" component={() => <ProtectedRoute component={Investments} />} />
            <Route path="/credit" component={() => <ProtectedRoute component={Credit} />} />
            <Route path="/learn" component={() => <ProtectedRoute component={Learn} />} />
            <Route path="/simulator" component={() => <ProtectedRoute component={Simulator} />} />
            <Route path="/settings" component={() => <ProtectedRoute component={SettingsPage} />} />
            <Route path="/subrador" component={() => <ProtectedRoute component={SubRadar} />} />
            <Route component={NotFound} />
          </Switch>
          <Toaster />
        </TooltipProvider>
      </QueryClientProvider>
    </ClerkProvider>
  );
}

function App() {
  return (
    <WouterRouter base={basePath}>
      <ClerkProviderWithRoutes />
    </WouterRouter>
  );
}

export default App;
