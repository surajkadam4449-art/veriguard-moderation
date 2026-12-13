import React, { useState } from 'react';
import { Bot, Send, X } from 'lucide-react';
import { useModeration } from '../context/ModerationContext';

interface ChatMessage {
  role: 'user' | 'model';
  text: string;
}

export function ChatbotDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { cases, uiLanguage } = useModeration();
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'model',
      text: 'Ask about moderation policy thresholds, English/Hindi/Marathi triage rules, official platform API write permissions, or escalation guidelines.',
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!open) return null;

  const activeMetrics = {
    total: cases.length,
    highRisk: cases.filter((c) => c.riskLevel === 'High').length,
    pending: cases.filter((c) => c.status === 'pending').length,
  };

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || loading) return;

    const userText = input.trim();
    setInput('');
    setErrorMsg(null);
    const nextHistory: ChatMessage[] = [...messages, { role: 'user', text: userText }];
    setMessages(nextHistory);
    setLoading(true);

    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: userText,
          history: nextHistory,
          uiLanguage,
          activeMetrics,
        }),
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(err.error || 'Failed to get AI assistant response');
      }
      const data = (await res.json()) as { reply: string };
      setMessages((prev) => [...prev, { role: 'model', text: data.reply }]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to reach AI assistant');
    } finally {
      setLoading(false);
    }
  };

  return (
    <aside
      aria-label="AI Moderation Assistant"
      className="fixed right-4 bottom-4 z-50 w-[380px] max-w-[calc(100vw-2rem)] bg-white border border-slate-200 rounded-xl shadow-xl flex flex-col overflow-hidden"
    >
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 bg-slate-900 text-white">
        <div className="flex items-center gap-2">
          <Bot className="w-4 h-4 text-blue-300" />
          <h3 className="text-sm font-semibold">AI Moderation Assistant</h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close AI Moderation Assistant"
          className="p-1 text-slate-300 hover:text-white rounded"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="h-80 overflow-y-auto p-4 space-y-3 bg-slate-50">
        {messages.map((msg, idx) => (
          <div
            key={idx}
            className={`text-sm rounded-lg px-3.5 py-2.5 leading-relaxed ${
              msg.role === 'user'
                ? 'bg-blue-700 text-white ml-8'
                : 'bg-white border border-slate-200 text-slate-800 mr-6'
            }`}
          >
            {msg.text}
          </div>
        ))}
        {loading && (
          <div className="text-xs text-slate-500 italic px-1">Analyzing policy context...</div>
        )}
        {errorMsg && (
          <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-md px-3 py-2">
            {errorMsg}
          </div>
        )}
      </div>

      <form onSubmit={sendMessage} className="p-3 border-t border-slate-200 bg-white flex gap-2">
        <label htmlFor="chatbot-input" className="sr-only">
          Ask moderation assistant
        </label>
        <input
          id="chatbot-input"
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about PII, TikTok scopes, Hindi flags..."
          className="flex-1 text-sm px-3 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          aria-label="Send message"
          className="px-3.5 py-2 bg-blue-700 text-white rounded-lg hover:bg-blue-800 disabled:opacity-50 transition-colors"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </aside>
  );
}
