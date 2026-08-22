import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useRepositoryContext } from '../context/RepositoryContext';
import { API_BASE_URL } from '../config/apiConfig';
import {
  MessageSquareCode,
  Send,
  Sparkles,
  Bot,
  User as UserIcon,
  RefreshCw,
  FileCode,
  CheckCircle2,
  ArrowRight,
  Zap,
  Copy,
  Check,
  Terminal,
  Mic,
} from 'lucide-react';
import { motion } from 'framer-motion';

interface GroundedEvidence {
  type: string;
  file: string;
  symbol?: string;
  reason: string;
}

interface ChatMessage {
  id: string;
  sender: 'user' | 'assistant';
  content: string;
  timestamp: string;
  isVoiceQuery?: boolean;
  providerUsed?: string;
  isFallback?: boolean;
  intent?: string;
  confidence?: number;
  depthLevel?: 'QUICK' | 'NORMAL' | 'DEEP' | 'EXPERT';
  evidence?: GroundedEvidence[];
  nextActions?: { label: string; action: string; target?: string }[];
}

const CodeBlockRenderer: React.FC<{ code: string; language?: string }> = ({ code, language }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="my-3 rounded-xl border border-white/20 bg-void-950 overflow-hidden font-mono text-xs shadow-2xl">
      <div className="flex items-center justify-between px-3.5 py-2 bg-void-900 border-b border-white/10 text-[11px]">
        <span className="font-bold text-cyber-cyan flex items-center gap-1.5">
          <Terminal className="w-3.5 h-3.5 text-cyber-cyan" />
          {language || 'typescript'}
        </span>
        <button
          onClick={handleCopy}
          className="flex items-center gap-1 text-slate-300 hover:text-white px-2.5 py-1 rounded bg-white/5 hover:bg-white/10 transition-colors"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copied ? 'Copied' : 'Copy Code'}</span>
        </button>
      </div>
      <pre className="p-4 overflow-x-auto text-slate-100 leading-relaxed font-mono">
        <code>{code}</code>
      </pre>
    </div>
  );
};

const parseInlineMarkdown = (text: string): React.ReactNode => {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={i} className="font-bold text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code key={i} className="px-1.5 py-0.5 rounded bg-cyber-cyan/10 border border-cyber-cyan/30 text-cyber-cyan font-mono text-[11px] font-semibold">
          {part.slice(1, -1)}
        </code>
      );
    }
    return part;
  });
};

const FormattedMarkdown: React.FC<{ content: string }> = ({ content }) => {
  const codeBlockRegex = /```(\w+)?\n([\s\S]*?)```/g;
  const parts: { type: 'text' | 'code'; content: string; language?: string }[] = [];
  let lastIndex = 0;
  let match;

  while ((match = codeBlockRegex.exec(content)) !== null) {
    if (match.index > lastIndex) {
      parts.push({ type: 'text', content: content.substring(lastIndex, match.index) });
    }
    parts.push({ type: 'code', content: match[2].trim(), language: match[1] || 'typescript' });
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < content.length) {
    parts.push({ type: 'text', content: content.substring(lastIndex) });
  }

  return (
    <div className="space-y-2">
      {parts.map((part, pIdx) => {
        if (part.type === 'code') {
          return <CodeBlockRenderer key={pIdx} code={part.content} language={part.language} />;
        }

        const lines = part.content.split('\n');
        return (
          <div key={pIdx} className="font-sans text-xs leading-relaxed space-y-2">
            {lines.map((line, idx) => {
              const trimmed = line.trim();
              if (!trimmed) return <div key={idx} className="h-1" />;

              if (trimmed.startsWith('### ')) {
                const headerTitle = trimmed.replace(/^###\s+/, '').toUpperCase();
                let badgeColor = 'text-cyber-cyan border-cyber-cyan/30 bg-cyber-cyan/10';
                if (headerTitle.includes('FACTS')) badgeColor = 'text-cyber-cyan border-cyber-cyan/40 bg-cyber-cyan/15 font-bold';
                else if (headerTitle.includes('REASONING')) badgeColor = 'text-purple-400 border-purple-400/40 bg-purple-400/15 font-bold';
                else if (headerTitle.includes('RECOMMENDATION')) badgeColor = 'text-emerald-400 border-emerald-400/40 bg-emerald-400/15 font-bold';

                return (
                  <div key={idx} className="pt-3 pb-1">
                    <span className={`px-3 py-1 rounded-lg border font-mono text-xs inline-flex items-center gap-1.5 uppercase tracking-wider ${badgeColor}`}>
                      <span>{headerTitle}</span>
                    </span>
                  </div>
                );
              }
              if (trimmed.startsWith('## ')) {
                return (
                  <h2 key={idx} className="text-base font-mono font-bold text-white pt-2 pb-1 border-b border-white/10">
                    {parseInlineMarkdown(trimmed.replace(/^##\s+/, ''))}
                  </h2>
                );
              }

              if (trimmed.startsWith('> ')) {
                return (
                  <blockquote key={idx} className="p-3 rounded-xl bg-cyber-cyan/10 border-l-2 border-cyber-cyan text-slate-200 font-sans italic text-xs my-2">
                    {parseInlineMarkdown(trimmed.replace(/^>\s+/, ''))}
                  </blockquote>
                );
              }

              if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
                return (
                  <div key={idx} className="flex items-start gap-2 text-slate-200 pl-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-cyber-cyan mt-1.5 shrink-0" />
                    <span>{parseInlineMarkdown(trimmed.replace(/^[-*]\s+/, ''))}</span>
                  </div>
                );
              }

              return <p key={idx} className="text-slate-200">{parseInlineMarkdown(line)}</p>;
            })}
          </div>
        );
      })}
    </div>
  );
};

export const AiChatPage: React.FC = () => {
  const { currentRepo } = useRepositoryContext();
  const navigate = useNavigate();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputQuestion, setInputQuestion] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [reasoningMode, setReasoningMode] = useState<'FAST' | 'GROUNDED' | 'EXPERT'>('GROUNDED');

  const [aiStatus, setAiStatus] = useState<{
    provider: string;
    configured: boolean;
    available: boolean;
    model: string;
    reason?: string;
  } | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Web Speech API Voice-to-Text State
  const [isListening, setIsListening] = useState<boolean>(false);
  const [speechSupported, setSpeechSupported] = useState<boolean>(true);
  const [voiceStatusText, setVoiceStatusText] = useState<string>('Ready');
  const [isVoiceQuery, setIsVoiceQuery] = useState<boolean>(false);
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setSpeechSupported(false);
      setVoiceStatusText('Voice input unavailable');
    } else {
      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.lang = 'en-US';

      recognition.onstart = () => {
        setIsListening(true);
        setVoiceStatusText('Listening...');
      };

      recognition.onresult = (event: any) => {
        let transcript = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript;
        }
        if (transcript) {
          setInputQuestion(transcript);
          setIsVoiceQuery(true);
        }
      };

      recognition.onerror = (event: any) => {
        console.warn('Speech recognition error:', event.error);
        setIsListening(false);
        setVoiceStatusText(event.error === 'not-allowed' ? 'Microphone Permission Denied' : 'Voice input error');
      };

      recognition.onend = () => {
        setIsListening(false);
        setVoiceStatusText('Ready');
      };

      recognitionRef.current = recognition;
    }
  }, []);

  const toggleVoiceInput = () => {
    if (!speechSupported) {
      alert('SpeechRecognition API is not supported in this browser. Please type your query in the prompt deck.');
      return;
    }

    if (isListening) {
      recognitionRef.current?.stop();
    } else {
      try {
        recognitionRef.current?.start();
      } catch (e) {
        console.warn('Failed to start speech recognition:', e);
      }
    }
  };

  const quickActionPresets = [
    { label: '⚡ EXPLAIN BLAST RADIUS', prompt: 'Explain the blast radius and affected downstream modules if I modify this repository.' },
    { label: '🛡 WHY IS THIS HIGH RISK?', prompt: 'Why are high centrality files in this codebase classified as high risk?' },
    { label: '🧪 WHAT SHOULD I TEST?', prompt: 'What test suites and regression paths must I run before pushing changes?' },
    { label: '🔒 SAFEST WAY TO IMPLEMENT', prompt: 'What is the safest way to implement changes without breaking API contracts?' },
    { label: '🕸 SHOW DEPENDENCY PATH', prompt: 'Show the dependency call tree and layer propagation for core services.' },
  ];

  useEffect(() => {
    const fetchStatus = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/intelligence/ai-status`);
        if (res.ok) {
          const json = await res.json();
          if (json.success && json.data) {
            setAiStatus(json.data);
          }
        }
      } catch (err) {
        console.error('Failed to fetch AI status:', err);
      }
    };
    fetchStatus();
  }, []);

  const activeRepoFullName = currentRepo?.fullName;
  useEffect(() => {
    if (currentRepo) {
      setMessages([
        {
          id: `welcome-${currentRepo.name}`,
          sender: 'assistant',
          content: `DevMind AI Copilot ready for **${currentRepo.fullName}**. Ask any architectural, security, or blast radius question below.`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          providerUsed: aiStatus?.provider === 'gemini' ? `Gemini (${aiStatus.model})` : 'DevMind AST Grounded Engine',
          confidence: 0.99,
          depthLevel: 'QUICK',
          intent: 'GREETING',
        },
      ]);
    }
  }, [activeRepoFullName]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isSending]);

  const handleSendMessage = async (textToSend?: string) => {
    const question = textToSend || inputQuestion;
    if (!question.trim() || isSending) return;

    const userMsg: ChatMessage = {
      id: `usr-${Date.now()}`,
      sender: 'user',
      content: question,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      isVoiceQuery,
    };

    setMessages((prev) => [...prev, userMsg]);
    if (!textToSend) setInputQuestion('');
    setIsVoiceQuery(false);
    setIsSending(true);

    try {
      const sendRequest = async (retries = 1): Promise<Response> => {
        try {
          return await fetch(`${API_BASE_URL}/intelligence/chat`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              question,
              history: messages.map((m) => ({ role: m.sender, content: m.content })),
              reasoningMode,
            }),
          });
        } catch (err) {
          if (retries > 0) {
            await new Promise((r) => setTimeout(r, 1200));
            return sendRequest(retries - 1);
          }
          throw err;
        }
      };

      const res = await sendRequest(1);

      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          const botMsg: ChatMessage = {
            id: `bot-${Date.now()}`,
            sender: 'assistant',
            content: json.data.answer,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            providerUsed: json.data.providerUsed,
            isFallback: json.data.isFallback,
            intent: json.data.intent,
            confidence: json.data.confidence,
            depthLevel: json.data.depthLevel,
            evidence: json.data.evidence,
            nextActions: json.data.nextActions,
          };
          setMessages((prev) => [...prev, botMsg]);
        }
      } else {
        const errJson = await res.json().catch(() => ({}));
        setMessages((prev) => [
          ...prev,
          {
            id: `err-${Date.now()}`,
            sender: 'assistant',
            content: `⚠️ Backend AI Error (${res.status}): ${errJson?.message || res.statusText}`,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        ]);
      }
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          sender: 'assistant',
          content: `⚠️ Backend server offline on port 4000 (${err.message}).`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } finally {
      setIsSending(false);
    }
  };

  const handleActionClick = (actionType: string, _targetFile?: string) => {
    if (actionType === 'GRAPH' || actionType === 'SIMULATE') {
      navigate('/app/architecture');
    } else if (actionType === 'REFACTOR') {
      handleSendMessage('Give me a concrete refactoring plan for this repository');
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-10.5rem)] font-sans select-none space-y-4 max-w-6xl mx-auto w-full">
      {/* Top Header Bar */}
      <div className="flex items-center justify-between p-3.5 px-5 rounded-2xl bg-void-900/90 border border-white/15 shadow-xl backdrop-blur-xl shrink-0 font-mono">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-cyber-cyan text-void-950 flex items-center justify-center font-bold shadow-neon-glow">
            <MessageSquareCode className="w-4.5 h-4.5 text-void-950" />
          </div>
          <div>
            <div className="text-[10px] text-cyber-cyan font-bold uppercase tracking-wider flex items-center gap-1.5">
              <span>DEVMIND AI COPILOT</span>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
            </div>
            <div className="text-xs font-bold text-white flex items-center gap-2">
              <span>{currentRepo?.fullName || 'Active Repository'}</span>
            </div>
          </div>
        </div>

        {/* Center Mode Controls */}
        <div className="flex items-center gap-1 bg-void-950 p-1 rounded-xl border border-white/10 text-xs">
          <button
            onClick={() => setReasoningMode('FAST')}
            className={`px-3 py-1 rounded-lg transition-all font-semibold ${
              reasoningMode === 'FAST' ? 'bg-cyber-cyan text-void-950' : 'text-slate-400 hover:text-white'
            }`}
          >
            ⚡ Fast
          </button>
          <button
            onClick={() => setReasoningMode('GROUNDED')}
            className={`px-3 py-1 rounded-lg transition-all font-semibold ${
              reasoningMode === 'GROUNDED' ? 'bg-cyber-cyan text-void-950' : 'text-slate-400 hover:text-white'
            }`}
          >
            🎯 Grounded AST
          </button>
          <button
            onClick={() => setReasoningMode('EXPERT')}
            className={`px-3 py-1 rounded-lg transition-all font-semibold ${
              reasoningMode === 'EXPERT' ? 'bg-cyber-cyan text-void-950' : 'text-slate-400 hover:text-white'
            }`}
          >
            🧠 Expert
          </button>
        </div>

        {/* Right Status Indicator */}
        {aiStatus && (
          <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-void-950 border border-white/10 text-xs font-mono">
            <Sparkles className="w-3.5 h-3.5 text-cyber-cyan" />
            <div className="flex items-center gap-1.5">
              <span className="text-slate-400 font-bold">AI MODE:</span>
              <span className={aiStatus.provider === 'local' || !aiStatus.configured ? 'text-amber-400 font-extrabold' : 'text-white font-extrabold'}>
                {aiStatus.provider === 'local' || !aiStatus.configured ? 'LOCAL FALLBACK (AST Engine)' : 'Gemini 3.6'}
              </span>
              <span className="text-emerald-400 font-bold">● ONLINE</span>
            </div>
          </div>
        )}
      </div>

      {/* Main Conversation Stream */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-5 bg-void-900/80 border border-white/15 rounded-2xl space-y-4 shadow-2xl backdrop-blur-xl font-sans min-h-[220px]">
        {messages.map((msg) => (
          <motion.div
            key={msg.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className={`flex gap-3 ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            {msg.sender === 'assistant' && (
              <div className="w-8 h-8 rounded-xl bg-cyber-cyan text-void-950 flex items-center justify-center shrink-0 shadow-neon-glow font-bold">
                <Bot className="w-4.5 h-4.5 text-void-950" />
              </div>
            )}

            <div
              className={`max-w-3xl rounded-2xl p-4 space-y-3 text-xs leading-relaxed shadow-lg ${
                msg.sender === 'user'
                  ? 'bg-cyber-cyan/20 text-white border border-cyber-cyan/40 rounded-tr-none'
                  : 'bg-void-950/95 text-slate-200 border border-white/15 rounded-tl-none'
              }`}
            >
            {/* Meta Strip */}
            <div className="flex items-center justify-between border-b border-white/10 pb-1.5 text-[10px] font-mono text-slate-400">
              <div className="flex items-center gap-2">
                <span className="font-bold text-white">{msg.sender === 'user' ? 'You' : 'DevMind Copilot'}</span>
                {msg.isVoiceQuery && (
                  <span className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/40 text-[9px] uppercase font-mono font-bold flex items-center gap-1">
                    <Mic className="w-2.5 h-2.5 text-rose-400 animate-pulse" />
                    <span>Voice Query</span>
                  </span>
                )}
                {msg.intent && (
                  <span className="px-1.5 py-0.5 rounded bg-cyber-cyan/10 border border-cyber-cyan/30 text-cyber-cyan text-[9px] uppercase font-mono">
                    {msg.intent}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                {msg.confidence && (
                  <span className="text-[10px] font-mono text-emerald-400 font-semibold flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" /> {Math.round(msg.confidence * 100)}% Grounded
                  </span>
                )}
                <span>{msg.timestamp}</span>
              </div>
            </div>

              <FormattedMarkdown content={msg.content} />

              {/* Grounded Evidence Pills */}
              {msg.evidence && msg.evidence.length > 0 && (
                <div className="pt-2 border-t border-white/10 space-y-1.5">
                  <div className="text-[10px] font-mono text-slate-400 flex items-center gap-1 uppercase font-bold">
                    <FileCode className="w-3 h-3 text-cyber-cyan" />
                    <span>AST Evidence ({msg.evidence.length} Files Examined):</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {msg.evidence.map((ev, idx) => (
                      <div
                        key={idx}
                        className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-void-900 border border-white/10 text-[10px] font-mono text-slate-200"
                      >
                        <span className="text-cyber-cyan font-bold">{ev.file}</span>
                        {ev.symbol && <span className="text-slate-400">({ev.symbol})</span>}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Action Buttons */}
              {msg.nextActions && msg.nextActions.length > 0 && (
                <div className="flex items-center gap-2 pt-2 border-t border-white/5">
                  {msg.nextActions.map((act, idx) => (
                    <button
                      key={idx}
                      onClick={() => handleActionClick(act.action, act.target)}
                      className="px-2.5 py-1 rounded-lg bg-cyber-cyan/15 hover:bg-cyber-cyan/30 border border-cyber-cyan/40 text-cyber-cyan text-[10px] font-mono font-bold flex items-center gap-1 transition-all"
                    >
                      <span>{act.label}</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {msg.sender === 'user' && (
              <div className="w-8 h-8 rounded-xl bg-purple-600/30 border border-purple-500/50 flex items-center justify-center text-purple-300 shrink-0 font-bold font-mono">
                <UserIcon className="w-4 h-4" />
              </div>
            )}
          </motion.div>
        ))}

        {isSending && (
          <div className="flex items-center gap-2.5 text-xs font-mono text-cyber-cyan p-3 bg-void-950 border border-cyber-cyan/30 rounded-xl w-fit shadow-neon-glow">
            <RefreshCw className="w-4 h-4 animate-spin text-cyber-cyan" />
            <span>DevMind AI parsing repository AST & generating grounded analysis...</span>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* PROMINENT, LARGE, HIGHLY-VISIBLE AI COMMAND INPUT DECK */}
      <div className="space-y-3 shrink-0 pt-1">
        {/* Quick Action Chips */}
        <div className="flex items-center gap-2 overflow-x-auto font-mono text-xs px-1">
          <span className="text-[11px] uppercase text-cyber-cyan shrink-0 flex items-center gap-1.5 font-bold">
            <Zap className="w-3.5 h-3.5 text-cyber-cyan" />
            <span>Quick Prompts:</span>
          </span>
          {quickActionPresets.map((preset, pIdx) => (
            <button
              key={pIdx}
              onClick={() => handleSendMessage(preset.prompt)}
              className="px-3.5 py-1.5 rounded-xl bg-void-900 border border-white/20 hover:border-cyber-cyan text-slate-200 hover:text-cyber-cyan transition-all shrink-0 font-semibold text-xs shadow-md"
            >
              {preset.label}
            </button>
          ))}
        </div>

        {/* LARGE EXPANDED CYBER PROMPT DECK */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSendMessage();
          }}
          className="p-4 sm:p-5 rounded-2xl bg-void-900 border-2 border-cyber-cyan shadow-neon-glow flex items-center gap-4 backdrop-blur-2xl relative"
        >
          <div className="flex-1 flex flex-col justify-center">
            <textarea
              rows={2}
              placeholder="Ask DevMind AI anything about this codebase (e.g. architecture, security, performance)..."
              value={inputQuestion}
              onChange={(e) => setInputQuestion(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={isSending}
              className="w-full bg-transparent text-sm font-mono text-white placeholder-slate-400 focus:outline-none resize-none leading-relaxed font-medium"
            />
            <div className="flex items-center justify-between pt-1 border-t border-white/10 text-[11px] font-mono text-slate-400">
              <div className="flex items-center gap-3">
                <span className="flex items-center gap-1.5 text-cyber-cyan">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>100% Repository-Grounded Context Active</span>
                </span>
                {isListening && (
                  <span className="text-rose-400 font-bold flex items-center gap-1 animate-pulse">
                    <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping inline-block" />
                    <span>Listening to Voice Input...</span>
                  </span>
                )}
              </div>
              <span className="hidden sm:inline">Press Enter to send (Shift + Enter for new line)</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Microphone Voice Input Button */}
            <button
              type="button"
              onClick={toggleVoiceInput}
              title={speechSupported ? `Voice Input (${voiceStatusText})` : 'Voice Input Unsupported'}
              className={`p-3.5 rounded-xl border transition-all flex items-center justify-center font-mono text-xs font-bold ${
                isListening
                  ? 'bg-rose-500/20 text-rose-400 border-rose-500/50 shadow-neon-glow animate-pulse'
                  : 'bg-void-950 text-slate-300 border-white/15 hover:border-cyber-cyan hover:text-cyber-cyan'
              }`}
            >
              {isListening ? <Mic className="w-5 h-5 text-rose-400 animate-bounce" /> : <Mic className="w-5 h-5" />}
            </button>

            <button
              type="submit"
              disabled={!inputQuestion.trim() || isSending}
              className="px-6 py-3.5 rounded-xl bg-cyber-cyan text-void-950 font-mono font-bold text-sm hover:bg-cyan-300 disabled:opacity-50 transition-all flex items-center gap-2 shadow-neon-glow shrink-0 uppercase tracking-wide"
            >
              <Send className="w-4 h-4 text-void-950" />
              <span>Ask AI</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
