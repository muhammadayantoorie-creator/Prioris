import React, { useState, useEffect, useCallback } from 'react';
import { 
  Server, 
  Wifi, 
  WifiOff, 
  RotateCw, 
  CheckCircle2, 
  AlertCircle, 
  Save, 
  Sliders, 
  Cpu, 
  HardDrive, 
  Clock, 
  Check, 
  Terminal,
  ShieldCheck,
  Activity
} from 'lucide-react';
import { OllamaService, OllamaStatus, OllamaModel } from '../services/OllamaService';

interface OfflineSettingsProps {
  token?: string;
  onSaved?: () => void;
}

export const OfflineSettings: React.FC<OfflineSettingsProps> = ({ token, onSaved }) => {
  const [serverUrl, setServerUrl] = useState<string>('http://127.0.0.1:11434');
  const [selectedModel, setSelectedModel] = useState<string>('gemma4');
  const [temperature, setTemperature] = useState<number>(0.7);
  const [maxTokens, setMaxTokens] = useState<number>(4096);
  const [contextLength, setContextLength] = useState<number>(8192);

  const [loading, setLoading] = useState<boolean>(true);
  const [testingConnection, setTestingConnection] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);
  const [status, setStatus] = useState<OllamaStatus | null>(null);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<boolean>(false);

  // Load initial settings from server or localStorage
  useEffect(() => {
    const loadSettings = async () => {
      setLoading(true);
      try {
        const savedUrl = localStorage.getItem('ollama_base_url') || 'http://127.0.0.1:11434';
        const savedModel = localStorage.getItem('ollama_model') || 'gemma4';
        const savedTemp = parseFloat(localStorage.getItem('ollama_temp') || '0.7');
        const savedTokens = parseInt(localStorage.getItem('ollama_max_tokens') || '4096', 10);
        const savedCtx = parseInt(localStorage.getItem('ollama_context') || '8192', 10);

        setServerUrl(savedUrl);
        setSelectedModel(savedModel);
        setTemperature(isNaN(savedTemp) ? 0.7 : savedTemp);
        setMaxTokens(isNaN(savedTokens) ? 4096 : savedTokens);
        setContextLength(isNaN(savedCtx) ? 8192 : savedCtx);

        // Fetch current status from Ollama
        const ollamaStatus = await OllamaService.checkStatus(savedUrl, savedModel);
        setStatus(ollamaStatus);

        // Auto-select Gemma 4 if installed and not manually overridden
        if (ollamaStatus.gemma4Detected && !localStorage.getItem('ollama_model')) {
          setSelectedModel(ollamaStatus.selectedModel);
        }
      } catch (err) {
        console.error('Failed to load Ollama settings:', err);
      } finally {
        setLoading(false);
      }
    };

    loadSettings();
  }, []);

  const refreshStatus = useCallback(async () => {
    setTestingConnection(true);
    setTestResult(null);
    try {
      const ollamaStatus = await OllamaService.checkStatus(serverUrl, selectedModel);
      setStatus(ollamaStatus);
      if (ollamaStatus.gemma4Detected && !selectedModel) {
        setSelectedModel(ollamaStatus.selectedModel);
      }
    } catch (err: any) {
      console.error('Error refreshing Ollama status:', err);
    } finally {
      setTestingConnection(false);
    }
  }, [serverUrl, selectedModel]);

  const handleTestConnection = async () => {
    setTestingConnection(true);
    setTestResult(null);
    try {
      const res = await OllamaService.testConnection(serverUrl, selectedModel);
      setTestResult(res);
      const ollamaStatus = await OllamaService.checkStatus(serverUrl, selectedModel);
      setStatus(ollamaStatus);
    } catch (err: any) {
      setTestResult({
        success: false,
        message: err.message || 'Connection attempt failed.'
      });
    } finally {
      setTestingConnection(false);
    }
  };

  const handleSaveSettings = async () => {
    setSaving(true);
    setSaveSuccess(false);
    try {
      localStorage.setItem('ollama_base_url', serverUrl);
      localStorage.setItem('ollama_model', selectedModel);
      localStorage.setItem('ollama_temp', temperature.toString());
      localStorage.setItem('ollama_max_tokens', maxTokens.toString());
      localStorage.setItem('ollama_context', contextLength.toString());

      // Also persist to backend API if auth token is present
      if (token) {
        await fetch('/api/settings/provider', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({
            provider: 'ollama',
            baseUrl: serverUrl,
            model: selectedModel,
            enabled: true,
            temperature,
            maxTokens,
            timeout: contextLength
          })
        }).catch(() => {});
      }

      setSaveSuccess(true);
      if (onSaved) onSaved();
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err) {
      console.error('Failed to save settings:', err);
    } finally {
      setSaving(false);
    }
  };

  const selectedModelDetail = status?.installedModels.find(
    (m) => m.name.toLowerCase() === selectedModel.toLowerCase()
  );

  const isGemma4Selected = selectedModel.toLowerCase().includes('gemma4') || 
                           selectedModel.toLowerCase().includes('gemma-4') || 
                           selectedModel.toLowerCase().includes('gemma:4');

  const isGemma4Installed = status?.installedModels.some(
    (m) => m.name.toLowerCase().includes('gemma4') || 
           m.name.toLowerCase().includes('gemma-4') || 
           m.name.toLowerCase().includes('gemma:4')
  );

  return (
    <div className="bg-surface dark:bg-surface-container border border-outline-variant/40 rounded-3xl p-6 md:p-8 space-y-6 shadow-md relative overflow-hidden">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-outline-variant/30 pb-5 gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 flex items-center justify-center flex-shrink-0">
            <Server className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-extrabold text-lg text-on-surface">Offline AI Settings</h3>
              <span className="text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 tracking-wider">
                Local Ollama Engine
              </span>
            </div>
            <p className="text-xs text-on-surface-variant mt-0.5">
              100% Air-Gapped Local Document Analysis using Gemma 4 & Ollama.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {status?.responseTimeMs !== undefined && status.running && (
            <span className="px-3 py-1 text-xs font-mono font-bold rounded-xl bg-surface-container-high text-on-surface-variant border border-outline-variant/30 flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-emerald-500" />
              {status.responseTimeMs}ms
            </span>
          )}

          <span className={`px-3 py-1 text-xs font-bold rounded-full flex items-center gap-1.5 ${
            status?.running 
              ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30' 
              : 'bg-red-500/10 text-red-600 dark:text-red-400 border border-red-500/30'
          }`}>
            {status?.running ? <CheckCircle2 className="w-4 h-4" /> : <WifiOff className="w-4 h-4" />}
            <span>{status?.running ? 'Ollama Online' : 'Ollama Offline'}</span>
          </span>

          <button
            type="button"
            onClick={refreshStatus}
            disabled={testingConnection}
            className="px-3.5 py-2 bg-surface-container-high text-on-surface text-xs font-bold rounded-xl hover:bg-surface-container-highest flex items-center gap-1.5 cursor-pointer transition-all disabled:opacity-50"
            title="Refresh Installed Models"
          >
            <RotateCw className={`w-3.5 h-3.5 ${testingConnection ? 'animate-spin' : ''}`} />
            <span>Refresh Models</span>
          </button>
        </div>
      </div>

      {/* Offline Alert Banner */}
      {!loading && !status?.running && (
        <div className="p-4 bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-400 rounded-2xl space-y-3">
          <div className="flex items-center gap-2.5">
            <WifiOff className="w-5 h-5 flex-shrink-0" />
            <h4 className="font-extrabold text-sm">Ollama is not running. Please start Ollama.</h4>
          </div>
          <p className="text-xs leading-relaxed opacity-90">
            Cannot reach local Ollama server at <code className="font-mono bg-black/10 px-1.5 py-0.5 rounded">{serverUrl}</code>. Start Ollama in your terminal:
          </p>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <div className="flex-1 bg-slate-950 text-emerald-400 font-mono text-xs p-2.5 rounded-xl border border-slate-800 flex items-center gap-2 select-all">
              <Terminal className="w-4 h-4 text-slate-500 flex-shrink-0" />
              <span>ollama serve</span>
            </div>
            <button
              type="button"
              onClick={handleTestConnection}
              disabled={testingConnection}
              className="px-4 py-2.5 bg-red-600 text-white font-bold text-xs rounded-xl hover:bg-red-700 transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <RotateCw className={`w-3.5 h-3.5 ${testingConnection ? 'animate-spin' : ''}`} />
              Retry Connection
            </button>
          </div>
        </div>
      )}

      {/* Gemma 4 Missing Warning */}
      {!loading && status?.running && !isGemma4Installed && (
        <div className="p-4 bg-amber-500/10 border border-amber-500/20 text-amber-700 dark:text-amber-400 rounded-2xl space-y-2.5">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-5 h-5 flex-shrink-0" />
            <h4 className="font-extrabold text-sm">Gemma 4 is not installed.</h4>
          </div>
          <p className="text-xs opacity-90 leading-relaxed">
            The recommended offline model <strong>Gemma 4</strong> was not detected in your local Ollama library. Run this command to install it:
          </p>
          <div className="bg-slate-950 text-amber-300 font-mono text-xs p-2.5 rounded-xl border border-slate-800 flex items-center gap-2 select-all">
            <Terminal className="w-4 h-4 text-slate-500 flex-shrink-0" />
            <span>ollama pull gemma4</span>
          </div>
        </div>
      )}

      {/* Test Connection Banner Message */}
      {testResult && (
        <div className={`p-4 rounded-2xl border text-xs font-medium flex items-center gap-2.5 ${
          testResult.success 
            ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-600 dark:text-emerald-400' 
            : 'bg-red-500/10 border-red-500/20 text-red-600 dark:text-red-400'
        }`}>
          {testResult.success ? <CheckCircle2 className="w-4 h-4 flex-shrink-0" /> : <AlertCircle className="w-4 h-4 flex-shrink-0" />}
          <span>{testResult.message}</span>
        </div>
      )}

      {/* Server URL & Selected Model */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="flex flex-col space-y-1.5">
          <label className="text-xs font-bold uppercase text-on-surface-variant flex items-center gap-1.5">
            <Server className="w-3.5 h-3.5" />
            Server URL
          </label>
          <input
            type="text"
            value={serverUrl}
            onChange={(e) => setServerUrl(e.target.value)}
            placeholder="http://127.0.0.1:11434"
            className="w-full bg-surface dark:bg-surface-container-high border border-outline-variant/60 rounded-xl px-4 py-2.5 font-mono text-xs focus:outline-none focus:border-primary transition-all"
          />
        </div>

        <div className="flex flex-col space-y-1.5">
          <label className="text-xs font-bold uppercase text-on-surface-variant flex items-center gap-1.5">
            <Cpu className="w-3.5 h-3.5" />
            Selected Model (Default: Gemma 4)
          </label>
          <input
            type="text"
            value={selectedModel}
            onChange={(e) => setSelectedModel(e.target.value)}
            placeholder="gemma4"
            className="w-full bg-surface dark:bg-surface-container-high border border-outline-variant/60 rounded-xl px-4 py-2.5 font-mono text-xs font-bold focus:outline-none focus:border-primary transition-all"
          />
        </div>
      </div>

      {/* Installed Models Tags */}
      <div className="space-y-2 pt-2 border-t border-outline-variant/20">
        <div className="flex items-center justify-between">
          <label className="text-xs font-bold uppercase text-on-surface-variant flex items-center gap-1.5">
            <HardDrive className="w-3.5 h-3.5" />
            Installed Local Models ({status?.installedModels.length || 0})
          </label>
          <span className="text-[11px] text-on-surface-variant">Click to select model</span>
        </div>

        {status?.installedModels && status.installedModels.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {status.installedModels.map((m: OllamaModel, idx: number) => {
              const isSelected = selectedModel.toLowerCase() === m.name.toLowerCase();
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setSelectedModel(m.name)}
                  className={`px-3 py-2 rounded-xl border text-xs font-mono cursor-pointer transition-all flex items-center gap-2 ${
                    isSelected
                      ? 'bg-primary text-white border-primary font-bold shadow-sm'
                      : 'bg-surface-container-low border-outline-variant/40 hover:bg-surface-container text-on-surface'
                  }`}
                >
                  <span>{m.name}</span>
                  <span className={`text-[10px] px-1.5 py-0.5 rounded ${
                    isSelected ? 'bg-white/20 text-white' : 'bg-surface-container-high text-on-surface-variant'
                  }`}>
                    {m.sizeGb} GB
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          <p className="text-xs text-on-surface-variant italic py-1">
            {status?.running ? 'No installed models detected. Run `ollama pull gemma4` to install.' : 'Connect to Ollama to list installed models.'}
          </p>
        )}
      </div>

      {/* Model Diagnostic Stats (Memory, Size, Context) */}
      {selectedModelDetail && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 bg-surface-container-low rounded-2xl border border-outline-variant/30 text-xs">
          <div>
            <span className="text-[10px] font-bold uppercase text-on-surface-variant block">Model Size</span>
            <span className="font-mono font-bold text-on-surface">{selectedModelDetail.sizeGb} GB</span>
          </div>
          <div>
            <span className="text-[10px] font-bold uppercase text-on-surface-variant block">Family</span>
            <span className="font-mono font-bold text-on-surface">{selectedModelDetail.details?.family || 'Gemma'}</span>
          </div>
          <div>
            <span className="text-[10px] font-bold uppercase text-on-surface-variant block">Parameters</span>
            <span className="font-mono font-bold text-on-surface">{selectedModelDetail.details?.parameter_size || 'N/A'}</span>
          </div>
          <div>
            <span className="text-[10px] font-bold uppercase text-on-surface-variant block">Quantization</span>
            <span className="font-mono font-bold text-on-surface">{selectedModelDetail.details?.quantization_level || 'Q4_K_M'}</span>
          </div>
        </div>
      )}

      {/* Hyperparameters: Temperature, Context Length, Max Tokens */}
      <div className="space-y-3 pt-2 border-t border-outline-variant/20">
        <label className="text-xs font-bold uppercase text-on-surface-variant flex items-center gap-1.5">
          <Sliders className="w-3.5 h-3.5" />
          Model Parameters
        </label>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="flex flex-col space-y-1.5">
            <div className="flex justify-between items-center text-[11px] font-bold uppercase text-on-surface-variant">
              <span>Temperature</span>
              <span className="font-mono text-primary font-bold">{temperature.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min="0.0"
              max="1.0"
              step="0.05"
              value={temperature}
              onChange={(e) => setTemperature(parseFloat(e.target.value))}
              className="w-full accent-primary cursor-pointer h-2 bg-surface-container-high rounded-lg appearance-none"
            />
          </div>

          <div className="flex flex-col space-y-1.5">
            <label className="text-[11px] font-bold uppercase text-on-surface-variant">Context Length (Tokens)</label>
            <select
              value={contextLength}
              onChange={(e) => setContextLength(parseInt(e.target.value, 10))}
              className="bg-surface dark:bg-surface-container-high border border-outline-variant/60 rounded-xl px-3 py-2 text-xs font-mono focus:outline-none focus:border-primary"
            >
              <option value={4096}>4,096 Tokens</option>
              <option value={8192}>8,192 Tokens (Recommended)</option>
              <option value={16384}>16,384 Tokens</option>
              <option value={32768}>32,768 Tokens</option>
            </select>
          </div>

          <div className="flex flex-col space-y-1.5">
            <label className="text-[11px] font-bold uppercase text-on-surface-variant">Max Output Tokens</label>
            <input
              type="number"
              value={maxTokens}
              onChange={(e) => setMaxTokens(parseInt(e.target.value, 10))}
              className="bg-surface dark:bg-surface-container-high border border-outline-variant/60 rounded-xl px-3 py-2 text-xs font-mono focus:outline-none focus:border-primary"
            />
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-outline-variant/30">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleTestConnection}
            disabled={testingConnection}
            className="px-4 py-2.5 bg-surface-container-high text-on-surface text-xs font-bold rounded-xl hover:bg-surface-container-highest flex items-center gap-2 cursor-pointer transition-all disabled:opacity-50"
          >
            <Activity className={`w-4 h-4 ${testingConnection ? 'animate-spin text-primary' : ''}`} />
            <span>Test Connection</span>
          </button>
        </div>

        <div className="flex items-center gap-3">
          {saveSuccess && (
            <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5 animate-in fade-in">
              <Check className="w-4 h-4" />
              Settings Saved!
            </span>
          )}

          <button
            type="button"
            onClick={handleSaveSettings}
            disabled={saving}
            className="px-6 py-2.5 bg-primary text-white text-xs font-extrabold rounded-xl hover:bg-primary/90 flex items-center gap-2 cursor-pointer transition-all shadow-md disabled:opacity-50"
          >
            <Save className={`w-4 h-4 ${saving ? 'animate-spin' : ''}`} />
            <span>Save Settings</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default OfflineSettings;
