const LAST_CHECK_KEY = "rr_notif_last_check";
const LAST_DAILY_KEY = "rr_notif_last_daily";
const NOTIF_KEY = "rr_notifications";
const BASE_URL = import.meta.env.BASE_URL.replace(/\/$/, "");

interface NotifPrefs {
  dailyReminder: boolean;
  budgetWarning: boolean;
  billAlert: boolean;
}

function getPrefs(): NotifPrefs {
  try {
    const raw = localStorage.getItem(NOTIF_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return { dailyReminder: true, budgetWarning: true, billAlert: false };
}

export async function requestNotificationPermission(): Promise<boolean> {
  if (!("Notification" in window)) return false;
  if (Notification.permission === "granted") return true;
  if (Notification.permission === "denied") return false;
  const result = await Notification.requestPermission();
  return result === "granted";
}

export function canNotify(): boolean {
  return "Notification" in window && Notification.permission === "granted";
}

function sendNotification(title: string, body: string, icon?: string) {
  if (!canNotify()) return;
  try {
    new Notification(title, {
      body,
      icon: icon ?? "/favicon.ico",
      badge: "/favicon.ico",
    });
  } catch {}
}

async function apiFetch(token: string | null, path: string) {
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });
  if (!res.ok) throw new Error(`${res.status}`);
  return res.json();
}

export async function runNotificationChecks(getToken: () => Promise<string | null>) {
  if (!canNotify()) return;

  const prefs = getPrefs();
  const now = Date.now();
  const lastCheck = parseInt(localStorage.getItem(LAST_CHECK_KEY) ?? "0");

  if (now - lastCheck < 15 * 60 * 1000) return;
  localStorage.setItem(LAST_CHECK_KEY, String(now));

  const token = await getToken();

  if (prefs.dailyReminder) {
    const lastDaily = parseInt(localStorage.getItem(LAST_DAILY_KEY) ?? "0");
    if (now - lastDaily > 20 * 60 * 60 * 1000) {
      localStorage.setItem(LAST_DAILY_KEY, String(now));
      const hour = new Date().getHours();
      if (hour >= 7 && hour <= 22) {
        sendNotification(
          "RupeeReady Daily Check-in 💰",
          "Track today's expenses and stay on top of your money goals."
        );
      }
    }
  }

  if (prefs.budgetWarning) {
    try {
      const summary = await apiFetch(token, "/api/dashboard-summary");
      const budgets: Array<{ category: string; spent: number; limit: number }> =
        summary?.budgetBreakdown ?? [];
      for (const b of budgets) {
        if (b.limit > 0) {
          const pct = (b.spent / b.limit) * 100;
          if (pct >= 100) {
            sendNotification(
              `Budget exceeded: ${b.category} ⚠️`,
              `You've spent ₹${Math.round(b.spent).toLocaleString("en-IN")} of your ₹${Math.round(b.limit).toLocaleString("en-IN")} limit.`
            );
          } else if (pct >= 80) {
            sendNotification(
              `Budget warning: ${b.category}`,
              `You've used ${Math.round(pct)}% of your ₹${Math.round(b.limit).toLocaleString("en-IN")} budget.`
            );
          }
        }
      }
    } catch {}
  }

  if (prefs.billAlert) {
    try {
      const subs: Array<{ name: string; nextBillingDate: string; amountInr: number }> =
        await apiFetch(token, "/api/subscriptions");
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      for (const sub of subs) {
        const due = new Date(sub.nextBillingDate);
        due.setHours(0, 0, 0, 0);
        const daysUntil = Math.round((due.getTime() - today.getTime()) / 86400000);
        if (daysUntil >= 0 && daysUntil <= 3) {
          const when =
            daysUntil === 0 ? "today" : daysUntil === 1 ? "tomorrow" : `in ${daysUntil} days`;
          sendNotification(
            `Bill due ${when}: ${sub.name}`,
            `₹${sub.amountInr.toLocaleString("en-IN")} will be charged ${when}.`
          );
        }
      }
    } catch {}
  }
}
