import React, { useState } from 'react';
import { 
  Bell, 
  X, 
  CheckCircle2, 
  AlertCircle, 
  Server, 
  Sparkles, 
  Clock, 
  Trash2, 
  Check,
  ShieldCheck
} from 'lucide-react';

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  time: string;
  type: 'success' | 'info' | 'warning';
  read: boolean;
}

interface NotificationDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function NotificationDrawer({ isOpen, onClose }: NotificationDrawerProps) {
  const [notifications, setNotifications] = useState<NotificationItem[]>([
    {
      id: 'n1',
      title: 'Local Ollama Connected',
      message: 'Gemma 4 model ready at http://localhost:11434 with zero cloud dependencies.',
      time: 'Just now',
      type: 'success',
      read: false
    },
    {
      id: 'n2',
      title: 'Document Intelligence Ready',
      message: 'Document parsing, importance weighting, and sentence classification configured.',
      time: '5m ago',
      type: 'info',
      read: false
    },
    {
      id: 'n3',
      title: 'Firestore Sync Status',
      message: 'Local scan records automatically backed up to Firestore cloud database.',
      time: '1h ago',
      type: 'info',
      read: true
    }
  ]);

  const markAllAsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const clearAll = () => {
    setNotifications([]);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-xs animate-fade-in">
      <div className="bg-surface dark:bg-surface-container border-l border-outline-variant/50 w-full max-w-sm h-full flex flex-col shadow-2xl">
        {/* Header */}
        <div className="p-4 border-b border-outline-variant/30 flex items-center justify-between bg-surface-container-low/50">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-primary" />
            <h3 className="font-extrabold text-sm text-on-surface">System Alerts</h3>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-primary/10 text-primary">
              {notifications.filter((n) => !n.read).length} new
            </span>
          </div>
          <button
            onClick={onClose}
            className="p-2 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-outline hover:text-on-surface hover:bg-surface-container transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Action Controls */}
        <div className="p-3 border-b border-outline-variant/20 flex items-center justify-between bg-surface-container-low/20 text-xs font-semibold">
          <button
            onClick={markAllAsRead}
            className="text-primary hover:underline flex items-center gap-1.5 min-h-[44px] px-2 cursor-pointer"
          >
            <Check className="w-4 h-4" />
            <span>Mark all as read</span>
          </button>
          <button
            onClick={clearAll}
            className="text-red-500 hover:underline flex items-center gap-1.5 min-h-[44px] px-2 cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
            <span>Clear log</span>
          </button>
        </div>

        {/* Notifications List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {notifications.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12 space-y-2 text-on-surface-variant">
              <ShieldCheck className="w-10 h-10 text-primary/30" />
              <p className="text-xs font-bold text-on-surface">All clear!</p>
              <p className="text-[11px] text-on-surface-variant font-medium">No new alerts or system activities recorded.</p>
            </div>
          ) : (
            notifications.map((item) => (
              <div
                key={item.id}
                className={`p-3.5 rounded-xl border text-xs space-y-1 transition-all ${
                  item.read
                    ? 'bg-surface border-outline-variant/30 text-on-surface-variant'
                    : 'bg-primary-container/10 border-primary/40 text-on-surface font-medium'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 font-bold text-on-surface">
                    {item.type === 'success' && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />}
                    {item.type === 'warning' && <AlertCircle className="w-3.5 h-3.5 text-amber-500" />}
                    {item.type === 'info' && <Sparkles className="w-3.5 h-3.5 text-primary" />}
                    <span>{item.title}</span>
                  </div>
                  <span className="text-[10px] text-on-surface-variant font-semibold">{item.time}</span>
                </div>
                <p className="text-[11px] leading-relaxed opacity-90">{item.message}</p>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="p-3 border-t border-outline-variant/30 bg-surface-container-low/50 text-[10px] text-on-surface-variant font-medium text-center">
          <span>Offline System Status: Connected to Local Gemma 4 Engine</span>
        </div>
      </div>
    </div>
  );
}
