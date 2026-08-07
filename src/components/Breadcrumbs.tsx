import React from 'react';
import { ChevronRight, Home, Bot, FileText, Award, Clock, Settings, HelpCircle } from 'lucide-react';

interface BreadcrumbsProps {
  activeTab: 'copilot' | 'dashboard' | 'results' | 'history' | 'settings';
  activeRecordTitle?: string;
  onNavigate: (tab: 'copilot' | 'dashboard' | 'results' | 'history' | 'settings') => void;
}

export default function Breadcrumbs({ activeTab, activeRecordTitle, onNavigate }: BreadcrumbsProps) {
  const getTabInfo = () => {
    switch (activeTab) {
      case 'copilot':
        return { label: 'AI Copilot Suite', icon: Bot };
      case 'dashboard':
        return { label: 'Document Scanner', icon: FileText };
      case 'results':
        return { label: 'Study Report & Analysis', icon: Award };
      case 'history':
        return { label: 'Scan History', icon: Clock };
      case 'settings':
        return { label: 'Engine & System Settings', icon: Settings };
      default:
        return { label: 'Dashboard', icon: Home };
    }
  };

  const current = getTabInfo();
  const Icon = current.icon;

  return (
    <nav className="flex items-center gap-1.5 text-xs font-semibold text-on-surface-variant/80 overflow-x-auto py-1 scrollbar-none">
      <button
        onClick={() => onNavigate('copilot')}
        className="flex items-center gap-1.5 hover:text-primary transition-colors cursor-pointer shrink-0"
      >
        <Home className="w-3.5 h-3.5 text-primary" />
        <span className="hidden sm:inline">Prioris</span>
      </button>

      <ChevronRight className="w-3.5 h-3.5 text-outline/40 shrink-0" />

      <div className="flex items-center gap-1.5 text-on-surface font-bold shrink-0">
        <Icon className="w-3.5 h-3.5 text-primary" />
        <span>{current.label}</span>
      </div>

      {activeTab === 'results' && activeRecordTitle && (
        <>
          <ChevronRight className="w-3.5 h-3.5 text-outline/40 shrink-0" />
          <span className="text-on-surface-variant truncate max-w-[180px] font-normal shrink-0">
            {activeRecordTitle}
          </span>
        </>
      )}
    </nav>
  );
}
