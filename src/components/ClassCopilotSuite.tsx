import React, { useState, useEffect, useRef } from 'react';
import { 
  Bot, 
  Send, 
  StopCircle, 
  Languages, 
  GraduationCap, 
  BookOpen, 
  HelpCircle, 
  FileText, 
  CheckCircle2, 
  Sparkles, 
  Loader2, 
  Plus, 
  Trash2, 
  Pin, 
  Search, 
  Edit2, 
  Copy, 
  AlertCircle,
  FileCheck2,
  ListTodo,
  Brain,
  MessageSquare,
  Wifi,
  WifiOff,
  Server,
  Cpu,
  Activity,
  ShieldCheck,
  Zap,
  RotateCw
} from 'lucide-react';
import { OllamaService, OllamaStatus } from '../services/OllamaService';

interface Props {
  token: string;
  userId: string;
  userEmail: string;
}

interface Message {
  sender: 'user' | 'assistant';
  text: string;
  timestamp: string;
}

interface ChatSession {
  id: string;
  title: string;
  messages: Message[];
  pinned: boolean;
  updatedAt: number;
}

export default function ClassCopilotSuite({ token, userId, userEmail }: Props) {
  const [activeSubTab, setActiveSubTab] = useState<'tutor' | 'teacher' | 'translator' | 'weak_topics' | 'practice'>('tutor');

  // Offline Mode & Ollama Engine State
  const [isOfflineMode, setIsOfflineMode] = useState<boolean>(() => {
    const saved = localStorage.getItem('offline_mode');
    return saved !== null ? saved === 'true' : true;
  });
  const [onlineProvider, setOnlineProvider] = useState<'gemini' | 'chatgpt' | 'claude' | 'deepseek' | 'mistral' | 'openrouter'>('gemini');
  const [offlineModel, setOfflineModel] = useState<'gemma4' | 'llama' | 'qwen' | 'mistral'>('gemma4');

  const [ollamaStatus, setOllamaStatus] = useState<OllamaStatus | null>(null);
  const [checkingOllama, setCheckingOllama] = useState<boolean>(false);

  // Chat State
  const [chatSessions, setChatSessions] = useState<ChatSession[]>([]);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputPrompt, setInputPrompt] = useState<string>('');
  const [isStreaming, setIsStreaming] = useState<boolean>(false);
  const [searchChatQuery, setSearchChatQuery] = useState<string>('');
  const abortControllerRef = useRef<AbortController | null>(null);
  const chatBottomRef = useRef<HTMLDivElement | null>(null);

  // Feature Generator States
  const [teacherType, setTeacherType] = useState<'lesson_plan' | 'question_bank' | 'exam_paper' | 'rubric'>('lesson_plan');
  const [translationMode, setTranslationMode] = useState<'bilingual' | 'urdu' | 'english'>('bilingual');
  const [featurePrompt, setFeaturePrompt] = useState<string>('');
  const [contextDocument, setContextDocument] = useState<string>('');
  const [featureLoading, setFeatureLoading] = useState<boolean>(false);
  const [featureResult, setFeatureResult] = useState<any | null>(null);
  const [copied, setCopied] = useState<boolean>(false);

  // Check Ollama Health & Status
  const checkOllamaEngine = async () => {
    setCheckingOllama(true);
    try {
      const baseUrl = localStorage.getItem('ollama_base_url') || 'http://127.0.0.1:11434';
      const model = localStorage.getItem('ollama_model') || 'gemma4';
      const status = await OllamaService.checkStatus(baseUrl, model);
      setOllamaStatus(status);
    } catch (e) {
      setOllamaStatus(null);
    } finally {
      setCheckingOllama(false);
    }
  };

  useEffect(() => {
    checkOllamaEngine();
  }, [isOfflineMode]);

  const toggleOfflineMode = () => {
    const nextVal = !isOfflineMode;
    setIsOfflineMode(nextVal);
    localStorage.setItem('offline_mode', nextVal.toString());
  };

  // Load chat sessions
  const fetchChatSessions = async () => {
    try {
      const res = await fetch('/api/chats', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setChatSessions(data);
        if (data.length > 0 && !activeChatId) {
          setActiveChatId(data[0].id);
          setMessages(data[0].messages || []);
        }
      }
    } catch (e) {
      console.error('Failed to load chats:', e);
    }
  };

  useEffect(() => {
    fetchChatSessions();
  }, [token]);

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Start new chat session
  const handleNewChat = () => {
    const newId = `chat_${Date.now()}`;
    const newChat: ChatSession = {
      id: newId,
      title: 'New Study Session',
      messages: [
        {
          sender: 'assistant',
          text: isOfflineMode 
            ? 'Hello! I am Prioris AI running in 100% Offline Mode (Gemma 4). How can I assist with your studies today?' 
            : 'Hello! I am Prioris AI Assistant connected to Online Cloud AI. How can I help you today?',
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }
      ],
      pinned: false,
      updatedAt: Date.now()
    };
    setChatSessions([newChat, ...chatSessions]);
    setActiveChatId(newId);
    setMessages(newChat.messages);
  };

  // Save active chat messages to backend
  const saveChatMessages = async (chatId: string, updatedMsgs: Message[], title?: string) => {
    try {
      await fetch('/api/chats', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          id: chatId,
          title: title || 'Study Session',
          messages: updatedMsgs
        })
      });
    } catch (e) {
      console.error('Error saving chat:', e);
    }
  };

  // Send message in Student Tutor Chat
  const handleSendMessage = async () => {
    if (!inputPrompt.trim() || isStreaming) return;

    const userText = inputPrompt.trim();
    setInputPrompt('');

    const newMsg: Message = {
      sender: 'user',
      text: userText,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    const updated = [...messages, newMsg];
    setMessages(updated);

    let currentChatId = activeChatId;
    if (!currentChatId) {
      currentChatId = `chat_${Date.now()}`;
      setActiveChatId(currentChatId);
    }

    // Append placeholder for assistant response
    const assistantMsg: Message = {
      sender: 'assistant',
      text: '',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setMessages((prev) => [...prev, assistantMsg]);
    setIsStreaming(true);

    if (isOfflineMode) {
      // Direct Local Ollama Route
      const baseUrl = localStorage.getItem('ollama_base_url') || 'http://127.0.0.1:11434';
      const model = localStorage.getItem('ollama_model') || 'gemma4';
      const temp = parseFloat(localStorage.getItem('ollama_temp') || '0.7');
      const maxTokens = parseInt(localStorage.getItem('ollama_max_tokens') || '4096', 10);

      const promptWithContext = `System: You are Prioris AI Assistant, an expert educational tutor operating 100% offline via local Gemma 4. Provide clear, structured, step-by-step explanations.\n\nUser: ${userText}`;

      let streamedText = '';

      try {
        await OllamaService.generateResponseStream(
          promptWithContext,
          (chunk) => {
            streamedText += chunk;
            setMessages((prev) => {
              const last = [...prev];
              if (last.length > 0 && last[last.length - 1].sender === 'assistant') {
                last[last.length - 1].text = streamedText;
              }
              return last;
            });
          },
          { baseUrl, model, temperature: temp, maxTokens }
        );

        const finalMsgs = [...updated, { ...assistantMsg, text: streamedText }];
        saveChatMessages(currentChatId, finalMsgs, userText.slice(0, 30));
      } catch (err: any) {
        setMessages((prev) => [
          ...prev.slice(0, -1),
          {
            sender: 'assistant',
            text: `⚠️ Offline AI Error: Could not reach Ollama server at ${baseUrl}. Please ensure Ollama is running locally ('ollama serve') with model '${model}'.`,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          }
        ]);
      } finally {
        setIsStreaming(false);
      }
    } else {
      // Online Cloud AI Route
      abortControllerRef.current = new AbortController();

      try {
        const response = await fetch('/api/ai/stream', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          signal: abortControllerRef.current.signal,
          body: JSON.stringify({
            prompt: userText,
            system: 'You are Prioris AI Assistant. Provide clear, step-by-step educational explanations in plain English.'
          })
        });

        if (!response.ok || !response.body) {
          throw new Error('Streaming failed');
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder('utf-8');
        let streamedText = '';

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;

          const chunk = decoder.decode(value, { stream: true });
          const lines = chunk.split('\n');

          for (const line of lines) {
            if (line.startsWith('data: ')) {
              try {
                const data = JSON.parse(line.replace('data: ', ''));
                if (data.token) {
                  streamedText += data.token;
                  setMessages((prev) => {
                    const last = [...prev];
                    if (last.length > 0 && last[last.length - 1].sender === 'assistant') {
                      last[last.length - 1].text = streamedText;
                    }
                    return last;
                  });
                }
              } catch {}
            }
          }
        }

        const finalMsgs = [...updated, { ...assistantMsg, text: streamedText }];
        saveChatMessages(currentChatId, finalMsgs, userText.slice(0, 30));
      } catch (err: any) {
        if (err.name !== 'AbortError') {
          setMessages((prev) => [
            ...prev.slice(0, -1),
            {
              sender: 'assistant',
              text: '⚠️ Cloud AI Connection Error: Failed to generate online response. Switch to Offline Mode to use local Ollama.',
              timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
            }
          ]);
        }
      } finally {
        setIsStreaming(false);
        abortControllerRef.current = null;
      }
    }
  };

  const handleStopStream = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    setIsStreaming(false);
  };

  // Run feature generators (Teacher Assistant, Translation, Weak Topics, Practice)
  const handleRunFeature = async (featureName: any, extraPayload: any = {}) => {
    setFeatureLoading(true);
    setFeatureResult(null);

    const baseUrl = localStorage.getItem('ollama_base_url') || 'http://127.0.0.1:11434';
    const model = localStorage.getItem('ollama_model') || 'gemma4';

    try {
      const res = await fetch('/api/ai/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          feature: featureName,
          prompt: featurePrompt,
          contextText: contextDocument,
          subType: teacherType,
          translationMode,
          mode: isOfflineMode ? 'offline' : 'online',
          providerId: isOfflineMode ? 'ollama' : 'cloud',
          modelId: model,
          ...extraPayload
        })
      });

      const data = await res.json();
      if (res.ok && data.success) {
        setFeatureResult(data.data);
      } else if (isOfflineMode) {
        // Fallback to direct client-side Ollama call if backend route isn't available
        const systemPrompt = `Task: ${featureName}\nType: ${teacherType}\nPrompt: ${featurePrompt}\nContext: ${contextDocument}\nPlease respond in JSON format.`;
        const directResponse = await OllamaService.generateResponse(systemPrompt, { baseUrl, model });
        try {
          setFeatureResult(JSON.parse(directResponse));
        } catch {
          setFeatureResult(directResponse);
        }
      } else {
        setFeatureResult({
          error: data.error || 'Failed to execute feature. Verify AI server connection.'
        });
      }
    } catch (e: any) {
      if (isOfflineMode) {
        try {
          const systemPrompt = `Task: ${featureName}\nPrompt: ${featurePrompt}\nPlease provide structured output.`;
          const directResponse = await OllamaService.generateResponse(systemPrompt, { baseUrl, model });
          try {
            setFeatureResult(JSON.parse(directResponse));
          } catch {
            setFeatureResult(directResponse);
          }
        } catch (ollamaErr: any) {
          setFeatureResult({ error: `Offline Error: ${ollamaErr.message || 'Local Ollama is offline'}` });
        }
      } else {
        setFeatureResult({ error: `AI Execution Error: ${e.message}` });
      }
    } finally {
      setFeatureLoading(false);
    }
  };

  const handleCopyResult = () => {
    if (!featureResult) return;
    navigator.clipboard.writeText(
      typeof featureResult === 'string' ? featureResult : JSON.stringify(featureResult, null, 2)
    );
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-6">
      {/* Enterprise Offline Mode Header Switch & Status Bar */}
      <div className="bg-surface dark:bg-surface-container border border-outline-variant/40 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 shadow-sm">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={toggleOfflineMode}
            className={`px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-2 transition-all cursor-pointer shadow-sm ${
              isOfflineMode
                ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                : 'bg-primary text-white hover:bg-primary-container'
            }`}
          >
            {isOfflineMode ? (
              <>
                <Server className="w-4 h-4" />
                <span>Offline Mode: ACTIVE</span>
              </>
            ) : (
              <>
                <Wifi className="w-4 h-4" />
                <span>Online Cloud AI</span>
              </>
            )}
          </button>

          <div className="hidden md:flex items-center gap-2 text-xs text-on-surface-variant font-medium">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>
              {isOfflineMode
                ? 'Routing AI requests locally via Ollama (Gemma 4)'
                : 'Routing AI requests via Cloud API Gateway'}
            </span>
          </div>
        </div>

        {/* Engine Status Pills */}
        <div className="flex items-center gap-2 flex-wrap text-xs">
          {isOfflineMode ? (
            <>
              <span className={`px-2.5 py-1 rounded-xl text-[11px] font-bold flex items-center gap-1.5 border ${
                ollamaStatus?.running
                  ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                  : 'bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/30'
              }`}>
                {ollamaStatus?.running ? <CheckCircle2 className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
                <span>{ollamaStatus?.running ? `Ollama Ready (${ollamaStatus.responseTimeMs}ms)` : 'Ollama Unreachable'}</span>
              </span>

              <span className="px-2.5 py-1 rounded-xl bg-surface-container-high text-on-surface text-[11px] font-mono font-bold border border-outline-variant/30 flex items-center gap-1">
                <Cpu className="w-3.5 h-3.5 text-primary" />
                <span>{ollamaStatus?.selectedModel || 'Gemma 4'}</span>
              </span>

              <button
                type="button"
                onClick={checkOllamaEngine}
                disabled={checkingOllama}
                className="p-1.5 bg-surface-container hover:bg-surface-container-high rounded-xl text-on-surface-variant transition-colors"
                title="Refresh Ollama Engine Status"
              >
                <RotateCw className={`w-3.5 h-3.5 ${checkingOllama ? 'animate-spin' : ''}`} />
              </button>
            </>
          ) : (
            <span className="px-2.5 py-1 rounded-xl bg-primary/10 text-primary border border-primary/20 text-[11px] font-bold flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-amber-500" />
              <span>Cloud Engine Active</span>
            </span>
          )}
        </div>
      </div>

      {/* Class Copilot / FuturoVerse AI Architecture Taxonomy Selector */}
      <div className="bg-surface dark:bg-surface-container border border-outline-variant/40 rounded-2xl p-4 space-y-3 shadow-xs">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-primary" />
            <span className="text-xs font-black uppercase tracking-wider text-on-surface">
              Class Copilot / FuturoVerse AI Architecture Taxonomy
            </span>
          </div>
          <span className="text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20">
            {isOfflineMode ? 'Air-Gapped Offline Mode' : 'Cloud Online Channel'}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
          {/* Online AI Providers */}
          <div className={`p-3.5 rounded-xl border transition-all ${
            !isOfflineMode 
              ? 'bg-primary/5 border-primary/40 shadow-2xs' 
              : 'bg-surface-container-low border-outline-variant/30 opacity-75'
          }`}>
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <Wifi className="w-3.5 h-3.5 text-primary" />
                <span className="text-xs font-bold text-on-surface">Online AI Providers</span>
              </div>
              {!isOfflineMode && (
                <span className="text-[10px] font-mono font-bold text-primary bg-primary/10 px-2 py-0.5 rounded-full">
                  Active: {onlineProvider.toUpperCase()}
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[
                { id: 'gemini', label: 'Gemini' },
                { id: 'chatgpt', label: 'ChatGPT' },
                { id: 'claude', label: 'Claude' },
                { id: 'deepseek', label: 'DeepSeek' },
                { id: 'mistral', label: 'Mistral' },
                { id: 'openrouter', label: 'OpenRouter' }
              ].map((prov) => (
                <button
                  key={prov.id}
                  type="button"
                  onClick={() => {
                    setIsOfflineMode(false);
                    setOnlineProvider(prov.id as any);
                    localStorage.setItem('offline_mode', 'false');
                  }}
                  className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold transition-all cursor-pointer ${
                    !isOfflineMode && onlineProvider === prov.id
                      ? 'bg-primary text-white shadow-2xs scale-105'
                      : 'bg-surface dark:bg-surface-container-high text-on-surface-variant hover:text-on-surface border border-outline-variant/30'
                  }`}
                >
                  {prov.label}
                </button>
              ))}
            </div>
          </div>

          {/* Offline AI Ollama Models */}
          <div className={`p-3.5 rounded-xl border transition-all ${
            isOfflineMode 
              ? 'bg-emerald-500/10 border-emerald-500/40 shadow-2xs' 
              : 'bg-surface-container-low border-outline-variant/30 opacity-75'
          }`}>
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <Server className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span className="text-xs font-bold text-on-surface">Offline AI (Ollama Local)</span>
              </div>
              {isOfflineMode && (
                <span className="text-[10px] font-mono font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-full">
                  Active: {offlineModel.toUpperCase()}
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[
                { id: 'gemma4', label: 'Gemma 4' },
                { id: 'llama', label: 'Llama' },
                { id: 'qwen', label: 'Qwen' },
                { id: 'mistral', label: 'Mistral' }
              ].map((mod) => (
                <button
                  key={mod.id}
                  type="button"
                  onClick={() => {
                    setIsOfflineMode(true);
                    setOfflineModel(mod.id as any);
                    localStorage.setItem('offline_mode', 'true');
                    localStorage.setItem('ollama_model', mod.id);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold transition-all cursor-pointer ${
                    isOfflineMode && offlineModel === mod.id
                      ? 'bg-emerald-600 text-white shadow-2xs scale-105'
                      : 'bg-surface dark:bg-surface-container-high text-on-surface-variant hover:text-on-surface border border-outline-variant/30'
                  }`}
                >
                  {mod.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* MAIN PRIORIS AI ASSISTANT CHAT INTERFACE */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 min-h-[550px] lg:h-[720px]">
        {/* Chat Sessions History Sidebar */}
        <div className="lg:col-span-1 bg-surface dark:bg-surface-container rounded-2xl border border-outline-variant/60 p-4 flex flex-col justify-between max-h-[220px] lg:max-h-none lg:h-full">
          <div className="space-y-3 flex-1 flex flex-col min-h-0">
            <button
              onClick={handleNewChat}
              className="w-full py-2.5 px-4 bg-primary text-white font-bold text-xs rounded-xl hover:bg-primary-container transition-all flex items-center justify-center gap-2 shadow-sm cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>New AI Session</span>
            </button>

            <div className="relative shrink-0">
              <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-on-surface-variant" />
              <input
                type="text"
                placeholder="Search chats..."
                value={searchChatQuery}
                onChange={(e) => setSearchChatQuery(e.target.value)}
                className="w-full text-xs pl-8 pr-3 py-2 bg-surface-container-low rounded-xl border border-outline-variant/40 focus:outline-none focus:ring-2 focus:ring-primary/20 text-on-surface"
              />
            </div>

            <div className="flex-1 overflow-y-auto space-y-1.5 pr-1 min-h-0">
              {chatSessions
                .filter((s) => s.title.toLowerCase().includes(searchChatQuery.toLowerCase()))
                .map((session) => (
                  <div
                    key={session.id}
                    onClick={() => {
                      setActiveChatId(session.id);
                      setMessages(session.messages || []);
                    }}
                    className={`p-2.5 rounded-xl border text-xs font-medium cursor-pointer transition-all flex items-center justify-between group ${
                      activeChatId === session.id
                        ? 'bg-primary-container/20 border-primary text-primary font-bold'
                        : 'bg-surface-container-low/40 border-outline-variant/30 hover:bg-surface-container text-on-surface-variant'
                    }`}
                  >
                    <div className="flex items-center gap-2 truncate">
                      <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{session.title}</span>
                    </div>
                    {session.pinned && <Pin className="w-3 h-3 text-primary shrink-0" />}
                  </div>
                ))}
            </div>
          </div>
        </div>

        {/* Main Chat Interface */}
        <div className="lg:col-span-3 bg-surface dark:bg-surface-container rounded-2xl border border-outline-variant/60 flex flex-col h-[520px] sm:h-[600px] lg:h-full overflow-hidden">
          <div className="p-4 border-b border-outline-variant/30 flex items-center justify-between bg-surface-container-low/30">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-primary/10 rounded-xl text-primary">
                <Bot className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-sm text-on-surface">Prioris AI Assistant</h3>
                  <span className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full border ${
                    isOfflineMode
                      ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
                      : 'bg-primary/10 text-primary border-primary/20'
                  }`}>
                    {isOfflineMode ? 'Offline Ollama (Gemma 4)' : 'Online Cloud AI'}
                  </span>
                </div>
                <p className="text-[11px] text-on-surface-variant">
                  {isOfflineMode ? 'Air-gapped local model inference' : 'Connected to cloud AI models'}
                </p>
              </div>
            </div>
          </div>

          {/* Chat Message Scroll Box */}
          <div className="flex-1 p-4 overflow-y-auto space-y-4">
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center max-w-sm mx-auto space-y-3 py-12">
                <Bot className="w-12 h-12 text-primary/40" />
                <h4 className="font-bold text-base text-on-surface">Ask Prioris AI Assistant Anything</h4>
                <p className="text-xs text-on-surface-variant leading-relaxed">
                  Type any prompt, question, topic, or concept to receive instant AI assistance.
                </p>
              </div>
            ) : (
              messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`flex ${m.sender === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl p-4 text-xs leading-relaxed space-y-1 ${
                      m.sender === 'user'
                        ? 'bg-primary text-white rounded-br-none shadow-sm'
                        : 'bg-surface-container-high/60 text-on-surface rounded-bl-none border border-outline-variant/30'
                    }`}
                  >
                    <p className="whitespace-pre-wrap">{m.text || (isStreaming && idx === messages.length - 1 ? 'Streaming response from local Gemma 4 engine...' : '')}</p>
                    <span className={`text-[9px] block text-right opacity-70`}>
                      {m.timestamp}
                    </span>
                  </div>
                </div>
              ))
            )}
            <div ref={chatBottomRef} />
          </div>

          {/* Chat Input Box */}
          <div className="p-4 border-t border-outline-variant/30 bg-surface-container-low/30 flex items-center gap-3">
            <input
              type="text"
              placeholder={isOfflineMode ? "Ask AI Assistant (Routing via Local Ollama Gemma 4)..." : "Ask AI Assistant (Online Cloud)..."}
              value={inputPrompt}
              onChange={(e) => setInputPrompt(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
              disabled={isStreaming}
              className="flex-1 px-4 py-3 bg-surface rounded-xl border border-outline-variant/50 text-xs text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/20"
            />

            {isStreaming ? (
              <button
                onClick={handleStopStream}
                className="px-4 py-3 bg-red-500 text-white font-bold text-xs rounded-xl hover:bg-red-600 transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <StopCircle className="w-4 h-4" />
                <span>Stop</span>
              </button>
            ) : (
              <button
                onClick={handleSendMessage}
                disabled={!inputPrompt.trim()}
                className="px-5 py-3 bg-primary text-white font-bold text-xs rounded-xl hover:bg-primary-container disabled:opacity-50 transition-colors flex items-center gap-1.5 cursor-pointer shadow-sm"
              >
                <Send className="w-4 h-4" />
                <span>Send</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* MAIN PRIORIS AI ASSISTANT CHAT INTERFACE END */}
    </div>
  );
}

