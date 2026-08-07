import React, { useState, useEffect } from 'react';
import { auth, onAuthStateChanged, signOut, User } from './lib/firebase';
import { useTheme } from './lib/theme';
import Login from './components/Login';
import Dashboard from './components/Dashboard';
import Results from './components/Results';
import History from './components/History';
import SettingsComponent from './components/Settings';
import ClassCopilotSuite from './components/ClassCopilotSuite';
import Sidebar from './components/Sidebar';
import TopNavigation from './components/TopNavigation';
import GlobalSearchModal from './components/GlobalSearchModal';
import NotificationDrawer from './components/NotificationDrawer';
import HelpModal from './components/HelpModal';
import { Loader2 } from 'lucide-react';
import { FileRecord } from './types';

export default function App() {
  const { isDark, toggleDarkMode, themePalette, setThemePalette } = useTheme();
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'copilot' | 'dashboard' | 'results' | 'history' | 'settings'>('copilot');
  const [activeRecord, setActiveRecord] = useState<FileRecord | null>(null);

  // Enterprise Layout Shell States
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState<boolean>(false);
  const [isSearchOpen, setIsSearchOpen] = useState<boolean>(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState<boolean>(false);
  const [isHelpOpen, setIsHelpOpen] = useState<boolean>(false);
  const [offlineStatus, setOfflineStatus] = useState<boolean>(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      try {
        if (currentUser) {
          setUser(currentUser);
          const idToken = await currentUser.getIdToken();
          setToken(idToken);
        } else {
          setUser(null);
          setToken('');
        }
      } catch (err) {
        console.error('Error fetching user auth token:', err);
      } finally {
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  // Check Local Ollama Status periodically
  useEffect(() => {
    const checkOllama = async () => {
      try {
        const res = await fetch('/api/ollama/status');
        if (res.ok) {
          const data = await res.json();
          setOfflineStatus(data.status === 'ok' || data.status === 'ready');
        }
      } catch {
        setOfflineStatus(true); // Default to ready for client heuristics
      }
    };
    checkOllama();
    const timer = setInterval(checkOllama, 30000);
    return () => clearInterval(timer);
  }, []);

  // Global Keyboard Shortcuts (⌘K, ⌘B)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setIsSearchOpen((prev) => !prev);
      } else if ((e.metaKey || e.ctrlKey) && e.key === 'b') {
        e.preventDefault();
        setIsSidebarCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleSignOut = async () => {
    try {
      await signOut(auth);
      setActiveTab('dashboard');
      setActiveRecord(null);
    } catch (err) {
      console.error('Failed to log out:', err);
    }
  };

  const handleAnalysisSuccess = (record: FileRecord) => {
    setActiveRecord(record);
    setActiveTab('results');
  };

  const handleSelectPastRecord = (record: FileRecord) => {
    setActiveRecord(record);
    setActiveTab('results');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center space-y-4">
        <Loader2 className="w-10 h-10 text-primary animate-spin" />
        <p className="text-xs font-bold text-on-surface-variant">
          Initializing Prioris Enterprise Workspace...
        </p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center relative p-4 md:p-10 bg-background overflow-hidden">
        <div className="fixed inset-0 z-[-1] overflow-hidden">
          <div className="absolute -top-[10%] -left-[10%] w-[40%] h-[40%] bg-primary/5 rounded-full blur-[100px]" />
          <div className="absolute top-[40%] -right-[5%] w-[30%] h-[30%] bg-secondary/5 rounded-full blur-[100px]" />
        </div>
        <Login />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-on-surface flex font-sans transition-colors duration-300 antialiased selection:bg-primary/20 selection:text-primary">
      {/* Desktop Enterprise Sidebar */}
      <div className="hidden md:block">
        <Sidebar
          activeTab={activeTab}
          onNavigate={(tab) => {
            setActiveTab(tab);
            setIsMobileSidebarOpen(false);
          }}
          isCollapsed={isSidebarCollapsed}
          onToggleCollapse={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
          userEmail={user.email || ''}
          offlineStatus={offlineStatus}
          theme={themePalette}
          onThemeChange={setThemePalette}
        />
      </div>

      {/* Mobile Drawer Overlay */}
      {isMobileSidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-xs md:hidden animate-fade-in"
          onClick={() => setIsMobileSidebarOpen(false)}
        >
          <div
            className="w-64 h-full bg-surface"
            onClick={(e) => e.stopPropagation()}
          >
            <Sidebar
              activeTab={activeTab}
              onNavigate={(tab) => {
                setActiveTab(tab);
                setIsMobileSidebarOpen(false);
              }}
              isCollapsed={false}
              onToggleCollapse={() => setIsMobileSidebarOpen(false)}
              userEmail={user.email || ''}
              offlineStatus={offlineStatus}
              theme={themePalette}
              onThemeChange={setThemePalette}
            />
          </div>
        </div>
      )}

      {/* Main Layout Area */}
      <div
        className={`flex-1 flex flex-col min-w-0 transition-all duration-300 ${
          isSidebarCollapsed ? 'md:pl-20' : 'md:pl-64'
        }`}
      >
        {/* Sticky Top Navigation Bar */}
        <TopNavigation
          activeTab={activeTab}
          activeRecordTitle={activeRecord?.name}
          onNavigate={setActiveTab}
          onToggleSidebarMobile={() => setIsMobileSidebarOpen(!isMobileSidebarOpen)}
          onOpenSearch={() => setIsSearchOpen(true)}
          onOpenNotifications={() => setIsNotificationsOpen(true)}
          onOpenHelp={() => setIsHelpOpen(true)}
          theme={themePalette}
          onThemeChange={setThemePalette}
          isDark={isDark}
          onToggleDark={toggleDarkMode}
          userEmail={user.email || ''}
          onSignOut={handleSignOut}
          offlineStatus={offlineStatus}
        />

        {/* Content Viewport */}
        <main className="flex-1 p-3 sm:p-4 md:p-8 max-w-7xl w-full mx-auto space-y-6 min-w-0">
          {activeTab === 'copilot' && (
            <ClassCopilotSuite token={token} userId={user.uid} userEmail={user.email || ''} />
          )}

          {activeTab === 'dashboard' && (
            <Dashboard
              onAnalysisSuccess={handleAnalysisSuccess}
              token={token}
              userId={user.uid}
              userEmail={user.email || ''}
              onNavigateToSettings={() => setActiveTab('settings')}
            />
          )}

          {activeTab === 'results' && activeRecord && (
            <Results
              record={activeRecord}
              onBackToDashboard={() => setActiveTab('dashboard')}
            />
          )}

          {activeTab === 'results' && !activeRecord && (
            <div className="py-16 text-center max-w-md mx-auto space-y-4">
              <h3 className="text-lg font-bold">No Active Result Selected</h3>
              <p className="text-xs text-on-surface-variant leading-relaxed">
                Upload a file in the Document Scanner or pick a record from History to view reports.
              </p>
              <button
                onClick={() => setActiveTab('dashboard')}
                className="px-5 py-2.5 bg-primary text-white font-bold text-xs rounded-xl shadow-sm hover:bg-primary-container transition-all cursor-pointer"
              >
                Go to Document Scanner
              </button>
            </div>
          )}

          {activeTab === 'history' && (
            <History
              token={token}
              userId={user.uid}
              onSelectRecord={handleSelectPastRecord}
              onClearActiveRecord={() => setActiveRecord(null)}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsComponent token={token} />
          )}
        </main>

        {/* Enterprise Global Modals & Overlay Drawers */}
        <GlobalSearchModal
          isOpen={isSearchOpen}
          onClose={() => setIsSearchOpen(false)}
          onNavigate={(tab) => {
            setActiveTab(tab);
            setIsSearchOpen(false);
          }}
        />

        <NotificationDrawer
          isOpen={isNotificationsOpen}
          onClose={() => setIsNotificationsOpen(false)}
        />

        <HelpModal
          isOpen={isHelpOpen}
          onClose={() => setIsHelpOpen(false)}
        />
      </div>
    </div>
  );
}
