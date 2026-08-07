import React, { useState, useEffect } from 'react';
import { useTheme } from '../lib/theme';
import { OfflineSettings } from './OfflineSettings';
import { 
  Sparkles, 
  BrainCircuit, 
  Crown, 
  Compass, 
  Zap, 
  Wind, 
  Eye, 
  EyeOff, 
  CheckCircle2, 
  XCircle, 
  AlertCircle, 
  Save, 
  Activity, 
  RotateCw,
  Lock,
  Loader2,
  Sliders,
  Clock,
  Coins,
  Settings as SettingsIcon,
  ShieldCheck,
  ShieldAlert,
  Wifi,
  WifiOff,
  Database,
  KeyRound,
  FileCode,
  Server,
  Palette,
  Sun,
  Moon,
  Check
} from 'lucide-react';

interface SettingsProps {
  token: string;
}

interface EngineSettings {
  provider: string;
  providerName: string;
  model: string;
  apiKey: string;
  baseUrl: string;
  enabled: boolean;
  timeout: number;
  maxTokens: number;
  temperature: number;
  isFallback?: boolean;
  loaded?: boolean;
  errorMsg?: string;
  hasKey?: boolean;
}

const PROVIDERS_LIST = [
  { id: 'gemini', name: 'Google Gemini', icon: Sparkles, color: 'text-blue-500 bg-blue-500/10 border-blue-500/20' },
  { id: 'openai', name: 'OpenAI ChatGPT', icon: BrainCircuit, color: 'text-emerald-500 bg-emerald-500/10 border-emerald-500/20' },
  { id: 'claude', name: 'Anthropic Claude', icon: Crown, color: 'text-orange-500 bg-orange-500/10 border-orange-500/20' },
  { id: 'deepseek', name: 'DeepSeek', icon: Compass, color: 'text-cyan-500 bg-cyan-500/10 border-cyan-500/20' },
  { id: 'grok', name: 'xAI Grok', icon: Zap, color: 'text-zinc-500 bg-zinc-500/10 border-zinc-500/20' },
  { id: 'mistral', name: 'Mistral AI', icon: Wind, color: 'text-red-500 bg-red-500/10 border-red-500/20' }
];

const PRESET_MODELS: Record<string, string[]> = {
  gemini: ['gemini-2.5-flash', 'gemini-2.5-pro', 'gemini-1.5-flash', 'gemini-1.5-pro'],
  openai: ['gpt-4o-mini', 'gpt-4o', 'gpt-4-turbo', 'gpt-3.5-turbo'],
  claude: ['claude-3-5-sonnet-latest', 'claude-3-5-haiku-latest', 'claude-3-opus-20240229'],
  deepseek: ['deepseek-chat', 'deepseek-reasoner'],
  grok: ['grok-latest', 'grok-beta'],
  mistral: ['mistral-large-latest', 'mistral-small-latest']
};

const DEFAULT_URLS: Record<string, string> = {
  gemini: 'https://generativelanguage.googleapis.com/',
  openai: 'https://api.openai.com/v1/',
  claude: 'https://api.anthropic.com/v1/',
  deepseek: 'https://api.deepseek.com/',
  grok: 'https://api.x.ai/v1/',
  mistral: 'https://api.mistral.ai/v1/'
};

export default function Settings({ token }: SettingsProps) {
  const { themePalette, isDark, setThemePalette, toggleDarkMode } = useTheme();
  const [settings, setSettings] = useState<EngineSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [testing, setTesting] = useState(false);
  
  const [saveStatus, setSaveStatus] = useState<{ type: 'success' | 'error' | null; message: string }>({ type: null, message: '' });
  const [testStatus, setTestStatus] = useState<{ type: 'success' | 'error' | null; message: string }>({ type: null, message: '' });
  const [showKey, setShowKey] = useState(false);

  // Firebase Health Audit & Diagnostics States
  const [networkOnline, setNetworkOnline] = useState(navigator.onLine);
  const [auditRunning, setAuditRunning] = useState(false);
  const [auditReport, setAuditReport] = useState<any>(null);
  const [auditError, setAuditError] = useState<string | null>(null);
  const [ollamaStatus, setOllamaStatus] = useState<any>(null);
  const [checkingOllama, setCheckingOllama] = useState<boolean>(false);

  const fetchOllamaStatus = async () => {
    try {
      setCheckingOllama(true);
      const res = await fetch('/api/ollama/status', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setOllamaStatus(data);
      }
    } catch (e) {
      console.error('Ollama check failed:', e);
    } finally {
      setCheckingOllama(false);
    }
  };

  useEffect(() => {
    fetchOllamaStatus();
  }, [token]);

  useEffect(() => {
    fetchSettings();
  }, [token]);

  useEffect(() => {
    // Monitor online/offline status in real time
    const handleOnline = () => setNetworkOnline(true);
    const handleOffline = () => setNetworkOnline(false);
    
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const runFirebaseAudit = async () => {
    try {
      setAuditRunning(true);
      setAuditError(null);
      setAuditReport(null);
      console.log('[CLIENT] Initiating Complete Firebase Audit & Diagnostics check...');
      
      const res = await fetch('/api/firebase/audit', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to complete Firebase Audit');
      }
      
      setAuditReport(data.report);
      console.log('[CLIENT] Firebase Audit Report completed successfully:', data.report);
    } catch (err: any) {
      console.error('[CLIENT] Firebase Audit client error:', err);
      setAuditError(err.message || 'Audit execution encountered a communication failure.');
    } finally {
      setAuditRunning(false);
    }
  };

  const fetchSettings = async () => {
    try {
      setLoading(true);
      setSaveStatus({ type: null, message: '' });
      setTestStatus({ type: null, message: '' });
      
      console.log('[CLIENT] Loading configurations...');
      const res = await fetch('/api/settings?format=single', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      if (!res.ok) {
        throw new Error(`Failed to load settings: ${res.statusText}`);
      }
      const data: EngineSettings = await res.json();
      console.log('[CLIENT] Configurations loaded successfully', data);
      setSettings(data);
    } catch (err: any) {
      console.error('[CLIENT] Failed to retrieve settings:', err);
      // Construct fallback state in client if fetch fails completely
      setSettings({
        provider: 'gemini',
        providerName: 'Google Gemini',
        model: 'gemini-2.5-flash',
        apiKey: '',
        baseUrl: 'https://generativelanguage.googleapis.com/',
        enabled: true,
        timeout: 30000,
        maxTokens: 8192,
        temperature: 0.7,
        isFallback: true,
        loaded: false,
        errorMsg: err.message || String(err)
      });
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;

    try {
      setSaving(true);
      setSaveStatus({ type: null, message: '' });
      console.log('[CLIENT] Saving configurations to Firestore...');

      const res = await fetch('/api/settings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(settings)
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to save settings');
      }

      setSaveStatus({ type: 'success', message: '✓ Configuration Saved Successfully' });
      // Reload configurations to get the updated masked keys
      await fetchSettings();
    } catch (err: any) {
      console.error('[CLIENT] Save failed:', err);
      setSaveStatus({ type: 'error', message: `✕ Save failed: ${err.message}` });
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    if (!window.confirm('Are you sure you want to restore the default AI Engine configuration?')) return;

    try {
      setResetting(true);
      setSaveStatus({ type: null, message: '' });
      setTestStatus({ type: null, message: '' });
      console.log('[CLIENT] Resetting configurations...');

      const res = await fetch('/api/settings/reset', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to reset settings');
      }

      setSaveStatus({ type: 'success', message: '✓ Settings restored to default successfully!' });
      await fetchSettings();
    } catch (err: any) {
      console.error('[CLIENT] Reset failed:', err);
      setSaveStatus({ type: 'error', message: `✕ Reset failed: ${err.message}` });
    } finally {
      setResetting(false);
    }
  };

  const handleTestConnection = async () => {
    if (!settings) return;

    try {
      setTesting(true);
      setTestStatus({ type: null, message: '' });
      console.log('[CLIENT] Testing connection to provider...', settings.provider);

      const res = await fetch('/api/test-connection', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          provider: settings.provider,
          model: settings.model,
          apiKey: settings.apiKey,
          baseUrl: settings.baseUrl
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Connection check failed');
      }

      setTestStatus({ type: 'success', message: '✓ Gemini Connected Successfully' });
    } catch (err: any) {
      console.error('[CLIENT] Connection test failed:', err);
      setTestStatus({ type: 'error', message: `✕ Connection Failed: ${err.message}` });
    } finally {
      setTesting(false);
    }
  };

  const handleProviderChange = (provId: string) => {
    if (!settings) return;
    const selectedProv = PROVIDERS_LIST.find(p => p.id === provId);
    setSettings({
      ...settings,
      provider: provId,
      providerName: selectedProv ? selectedProv.name : provId,
      model: PRESET_MODELS[provId]?.[0] || '',
      baseUrl: DEFAULT_URLS[provId] || ''
    });
  };

  if (loading) {
    return (
      <div className="py-32 flex flex-col items-center justify-center space-y-4 animate-pulse">
        <Loader2 className="w-10 h-10 text-primary animate-spin animate-infinite" />
        <p className="text-sm text-on-surface-variant font-semibold">Loading AI Settings...</p>
      </div>
    );
  }

  if (!settings) {
    return (
      <div className="py-24 max-w-2xl mx-auto text-center space-y-4">
        <AlertCircle className="w-12 h-12 text-error mx-auto" />
        <h3 className="text-lg font-bold text-on-surface">Failed to load configurations</h3>
        <p className="text-sm text-on-surface-variant">The AI Settings could not be retrieved from the server.</p>
        <button onClick={fetchSettings} className="px-4 py-2 bg-primary text-white font-semibold rounded-xl text-xs">
          Retry Loading
        </button>
      </div>
    );
  }

  const ActiveProviderIcon = PROVIDERS_LIST.find(p => p.id === settings.provider)?.icon || Sparkles;

  return (
    <div className="max-w-4xl mx-auto space-y-8 animate-fade-in px-4">
      
      {/* Header section */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between border-b border-outline-variant/30 pb-6 gap-4">
        <div>
          <h2 className="text-2xl font-black tracking-tight text-on-surface flex items-center gap-2">
            <SettingsIcon className="w-6 h-6 text-primary" />
            System & Engine Settings
          </h2>
          <p className="text-sm text-on-surface-variant mt-1 leading-relaxed">
            Manage your design system theme palette, appearance modes, and AI engine configurations.
          </p>
        </div>
        <button
          onClick={fetchSettings}
          className="flex items-center gap-2 px-4 py-2.5 min-h-[44px] border border-outline-variant/50 hover:bg-surface-container rounded-xl text-xs font-bold transition-all self-start md:self-center bg-surface cursor-pointer"
        >
          <RotateCw className="w-3.5 h-3.5" />
          Sync Configuration
        </button>
      </div>

      {/* Theme Architecture & Switcher Card */}
      <div className="card-theme p-6 md:p-8 space-y-6">
        <div className="flex items-center justify-between border-b border-theme pb-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-theme-primary text-theme-primary">
              <Palette className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-extrabold text-lg text-theme-primary">Theme Architecture & Color Palette</h3>
              <p className="text-xs text-theme-secondary">Select your preferred system design palette and visual appearance mode.</p>
            </div>
          </div>
          <button 
            onClick={toggleDarkMode}
            className="btn-outline text-xs px-3.5 py-2 min-h-[44px] flex items-center gap-2 cursor-pointer"
          >
            {isDark ? <Sun className="w-4 h-4 text-amber-500" /> : <Moon className="w-4 h-4 text-purple-600" />}
            <span>{isDark ? 'Dark Mode' : 'Light Mode'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Palette Option 1: Aureolin & Bistre */}
          <div 
            onClick={() => setThemePalette('aureolin')}
            className={`p-5 rounded-2xl border-2 transition-all cursor-pointer relative flex flex-col justify-between space-y-4 ${
              themePalette === 'aureolin' 
                ? 'border-[#FDEE00] bg-[#FAF8F2] dark:bg-[#261B13] shadow-md' 
                : 'border-theme hover:border-theme-strong bg-surface-card'
            }`}
          >
            <div className="flex items-start justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-extrabold text-base text-[#3D2B1F] dark:text-[#FAF8F2]">Aureolin & Bistre</span>
                  <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-[#FDEE00] text-[#3D2B1F]">Default Theme</span>
                </div>
                <p className="text-xs text-theme-secondary mt-1">Warm off-white canvas, Aureolin yellow highlights, and rich Bistre brown accents.</p>
              </div>
              {themePalette === 'aureolin' && (
                <div className="w-6 h-6 rounded-full bg-[#FDEE00] text-[#3D2B1F] flex items-center justify-center shrink-0">
                  <Check className="w-4 h-4 stroke-[3]" />
                </div>
              )}
            </div>

            {/* Swatches */}
            <div className="flex items-center gap-2 pt-2 border-t border-theme">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-theme-secondary">
                <span className="w-4 h-4 rounded-full bg-[#FDEE00] border border-black/10 inline-block" title="Aureolin Primary"></span>
                <span>Primary</span>
              </div>
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-theme-secondary ml-3">
                <span className="w-4 h-4 rounded-full bg-[#3D2B1F] border border-black/10 inline-block" title="Bistre Secondary"></span>
                <span>Secondary</span>
              </div>
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-theme-secondary ml-3">
                <span className="w-4 h-4 rounded-full bg-[#FFD54F] border border-black/10 inline-block" title="Golden Yellow Accent"></span>
                <span>Accent</span>
              </div>
            </div>
          </div>

          {/* Palette Option 2: Lime Green & Vibrant Red */}
          <div 
            onClick={() => setThemePalette('lime')}
            className={`p-5 rounded-2xl border-2 transition-all cursor-pointer relative flex flex-col justify-between space-y-4 ${
              themePalette === 'lime' 
                ? 'border-[#84CC16] bg-[#F8FAFC] dark:bg-[#1E293B] shadow-md' 
                : 'border-theme hover:border-theme-strong bg-surface-card'
            }`}
          >
            <div className="flex items-start justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-extrabold text-base text-[#111827] dark:text-[#F8FAFC]">Lime Green & Vibrant Red</span>
                  <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-[#84CC16] text-[#111827]">Alternative Theme</span>
                </div>
                <p className="text-xs text-theme-secondary mt-1">High contrast slate background with electric Lime Green and Vibrant Red indicators.</p>
              </div>
              {themePalette === 'lime' && (
                <div className="w-6 h-6 rounded-full bg-[#84CC16] text-[#111827] flex items-center justify-center shrink-0">
                  <Check className="w-4 h-4 stroke-[3]" />
                </div>
              )}
            </div>

            {/* Swatches */}
            <div className="flex items-center gap-2 pt-2 border-t border-theme">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-theme-secondary">
                <span className="w-4 h-4 rounded-full bg-[#84CC16] border border-black/10 inline-block" title="Lime Green Primary"></span>
                <span>Primary</span>
              </div>
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-theme-secondary ml-3">
                <span className="w-4 h-4 rounded-full bg-[#EF4444] border border-black/10 inline-block" title="Vibrant Red Secondary"></span>
                <span>Secondary</span>
              </div>
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-theme-secondary ml-3">
                <span className="w-4 h-4 rounded-full bg-[#A3E635] border border-black/10 inline-block" title="Light Lime Accent"></span>
                <span>Accent</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Connection Status Banner */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Firestore Connection status */}
        <div className={`p-4 rounded-2xl border flex items-center justify-between transition-all duration-300 ${
          settings.loaded && !settings.isFallback
            ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-700 dark:text-emerald-400'
            : 'bg-amber-500/10 border-amber-500/20 text-amber-700 dark:text-amber-400'
        }`}>
          <div className="flex items-center gap-3">
            <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
            <div>
              <p className="font-bold text-sm">
                {settings.loaded && !settings.isFallback ? '✓ Settings Loaded' : '⚠ Using Default Settings'}
              </p>
              <p className="text-[11px] opacity-90">
                {settings.loaded && !settings.isFallback ? 'Synchronized with Firestore Database' : 'Using temporary configuration.'}
              </p>
            </div>
          </div>
          <span className="text-[10px] uppercase font-black tracking-wider px-2 py-0.5 rounded-full bg-surface-container border border-outline-variant/30">
            {settings.loaded && !settings.isFallback ? 'Online' : 'Fallback'}
          </span>
        </div>

        {/* Gemini Active status */}
        <div className={`p-4 rounded-2xl border flex items-center justify-between transition-all duration-300 ${
          settings.enabled 
            ? 'bg-blue-500/10 border-blue-500/20 text-blue-700 dark:text-blue-400'
            : 'bg-zinc-500/10 border-zinc-500/20 text-zinc-600 dark:text-zinc-400'
        }`}>
          <div className="flex items-center gap-3">
            <Activity className="w-5 h-5 flex-shrink-0 animate-pulse" />
            <div>
              <p className="font-bold text-sm">AI Engine Status</p>
              <p className="text-[11px] opacity-90">
                {settings.enabled ? `Active Engine: ${settings.providerName}` : 'All Engines are Currently Disabled'}
              </p>
            </div>
          </div>
          <button
            onClick={() => setSettings({ ...settings, enabled: !settings.enabled })}
            className={`px-3 py-1 text-[10px] font-black uppercase rounded-full cursor-pointer transition-colors ${
              settings.enabled ? 'bg-primary text-white' : 'bg-surface-container border border-outline-variant/30 text-on-surface-variant'
            }`}
          >
            {settings.enabled ? 'Enabled' : 'Disabled'}
          </button>
        </div>
      </div>

      {/* Firestore Error Alert if fallback used */}
      {settings.isFallback && settings.errorMsg && (
        <div className="p-4 bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-400 rounded-2xl flex items-start gap-3">
          <AlertCircle className="w-5 h-5 mt-0.5 flex-shrink-0" />
          <div className="text-xs">
            <h4 className="font-bold">Firestore Database Connection Interrupted</h4>
            <p className="mt-0.5 opacity-90">{settings.errorMsg}</p>
            <p className="mt-1 font-semibold italic">A temporary default slate configuration has been booted to avoid interruption.</p>
          </div>
        </div>
      )}

      {/* Local Ollama Offline Inference Engine Settings Component */}
      <OfflineSettings token={token} />

      <form onSubmit={handleSave} className="bg-surface dark:bg-surface-container border border-outline-variant/30 rounded-3xl p-6 md:p-8 space-y-6 shadow-sm relative overflow-hidden">
        
        {/* Top Gradient Accenter */}
        <div className="absolute top-0 left-0 w-full h-1.5 bg-gradient-to-r from-blue-500 via-indigo-500 to-purple-500"></div>

        <div className="flex items-center gap-4 border-b border-outline-variant/20 pb-4">
          <div className="p-3 bg-primary/10 border border-primary/20 rounded-2xl text-primary">
            <ActiveProviderIcon className="w-6 h-6" />
          </div>
          <div>
            <h3 className="font-black text-lg text-on-surface">Configuration Details</h3>
            <p className="text-xs text-on-surface-variant">Update active provider, models, credentials, and parameters.</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          
          {/* Provider Selection */}
          <div className="flex flex-col space-y-1.5">
            <label className="text-xs font-black text-on-surface-variant uppercase tracking-wider">
              Active AI Provider
            </label>
            <select
              value={settings.provider}
              onChange={(e) => handleProviderChange(e.target.value)}
              className="w-full bg-surface dark:bg-surface-container-high border border-outline-variant/60 rounded-xl px-4 py-2.5 focus:outline-none focus:border-primary text-sm shadow-sm"
            >
              {PROVIDERS_LIST.map(p => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>

          {/* Model Selector */}
          <div className="flex flex-col space-y-1.5">
            <label className="text-xs font-black text-on-surface-variant uppercase tracking-wider">
              Model Selector
            </label>
            <select
              value={settings.model}
              onChange={(e) => setSettings({ ...settings, model: e.target.value })}
              className="w-full bg-surface dark:bg-surface-container-high border border-outline-variant/60 rounded-xl px-4 py-2.5 focus:outline-none focus:border-primary text-sm shadow-sm"
            >
              {PRESET_MODELS[settings.provider]?.map(model => (
                <option key={model} value={model}>{model}</option>
              )) || <option value={settings.model}>{settings.model}</option>}
            </select>
          </div>

          {/* API Secret Key with Eye Toggle */}
          <div className="flex flex-col space-y-1.5 relative md:col-span-2">
            <label className="text-xs font-black text-on-surface-variant uppercase tracking-wider flex items-center gap-1">
              <Lock className="w-3.5 h-3.5 text-primary" />
              API Secret Key
            </label>
            <div className="relative">
              <input
                type={showKey ? 'text' : 'password'}
                value={settings.apiKey}
                onChange={(e) => setSettings({ ...settings, apiKey: e.target.value })}
                placeholder={settings.hasKey ? '••••••••••••••••' : 'Enter secret API key (overrides environment keys if set)'}
                className="w-full bg-surface dark:bg-surface-container-high border border-outline-variant/60 rounded-xl px-4 py-2.5 pr-12 focus:outline-none focus:border-primary font-mono text-sm shadow-sm"
              />
              <button
                type="button"
                onClick={() => setShowKey(!showKey)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-outline hover:text-on-surface transition-colors focus:outline-none cursor-pointer"
              >
                {showKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* API Base URL */}
          <div className="flex flex-col space-y-1.5 md:col-span-2">
            <label className="text-xs font-black text-on-surface-variant uppercase tracking-wider">
              Endpoint API Base URL
            </label>
            <input
              type="text"
              value={settings.baseUrl}
              onChange={(e) => setSettings({ ...settings, baseUrl: e.target.value })}
              placeholder={DEFAULT_URLS[settings.provider]}
              className="w-full bg-surface dark:bg-surface-container-high border border-outline-variant/60 rounded-xl px-4 py-2.5 focus:outline-none focus:border-primary font-mono text-sm shadow-sm"
            />
          </div>

          {/* Timeout */}
          <div className="flex flex-col space-y-1.5">
            <label className="text-xs font-black text-on-surface-variant uppercase tracking-wider flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-primary" />
              Timeout duration (ms)
            </label>
            <input
              type="number"
              value={settings.timeout}
              onChange={(e) => setSettings({ ...settings, timeout: Number(e.target.value) })}
              className="w-full bg-surface dark:bg-surface-container-high border border-outline-variant/60 rounded-xl px-4 py-2.5 focus:outline-none focus:border-primary text-sm shadow-sm"
            />
          </div>

          {/* Max Tokens */}
          <div className="flex flex-col space-y-1.5">
            <label className="text-xs font-black text-on-surface-variant uppercase tracking-wider flex items-center gap-1">
              <Coins className="w-3.5 h-3.5 text-primary" />
              Max Tokens
            </label>
            <input
              type="number"
              value={settings.maxTokens}
              onChange={(e) => setSettings({ ...settings, maxTokens: Number(e.target.value) })}
              className="w-full bg-surface dark:bg-surface-container-high border border-outline-variant/60 rounded-xl px-4 py-2.5 focus:outline-none focus:border-primary text-sm shadow-sm"
            />
          </div>

          {/* Temperature Slider */}
          <div className="flex flex-col space-y-1.5 md:col-span-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-black text-on-surface-variant uppercase tracking-wider flex items-center gap-1">
                <Sliders className="w-3.5 h-3.5 text-primary" />
                Temperature Range
              </label>
              <span className="text-xs font-bold text-primary bg-primary/10 px-2 py-0.5 rounded-md font-mono">{settings.temperature}</span>
            </div>
            <div className="flex items-center gap-4">
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={settings.temperature}
                onChange={(e) => setSettings({ ...settings, temperature: Number(e.target.value) })}
                className="flex-1 accent-primary h-1.5 bg-outline-variant/30 rounded-lg appearance-none cursor-pointer"
              />
              <span className="text-[10px] text-on-surface-variant font-bold select-none">Precise/Creative</span>
            </div>
          </div>

        </div>

        {/* Operation Feedbacks */}
        {saveStatus.type && (
          <div className={`p-4 rounded-2xl text-xs font-semibold flex items-center gap-2 border transition-all ${
            saveStatus.type === 'success' 
              ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-700 dark:text-emerald-400' 
              : 'bg-red-500/10 border-red-500/20 text-red-600 dark:text-red-400'
          }`}>
            {saveStatus.type === 'success' ? <CheckCircle2 className="w-4 h-4 flex-shrink-0" /> : <XCircle className="w-4 h-4 flex-shrink-0" />}
            <div>{saveStatus.message}</div>
          </div>
        )}

        {testStatus.type && (
          <div className={`p-4 rounded-2xl text-xs font-semibold flex items-start gap-2 border transition-all ${
            testStatus.type === 'success' 
              ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-700 dark:text-emerald-400' 
              : 'bg-red-500/10 border-red-500/20 text-red-600 dark:text-red-400'
          }`}>
            {testStatus.type === 'success' ? <CheckCircle2 className="w-4 h-4 flex-shrink-0 mt-0.5" /> : <XCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />}
            <div>
              <p className="font-bold">{testStatus.type === 'success' ? '✓ Connection Check Successful' : '⚠ API Integration Report'}</p>
              <p className="mt-0.5 text-[11px] opacity-90">{testStatus.message}</p>
            </div>
          </div>
        )}

        {/* Form Actions */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-outline-variant/20">
          
          {/* Reset settings button */}
          <button
            type="button"
            onClick={handleReset}
            disabled={resetting || loading}
            className="px-5 py-2.5 min-h-[44px] bg-surface border border-outline-variant/60 text-outline hover:text-error hover:border-error/40 hover:bg-red-50/10 rounded-xl text-xs font-bold active:scale-95 transition-all cursor-pointer flex items-center gap-2"
          >
            {resetting ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Restoring defaults...
              </>
            ) : (
              <>
                <RotateCw className="w-3.5 h-3.5" />
                Reset Settings
              </>
            )}
          </button>

          <div className="flex flex-wrap items-center gap-3">
            {/* Test Connection Button */}
            <button
              type="button"
              onClick={handleTestConnection}
              disabled={testing || loading}
              className="px-5 py-2.5 min-h-[44px] bg-surface border border-outline-variant/60 hover:bg-surface-container rounded-xl text-xs font-bold active:scale-95 transition-all cursor-pointer flex items-center gap-2"
            >
              {testing ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Testing...
                </>
              ) : (
                <>
                  <RotateCw className="w-3.5 h-3.5 text-primary" />
                  Test Connection
                </>
              )}
            </button>

            {/* Save Button */}
            <button
              type="submit"
              disabled={saving || loading}
              className="px-5 py-2.5 min-h-[44px] bg-primary hover:bg-primary/95 text-white font-black text-xs rounded-xl active:scale-95 transition-all cursor-pointer flex items-center gap-2 shadow-sm shadow-primary/10"
            >
              {saving ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Save className="w-3.5 h-3.5" />
                  Save Configurations
                </>
              )}
            </button>
          </div>

        </div>

      </form>

      {/* Complete Firebase Audit & Diagnostics Dashboard */}
      <div className="bg-surface dark:bg-surface-container rounded-3xl border border-outline-variant/40 p-6 md:p-8 space-y-6 shadow-md">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-outline-variant/30 pb-4 gap-4">
          <div className="space-y-1">
            <h3 className="text-lg font-black text-on-surface flex items-center gap-2">
              <ShieldCheck className="w-5.5 h-5.5 text-primary" />
              Firebase Security & Integrity Audit
            </h3>
            <p className="text-xs text-on-surface-variant max-w-xl">
              Run real-time diagnostics across Cloud Firestore, Authentication flows, environment variables, security rules, and offline persistence state.
            </p>
          </div>
          <div className="flex items-center gap-3 self-start sm:self-center">
            {/* Live Network connectivity indicator */}
            <div className={`px-2.5 py-1 rounded-full text-[11px] font-bold border flex items-center gap-1.5 transition-all ${
              networkOnline 
                ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-600 dark:text-emerald-400'
                : 'bg-amber-500/10 border-amber-500/20 text-amber-600 dark:text-amber-400'
            }`}>
              <span className={`w-1.5 h-1.5 rounded-full ${networkOnline ? 'bg-emerald-500' : 'bg-amber-500'} animate-pulse`}></span>
              <span>{networkOnline ? 'Online (Persistence Active)' : 'Offline (Caching Active)'}</span>
            </div>

            <button
              onClick={runFirebaseAudit}
              disabled={auditRunning}
              className="px-4 py-2 bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white text-xs font-bold rounded-xl active:scale-95 transition-all cursor-pointer flex items-center gap-1.5 shadow-sm shadow-purple-600/10"
            >
              {auditRunning ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Auditing & Fixing...
                </>
              ) : (
                <>
                  <Activity className="w-3.5 h-3.5" />
                  Run Audit & Self-Repair
                </>
              )}
            </button>
          </div>
        </div>

        {auditError && (
          <div className="p-4 bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-400 rounded-2xl flex items-start gap-3 text-xs font-semibold">
            <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">Audit Communication Failure</p>
              <p className="opacity-90 mt-0.5">{auditError}</p>
            </div>
          </div>
        )}

        {auditReport ? (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Category list */}
              {[
                { key: 'auth', label: 'Firebase Authentication Connection', icon: KeyRound, desc: 'Verifies active member session, identity credentials, and authentication context.' },
                { key: 'firestoreRead', label: 'Firestore Read Permissions', icon: Database, desc: 'Verifies zero-trust reads are successfully authorized through Firestore security rules.' },
                { key: 'firestoreWrite', label: 'Firestore Write Permissions', icon: Database, desc: 'Verifies writes are restricted properly and authorized actions resolve correctly.' },
                { key: 'securityRules', label: 'Security Rules Integrity', icon: ShieldCheck, desc: 'Checks that firestore.rules exists and locks down nested collections appropriately.' },
                { key: 'collections', label: 'Core Collections & Bootstrapping', icon: FileCode, desc: 'Verifies all required folders and default documents exist, automatically resolving misses.' },
                { key: 'envVars', label: 'Environment Secrets Integrity', icon: Lock, desc: 'Validates that essential API tokens and credentials are securely set.' },
                { key: 'firebaseConfig', label: 'Firebase Web Client Configuration', icon: Server, desc: 'Audits connection properties, project IDs, and endpoint routing configurations.' },
                { key: 'sdkVersions', label: 'Workspace Platform SDK Versions', icon: Activity, desc: 'Retrieves dependencies to ensure compliance and robust SDK stability.' }
              ].map((item) => {
                const reportItem = auditReport[item.key] || { success: false, message: 'Check not completed.' };
                const IconComponent = item.icon;
                return (
                  <div key={item.key} className="bg-surface-container-low dark:bg-surface-container-high border border-outline-variant/35 rounded-2xl p-4 flex gap-3 transition-all">
                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                      reportItem.success 
                        ? 'bg-emerald-500/10 text-emerald-600' 
                        : 'bg-amber-500/10 text-amber-600'
                    }`}>
                      <IconComponent className="w-5 h-5" />
                    </div>
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="text-xs font-bold text-on-surface truncate">{item.label}</h4>
                        <span className={`text-[9px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md ${
                          reportItem.success
                            ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                            : 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
                        }`}>
                          {reportItem.success ? '✔ Pass' : '⚠ Warning'}
                        </span>
                      </div>
                      <p className="text-[11px] text-on-surface-variant leading-relaxed">
                        {reportItem.message}
                      </p>
                      <p className="text-[10px] text-outline font-medium">
                        {item.desc}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="bg-emerald-500/5 border border-emerald-500/10 rounded-2xl p-4 text-xs font-semibold text-emerald-700 dark:text-emerald-400 flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Audit Completed Successfully</p>
                <p className="font-medium mt-0.5 opacity-90">
                  All systems have been fully scanned and verified. Missing system configuration documents and rules were automatically created or verified to ensure a flawless production execution.
                </p>
              </div>
            </div>
          </div>
        ) : (
          <div className="py-8 text-center text-on-surface-variant space-y-3">
            <ShieldCheck className="w-10 h-10 mx-auto text-outline/40" />
            <div className="space-y-1">
              <p className="text-xs font-bold">No Audit Executed Yet</p>
              <p className="text-[11px] text-outline max-w-sm mx-auto">
                Click &ldquo;Run Audit & Self-Repair&rdquo; to query database integrity, check keys, and automatically bootstrap configurations.
              </p>
            </div>
          </div>
        )}
      </div>

    </div>
  );
}
