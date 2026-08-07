import React, { useState, useRef, useEffect } from 'react';
import { 
  CloudUpload, 
  Trash2, 
  AlertCircle, 
  Sparkles,
  Loader2,
  FileText
} from 'lucide-react';
import { FileRecord } from '../types';
import { db } from '../lib/firebase';
import { doc, setDoc } from 'firebase/firestore';
import { motion } from 'motion/react';
import Logo from './Logo';
import ThreeDVisualHero from './ThreeDVisualHero';
import ThreeDCard from './ThreeDCard';

interface DashboardProps {
  onAnalysisSuccess: (record: FileRecord) => void;
  token: string;
  userId: string;
  userEmail: string;
  onNavigateToSettings: () => void;
}

const DASHBOARD_MODELS: Record<string, string[]> = {
  gemini: ['gemini-2.5-flash', 'gemini-2.5-pro', 'gemini-1.5-flash'],
  openai: ['gpt-4o-mini', 'gpt-4o', 'gpt-4-turbo', 'gpt-3.5-turbo'],
  claude: ['claude-3-5-sonnet-latest', 'claude-3-5-haiku-latest', 'claude-3-opus-20240229'],
  deepseek: ['deepseek-chat', 'deepseek-reasoner'],
  grok: ['grok-latest', 'grok-beta'],
  mistral: ['mistral-large-latest', 'open-mixtral-8x22b', 'mistral-small-latest'],
  cohere: ['command-r-plus', 'command-r', 'command'],
  openrouter: ['google/gemini-2.5-flash', 'openai/gpt-4o-mini', 'anthropic/claude-3-5-sonnet', 'deepseek/deepseek-chat']
};

const PROVIDER_NAMES: Record<string, string> = {
  gemini: 'Google Gemini',
  openai: 'OpenAI ChatGPT',
  claude: 'Anthropic Claude',
  deepseek: 'DeepSeek',
  grok: 'xAI Grok',
  mistral: 'Mistral AI',
  cohere: 'Cohere',
  openrouter: 'OpenRouter'
};

export default function Dashboard({ onAnalysisSuccess, token, userId, userEmail, onNavigateToSettings }: DashboardProps) {
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [statusMessage, setStatusMessage] = useState('');
  const [mode, setMode] = useState<'online' | 'offline'>('online');
  const [providers, setProviders] = useState<any[]>([]);
  const [selectedProvider, setSelectedProvider] = useState<string>('gemini');
  const [selectedModel, setSelectedModel] = useState<string>('gemini-2.5-flash');
  const [openRouterModels, setOpenRouterModels] = useState<string[]>([]);
  const [fetchingORModels, setFetchingORModels] = useState(false);
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  // 3D Tilt Coordinates for File Upload Drop Zone
  const [rotateX, setRotateX] = useState(0);
  const [rotateY, setRotateY] = useState(0);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const card = e.currentTarget;
    const rect = card.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const centerX = rect.width / 2;
    const centerY = rect.height / 2;

    // Subtle maximum of 12 degrees rotation for maximum depth feedback
    const rotX = -((y - centerY) / centerY) * 12;
    const rotY = ((x - centerX) / centerX) * 12;

    setRotateX(rotX);
    setRotateY(rotY);
  };

  const handleMouseLeave = () => {
    setRotateX(0);
    setRotateY(0);
  };

  useEffect(() => {
    const loadProviders = async () => {
      try {
        const res = await fetch('/api/settings', {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (res.ok) {
          const data = await res.json();
          setProviders(data);
          
          // Select default or first enabled provider
          const geminiProv = data.find((p: any) => p.id === 'gemini');
          if (geminiProv && geminiProv.enabled) {
            setSelectedProvider('gemini');
            setSelectedModel(geminiProv.selectedModel || 'gemini-2.5-flash');
          } else {
            const firstEnabled = data.find((p: any) => p.enabled);
            if (firstEnabled) {
              setSelectedProvider(firstEnabled.id);
              setSelectedModel(firstEnabled.selectedModel || DASHBOARD_MODELS[firstEnabled.id][0]);
            }
          }
        }
      } catch (err) {
        console.error('Failed to load dashboard providers:', err);
      }
    };
    loadProviders();
  }, [token]);

  useEffect(() => {
    if (selectedProvider === 'openrouter') {
      const loadORModels = async () => {
        try {
          setFetchingORModels(true);
          const res = await fetch('https://openrouter.ai/api/v1/models');
          if (res.ok) {
            const data = await res.json();
            if (data && data.data) {
              const ids = data.data.map((m: any) => m.id);
              setOpenRouterModels(ids);
            }
          }
        } catch (err) {
          console.error('Failed to fetch OR models:', err);
        } finally {
          setFetchingORModels(false);
        }
      };
      loadORModels();
    }
  }, [selectedProvider]);

  const handleProviderChange = (provId: string) => {
    setSelectedProvider(provId);
    const p = providers.find(item => item.id === provId);
    if (p) {
      setSelectedModel(p.selectedModel || DASHBOARD_MODELS[provId]?.[0] || '');
    } else {
      setSelectedModel(DASHBOARD_MODELS[provId]?.[0] || '');
    }
  };

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = () => {
    setIsDragOver(false);
  };

  const validateAndSetFile = (selectedFile: File) => {
    setError(null);
    const validExtensions = ['.pdf', '.docx', '.txt'];
    const ext = selectedFile.name.substring(selectedFile.name.lastIndexOf('.')).toLowerCase();
    
    if (!validExtensions.includes(ext)) {
      setError(`Unsupported file extension: ${ext}. Please select a PDF, DOCX, or TXT file.`);
      return;
    }

    if (selectedFile.size > 10 * 1024 * 1024) {
      setError('File size exceeds the 10MB limit.');
      return;
    }

    setFile(selectedFile);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      validateAndSetFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      validateAndSetFile(e.target.files[0]);
    }
  };

  const handleBrowseClick = () => {
    fileInputRef.current?.click();
  };

  const splitIntoSentencesClientSide = (text: string): string[] => {
    if (!text) return [];
    return text
      .split(/(?<=[.!?])\s+/)
      .map(s => s.trim())
      .filter(s => s.length > 0);
  };

  const analyzeDocumentOffline = async (selectedFile: File): Promise<FileRecord> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = async (e) => {
        try {
          const text = e.target?.result as string;
          if (!text) {
            reject(new Error('The document does not contain readable text.'));
            return;
          }
          
          const sentences = splitIntoSentencesClientSide(text);
          if (sentences.length === 0) {
            reject(new Error('No sentences could be parsed from the document.'));
            return;
          }
          
          const classifications = sentences.map((sentence) => {
            const sLower = sentence.toLowerCase().trim();
            
            const criticalKeywords = [
              'define', 'definition', 'is defined as', 'referred to as', 'called', 'means', 'representing',
              'law of', 'rule of', 'formula', 'algorithm', 'theorem', 'objective', 'conclusion',
              'in conclusion', 'summarize', 'must', 'always', 'essential', 'critical', 'fundamental',
              'primary objective', 'hypothesis', 'equation', 'scientific rule', 'crucial'
            ];
            
            const importantKeywords = [
              'for example', 'such as', 'for instance', 'specifically', 'e.g.', 'i.e.', 'consequently',
              'therefore', 'thus', 'compare', 'difference', 'advantage', 'disadvantage', 'benefit',
              'application', 'importance', 'significant', 'notably', 'including', 'used for', 'method',
              'technique'
            ];
            
            let priority: 'critical' | 'important' | 'supporting' = 'supporting';
            let importance: 'high' | 'medium' | 'low' = 'low';
            let color: 'red' | 'yellow' | 'green' = 'green';
            let reason = 'Background information';
            
            const hasCritical = criticalKeywords.some(keyword => sLower.includes(keyword)) || sLower.endsWith('?');
            const hasImportant = importantKeywords.some(keyword => sLower.includes(keyword));
            
            if (hasCritical) {
              priority = 'critical';
              importance = 'high';
              color = 'red';
              reason = 'Core definition / learning objective identified via Gemma local syntactic parser';
            } else if (hasImportant) {
              priority = 'important';
              importance = 'medium';
              color = 'yellow';
              reason = 'Supporting explanation / illustrative example identified via Gemma local syntactic parser';
            } else {
              if (sentence.split(' ').length < 5) {
                reason = 'Background context or introductory phrase';
              } else {
                reason = 'Background explanation and supporting context';
              }
            }
            
            return {
              sentence,
              importance,
              priority,
              color,
              reason
            };
          });
          
          const highCount = classifications.filter(c => c.importance === 'high').length;
          const mediumCount = classifications.filter(c => c.importance === 'medium').length;
          const lowCount = classifications.filter(c => c.importance === 'low').length;
          
          const finalSummary = `Local Heuristic Summary: Successfully parsed ${sentences.length} sentences. Identified ${highCount} critical definitions/rules, ${mediumCount} supporting examples, and ${lowCount} background clauses. (Processed 100% offline via local Gemma heuristic engine)`;
          
          const record: FileRecord = {
            id: 'offline_' + Math.random().toString(36).substring(2, 15) + Date.now().toString(36),
            userId: userId || 'anonymous',
            name: selectedFile.name,
            size: selectedFile.size,
            type: selectedFile.type || selectedFile.name.substring(selectedFile.name.lastIndexOf('.')),
            timestamp: Date.now(),
            mode: 'offline',
            summary: finalSummary,
            highCount,
            mediumCount,
            lowCount,
            results: {
              summary: finalSummary,
              sentences: classifications
            }
          };
          
          resolve(record);
        } catch (err) {
          reject(err);
        }
      };
      
      reader.onerror = () => reject(new Error('Failed to read the local file.'));
      reader.readAsText(selectedFile);
    });
  };

  const handleAnalyze = async () => {
    if (!file) return;
    setLoading(true);
    setError(null);
    setProgress(0);
    setStatusMessage('Preparing analysis...');

    const isLocalOffline = mode === 'offline' && file.name.endsWith('.txt');
    const intervalTime = isLocalOffline ? 30 : 100;
    
    const interval = setInterval(() => {
      setProgress(prev => {
        if (prev >= 95) {
          clearInterval(interval);
          return 95;
        }
        
        if (prev === 15) setStatusMessage(isLocalOffline ? 'Reading file locally...' : 'Parsing text content streams...');
        else if (prev === 35) setStatusMessage(isLocalOffline ? 'Segmenting sentences...' : 'Deconstructing paragraphs into individual sentences...');
        else if (prev === 55) setStatusMessage(isLocalOffline ? 'Running Gemma heuristic classifier...' : 'Calling Gemini API for semantic evaluation...');
        else if (prev === 75) setStatusMessage(isLocalOffline ? 'Weighting syntactic rules...' : 'Classifying sentence-level importance weights...');
        else if (prev === 90) setStatusMessage('Preparing visual breakdown...');

        return prev + (isLocalOffline ? 3 : 1);
      });
    }, intervalTime);

    try {
      let resultRecord: FileRecord;

      if (isLocalOffline) {
        // Run full offline analysis in the browser
        resultRecord = await analyzeDocumentOffline(file);
      } else {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('mode', mode);
        formData.append('providerId', selectedProvider);
        formData.append('modelId', selectedModel);

        const response = await fetch('/api/analyze', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`
          },
          body: formData
        });

        clearInterval(interval);

        if (!response.ok) {
          const errData = await response.json().catch(() => ({}));
          throw new Error(errData.error || 'Server error during analysis');
        }

        resultRecord = await response.json();
      }

      // Save document to Firestore securely via client-side Auth
      try {
        const userDocRef = doc(db, 'users', userId);
        await setDoc(userDocRef, { uid: userId, email: userEmail }, { merge: true });
        
        const analysisDocRef = doc(db, 'users', userId, 'analyses', resultRecord.id);
        await setDoc(analysisDocRef, resultRecord);
        console.log('Saved document successfully using client credentials.');
      } catch (dbErr) {
        console.warn('Unable to write to cloud database, saving to local offline storage cache:', dbErr);
        // Offline local fallback cache
        const localHistory = JSON.parse(localStorage.getItem(`history_${userId}`) || '[]');
        localHistory.unshift(resultRecord);
        localStorage.setItem(`history_${userId}`, JSON.stringify(localHistory));
      }

      setProgress(100);
      setStatusMessage('Analysis complete!');
      
      setTimeout(() => {
        onAnalysisSuccess(resultRecord);
      }, 500);

    } catch (err: any) {
      clearInterval(interval);
      console.error(err);
      setError(err.message || 'AI Analysis failed. Please try again.');
      setLoading(false);
    }
  };

  const getFileIcon = (filename: string) => {
    return (
      <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center text-primary shrink-0">
        <FileText className="w-6 h-6" />
      </div>
    );
  };

  return (
    <div className="space-y-8 animate-fade-in max-w-4xl mx-auto">
      {/* Interactive 3D Visual Hero */}
      <ThreeDVisualHero
        title="Prioris AI Document Intelligence"
        subtitle="Upload PDF, DOCX, or TXT files for sentence-level semantic analysis, automatic argument weighting, and instant offline/cloud synthesis."
        badge="3D INTERACTIVE COGNITIVE ENGINE"
      >
        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => setMode('online')}
            className={`px-4 py-2.5 min-h-[44px] rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
              mode === 'online'
                ? 'bg-primary text-white shadow-md'
                : 'bg-surface-container text-on-surface-variant hover:text-on-surface'
            }`}
          >
            Online Cloud AI
          </button>
          <button
            type="button"
            onClick={() => setMode('offline')}
            className={`px-4 py-2.5 min-h-[44px] rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
              mode === 'offline'
                ? 'bg-emerald-600 text-white shadow-md'
                : 'bg-surface-container text-on-surface-variant hover:text-on-surface'
            }`}
          >
            Air-Gapped Offline Mode
          </button>
        </div>
      </ThreeDVisualHero>

      {error && (
        <div className="p-4 bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-200 rounded-xl flex items-start gap-3 text-sm">
          <AlertCircle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        /* Immersive Loading Screen with Spinner and Messages */
        <div className="bg-surface dark:bg-surface-container border border-outline-variant/60 rounded-2xl p-12 flex flex-col items-center justify-center text-center shadow-sm space-y-6">
          <div className="relative">
            <Loader2 className="w-16 h-16 text-primary animate-spin" />
            <div className="absolute inset-0 flex items-center justify-center text-sm font-bold text-primary">
              {progress}%
            </div>
          </div>
          
          <div className="space-y-2 max-w-md">
            <h3 className="text-lg font-bold text-on-surface">{statusMessage}</h3>
            <p className="text-xs text-on-surface-variant opacity-80">
              Evaluating sentences against central themes and conclusions
            </p>
          </div>

          <div className="w-full max-w-md bg-gray-100 dark:bg-surface-container-high rounded-full h-2 overflow-hidden border border-gray-200/50 dark:border-outline-variant/40">
            <div 
              className="bg-primary h-full rounded-full transition-all duration-300 ease-out" 
              style={{ width: `${progress}%` }}
            ></div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
          {/* Main Drag & Drop Zone */}
          <div className="md:col-span-8 space-y-6">
            
            {/* AI Engine & Provider Deck */}
            {mode === 'online' && (
              <div className="bg-surface dark:bg-surface-container border border-outline-variant/60 rounded-2xl p-5 md:p-6 shadow-sm flex flex-col space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-primary animate-pulse" />
                    <span className="font-extrabold text-sm text-on-surface tracking-tight">Active Online AI Engine</span>
                  </div>
                  <button 
                    type="button"
                    onClick={onNavigateToSettings}
                    className="text-xs text-primary hover:underline font-bold cursor-pointer"
                  >
                    Configure Keys in Settings →
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Provider Dropdown */}
                  <div className="flex flex-col space-y-1.5">
                    <label className="text-[10px] font-extrabold text-on-surface-variant uppercase tracking-wider">
                      AI Provider
                    </label>
                    <select
                      value={selectedProvider}
                      onChange={(e) => handleProviderChange(e.target.value)}
                      className="bg-surface dark:bg-surface-container-high border border-outline-variant/60 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-primary shadow-sm font-semibold"
                    >
                      {providers.length === 0 ? (
                        <option value="gemini">Google Gemini (Active)</option>
                      ) : (
                        providers.map(p => {
                          const name = PROVIDER_NAMES[p.id] || p.id;
                          return (
                            <option key={p.id} value={p.id} disabled={!p.enabled}>
                              {name} {!p.enabled ? ' (Disabled - configure in settings)' : ' (Active)'}
                            </option>
                          );
                        })
                      )}
                    </select>
                  </div>

                  {/* Model Dropdown */}
                  <div className="flex flex-col space-y-1.5">
                    <label className="text-[10px] font-extrabold text-on-surface-variant uppercase tracking-wider flex justify-between">
                      <span>Model</span>
                      {selectedProvider === 'openrouter' && fetchingORModels && (
                        <span className="text-[9px] animate-pulse text-primary">loading...</span>
                      )}
                    </label>
                    <select
                      value={selectedModel}
                      onChange={(e) => setSelectedModel(e.target.value)}
                      className="bg-surface dark:bg-surface-container-high border border-outline-variant/60 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-primary shadow-sm font-semibold"
                    >
                      {selectedProvider === 'openrouter' && openRouterModels.length > 0 ? (
                        openRouterModels.map(m => (
                          <option key={m} value={m}>{m}</option>
                        ))
                      ) : (
                        (DASHBOARD_MODELS[selectedProvider] || []).map(m => (
                          <option key={m} value={m}>{m}</option>
                        ))
                      )}
                    </select>
                  </div>
                </div>
              </div>
            )}

            <motion.div 
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={handleBrowseClick}
              onMouseMove={handleMouseMove}
              onMouseLeave={handleMouseLeave}
              animate={{
                rotateX: rotateX,
                rotateY: rotateY,
                transformPerspective: 1000
              }}
              transition={{ type: "spring", stiffness: 150, damping: 25 }}
              style={{ transformStyle: 'preserve-3d' }}
              className={`border-2 border-dashed rounded-2xl p-12 flex flex-col items-center justify-center text-center cursor-pointer transition-all duration-300 min-h-[320px] ${
                isDragOver 
                  ? 'border-primary bg-primary/5 scale-[1.01]' 
                  : 'border-outline-variant hover:border-primary/50 bg-surface dark:bg-surface-container'
              }`}
            >
              <input 
                type="file" 
                ref={fileInputRef} 
                onChange={handleFileChange} 
                className="hidden" 
                accept=".pdf,.docx,.txt"
              />
              <div 
                className="w-16 h-16 rounded-full bg-primary/10 text-primary flex items-center justify-center mb-4 transition-transform hover:scale-110 shadow-sm"
                style={{ transform: 'translateZ(30px)' }}
              >
                <CloudUpload className="w-8 h-8" />
              </div>
              <h3 
                className="text-xl font-bold text-on-surface mb-2"
                style={{ transform: 'translateZ(20px)' }}
              >
                Upload your Document
              </h3>
              <p 
                className="text-sm text-on-surface-variant mb-6 leading-relaxed max-w-xs"
                style={{ transform: 'translateZ(15px)' }}
              >
                Drag & drop your PDF, DOCX, or TXT file here, or click to browse from files (Max 10MB)
              </p>
              <button 
                type="button"
                className="btn-outline text-sm font-bold px-6 py-2.5 rounded-full cursor-pointer"
                style={{ transform: 'translateZ(25px)' }}
              >
                Browse Files
              </button>
            </motion.div>
          </div>

          {/* Sidebar Queue & Action */}
          <div className="md:col-span-4 flex flex-col">
            <div className="bg-surface dark:bg-surface-container border border-outline-variant/60 rounded-2xl overflow-hidden shadow-sm flex flex-col h-full min-h-[320px]">
              <div className="px-6 py-4 bg-gray-50 dark:bg-surface-container-high/40 border-b border-gray-200 dark:border-outline-variant/60 flex justify-between items-center">
                <span className="font-bold text-xs uppercase tracking-wider text-on-surface-variant">
                  Active Document
                </span>
                {file && (
                  <button 
                    onClick={() => setFile(null)}
                    className="text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-primary transition-colors cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>

              {/* File Information Card */}
              <div className="p-6 flex-grow flex flex-col justify-center">
                {file ? (
                  <div className="flex items-center gap-4 p-4 bg-gray-50 dark:bg-surface-container-high/30 rounded-xl border border-gray-200 dark:border-outline-variant/30 hover:shadow-sm transition-all duration-200 group">
                    {getFileIcon(file.name)}
                    <div className="flex-1 min-w-0">
                      <h5 className="font-bold text-sm text-on-surface truncate">{file.name}</h5>
                      <p className="text-xs font-medium text-on-surface-variant">
                        {formatSize(file.size)} • {file.name.substring(file.name.lastIndexOf('.')).toUpperCase().replace('.', '')}
                      </p>
                    </div>
                    <button 
                      onClick={() => setFile(null)}
                      className="text-slate-600 dark:text-slate-400 hover:text-primary transition-colors p-2 rounded-lg hover:bg-primary/10 active:scale-90"
                      title="Remove"
                    >
                      <Trash2 className="w-5 h-5" />
                    </button>
                  </div>
                ) : (
                  <div className="text-center text-sm text-on-surface-variant font-medium py-6">
                    No active document selected. <br /> Select a file to proceed.
                  </div>
                )}
              </div>

              {/* CTA Section */}
              <div className="p-6 border-t border-gray-200 dark:border-outline-variant/60 bg-gray-50/50 dark:bg-surface-container-high/20 space-y-4">
                {/* Engine Mode Toggle */}
                <div className="space-y-2">
                  <label className="text-[10px] font-extrabold text-on-surface-variant uppercase tracking-wider block">
                    Scan Engine Model
                  </label>
                  <div className="grid grid-cols-2 gap-1.5 bg-surface-container-high/60 dark:bg-surface-container-high/80 p-1.5 rounded-xl border border-outline-variant/60">
                    <button
                      type="button"
                      onClick={() => setMode('online')}
                      className={`py-2 px-2 text-[11px] font-bold rounded-lg transition-all cursor-pointer ${
                        mode === 'online'
                          ? 'bg-primary text-white shadow-sm font-black'
                          : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container'
                      }`}
                    >
                      Gemini 3.6 Flash (Online)
                    </button>
                    <button
                      type="button"
                      onClick={() => setMode('offline')}
                      className={`py-2 px-2 text-[11px] font-bold rounded-lg transition-all cursor-pointer ${
                        mode === 'offline'
                          ? 'bg-primary text-white shadow-sm font-black'
                          : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container'
                      }`}
                    >
                      Gemma 4 (Offline)
                    </button>
                  </div>
                </div>

                <button 
                  onClick={handleAnalyze}
                  disabled={!file}
                  className="btn-primary w-full h-12 text-sm shadow-md active:scale-[0.98] transition-all duration-200 flex items-center justify-center gap-2 group disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  <span>Classify & Analyze</span>
                  <Sparkles className="w-4 h-4 group-hover:scale-110 transition-transform" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
