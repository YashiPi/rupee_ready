import { useState, useEffect } from "react";
import { BookOpen, CheckCircle2, Circle, X, ChevronRight, Trophy, RotateCcw, Lightbulb } from "lucide-react";
import { cn } from "@/lib/utils";

const STORAGE_KEY = "rr_completed_lessons";

interface Lesson {
  id: string;
  title: string;
  category: string;
  categoryColor: string;
  duration: string;
  points: string[];
  visual: { emoji: string; label: string };
  quiz: {
    question: string;
    options: string[];
    correct: number;
    explanation: string;
  };
}

const LESSONS: Lesson[] = [
  {
    id: "salary-slip",
    title: "Reading Your Salary Slip",
    category: "Salary & Tax",
    categoryColor: "violet",
    duration: "2 min",
    points: [
      "CTC (Cost to Company) is NOT your take-home pay — it includes EPF, gratuity, and other perks.",
      "Gross salary = Basic + HRA + Special Allowance. Net salary = Gross minus all deductions.",
      "Deductions include TDS (tax), EPF (12% of basic), and professional tax.",
      "Your in-hand salary is typically 65–75% of your CTC."
    ],
    visual: { emoji: "📄", label: "CTC ≠ Take-home" },
    quiz: {
      question: "If your CTC is ₹6 LPA, what is your approximate monthly take-home?",
      options: ["₹50,000", "₹35,000–40,000", "₹25,000–30,000", "₹10,000"],
      correct: 1,
      explanation: "After TDS, EPF, and other deductions, take-home is typically 65–75% of CTC. For ₹6 LPA, that's around ₹35,000–40,000/month."
    }
  },
  {
    id: "tds",
    title: "What is TDS?",
    category: "Salary & Tax",
    categoryColor: "violet",
    duration: "2 min",
    points: [
      "TDS = Tax Deducted at Source. Your employer deducts income tax from your salary every month before paying you.",
      "The amount deducted depends on your annual income and which tax regime you're on.",
      "If too much TDS is deducted, you get a refund when filing ITR. If too little, you pay the difference.",
      "You can submit Form 12BB to your employer declaring investments (80C, HRA) to reduce TDS."
    ],
    visual: { emoji: "🏛️", label: "Tax before it reaches you" },
    quiz: {
      question: "What happens if your employer deducts more TDS than your actual tax liability?",
      options: ["You lose that money", "You get a refund when filing ITR", "You pay a penalty", "Nothing happens"],
      correct: 1,
      explanation: "Excess TDS is refunded by the Income Tax Department when you file your ITR. Always file your returns!"
    }
  },
  {
    id: "epf",
    title: "How EPF Works",
    category: "Salary & Tax",
    categoryColor: "violet",
    duration: "2 min",
    points: [
      "EPF = Employees' Provident Fund. A retirement savings scheme where both you and your employer contribute.",
      "You contribute 12% of your basic salary. Your employer also contributes 12%, but part goes to EPS (pension).",
      "Current EPF interest rate is ~8.25% p.a. — tax-free and government-backed.",
      "You can withdraw EPF after retirement or under certain conditions (medical emergency, home purchase, etc.)."
    ],
    visual: { emoji: "🏦", label: "Your + Employer savings" },
    quiz: {
      question: "What percentage of your basic salary do YOU contribute to EPF each month?",
      options: ["6%", "10%", "12%", "15%"],
      correct: 2,
      explanation: "You contribute 12% of your basic salary to EPF. Your employer also contributes 12%, though some of it goes to EPS (pension)."
    }
  },
  {
    id: "hra",
    title: "What is HRA and How to Claim It",
    category: "Salary & Tax",
    categoryColor: "violet",
    duration: "2 min",
    points: [
      "HRA = House Rent Allowance. It's a part of your salary meant to cover rent expenses.",
      "If you pay rent, HRA is partially or fully tax-exempt under the old tax regime.",
      "Exemption = Minimum of: (1) Actual HRA received, (2) Rent paid – 10% of basic, (3) 50% of basic (metro) / 40% (non-metro).",
      "You need rent receipts and landlord's PAN (if rent > ₹1 lakh/year) to claim HRA."
    ],
    visual: { emoji: "🏠", label: "Rent = Tax savings" },
    quiz: {
      question: "Which tax regime allows you to claim HRA exemption?",
      options: ["New Tax Regime", "Old Tax Regime", "Both regimes", "Neither regime"],
      correct: 1,
      explanation: "HRA exemption is only available under the Old Tax Regime. The New Regime has lower slab rates but no exemptions like HRA."
    }
  },
  {
    id: "old-vs-new-tax",
    title: "Old vs New Tax Regime",
    category: "Salary & Tax",
    categoryColor: "violet",
    duration: "2 min",
    points: [
      "Old Regime: Higher tax slabs but allows 70+ deductions (80C, HRA, LTA). Good if you have many investments.",
      "New Regime (default from FY2023-24): Lower tax slabs but almost no deductions. Simpler, better for low earners.",
      "Income up to ₹7 lakh has zero tax under New Regime (due to rebate u/s 87A).",
      "Rule of thumb: New regime is better if deductions < ₹3.75 lakh; Old regime if you claim more than that."
    ],
    visual: { emoji: "⚖️", label: "Choose wisely every year" },
    quiz: {
      question: "Under the New Tax Regime, what is the income limit for zero tax (after rebate)?",
      options: ["₹5 lakh", "₹7 lakh", "₹10 lakh", "₹2.5 lakh"],
      correct: 1,
      explanation: "Under the New Tax Regime, income up to ₹7 lakh is effectively tax-free due to the rebate under Section 87A."
    }
  },
  {
    id: "80c",
    title: "Section 80C — Your ₹1.5 Lakh Tax Shield",
    category: "Salary & Tax",
    categoryColor: "violet",
    duration: "2 min",
    points: [
      "Section 80C lets you deduct up to ₹1.5 lakh from your taxable income under the Old Regime.",
      "Qualifying investments: EPF, PPF, ELSS mutual funds, NSC, 5-year FD, tuition fees, life insurance premium.",
      "EPF contributions already count toward 80C — many salaried people hit ₹1.5L just with EPF + PPF.",
      "ELSS is the best 80C option: highest returns (12-15%), shortest lock-in (3 years)."
    ],
    visual: { emoji: "🛡️", label: "Save up to ₹46,800 in tax" },
    quiz: {
      question: "Which of these does NOT qualify for 80C deduction?",
      options: ["PPF", "ELSS Mutual Fund", "Term Insurance Premium", "Health Insurance Premium"],
      correct: 3,
      explanation: "Health insurance premiums are deductible under Section 80D, not 80C. 80C covers EPF, PPF, ELSS, NSC, and life insurance premiums."
    }
  },
  {
    id: "cibil-basics",
    title: "What is a CIBIL Score?",
    category: "Credit",
    categoryColor: "indigo",
    duration: "2 min",
    points: [
      "CIBIL score (300–900) is a 3-digit number that represents your creditworthiness to lenders.",
      "Above 750 is 'good'. Below 650 makes it hard to get loans or credit cards.",
      "Factors: Payment history (35%), Credit utilization (30%), Credit age (15%), Credit mix (10%), New enquiries (10%).",
      "Check your CIBIL score free once a year at cibil.com. Multiple loan applications hurt your score."
    ],
    visual: { emoji: "📊", label: "750+ = Financial superpower" },
    quiz: {
      question: "Which factor has the biggest impact on your CIBIL score?",
      options: ["Number of credit cards", "Payment history", "Total income", "Employment type"],
      correct: 1,
      explanation: "Payment history (paying EMIs/credit card bills on time) accounts for 35% of your CIBIL score — it's the single most important factor."
    }
  },
  {
    id: "credit-utilization",
    title: "Credit Utilization — The Silent Score Killer",
    category: "Credit",
    categoryColor: "indigo",
    duration: "2 min",
    points: [
      "Credit utilization = (Amount used ÷ Total credit limit) × 100. Keep it under 30%.",
      "Example: If your credit card limit is ₹1 lakh, don't spend more than ₹30,000 in a billing cycle.",
      "High utilization signals financial stress to lenders, tanking your score.",
      "Tip: Ask your bank for a credit limit increase (without taking more debt) to lower utilization automatically."
    ],
    visual: { emoji: "💳", label: "Use <30% of your limit" },
    quiz: {
      question: "Your credit card limit is ₹50,000. What is the safe maximum to spend each month?",
      options: ["₹50,000", "₹40,000", "₹15,000", "₹5,000"],
      correct: 2,
      explanation: "Keep utilization under 30%. 30% of ₹50,000 = ₹15,000. Spending more than this regularly will hurt your CIBIL score."
    }
  },
  {
    id: "upi-banking",
    title: "UPI & Digital Banking Basics",
    category: "Banking",
    categoryColor: "emerald",
    duration: "2 min",
    points: [
      "UPI (Unified Payments Interface) is India's real-time payment system — free, instant, 24/7.",
      "Your UPI ID (VPA) is like a bank account address. Anyone can send you money using it.",
      "Always verify the recipient name before sending. UPI transactions are irreversible.",
      "Set a transaction limit on UPI apps. Enable SMS/email alerts for all transactions."
    ],
    visual: { emoji: "📱", label: "Free, instant money transfers" },
    quiz: {
      question: "If you send money to the wrong UPI ID by mistake, what happens?",
      options: ["The bank reverses it automatically", "You can cancel within 10 minutes", "The transaction is irreversible — contact the recipient", "UPI insurance covers it"],
      correct: 2,
      explanation: "UPI transactions are irreversible once processed. Always double-check the name shown after entering the UPI ID before confirming."
    }
  },
  {
    id: "savings-vs-fd",
    title: "Savings Account vs Fixed Deposit",
    category: "Banking",
    categoryColor: "emerald",
    duration: "2 min",
    points: [
      "Savings account interest: 2.5–4% p.a. FD interest: 6–8% p.a. (varies by bank and tenure).",
      "Savings account: Withdraw anytime. FD: Fixed tenure — premature withdrawal has a 0.5–1% penalty.",
      "FD interest is taxable as 'income from other sources'. If your FD interest > ₹40,000/year, bank deducts TDS.",
      "Use savings account for emergency fund (3–6 months expenses). Use FD for money you won't need for 1–3 years."
    ],
    visual: { emoji: "🏧", label: "Right tool for right goal" },
    quiz: {
      question: "What is the main advantage of a Savings Account over an FD?",
      options: ["Higher interest rate", "Tax-free interest", "Instant liquidity — withdraw anytime", "No minimum balance"],
      correct: 2,
      explanation: "The key advantage of a Savings Account is instant liquidity. FDs offer higher interest but have a lock-in period and a penalty for early withdrawal."
    }
  },
  {
    id: "inflation",
    title: "Inflation — Why ₹100 Today ≠ ₹100 Tomorrow",
    category: "Investing",
    categoryColor: "amber",
    duration: "2 min",
    points: [
      "Inflation is the rate at which prices rise over time. India's average inflation is ~5–6% per year.",
      "₹1 lakh today will only buy ₹61,000 worth of goods in 10 years at 5% inflation.",
      "Keeping money in savings account (3–4%) means you're LOSING purchasing power after inflation.",
      "You must invest in assets that grow faster than inflation — equity, gold, or real estate."
    ],
    visual: { emoji: "📉", label: "5% inflation = 50% poorer in 14 yrs" },
    quiz: {
      question: "If inflation is 6% and your FD earns 7%, what is your real return?",
      options: ["7%", "6%", "~1%", "13%"],
      correct: 2,
      explanation: "Real return = Nominal return – Inflation = 7% – 6% = ~1%. After accounting for inflation, your FD barely grows your wealth."
    }
  },
  {
    id: "compound-interest",
    title: "The Magic of Compound Interest",
    category: "Investing",
    categoryColor: "amber",
    duration: "2 min",
    points: [
      "Compound interest = earning interest on your interest. It snowballs over time.",
      "Rule of 72: Divide 72 by your return rate to find how long your money takes to double. At 12%, money doubles every 6 years.",
      "Starting at 22 vs 32 makes a massive difference — a 10-year head start means ~3x more wealth.",
      "₹500/month for 30 years at 12% return = ₹17 lakh invested → ₹1.76 crore corpus!"
    ],
    visual: { emoji: "⚡", label: "Time is your biggest asset" },
    quiz: {
      question: "Using Rule of 72, how many years to double money at 9% returns?",
      options: ["4 years", "6 years", "8 years", "12 years"],
      correct: 2,
      explanation: "Rule of 72: 72 ÷ 9 = 8 years. At 9% annual return, your money doubles every 8 years."
    }
  },
  {
    id: "mutual-funds",
    title: "What is a Mutual Fund?",
    category: "Investing",
    categoryColor: "amber",
    duration: "2 min",
    points: [
      "A mutual fund pools money from many investors and invests it in stocks, bonds, or both — managed by a professional.",
      "You get 'units' of the fund. The value of each unit (NAV) changes daily based on the market.",
      "Types: Equity funds (higher risk/return), Debt funds (stable), Hybrid funds (mixed).",
      "Regulated by SEBI. Much safer than directly picking stocks for beginners."
    ],
    visual: { emoji: "🫙", label: "Pool → Diversify → Grow" },
    quiz: {
      question: "What does NAV stand for in mutual funds?",
      options: ["Net Asset Value", "National Average Value", "New Allocation Value", "Nominal Annual Value"],
      correct: 0,
      explanation: "NAV = Net Asset Value. It's the price of one unit of a mutual fund, calculated daily after markets close."
    }
  },
  {
    id: "sip",
    title: "SIP — The Best Way to Invest",
    category: "Investing",
    categoryColor: "amber",
    duration: "2 min",
    points: [
      "SIP = Systematic Investment Plan. Invest a fixed amount in a mutual fund every month automatically.",
      "Benefit 1: Rupee cost averaging — you buy more units when market is low, fewer when high.",
      "Benefit 2: Removes emotions from investing. You invest consistently regardless of market mood.",
      "Start with even ₹500/month. The habit matters more than the amount when you're starting out."
    ],
    visual: { emoji: "🔁", label: "Auto-invest, auto-grow" },
    quiz: {
      question: "What is the main benefit of SIP's 'Rupee Cost Averaging'?",
      options: ["You always buy at the lowest price", "You buy more units when prices are low, averaging out your cost", "You avoid all market risk", "You get tax benefits"],
      correct: 1,
      explanation: "Rupee cost averaging means you buy more mutual fund units when prices are low and fewer when prices are high, averaging out your purchase cost over time."
    }
  },
  {
    id: "index-funds",
    title: "Index Funds — The Boring Wealth Builder",
    category: "Investing",
    categoryColor: "amber",
    duration: "2 min",
    points: [
      "An index fund tracks a market index (like Nifty 50) — it holds the same stocks in the same proportions.",
      "No fund manager needed → very low fees (expense ratio 0.1–0.2% vs 1–2% for active funds).",
      "Over 10–15 years, most active fund managers FAIL to beat index funds due to fees.",
      "Best starter investment: Nifty 50 index fund SIP of ₹500–1000/month via Zerodha, Groww, or Paytm Money."
    ],
    visual: { emoji: "📈", label: "Market returns, minimal fees" },
    quiz: {
      question: "Why do index funds typically have lower fees than actively managed funds?",
      options: ["They invest in fewer stocks", "They don't need a fund manager to pick stocks — they just copy the index", "They are riskier", "They are government-funded"],
      correct: 1,
      explanation: "Index funds passively mirror a market index (like Nifty 50), requiring no active fund manager decisions — this drastically reduces management costs."
    }
  },
  {
    id: "ppf",
    title: "PPF — India's Safest Long-Term Investment",
    category: "Investing",
    categoryColor: "amber",
    duration: "2 min",
    points: [
      "PPF = Public Provident Fund. Government-backed savings with ~7.1% tax-free interest.",
      "Lock-in: 15 years (partial withdrawals allowed from year 7). Max investment: ₹1.5 lakh/year.",
      "Triple tax benefit (EEE): Investment (80C), interest, and maturity amount are all tax-free.",
      "Best for: Ultra-safe long-term savings (20–30 years out). Not ideal if you need liquidity."
    ],
    visual: { emoji: "🔒", label: "EEE = Exempt-Exempt-Exempt" },
    quiz: {
      question: "What does EEE mean in the context of PPF taxation?",
      options: ["Extra-Extra-Extra returns", "Exempt at investment, interest, and maturity", "Effective-Efficient-Economic", "Equal-Equal-Equal tax slabs"],
      correct: 1,
      explanation: "EEE = Exempt-Exempt-Exempt: Your PPF investment is tax-exempt (80C), the interest earned is tax-free, and the maturity amount is also tax-free."
    }
  },
  {
    id: "insurance-basics",
    title: "Why Insurance ≠ Investment",
    category: "Insurance",
    categoryColor: "rose",
    duration: "2 min",
    points: [
      "Insurance is protection against risk, not a wealth-building tool. Never mix the two.",
      "Term insurance: Pure protection — pay small premium, get large cover (e.g., ₹1 crore cover for ₹8,000/year). Best option.",
      "Endowment/ULIP: Mix insurance + investment → bad returns (4–6%) + expensive charges. Avoid.",
      "Health insurance: ₹5–10 lakh cover is essential for everyone. Hospital bills can be financially devastating."
    ],
    visual: { emoji: "🛡️", label: "Cover first, invest separately" },
    quiz: {
      question: "Which type of life insurance gives you the maximum cover at the lowest premium?",
      options: ["Endowment Plan", "ULIP", "Term Insurance", "Whole Life Policy"],
      correct: 2,
      explanation: "Term insurance provides pure life cover — no investment component — so premiums are very low (₹8,000–15,000/year for ₹1 crore cover)."
    }
  },
  {
    id: "emergency-fund",
    title: "Emergency Fund — Your Financial Seatbelt",
    category: "Banking",
    categoryColor: "emerald",
    duration: "2 min",
    points: [
      "Emergency fund = 3–6 months of expenses kept liquid and accessible at all times.",
      "Purpose: Job loss, medical emergency, sudden travel, major repair — without going into debt.",
      "Where to keep it: High-yield savings account or liquid mutual fund (not FD — premature withdrawal has penalty).",
      "Build it before investing. This is step 1 of your financial journey."
    ],
    visual: { emoji: "🆘", label: "3–6 months expenses, always accessible" },
    quiz: {
      question: "If your monthly expenses are ₹25,000, what is the minimum emergency fund you should target?",
      options: ["₹25,000", "₹50,000", "₹75,000", "₹5,000"],
      correct: 2,
      explanation: "Minimum emergency fund = 3 months × ₹25,000 = ₹75,000. Ideally build up to 6 months (₹1.5 lakh) for stronger security."
    }
  },
  {
    id: "50-30-20",
    title: "The 50/30/20 Budgeting Rule",
    category: "Budgeting",
    categoryColor: "sky",
    duration: "2 min",
    points: [
      "50% Needs: Rent, groceries, bills, transport, EMIs — essentials you can't cut easily.",
      "30% Wants: Dining out, subscriptions, shopping, travel — enjoyment spending.",
      "20% Savings & Investments: SIPs, PPF, emergency fund, paying off extra debt.",
      "If your needs > 50% (common in expensive cities), reduce wants — never reduce savings."
    ],
    visual: { emoji: "🥧", label: "50 Needs · 30 Wants · 20 Savings" },
    quiz: {
      question: "You earn ₹40,000/month. How much should go to savings/investments in the 50/30/20 rule?",
      options: ["₹4,000", "₹8,000", "₹12,000", "₹20,000"],
      correct: 1,
      explanation: "20% of ₹40,000 = ₹8,000 should go to savings and investments every month. Even ₹500 SIPs compound significantly over time."
    }
  },
  {
    id: "nps",
    title: "NPS — Retirement Savings with Extra Tax Benefit",
    category: "Investing",
    categoryColor: "amber",
    duration: "2 min",
    points: [
      "NPS = National Pension System. A government-backed retirement account — you can't touch it until 60.",
      "Extra tax benefit: Additional ₹50,000 deduction under Section 80CCD(1B) beyond the ₹1.5L 80C limit.",
      "At 60, you must buy an annuity with 40% of the corpus. The remaining 60% is tax-free.",
      "Returns depend on market (equity NPS ~10–12% historically). Better than EPF for long-term if started early."
    ],
    visual: { emoji: "👴", label: "₹50K extra deduction + retirement" },
    quiz: {
      question: "What extra tax deduction does NPS provide beyond the ₹1.5 lakh 80C limit?",
      options: ["₹25,000", "₹50,000", "₹1 lakh", "₹75,000"],
      correct: 1,
      explanation: "Section 80CCD(1B) allows an additional ₹50,000 deduction for NPS contributions, over and above the ₹1.5 lakh 80C limit."
    }
  }
];

const CATEGORY_COLORS: Record<string, { badge: string; ring: string }> = {
  "Salary & Tax": { badge: "bg-violet-500/20 text-violet-300", ring: "border-violet-500/30" },
  "Credit": { badge: "bg-indigo-500/20 text-indigo-300", ring: "border-indigo-500/30" },
  "Banking": { badge: "bg-emerald-500/20 text-emerald-300", ring: "border-emerald-500/30" },
  "Investing": { badge: "bg-amber-500/20 text-amber-300", ring: "border-amber-500/30" },
  "Insurance": { badge: "bg-rose-500/20 text-rose-300", ring: "border-rose-500/30" },
  "Budgeting": { badge: "bg-sky-500/20 text-sky-300", ring: "border-sky-500/30" },
};

const CATEGORIES = ["All", "Salary & Tax", "Banking", "Investing", "Credit", "Insurance", "Budgeting"];

export default function Learn() {
  const [completed, setCompleted] = useState<Set<string>>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      return stored ? new Set(JSON.parse(stored)) : new Set();
    } catch {
      return new Set();
    }
  });
  const [activeLesson, setActiveLesson] = useState<Lesson | null>(null);
  const [quizState, setQuizState] = useState<"idle" | "answered">("idle");
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [filter, setFilter] = useState("All");

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...completed]));
  }, [completed]);

  const markComplete = (id: string) => {
    setCompleted(prev => new Set([...prev, id]));
  };

  const openLesson = (lesson: Lesson) => {
    setActiveLesson(lesson);
    setQuizState("idle");
    setSelectedOption(null);
  };

  const closeLesson = () => {
    setActiveLesson(null);
    setQuizState("idle");
    setSelectedOption(null);
  };

  const handleAnswer = (idx: number) => {
    if (quizState === "answered") return;
    setSelectedOption(idx);
    setQuizState("answered");
    if (idx === activeLesson?.quiz.correct) {
      markComplete(activeLesson.id);
    }
  };

  const filtered = filter === "All" ? LESSONS : LESSONS.filter(l => l.category === filter);
  const completedCount = completed.size;

  return (
    <div className="p-4 md:p-8 max-w-7xl mx-auto space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-white mb-2">Learning Hub</h1>
        <p className="text-slate-400">Bite-sized financial literacy for Indian freshers. Each under 2 minutes.</p>
      </div>

      {/* Progress Bar */}
      <div className="glass-panel rounded-2xl p-5">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Trophy className="w-5 h-5 text-amber-400" />
            <span className="text-white font-semibold">{completedCount} of {LESSONS.length} lessons complete</span>
          </div>
          <span className="text-slate-400 text-sm">{Math.round((completedCount / LESSONS.length) * 100)}%</span>
        </div>
        <div className="w-full bg-white/5 rounded-full h-2.5">
          <div
            className="h-2.5 rounded-full bg-gradient-to-r from-violet-600 to-indigo-500 transition-all duration-500"
            style={{ width: `${(completedCount / LESSONS.length) * 100}%` }}
          />
        </div>
        {completedCount === LESSONS.length && (
          <p className="text-emerald-400 text-sm mt-2 font-medium">🎉 You've completed all lessons! Financial literacy unlocked.</p>
        )}
      </div>

      {/* Category Filter */}
      <div className="flex gap-2 flex-wrap">
        {CATEGORIES.map(cat => (
          <button
            key={cat}
            onClick={() => setFilter(cat)}
            className={cn(
              "px-4 py-1.5 rounded-full text-sm font-medium transition-all",
              filter === cat
                ? "bg-violet-600/30 text-violet-200 border border-violet-500/40"
                : "text-slate-400 border border-white/10 hover:border-white/20 hover:text-slate-200"
            )}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Lesson Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((lesson) => {
          const done = completed.has(lesson.id);
          const colors = CATEGORY_COLORS[lesson.category];
          return (
            <button
              key={lesson.id}
              onClick={() => openLesson(lesson)}
              className={cn(
                "glass-panel rounded-2xl p-5 text-left hover:bg-white/5 transition-all group border",
                done ? "border-emerald-500/30" : "border-white/5"
              )}
            >
              <div className="flex items-start justify-between mb-3">
                <span className={cn("text-xs font-medium px-2.5 py-1 rounded-full", colors.badge)}>
                  {lesson.category}
                </span>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-500">{lesson.duration}</span>
                  {done
                    ? <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                    : <Circle className="w-5 h-5 text-slate-600 shrink-0" />
                  }
                </div>
              </div>
              <div className="text-2xl mb-2">{lesson.visual.emoji}</div>
              <h3 className="text-white font-semibold mb-1 group-hover:text-violet-300 transition-colors">{lesson.title}</h3>
              <p className="text-xs text-slate-500">{lesson.visual.label}</p>
              <div className="mt-3 flex items-center gap-1 text-violet-400 text-xs font-medium opacity-0 group-hover:opacity-100 transition-opacity">
                Start lesson <ChevronRight className="w-3 h-3" />
              </div>
            </button>
          );
        })}
      </div>

      {/* Lesson Modal */}
      {activeLesson && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
          <div className="w-full max-w-lg glass-panel rounded-3xl p-6 md:p-8 border border-white/10 overflow-y-auto max-h-[90vh]">
            {/* Modal Header */}
            <div className="flex items-start justify-between mb-5">
              <div>
                <span className={cn("text-xs font-medium px-2.5 py-1 rounded-full", CATEGORY_COLORS[activeLesson.category].badge)}>
                  {activeLesson.category}
                </span>
                <h2 className="text-xl font-bold text-white mt-2">{activeLesson.title}</h2>
              </div>
              <button onClick={closeLesson} className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white transition ml-3 shrink-0">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Visual */}
            <div className="text-center py-4 mb-5 bg-white/5 rounded-2xl">
              <div className="text-5xl mb-2">{activeLesson.visual.emoji}</div>
              <p className="text-violet-300 font-medium text-sm">{activeLesson.visual.label}</p>
            </div>

            {/* Key Points */}
            <div className="space-y-3 mb-6">
              {activeLesson.points.map((point, i) => (
                <div key={i} className="flex gap-3">
                  <div className="w-6 h-6 rounded-full bg-violet-500/20 text-violet-400 flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">
                    {i + 1}
                  </div>
                  <p className="text-slate-300 text-sm leading-relaxed">{point}</p>
                </div>
              ))}
            </div>

            {/* Quiz */}
            <div className="border-t border-white/10 pt-5">
              <div className="flex items-center gap-2 mb-3">
                <Lightbulb className="w-4 h-4 text-amber-400" />
                <span className="text-amber-400 font-semibold text-sm">Quick Quiz</span>
              </div>
              <p className="text-white font-medium mb-4 text-sm">{activeLesson.quiz.question}</p>

              <div className="space-y-2">
                {activeLesson.quiz.options.map((option, idx) => {
                  const isSelected = selectedOption === idx;
                  const isCorrect = idx === activeLesson.quiz.correct;
                  let optStyle = "border-white/10 text-slate-300 hover:border-violet-500/40 hover:bg-violet-500/10";
                  if (quizState === "answered") {
                    if (isCorrect) optStyle = "border-emerald-500/60 bg-emerald-500/15 text-emerald-300";
                    else if (isSelected) optStyle = "border-rose-500/60 bg-rose-500/15 text-rose-300";
                    else optStyle = "border-white/5 text-slate-500";
                  }
                  return (
                    <button
                      key={idx}
                      onClick={() => handleAnswer(idx)}
                      disabled={quizState === "answered"}
                      className={cn("w-full text-left px-4 py-3 rounded-xl border text-sm transition-all", optStyle)}
                    >
                      {option}
                    </button>
                  );
                })}
              </div>

              {quizState === "answered" && (
                <div className={cn(
                  "mt-4 p-4 rounded-xl text-sm",
                  selectedOption === activeLesson.quiz.correct
                    ? "bg-emerald-500/10 border border-emerald-500/30 text-emerald-300"
                    : "bg-amber-500/10 border border-amber-500/30 text-amber-300"
                )}>
                  <p className="font-semibold mb-1">
                    {selectedOption === activeLesson.quiz.correct ? "✅ Correct!" : "❌ Not quite — here's why:"}
                  </p>
                  <p className="leading-relaxed">{activeLesson.quiz.explanation}</p>
                </div>
              )}

              {quizState === "answered" && (
                <div className="mt-4 flex gap-3">
                  <button
                    onClick={closeLesson}
                    className="flex-1 py-2.5 rounded-xl bg-violet-600/30 border border-violet-500/40 text-violet-200 font-medium text-sm hover:bg-violet-600/50 transition"
                  >
                    {completed.has(activeLesson.id) ? "✓ Lesson Complete" : "Close"}
                  </button>
                  <button
                    onClick={() => { setQuizState("idle"); setSelectedOption(null); }}
                    className="p-2.5 rounded-xl border border-white/10 text-slate-400 hover:text-white hover:border-white/20 transition"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
