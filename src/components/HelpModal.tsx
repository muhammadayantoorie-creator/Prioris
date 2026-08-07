import React from 'react';
import { 
  HelpCircle, 
  X, 
  Keyboard, 
  Server, 
  BookOpen, 
  Cpu, 
  CheckCircle2, 
  ExternalLink 
} from 'lucide-react';

interface HelpModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function HelpModal({ isOpen, onClose }: HelpModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
      <div className="bg-surface dark:bg-surface-container border border-outline-variant/60 w-full max-w-lg rounded-2xl shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="p-5 border-b border-outline-variant/40 flex items-center justify-between bg-surface-container-low/50">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-primary/10 rounded-xl text-primary">
              <HelpCircle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-extrabold text-base text-on-surface">Prioris Guide & Shortcuts</h3>
              <p className="text-xs text-on-surface-variant">Enterprise Offline-First AI SaaS Architecture</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-outline hover:text-on-surface hover:bg-surface-container transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 space-y-6 overflow-y-auto max-h-[70vh]">
          {/* Keyboard Shortcuts */}
          <div className="space-y-3">
            <h4 className="font-bold text-xs uppercase tracking-wider text-primary flex items-center gap-2">
              <Keyboard className="w-4 h-4" />
              Keyboard Shortcuts
            </h4>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="p-3 bg-surface-container-low rounded-xl border border-outline-variant/30 flex justify-between items-center">
                <span className="font-medium text-on-surface">Global Search</span>
                <kbd className="px-2 py-1 bg-surface border border-outline-variant rounded font-mono text-[10px] font-bold">⌘ K</kbd>
              </div>
              <div className="p-3 bg-surface-container-low rounded-xl border border-outline-variant/30 flex justify-between items-center">
                <span className="font-medium text-on-surface">Toggle Sidebar</span>
                <kbd className="px-2 py-1 bg-surface border border-outline-variant rounded font-mono text-[10px] font-bold">⌘ B</kbd>
              </div>
              <div className="p-3 bg-surface-container-low rounded-xl border border-outline-variant/30 flex justify-between items-center">
                <span className="font-medium text-on-surface">New Chat / Scan</span>
                <kbd className="px-2 py-1 bg-surface border border-outline-variant rounded font-mono text-[10px] font-bold">⌘ N</kbd>
              </div>
              <div className="p-3 bg-surface-container-low rounded-xl border border-outline-variant/30 flex justify-between items-center">
                <span className="font-medium text-on-surface">Close Modal</span>
                <kbd className="px-2 py-1 bg-surface border border-outline-variant rounded font-mono text-[10px] font-bold">ESC</kbd>
              </div>
            </div>
          </div>

          {/* Local Ollama Setup */}
          <div className="space-y-3">
            <h4 className="font-bold text-xs uppercase tracking-wider text-primary flex items-center gap-2">
              <Server className="w-4 h-4" />
              Offline Local Engine (Ollama + Gemma 4)
            </h4>
            <div className="p-4 bg-surface-container-low rounded-xl border border-outline-variant/30 space-y-2 text-xs text-on-surface-variant leading-relaxed">
              <p className="font-bold text-on-surface flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                Zero Cloud Dependence
              </p>
              <p>1. Ensure Ollama is running locally on your machine: <code className="bg-surface px-1.5 py-0.5 rounded font-mono text-primary font-bold">ollama serve</code></p>
              <p>2. Verify Gemma 4 is pulled: <code className="bg-surface px-1.5 py-0.5 rounded font-mono text-primary font-bold">ollama pull gemma:4b</code></p>
              <p>3. The backend proxy seamlessly redirects all AI tutor queries, lesson planning, and sentence classifications to your local port <code className="bg-surface px-1.5 py-0.5 rounded font-mono">11434</code>.</p>
            </div>
          </div>

          {/* Document Intelligence Features */}
          <div className="space-y-3">
            <h4 className="font-bold text-xs uppercase tracking-wider text-primary flex items-center gap-2">
              <BookOpen className="w-4 h-4" />
              Sentence Importance Scoring
            </h4>
            <div className="p-4 bg-surface-container-low rounded-xl border border-outline-variant/30 space-y-2 text-xs text-on-surface-variant leading-relaxed">
              <p>Prioris computes sentence-level importance metrics using a dual scoring method:</p>
              <ul className="list-disc pl-4 space-y-1">
                <li><strong className="text-on-surface">High Priority (Red):</strong> Core thesis, key formulas, primary exam concepts.</li>
                <li><strong className="text-on-surface">Medium Priority (Amber):</strong> Supporting claims, context, explanations.</li>
                <li><strong className="text-on-surface">Low Priority (Blue):</strong> Background details, introductory framing.</li>
              </ul>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-outline-variant/30 bg-surface-container-low/50 flex justify-end">
          <button
            onClick={onClose}
            className="btn-primary text-xs font-bold px-5 py-2.5 rounded-xl cursor-pointer"
          >
            Got it, thanks
          </button>
        </div>
      </div>
    </div>
  );
}
