import { useState, useRef, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import {
  MessageCircle,
  Send,
  User,
  Sparkles,
  CalendarClock,
  FileText,
  Wallet,
  Briefcase,
  UserPlus,
  Info,
  Wifi} from 'lucide-react';

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

const QUICK_COMMANDS = [
  { icon: <CalendarClock className="w-4 h-4" />, text: "Today's Schedule" },
  { icon: <FileText className="w-4 h-4" />, text: 'Pending Applications' },
  { icon: <Wallet className="w-4 h-4" />, text: 'Donation Summary' },
  { icon: <Briefcase className="w-4 h-4" />, text: 'Active Programs' },
  { icon: <UserPlus className="w-4 h-4" />, text: 'Recent Beneficiaries' },
];

const AI_CAPABILITIES = [
  'Query beneficiary records and enrollment status',
  'Retrieve program schedules and activity logs',
  'Summarize recent donations and donor activity',
  'Check pending applications and review queues',
  'Provide quick operational summaries on demand',
];

export function WhatsAppAssistantPage() {
  const { profile } = useAuth();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const sendMessage = useCallback(
    async (text: string) => {
      if (!text.trim() || loading) return;

      const userMessage: ChatMessage = { role: 'user', content: text };
      setMessages((prev) => [...prev, userMessage]);
      setInput('');
      setLoading(true);

      try {
        const { data, error } = await supabase.functions.invoke(
          'whatsapp-ai-assistant',
          { body: { message: text, action: 'chat' } },
        );

        if (error) throw error;

        const content =
          (data && (data.message || data.response || data.reply)) ||
          (typeof data === 'string' ? data : '');

        if (content) {
          setMessages((prev) => [
            ...prev,
            { role: 'assistant', content: String(content) },
          ]);
        } else {
          setMessages((prev) => [
            ...prev,
            {
              role: 'assistant',
              content:
                "I received your message but couldn't generate a response. Please try rephrasing your question.",
            },
          ]);
        }
      } catch {
        setMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            content:
              "I'm having trouble connecting to the assistant service right now. Please try again in a moment. If the issue persists, contact your system administrator.",
          },
        ]);
      } finally {
        setLoading(false);
      }
    },
    [loading],
  );

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-earth-800 flex items-center gap-2">
          <MessageCircle className="w-6 h-6 text-brand-600" /> WhatsApp AI
          Assistant
        </h1>
        <p className="text-earth-500 text-sm mt-0.5">
          Chat with the Empower Hope AI assistant to get instant operational
          insights.
        </p>
      </div>

      {/* Connection status */}
      <div className="card p-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="relative">
            <span className="absolute -top-1 -right-1 w-3 h-3 bg-success-500 rounded-full border-2 border-white animate-pulse" />
            <div className="w-10 h-10 rounded-full bg-success-50 text-success-600 flex items-center justify-center">
              <Wifi className="w-5 h-5" />
            </div>
          </div>
          <div>
            <p className="text-sm font-semibold text-earth-800">
              WhatsApp Connected
            </p>
            <p className="text-xs text-earth-500">
              {profile?.full_name
                ? `Signed in as ${profile.full_name}`
                : 'Assistant is online and ready'}
            </p>
          </div>
        </div>
        <span className="badge bg-success-50 text-success-700 border-success-200">
          Connected
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Chat */}
        <div className="lg:col-span-2 card flex flex-col h-[600px]">
          <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-earth-50/50">
            {messages.length === 0 && (
              <div className="flex flex-col items-center justify-center h-full text-center">
                <div className="p-4 bg-brand-50 rounded-2xl mb-4">
                  <MessageCircle className="w-10 h-10 text-brand-600" />
                </div>
                <h3 className="text-lg font-bold text-earth-800">
                  Empower Hope Assistant
                </h3>
                <p className="text-sm text-earth-500 mt-1 max-w-sm">
                  Ask about schedules, applications, donations, programs, or
                  beneficiaries. Try a quick command below to get started.
                </p>
              </div>
            )}

            {messages.map((msg, idx) => (
              <div
                key={idx}
                className={`flex gap-3 ${
                  msg.role === 'user' ? 'justify-end' : 'justify-start'
                }`}
              >
                {msg.role === 'assistant' && (
                  <div className="flex-shrink-0 w-8 h-8 rounded-full bg-brand-100 text-brand-600 flex items-center justify-center">
                    <MessageCircle className="w-4 h-4" />
                  </div>
                )}
                <div
                  className={`max-w-[80%] px-4 py-3 rounded-2xl ${
                    msg.role === 'user'
                      ? 'bg-brand-600 text-white rounded-tr-sm'
                      : 'bg-white text-earth-800 rounded-tl-sm shadow-sm border border-earth-100'
                  }`}
                >
                  <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
                </div>
                {msg.role === 'user' && (
                  <div className="flex-shrink-0 w-8 h-8 rounded-full bg-brand-600 text-white flex items-center justify-center">
                    <User className="w-4 h-4" />
                  </div>
                )}
              </div>
            ))}

            {loading && (
              <div className="flex gap-3 justify-start">
                <div className="flex-shrink-0 w-8 h-8 rounded-full bg-brand-100 text-brand-600 flex items-center justify-center">
                  <MessageCircle className="w-4 h-4" />
                </div>
                <div className="bg-white px-4 py-3 rounded-2xl rounded-tl-sm shadow-sm border border-earth-100">
                  <div className="flex gap-1">
                    <div
                      className="w-2 h-2 bg-earth-400 rounded-full animate-bounce"
                      style={{ animationDelay: '0ms' }}
                    />
                    <div
                      className="w-2 h-2 bg-earth-400 rounded-full animate-bounce"
                      style={{ animationDelay: '150ms' }}
                    />
                    <div
                      className="w-2 h-2 bg-earth-400 rounded-full animate-bounce"
                      style={{ animationDelay: '300ms' }}
                    />
                  </div>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Input */}
          <div className="border-t border-earth-100 p-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                sendMessage(input);
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Type a message..."
                className="input flex-1"
                disabled={loading}
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                className="btn-primary"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>

        {/* Sidebar */}
        <div className="space-y-5">
          {/* Quick commands */}
          <div className="card p-4">
            <h3 className="text-sm font-semibold text-earth-800 mb-3 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-brand-600" /> Quick Commands
            </h3>
            <div className="space-y-2">
              {QUICK_COMMANDS.map((cmd) => (
                <button
                  key={cmd.text}
                  onClick={() => sendMessage(cmd.text)}
                  disabled={loading}
                  className="w-full flex items-center gap-2 p-2.5 bg-earth-50 hover:bg-brand-50 rounded-lg text-sm text-earth-700 hover:text-brand-700 transition-colors text-left disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {cmd.icon}
                  <span>{cmd.text}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Info panel */}
          <div className="card p-4">
            <h3 className="text-sm font-semibold text-earth-800 mb-3 flex items-center gap-2">
              <Info className="w-4 h-4 text-brand-600" /> AI Capabilities
            </h3>
            <ul className="space-y-2">
              {AI_CAPABILITIES.map((cap) => (
                <li
                  key={cap}
                  className="flex items-start gap-2 text-sm text-earth-600"
                >
                  <span className="text-brand-500 mt-1">•</span>
                  <span>{cap}</span>
                </li>
              ))}
            </ul>
            <div className="mt-4 p-3 bg-brand-50 rounded-lg">
              <p className="text-xs text-brand-700">
                <Sparkles className="w-3.5 h-3.5 inline mr-1" />
                The assistant uses natural language to query live platform data
                and returns concise, actionable responses.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
