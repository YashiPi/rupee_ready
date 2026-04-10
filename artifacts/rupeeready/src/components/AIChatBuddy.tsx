import { useState, useRef, useEffect, useCallback } from "react";
import { useAuth } from "@clerk/react";
import { MessageCircle, X, Send, Trash2, Sparkles, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

const BASE_URL = import.meta.env.BASE_URL.replace(/\/$/, "");
const MAX_HISTORY = 20;
const RATE_LIMIT_MS = 60 * 60 * 1000;

const SUGGESTED_PROMPTS = [
  "Old or new tax regime for me?",
  "Am I saving enough?",
  "Where should I invest ₹5,000?",
  "What is TDS?",
  "How do I improve my CIBIL score?",
];

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  id: string;
}

function storageKey(userId: string) {
  return `rr_ai_chat_history_${userId}`;
}

function loadHistory(userId: string): ChatMessage[] {
  try {
    const raw = localStorage.getItem(storageKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(-MAX_HISTORY) : [];
  } catch {
    return [];
  }
}

function saveHistory(userId: string, messages: ChatMessage[]) {
  try {
    localStorage.setItem(storageKey(userId), JSON.stringify(messages.slice(-MAX_HISTORY)));
  } catch {}
}

function getRateLimitResetAt(userId: string): number {
  try {
    const raw = localStorage.getItem(`rr_ai_rate_reset_${userId}`);
    return raw ? parseInt(raw, 10) : 0;
  } catch {
    return 0;
  }
}

function setRateLimitResetAt(userId: string) {
  try {
    localStorage.setItem(`rr_ai_rate_reset_${userId}`, String(Date.now() + RATE_LIMIT_MS));
  } catch {}
}

function clearRateLimitResetAt(userId: string) {
  try {
    localStorage.removeItem(`rr_ai_rate_reset_${userId}`);
  } catch {}
}

export function AIChatBuddy() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [streamingContent, setStreamingContent] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [rateLimited, setRateLimited] = useState(false);
  const [rateLimitSecondsLeft, setRateLimitSecondsLeft] = useState(0);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const rateLimitTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const { getToken, userId } = useAuth();

  useEffect(() => {
    if (!userId) return;
    setMessages(loadHistory(userId));
    const resetAt = getRateLimitResetAt(userId);
    if (resetAt && Date.now() < resetAt) {
      setRateLimited(true);
      setRateLimitSecondsLeft(Math.ceil((resetAt - Date.now()) / 1000));
    }
  }, [userId]);

  useEffect(() => {
    if (!rateLimited) {
      if (rateLimitTimerRef.current) {
        clearInterval(rateLimitTimerRef.current);
        rateLimitTimerRef.current = null;
      }
      return;
    }
    rateLimitTimerRef.current = setInterval(() => {
      if (!userId) return;
      const resetAt = getRateLimitResetAt(userId);
      const left = Math.ceil((resetAt - Date.now()) / 1000);
      if (left <= 0) {
        setRateLimited(false);
        setRateLimitSecondsLeft(0);
        clearRateLimitResetAt(userId);
        if (rateLimitTimerRef.current) {
          clearInterval(rateLimitTimerRef.current);
          rateLimitTimerRef.current = null;
        }
      } else {
        setRateLimitSecondsLeft(left);
      }
    }, 5000);
    return () => {
      if (rateLimitTimerRef.current) {
        clearInterval(rateLimitTimerRef.current);
        rateLimitTimerRef.current = null;
      }
    };
  }, [rateLimited, userId]);

  useEffect(() => {
    if (open && messages.length === 0) {
      inputRef.current?.focus();
    }
  }, [open]);

  useEffect(() => {
    if (open) {
      setTimeout(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
      }, 50);
    }
  }, [messages, streamingContent, open]);

  const sendMessage = useCallback(
    async (text: string) => {
      const userMessage = text.trim();
      if (!userMessage || streaming || !userId) return;

      setError(null);

      const newUserMsg: ChatMessage = {
        role: "user",
        content: userMessage,
        id: `user-${Date.now()}`,
      };

      setMessages((prev) => {
        const updated = [...prev, newUserMsg];
        saveHistory(userId, updated);
        return updated;
      });
      setInput("");
      setStreaming(true);
      setStreamingContent("");

      const history = messages.map((m) => ({ role: m.role, content: m.content }));

      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const token = await getToken();
        const res = await fetch(`${BASE_URL}/api/gemini/chat`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
          body: JSON.stringify({ message: userMessage, history }),
          signal: controller.signal,
        });

        if (res.status === 429) {
          setRateLimitResetAt(userId);
          setRateLimited(true);
          setRateLimitSecondsLeft(Math.ceil(RATE_LIMIT_MS / 1000));
          setStreaming(false);
          setStreamingContent("");
          return;
        }

        if (!res.ok) {
          setError("Something went wrong. Please try again.");
          setStreaming(false);
          return;
        }

        const reader = res.body?.getReader();
        if (!reader) {
          setError("Stream not available. Please try again.");
          setStreaming(false);
          return;
        }

        const decoder = new TextDecoder();
        let accumulated = "";
        let sseBuffer = "";

        function processSSEBuffer(): boolean {
          let finished = false;
          let start = 0;
          while (true) {
            const end = sseBuffer.indexOf("\n\n", start);
            if (end === -1) break;
            const block = sseBuffer.slice(start, end);
            start = end + 2;
            for (const line of block.split("\n")) {
              if (!line.startsWith("data: ")) continue;
              const data = line.slice(6).trim();
              if (!data) continue;
              try {
                const parsed = JSON.parse(data);
                if (parsed.done) {
                  finished = true;
                } else if (parsed.error) {
                  setError(parsed.error);
                  setStreamingContent("");
                  setStreaming(false);
                  finished = true;
                } else if (parsed.content) {
                  accumulated += parsed.content;
                  setStreamingContent(accumulated);
                }
              } catch {}
            }
            if (finished) break;
          }
          sseBuffer = sseBuffer.slice(start);
          return finished;
        }

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          sseBuffer += decoder.decode(value, { stream: true });
          const finished = processSSEBuffer();
          if (finished) {
            const assistantMsg: ChatMessage = {
              role: "assistant",
              content: accumulated,
              id: `assistant-${Date.now()}`,
            };
            setMessages((prev) => {
              const updated = [...prev, assistantMsg];
              if (userId) saveHistory(userId, updated);
              return updated;
            });
            setStreamingContent("");
            setStreaming(false);
            return;
          }
        }
      } catch (err: any) {
        if (err.name !== "AbortError") {
          setError("Connection error. Please try again.");
        }
        setStreamingContent("");
        setStreaming(false);
      }
    },
    [messages, streaming, getToken, userId]
  );

  function handleSend() {
    sendMessage(input);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }

  function handleClear() {
    if (streaming && abortRef.current) {
      abortRef.current.abort();
    }
    setMessages([]);
    setStreamingContent("");
    setStreaming(false);
    setError(null);
    setRateLimited(false);
    setRateLimitSecondsLeft(0);
    if (userId) {
      localStorage.removeItem(storageKey(userId));
    }
  }

  const showSuggestions = messages.length === 0 && !streaming;

  return (
    <>
      <button
        onClick={() => setOpen((v) => !v)}
        className={cn(
          "fixed bottom-6 right-6 z-50 w-14 h-14 rounded-full flex items-center justify-center shadow-lg transition-all duration-200",
          "bg-gradient-to-br from-violet-600 to-indigo-600 hover:opacity-90",
          "shadow-[0_0_20px_rgba(124,58,237,0.5)] hover:shadow-[0_0_30px_rgba(124,58,237,0.7)]"
        )}
        aria-label="Open AI Finance Buddy"
      >
        {open ? (
          <ChevronDown className="w-6 h-6 text-white" />
        ) : (
          <MessageCircle className="w-6 h-6 text-white" />
        )}
      </button>

      <div
        className={cn(
          "fixed bottom-24 right-6 z-50 w-[360px] max-w-[calc(100vw-2rem)] rounded-2xl overflow-hidden flex flex-col transition-all duration-300",
          "border border-white/10 shadow-2xl",
          "bg-[#0d0a2e]/95 backdrop-blur-xl",
          open ? "opacity-100 translate-y-0 pointer-events-auto" : "opacity-0 translate-y-4 pointer-events-none"
        )}
        style={{ height: "520px" }}
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-white/10 bg-gradient-to-r from-violet-600/20 to-indigo-600/10">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-violet-600 to-indigo-600 flex items-center justify-center shadow-[0_0_10px_rgba(124,58,237,0.5)]">
            <Sparkles className="w-4 h-4 text-white" />
          </div>
          <div className="flex-1">
            <div className="text-sm font-semibold text-white">Finance Buddy</div>
            <div className="text-xs text-violet-300">Powered by Gemini AI</div>
          </div>
          {messages.length > 0 && (
            <button
              onClick={handleClear}
              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 transition"
              title="Clear chat"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
          <button
            onClick={() => setOpen(false)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-white/5 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3 scroll-smooth">
          {messages.length === 0 && !streaming && (
            <div className="text-center pt-4">
              <div className="text-2xl mb-2">💸</div>
              <p className="text-slate-300 text-sm font-medium">Ask me anything about money!</p>
              <p className="text-slate-500 text-xs mt-1">I know India's tax rules, investments, and more.</p>
            </div>
          )}

          {messages.map((msg) => (
            <div
              key={msg.id}
              className={cn(
                "flex",
                msg.role === "user" ? "justify-end" : "justify-start"
              )}
            >
              <div
                className={cn(
                  "max-w-[85%] px-3 py-2 rounded-xl text-sm leading-relaxed",
                  msg.role === "user"
                    ? "bg-gradient-to-br from-violet-600/80 to-indigo-600/80 text-white rounded-tr-sm"
                    : "bg-white/5 text-slate-200 rounded-tl-sm border border-white/5"
                )}
              >
                {msg.content}
              </div>
            </div>
          ))}

          {streaming && (
            <div className="flex justify-start">
              <div className="max-w-[85%] px-3 py-2 rounded-xl rounded-tl-sm text-sm leading-relaxed bg-white/5 text-slate-200 border border-white/5">
                {streamingContent ? (
                  <>
                    {streamingContent}
                    <span className="inline-block ml-1 w-1.5 h-3 bg-violet-400 rounded-sm animate-pulse" />
                  </>
                ) : (
                  <span className="flex gap-1 items-center h-4">
                    <span className="w-1.5 h-1.5 bg-violet-400 rounded-full animate-bounce [animation-delay:0ms]" />
                    <span className="w-1.5 h-1.5 bg-violet-400 rounded-full animate-bounce [animation-delay:150ms]" />
                    <span className="w-1.5 h-1.5 bg-violet-400 rounded-full animate-bounce [animation-delay:300ms]" />
                  </span>
                )}
              </div>
            </div>
          )}

          {rateLimited && (
            <div className="mx-auto max-w-[90%] px-3 py-2 rounded-xl text-sm text-amber-300 bg-amber-500/10 border border-amber-500/20 text-center">
              You've reached your limit for this hour.{" "}
              {rateLimitSecondsLeft > 0
                ? `Try again in ${Math.ceil(rateLimitSecondsLeft / 60)} min.`
                : "Come back soon!"}
            </div>
          )}

          {error && (
            <div className="mx-auto max-w-[90%] px-3 py-2 rounded-xl text-sm text-rose-300 bg-rose-500/10 border border-rose-500/20 text-center">
              {error}
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {showSuggestions && (
          <div className="px-4 pb-2 flex flex-wrap gap-2">
            {SUGGESTED_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                onClick={() => sendMessage(prompt)}
                className="text-xs px-2.5 py-1.5 rounded-full border border-violet-500/30 text-violet-300 hover:bg-violet-600/10 hover:border-violet-500/60 transition"
              >
                {prompt}
              </button>
            ))}
          </div>
        )}

        <div className="px-4 pb-4 pt-2 border-t border-white/10">
          <div className="flex items-center gap-2">
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask about money, tax, investments..."
              disabled={streaming || rateLimited}
              className={cn(
                "flex-1 px-3 py-2 rounded-xl text-sm bg-white/5 border border-white/10 text-slate-200 placeholder-slate-500",
                "focus:outline-none focus:border-violet-500/50 focus:bg-white/8 transition",
                (streaming || rateLimited) && "opacity-50 cursor-not-allowed"
              )}
            />
            <button
              onClick={handleSend}
              disabled={!input.trim() || streaming || rateLimited}
              className={cn(
                "w-9 h-9 rounded-xl flex items-center justify-center transition",
                input.trim() && !streaming && !rateLimited
                  ? "bg-gradient-to-br from-violet-600 to-indigo-600 text-white hover:opacity-90 shadow-[0_0_10px_rgba(124,58,237,0.4)]"
                  : "bg-white/5 text-slate-600 cursor-not-allowed"
              )}
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
