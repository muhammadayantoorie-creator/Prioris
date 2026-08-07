import React from 'react';
import { 
  Bot, 
  FileText, 
  Award, 
  Clock, 
  Settings, 
  ChevronLeft, 
  ChevronRight, 
  Sparkles, 
  Plus, 
  HardDrive, 
  Cpu, 
  User as UserIcon,
  HelpCircle,
  FolderPlus,
  Palette,
  X
} from 'lucide-react';
import Logo from './Logo';
import { ThemePalette } from '../lib/theme';

interface SidebarProps {
  activeTab: 'copilot' | 'dashboard' | 'results' | 'history' | 'settings';
  onNavigate: (tab: 'copilot' | 'dashboard' | 'results' | 'history' | 'settings') => void;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  userEmail?: string;
  offlineStatus: boolean;
  theme?: ThemePalette;
  onThemeChange?: (theme: ThemePalette) => void;
}

export default function Sidebar({
  activeTab,
  onNavigate,
  isCollapsed,
  onToggleCollapse,
  userEmail,
  offlineStatus,
  theme,
  onThemeChange,
}: SidebarProps) {
  const navItems = [
    {
      id: 'copilot' as const,
      label: 'AI Copilot Suite',
      badge: 'Offline Gemma 4',
      icon: Bot,
    },
    {
      id: 'dashboard' as const,
      label: 'Document Scanner',
      badge: 'Multi-Format',
      icon: FileText,
    },
    {
      id: 'results' as const,
      label: 'Study Report & Analysis',
      badge: 'Sentences',
      icon: Award,
    },
    {
      id: 'history' as const,
      label: 'Scan History',
      badge: 'Registry',
      icon: Clock,
    },
    {
      id: 'settings' as const,
      label: 'Engine Settings',
      badge: 'Config',
      icon: Settings,
    },
  ];

  return (
    <aside
      className={`fixed top-0 left-0 bottom-0 z-30 bg-surface dark:bg-surface-container border-r border-outline-variant/60 flex flex-col justify-between transition-all duration-300 ease-in-out shadow-sm overflow-y-auto ${
        isCollapsed ? 'w-20' : 'w-64'
      }`}
    >
      {/* Top Header & Brand Logo */}
      <div className="space-y-4">
        <div className="h-16 p-4 border-b border-outline-variant/30 flex items-center justify-between">
          <div
            onClick={() => onNavigate('copilot')}
            className="flex items-center gap-3 cursor-pointer overflow-hidden select-none"
          >
            <Logo size="md" className="shrink-0 shadow-sm" />
            {!isCollapsed && (
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h1 className="font-extrabold text-base tracking-tight text-on-surface truncate">
                    Prioris
                  </h1>
                </div>
                <p className="text-[10px] font-bold text-primary tracking-wider uppercase truncate">
                  Enterprise AI SaaS
                </p>
              </div>
            )}
          </div>

          <div className="flex items-center gap-1">
            <button
              onClick={onToggleCollapse}
              className="p-2 min-h-[44px] min-w-[44px] rounded-xl text-outline hover:text-on-surface hover:bg-surface-container-high transition-colors cursor-pointer hidden md:flex items-center justify-center shrink-0"
              title={isCollapsed ? 'Expand Sidebar (⌘B)' : 'Collapse Sidebar (⌘B)'}
            >
              {isCollapsed ? (
                <ChevronRight className="w-4 h-4" />
              ) : (
                <ChevronLeft className="w-4 h-4" />
              )}
            </button>

            <button
              onClick={onToggleCollapse}
              className="p-2 min-h-[44px] min-w-[44px] rounded-xl text-outline hover:text-on-surface hover:bg-surface-container-high transition-colors cursor-pointer flex md:hidden items-center justify-center shrink-0"
              title="Close Menu"
            >
              <X className="w-5 h-5 text-on-surface" />
            </button>
          </div>
        </div>

        {/* Primary Action Button */}
        <div className="px-3">
          <button
            onClick={() => onNavigate('dashboard')}
            className={`w-full min-h-[44px] py-2.5 px-3 bg-primary text-white font-bold text-xs rounded-xl hover:bg-primary-container transition-all flex items-center justify-center gap-2 shadow-sm cursor-pointer group ${
              isCollapsed ? 'px-0' : ''
            }`}
            title="Scan New Document"
          >
            <FolderPlus className="w-4 h-4 shrink-0 transition-transform group-hover:scale-110" />
            {!isCollapsed && <span className="truncate">Scan New Vault</span>}
          </button>
        </div>

        {/* Navigation Items */}
        <nav className="px-3 space-y-1.5">
          {!isCollapsed && (
            <span className="text-[10px] font-extrabold text-outline uppercase tracking-wider px-3 mb-1 block">
              Core Modules
            </span>
          )}

          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onNavigate(item.id)}
                className={`w-full min-h-[44px] p-2.5 rounded-xl text-xs font-bold transition-all flex items-center justify-between group cursor-pointer ${
                  isActive
                    ? 'bg-primary-container/25 text-primary border border-primary/40 shadow-xs'
                    : 'text-on-surface-variant hover:bg-surface-container-high/60 hover:text-on-surface border border-transparent'
                }`}
                title={isCollapsed ? item.label : undefined}
              >
                <div className="flex items-center gap-3 truncate">
                  <div
                    className={`p-1.5 rounded-lg shrink-0 transition-colors ${
                      isActive ? 'bg-primary text-white' : 'bg-surface-container text-on-surface-variant group-hover:text-primary'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  {!isCollapsed && <span className="truncate">{item.label}</span>}
                </div>

                {!isCollapsed && item.badge && (
                  <span
                    className={`text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded shrink-0 ${
                      isActive
                        ? 'bg-primary/20 text-primary'
                        : 'bg-surface-container-high text-outline'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Footer Section: System Status, Theme Palette & User Card */}
      <div className="p-3 border-t border-outline-variant/30 space-y-3 bg-surface-container-low/30">
        {/* Theme Background Color Switcher */}
        {!isCollapsed && onThemeChange && (
          <div className="p-3 rounded-xl bg-surface-container border border-outline-variant/40 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-outline flex items-center gap-1.5">
                <Palette className="w-3.5 h-3.5 text-primary" /> Theme Background Color
              </span>
              {theme && (
                <span className="text-[10px] font-black text-primary uppercase">{theme}</span>
              )}
            </div>
            <div className="grid grid-cols-4 gap-1.5 pt-0.5">
              {(
                [
                  { id: 'indigo', label: 'IND', bg: 'bg-indigo-600' },
                  { id: 'emerald', label: 'EME', bg: 'bg-emerald-600' },
                  { id: 'violet', label: 'VIO', bg: 'bg-violet-600' },
                  { id: 'amber', label: 'AMB', bg: 'bg-amber-600' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  onClick={() => onThemeChange(item.id)}
                  className={`flex flex-col items-center justify-center py-1.5 px-1 rounded-lg border text-[10px] font-extrabold transition-all cursor-pointer ${
                    theme === item.id
                      ? 'bg-primary/20 border-primary text-primary shadow-2xs font-black'
                      : 'border-outline-variant/30 text-on-surface-variant hover:bg-surface-container-high'
                  }`}
                  title={`Switch to ${item.id.toUpperCase()} Theme Background`}
                >
                  <span className={`w-3 h-3 rounded-full ${item.bg} mb-1 shadow-2xs`} />
                  <span className="text-[9px] uppercase">{item.label}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Offline Engine Indicator */}
        {!isCollapsed && (
          <div className="p-3 rounded-xl bg-surface-container border border-outline-variant/40 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-outline flex items-center gap-1.5">
                <Cpu className="w-3.5 h-3.5 text-primary" /> Local Engine
              </span>
              <span
                className={`w-2 h-2 rounded-full animate-pulse ${
                  offlineStatus ? 'bg-emerald-500' : 'bg-amber-500'
                }`}
              />
            </div>
            <p className="text-[11px] font-bold text-on-surface truncate">
              Ollama Local Port 11434
            </p>
            <p className="text-[10px] text-on-surface-variant truncate">
              Gemma 4 Offline Architecture
            </p>
          </div>
        )}

        {/* User Account Info */}
        <div className="flex items-center justify-between gap-2 p-2 rounded-xl bg-surface-container-high/40 border border-outline-variant/30">
          <div className="flex items-center gap-2.5 truncate">
            <div className="w-8 h-8 rounded-xl bg-primary/10 border border-primary/30 text-primary flex items-center justify-center font-bold text-xs shrink-0">
              {userEmail ? userEmail.charAt(0).toUpperCase() : <UserIcon className="w-4 h-4" />}
            </div>
            {!isCollapsed && (
              <div className="min-w-0">
                <p className="text-xs font-bold text-on-surface truncate">
                  {userEmail ? userEmail.split('@')[0] : 'Instructor'}
                </p>
                <p className="text-[10px] text-outline truncate">{userEmail || 'offline@prioris.local'}</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </aside>
  );
}
