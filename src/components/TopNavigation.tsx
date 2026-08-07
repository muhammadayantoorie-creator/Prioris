import React, { useState } from 'react';
import { 
  Menu, 
  Search, 
  Bell, 
  HelpCircle, 
  Server, 
  LogOut, 
  User as UserIcon, 
  Palette, 
  Moon, 
  Sun,
  ShieldCheck,
  ChevronDown
} from 'lucide-react';
import Breadcrumbs from './Breadcrumbs';

import { ThemePalette } from '../lib/theme';

interface TopNavigationProps {
  activeTab: 'copilot' | 'dashboard' | 'results' | 'history' | 'settings';
  activeRecordTitle?: string;
  onNavigate: (tab: 'copilot' | 'dashboard' | 'results' | 'history' | 'settings') => void;
  onToggleSidebarMobile: () => void;
  onOpenSearch: () => void;
  onOpenNotifications: () => void;
  onOpenHelp: () => void;
  theme: ThemePalette;
  onThemeChange: (theme: ThemePalette) => void;
  isDark: boolean;
  onToggleDark: () => void;
  userEmail?: string;
  onSignOut: () => void;
  offlineStatus: boolean;
}

export default function TopNavigation({
  activeTab,
  activeRecordTitle,
  onNavigate,
  onToggleSidebarMobile,
  onOpenSearch,
  onOpenNotifications,
  onOpenHelp,
  theme,
  onThemeChange,
  isDark,
  onToggleDark,
  userEmail,
  onSignOut,
  offlineStatus,
}: TopNavigationProps) {
  const [showUserMenu, setShowUserMenu] = useState(false);

  return (
    <header className="sticky top-0 z-20 h-16 bg-surface/90 dark:bg-surface-container/90 backdrop-blur-md border-b border-outline-variant/60 px-2 sm:px-4 md:px-6 flex items-center justify-between gap-2 sm:gap-4 transition-colors overflow-x-auto no-scrollbar">
      {/* Left: Mobile Menu Trigger + Breadcrumbs */}
      <div className="flex items-center gap-1.5 sm:gap-3 min-w-0 shrink-0">
        <button
          onClick={onToggleSidebarMobile}
          className="p-2 min-h-[44px] min-w-[44px] rounded-xl text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors md:hidden cursor-pointer flex items-center justify-center shrink-0"
          title="Open Navigation"
        >
          <Menu className="w-5 h-5" />
        </button>

        <Breadcrumbs
          activeTab={activeTab}
          activeRecordTitle={activeRecordTitle}
          onNavigate={onNavigate}
        />
      </div>

      {/* Right: Global Search, Offline Status, Notifications, Help, Theme, Profile */}
      <div className="flex items-center gap-1 sm:gap-2 shrink-0">
        {/* Mobile Search Icon Trigger */}
        <button
          onClick={onOpenSearch}
          className="flex sm:hidden items-center justify-center min-h-[44px] min-w-[44px] p-2 rounded-xl text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors cursor-pointer shrink-0"
          title="Global Search"
        >
          <Search className="w-4 h-4 text-primary" />
        </button>

        {/* Command+K Global Search Trigger (Desktop) */}
        <button
          onClick={onOpenSearch}
          className="hidden sm:flex items-center gap-2 px-3 py-1.5 min-h-[40px] bg-surface-container border border-outline-variant/40 rounded-xl text-xs font-medium text-on-surface-variant hover:text-on-surface hover:border-primary/50 transition-all cursor-pointer shadow-2xs shrink-0"
          title="Global Search (⌘K)"
        >
          <Search className="w-3.5 h-3.5 text-primary" />
          <span className="hidden lg:inline">Search modules or documents...</span>
          <kbd className="px-1.5 py-0.5 bg-surface border border-outline-variant rounded font-mono text-[10px] font-bold text-outline">
            ⌘K
          </kbd>
        </button>

        {/* Help & Guide Modal Trigger (Desktop/Tablet) */}
        <button
          onClick={onOpenHelp}
          className="hidden sm:flex p-2 min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors cursor-pointer"
          title="Guide & Keyboard Shortcuts"
        >
          <HelpCircle className="w-4 h-4" />
        </button>

        {/* System Notifications Trigger */}
        <button
          onClick={onOpenNotifications}
          className="p-2 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors relative cursor-pointer"
          title="System Alerts"
        >
          <Bell className="w-4 h-4" />
          <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-primary" />
        </button>

        {/* Enterprise Color Palette Selector (Always visible on mobile & desktop) */}
        <div className="flex items-center bg-surface-container rounded-xl p-1 border border-outline-variant/40 gap-0.5 sm:gap-1 shrink-0">
          <Palette className="w-3.5 h-3.5 text-primary ml-1 mr-0.5 shrink-0 hidden md:block" />
          {(
            [
              { id: 'indigo', name: 'Indigo', bg: 'bg-indigo-600' },
              { id: 'emerald', name: 'Emerald', bg: 'bg-emerald-600' },
              { id: 'violet', name: 'Violet', bg: 'bg-violet-600' },
              { id: 'amber', name: 'Amber', bg: 'bg-amber-600' },
            ] as const
          ).map((p) => {
            const isActive = theme === p.id;
            return (
              <button
                key={p.id}
                onClick={() => onThemeChange(p.id)}
                className={`p-1.5 sm:px-2 py-1 rounded-lg text-[10px] font-extrabold uppercase transition-all cursor-pointer flex items-center gap-1 min-h-[32px] ${
                  isActive
                    ? 'bg-primary text-white shadow-xs font-black'
                    : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high'
                }`}
                title={`Switch to ${p.name} Background Theme`}
              >
                <span className={`w-3 h-3 rounded-full ${p.bg} shrink-0 border border-white/50 shadow-2xs`} />
                <span className="hidden sm:inline">{p.name}</span>
              </button>
            );
          })}
        </div>

        {/* Dark Mode Toggle */}
        <button
          onClick={onToggleDark}
          className="p-2 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors cursor-pointer"
          title={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
        >
          {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
        </button>

        <div className="h-5 w-px bg-outline-variant/40 mx-1" />

        {/* User Account Menu */}
        <div className="relative">
          <button
            onClick={() => setShowUserMenu(!showUserMenu)}
            className="flex items-center gap-2 p-1 rounded-xl hover:bg-surface-container-high transition-colors cursor-pointer"
          >
            <div className="w-8 h-8 rounded-xl bg-primary text-white font-extrabold text-xs flex items-center justify-center shadow-xs">
              {userEmail ? userEmail.charAt(0).toUpperCase() : 'C'}
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-outline hidden sm:block" />
          </button>

          {showUserMenu && (
            <div 
              className="absolute right-0 mt-2 w-56 bg-surface dark:bg-surface-container border border-outline-variant/60 rounded-2xl shadow-xl p-2 z-50 animate-fade-in"
              onMouseLeave={() => setShowUserMenu(false)}
            >
              <div className="p-3 border-b border-outline-variant/30 space-y-0.5">
                <p className="text-xs font-bold text-on-surface truncate">
                  {userEmail ? userEmail.split('@')[0] : 'Instructor'}
                </p>
                <p className="text-[10px] text-outline truncate">{userEmail || 'offline@prioris.local'}</p>
              </div>

              <div className="py-1 space-y-0.5 text-xs font-semibold">
                <button
                  onClick={() => {
                    onNavigate('settings');
                    setShowUserMenu(false);
                  }}
                  className="w-full text-left p-2 rounded-xl hover:bg-surface-container text-on-surface-variant flex items-center gap-2 cursor-pointer"
                >
                  <Server className="w-4 h-4 text-primary" />
                  <span>Engine Settings</span>
                </button>

                <button
                  onClick={() => {
                    onOpenHelp();
                    setShowUserMenu(false);
                  }}
                  className="w-full text-left p-2 rounded-xl hover:bg-surface-container text-on-surface-variant flex items-center gap-2 cursor-pointer"
                >
                  <HelpCircle className="w-4 h-4 text-primary" />
                  <span>Documentation & Help</span>
                </button>
              </div>

              <div className="pt-1 border-t border-outline-variant/30">
                <button
                  onClick={() => {
                    setShowUserMenu(false);
                    onSignOut();
                  }}
                  className="w-full text-left p-2 rounded-xl hover:bg-red-500/10 text-red-600 dark:text-red-400 font-bold text-xs flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
