import React, { useState, useEffect, useRef } from 'react';
import { 
  Search, 
  Bot, 
  FileText, 
  Award, 
  Clock, 
  Settings, 
  ArrowRight, 
  Sparkles, 
  X,
  Keyboard,
  Check
} from 'lucide-react';

interface GlobalSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigate: (tab: 'copilot' | 'dashboard' | 'results' | 'history' | 'settings') => void;
  onSelectRecord?: (record: any) => void;
}

export default function GlobalSearchModal({ isOpen, onClose, onNavigate, onSelectRecord }: GlobalSearchModalProps) {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 50);
    } else {
      setQuery('');
      setSelectedIndex(0);
    }
  }, [isOpen]);

  const searchItems = [
    {
      id: 'copilot-assistant',
      title: 'Prioris AI Assistant',
      description: 'Interact with local Gemma 4 or online AI assistant',
      tab: 'copilot' as const,
      icon: Bot,
      category: 'Prioris AI Suite'
    },
    {
      id: 'scanner-upload',
      title: 'Document Scanner & Vault',
      description: 'Upload PDF, Word, Excel files for offline AI scanning',
      tab: 'dashboard' as const,
      icon: FileText,
      category: 'Document Intelligence'
    },
    {
      id: 'latest-results',
      title: 'Study Report & Analysis',
      description: 'View sentence importance weights & exports',
      tab: 'results' as const,
      icon: Award,
      category: 'Analysis Reports'
    },
    {
      id: 'scan-history',
      title: 'Scan History Registry',
      description: 'Search previously analyzed documents & local cache',
      tab: 'history' as const,
      icon: Clock,
      category: 'Registry'
    },
    {
      id: 'ollama-settings',
      title: 'Ollama & Local Model Settings',
      description: 'Configure Ollama URL, Gemma 4 model, & Firebase sync',
      tab: 'settings' as const,
      icon: Settings,
      category: 'System Config'
    }
  ];

  const filteredItems = searchItems.filter(
    (item) =>
      item.title.toLowerCase().includes(query.toLowerCase()) ||
      item.description.toLowerCase().includes(query.toLowerCase()) ||
      item.category.toLowerCase().includes(query.toLowerCase())
  );

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % Math.max(1, filteredItems.length));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + filteredItems.length) % Math.max(1, filteredItems.length));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (filteredItems[selectedIndex]) {
        onNavigate(filteredItems[selectedIndex].tab);
        onClose();
      }
    } else if (e.key === 'Escape') {
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-8 sm:pt-20 px-3 sm:px-4 bg-black/60 backdrop-blur-sm animate-fade-in">
      <div 
        className="bg-surface dark:bg-surface-container border border-outline-variant/60 w-full max-w-xl rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
        onKeyDown={handleKeyDown}
      >
        {/* Search Header */}
        <div className="p-3 sm:p-4 border-b border-outline-variant/40 flex items-center gap-2.5 bg-surface-container-low/50">
          <Search className="w-5 h-5 text-primary shrink-0" />
          <input
            ref={inputRef}
            type="text"
            placeholder="Search commands, modules, or settings..."
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            className="w-full bg-transparent text-xs sm:text-sm font-medium text-on-surface focus:outline-none placeholder:text-outline"
          />
          <button
            onClick={onClose}
            className="p-2 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-outline hover:text-on-surface hover:bg-surface-container transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Search Results List */}
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {filteredItems.length === 0 ? (
            <div className="p-8 text-center space-y-2">
              <p className="text-xs font-bold text-on-surface">No results found for &ldquo;{query}&rdquo;</p>
              <p className="text-[11px] text-on-surface-variant font-medium">Try searching for &ldquo;Ollama&rdquo;, &ldquo;Tutor&rdquo;, or &ldquo;Scanner&rdquo;</p>
            </div>
          ) : (
            filteredItems.map((item, idx) => {
              const Icon = item.icon;
              const isSelected = idx === selectedIndex;
              return (
                <div
                  key={item.id}
                  onClick={() => {
                    onNavigate(item.tab);
                    onClose();
                  }}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  className={`p-3 rounded-xl border flex items-center justify-between cursor-pointer transition-all ${
                    isSelected
                      ? 'bg-primary-container/20 border-primary text-primary shadow-sm'
                      : 'border-transparent text-on-surface-variant hover:bg-surface-container-high/40'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className={`p-2 rounded-lg ${isSelected ? 'bg-primary text-white' : 'bg-surface-container text-on-surface'}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-on-surface">{item.title}</span>
                        <span className="text-[10px] font-semibold text-outline uppercase px-1.5 py-0.5 rounded bg-surface-container">
                          {item.category}
                        </span>
                      </div>
                      <p className="text-[11px] text-on-surface-variant/80 mt-0.5">{item.description}</p>
                    </div>
                  </div>

                  <ArrowRight className={`w-4 h-4 transition-transform ${isSelected ? 'translate-x-1 text-primary' : 'opacity-0'}`} />
                </div>
              );
            })
          )}
        </div>

        {/* Footer shortcuts hint */}
        <div className="p-3 border-t border-outline-variant/30 bg-surface-container-low/50 flex items-center justify-between text-[11px] text-outline">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1"><kbd className="px-1.5 py-0.5 bg-surface border border-outline-variant rounded font-mono text-[10px]">↑↓</kbd> Navigate</span>
            <span className="flex items-center gap-1"><kbd className="px-1.5 py-0.5 bg-surface border border-outline-variant rounded font-mono text-[10px]">↵</kbd> Select</span>
            <span className="flex items-center gap-1"><kbd className="px-1.5 py-0.5 bg-surface border border-outline-variant rounded font-mono text-[10px]">Esc</kbd> Close</span>
          </div>
          <span className="font-semibold text-primary/80">Prioris Engine</span>
        </div>
      </div>
    </div>
  );
}
