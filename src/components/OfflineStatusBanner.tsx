import React, { useState, useEffect } from 'react';
import { WifiOff, CheckCircle2, AlertTriangle, Terminal, RefreshCw, X, Server, Sparkles, Download } from 'lucide-react';

interface OllamaStatus {
  running: boolean;
  baseUrl: string;
  activeModel: string;
  installedModels: Array<{ name: string; size: number }>;
  runningModels: string[];
  supportsVision: boolean;
  error?: string;
}

interface Props {
  token: string;
  onNavigateToSettings?: () => void;
}

export default function OfflineStatusBanner({ token, onNavigateToSettings }: Props) {
  const [status, setStatus] = useState<OllamaStatus | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [showGuideModal, setShowGuideModal] = useState<boolean>(false);

  const fetchStatus = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/ollama/status', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setStatus(data);
      } else {
        setStatus({
          running: false,
          baseUrl: 'http://127.0.0.1:11434',
          activeModel: 'gemma4',
          installedModels: [],
          runningModels: [],
          supportsVision: false,
          error: 'Could not connect to Ollama server'
        });
      }
    } catch {
      setStatus({
        running: false,
        baseUrl: 'http://127.0.0.1:11434',
        activeModel: 'gemma4',
        installedModels: [],
        runningModels: [],
        supportsVision: false,
        error: 'Network error pinging Ollama'
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStatus();
    const interval = setInterval(fetchStatus, 20000); // Polling every 20 seconds
    return () => clearInterval(interval);
  }, [token]);

  if (!status) return null;

  const activeModel = status.activeModel || 'gemma4';
  const isModelPulled = status.installedModels.some(
    (m) => m.name.toLowerCase() === activeModel.toLowerCase() || m.name.toLowerCase().startsWith(activeModel.toLowerCase().split(':')[0])
  );

  return (
    <>
      {/* Top Header Pill Indicator */}
      <div className="flex items-center gap-2">
        {status.running ? (
          isModelPulled ? (
            <button
              onClick={() => setShowGuideModal(true)}
              className="flex items-center gap-1.5 px-3 py-1 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 rounded-full text-xs font-bold hover:bg-emerald-500/20 transition-all cursor-pointer shadow-sm"
              title="Click for Ollama Connection Details"
            >
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              <span className="truncate max-w-[140px]">Ollama ({activeModel}) Ready</span>
              <span className="bg-emerald-500/20 px-1.5 py-0.2 text-[9px] uppercase font-black rounded">OFFLINE</span>
            </button>
          ) : (
            <button
              onClick={() => setShowGuideModal(true)}
              className="flex items-center gap-1.5 px-3 py-1 bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/30 rounded-full text-xs font-bold hover:bg-amber-500/20 transition-all cursor-pointer shadow-sm"
            >
              <AlertTriangle className="w-3.5 h-3.5 text-amber-500 animate-bounce" />
              <span>Ollama Ready • Model '{activeModel}' Missing</span>
            </button>
          )
        ) : (
          <button
            onClick={() => setShowGuideModal(true)}
            className="flex items-center gap-1.5 px-3 py-1 bg-red-500/10 text-red-600 dark:text-red-400 border border-red-500/30 rounded-full text-xs font-bold hover:bg-red-500/20 transition-all cursor-pointer shadow-sm animate-pulse"
          >
            <WifiOff className="w-3.5 h-3.5" />
            <span>Ollama Offline • Setup Guide</span>
          </button>
        )}
      </div>

      {/* Ollama Guide & Connection Diagnostics Modal */}
      {showGuideModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-surface dark:bg-surface-container rounded-2xl max-w-xl w-full border border-outline-variant shadow-2xl p-6 relative space-y-6 max-h-[90vh] overflow-y-auto">
            <button
              onClick={() => setShowGuideModal(false)}
              className="absolute top-4 right-4 text-on-surface-variant hover:text-on-surface p-1 rounded-lg transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Modal Header */}
            <div className="flex items-center gap-3">
              <div className="p-3 bg-primary/10 rounded-xl text-primary">
                <Server className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-extrabold text-lg text-on-surface">Prioris Offline Engine</h3>
                <p className="text-xs text-on-surface-variant">
                  Direct local integration with Ollama Inference Engine
                </p>
              </div>
            </div>

            {/* Live Status Summary Card */}
            <div className="p-4 rounded-xl border border-outline-variant/60 bg-surface-container-low/50 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase text-on-surface-variant">Server Status</span>
                {status.running ? (
                  <span className="flex items-center gap-1.5 text-xs font-bold text-emerald-600 dark:text-emerald-400">
                    <CheckCircle2 className="w-4 h-4" /> Connected ({status.baseUrl})
                  </span>
                ) : (
                  <span className="flex items-center gap-1.5 text-xs font-bold text-red-600 dark:text-red-400">
                    <WifiOff className="w-4 h-4" /> Disconnected
                  </span>
                )}
              </div>

              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase text-on-surface-variant">Active Model</span>
                <span className="text-xs font-extrabold text-primary bg-primary/10 px-2 py-0.5 rounded">
                  {activeModel}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase text-on-surface-variant">Vision Capability</span>
                <span className="text-xs font-bold text-on-surface">
                  {status.supportsVision ? '✅ Supported' : '❌ Not Vision-Enabled'}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase text-on-surface-variant">Installed Local Models</span>
                <span className="text-xs font-bold text-on-surface">
                  {status.installedModels.length} Model(s) Found
                </span>
              </div>
            </div>

            {/* Step-by-Step Setup Instructions */}
            <div className="space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-on-surface">
                Quick Setup Guide (Local Offline Setup)
              </h4>

              <div className="space-y-2 text-xs">
                <div className="p-3 bg-surface-container rounded-xl border border-outline-variant/40 space-y-1">
                  <p className="font-bold text-on-surface flex items-center gap-1.5">
                    <Terminal className="w-3.5 h-3.5 text-primary" /> Step 1: Start Ollama Server
                  </p>
                  <p className="text-on-surface-variant leading-relaxed">
                    Open your terminal or command prompt and launch the local daemon:
                  </p>
                  <pre className="p-2 bg-slate-900 text-emerald-400 font-mono rounded-lg text-[11px] overflow-x-auto select-all">
                    ollama serve
                  </pre>
                </div>

                <div className="p-3 bg-surface-container rounded-xl border border-outline-variant/40 space-y-1">
                  <p className="font-bold text-on-surface flex items-center gap-1.5">
                    <Download className="w-3.5 h-3.5 text-primary" /> Step 2: Pull Gemma 4 Model
                  </p>
                  <p className="text-on-surface-variant leading-relaxed">
                    In a second terminal window, install your chosen offline model:
                  </p>
                  <pre className="p-2 bg-slate-900 text-emerald-400 font-mono rounded-lg text-[11px] overflow-x-auto select-all">
                    ollama run {activeModel}
                  </pre>
                </div>
              </div>
            </div>

            {/* Action Footer */}
            <div className="flex items-center justify-between gap-3 pt-2">
              <button
                onClick={fetchStatus}
                disabled={loading}
                className="px-4 py-2 bg-surface-container-high text-on-surface font-bold text-xs rounded-xl hover:bg-surface-container-highest transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                <span>Refresh Status</span>
              </button>

              {onNavigateToSettings && (
                <button
                  onClick={() => {
                    setShowGuideModal(false);
                    onNavigateToSettings();
                  }}
                  className="px-4 py-2 bg-primary text-white font-bold text-xs rounded-xl hover:bg-primary-container transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Configure Settings</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
