import React, { useEffect, useState } from 'react';
import { 
  FileText, 
  Trash2, 
  Eye, 
  Search, 
  Clock, 
  CloudLightning, 
  Server,
  AlertTriangle,
  FileSpreadsheet,
  Trash,
  Loader2,
  FolderOpen
} from 'lucide-react';
import { FileRecord } from '../types';
import { db } from '../lib/firebase';
import { collection, query, orderBy, getDocs, deleteDoc, doc, writeBatch } from 'firebase/firestore';

interface HistoryProps {
  token: string;
  userId: string;
  onSelectRecord: (record: FileRecord) => void;
  onClearActiveRecord: () => void;
}

export default function History({ token, userId, onSelectRecord, onClearActiveRecord }: HistoryProps) {
  const [history, setHistory] = useState<FileRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [clearingAll, setClearingAll] = useState(false);

  const fetchHistory = async () => {
    if (!userId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      let firestoreRecords: FileRecord[] = [];
      try {
        const q = query(
          collection(db, 'users', userId, 'analyses'),
          orderBy('timestamp', 'desc')
        );
        const querySnapshot = await getDocs(q);
        firestoreRecords = querySnapshot.docs.map(doc => doc.data() as FileRecord);
      } catch (dbErr) {
        console.warn('Firestore fetch failed, relying on offline local cache:', dbErr);
      }

      // Read from offline localStorage fallback
      const localHistory: FileRecord[] = JSON.parse(localStorage.getItem(`history_${userId}`) || '[]');
      
      // Combine and deduplicate
      const combinedMap = new Map<string, FileRecord>();
      firestoreRecords.forEach(rec => combinedMap.set(rec.id, rec));
      localHistory.forEach(rec => combinedMap.set(rec.id, rec));
      
      const combinedList = Array.from(combinedMap.values()).sort((a, b) => b.timestamp - a.timestamp);
      setHistory(combinedList);
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Error loading history');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, [userId]);

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!window.confirm('Are you sure you want to delete this scan record from history?')) return;
    setDeletingId(id);
    try {
      try {
        await deleteDoc(doc(db, 'users', userId, 'analyses', id));
      } catch (dbErr) {
        console.warn('Firestore delete failed, deleting from local cache:', dbErr);
      }

      const localHistory: FileRecord[] = JSON.parse(localStorage.getItem(`history_${userId}`) || '[]');
      const filteredLocal = localHistory.filter(item => item.id !== id);
      localStorage.setItem(`history_${userId}`, JSON.stringify(filteredLocal));

      setHistory(prev => prev.filter(item => item.id !== id));
      onClearActiveRecord();
    } catch (err) {
      console.error(err);
      alert('Error occurred during deletion.');
    } finally {
      setDeletingId(null);
    }
  };

  const handleClearAll = async () => {
    if (history.length === 0) return;
    if (!window.confirm('WARNING: Are you sure you want to permanently clear your entire analysis history? This cannot be undone.')) return;
    setClearingAll(true);
    try {
      try {
        const q = query(collection(db, 'users', userId, 'analyses'));
        const snapshot = await getDocs(q);
        const batch = writeBatch(db);
        snapshot.forEach(doc => {
          batch.delete(doc.ref);
        });
        await batch.commit();
      } catch (dbErr) {
        console.warn('Firestore clear batch failed:', dbErr);
      }

      localStorage.removeItem(`history_${userId}`);
      setHistory([]);
      onClearActiveRecord();
    } catch (err) {
      console.error(err);
      alert('Error clearing history records.');
    } finally {
      setClearingAll(false);
    }
  };

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const getFileIcon = (filename: string) => {
    const ext = filename.substring(filename.lastIndexOf('.')).toLowerCase();
    if (ext === '.pdf') {
      return <FileText className="w-5 h-5 text-red-500" />;
    }
    if (ext === '.xlsx' || ext === '.csv') {
      return <FileSpreadsheet className="w-5 h-5 text-green-500" />;
    }
    return <FileText className="w-5 h-5 text-purple-500" />;
  };

  const filteredHistory = history.filter(item => 
    item.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
    item.summary.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header section with Clear action */}
      <section className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-2">
        <div>
          <h2 className="text-3xl font-bold text-on-surface tracking-tight">Scan History</h2>
          <p className="text-on-surface-variant font-medium text-sm leading-relaxed mt-1">
            Access previous documents and sentence importance classifications.
          </p>
        </div>
        {history.length > 0 && (
          <button
            onClick={handleClearAll}
            disabled={clearingAll}
            className="flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-xs font-bold border border-red-200 dark:border-red-900/50 text-red-600 dark:text-red-400 bg-red-50/50 dark:bg-red-950/20 hover:bg-red-100 dark:hover:bg-red-900/40 rounded-xl transition-colors active:scale-95 disabled:opacity-50 shrink-0 cursor-pointer self-start sm:self-center"
          >
            {clearingAll ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Trash className="w-4 h-4" />
            )}
            <span>Clear History</span>
          </button>
        )}
      </section>

      {/* Search filter block */}
      <div className="relative">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-outline" />
        <input 
          type="text" 
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="Search by file name or keywords..."
          className="w-full pl-12 pr-4 py-3 bg-surface dark:bg-surface-container border border-outline-variant rounded-xl text-on-surface text-sm focus:outline-none focus:border-primary transition-all placeholder:text-outline shadow-sm"
        />
      </div>

      {loading ? (
        <div className="py-24 flex flex-col items-center justify-center text-center space-y-4">
          <Loader2 className="w-10 h-10 text-primary animate-spin" />
          <p className="text-sm font-semibold text-on-surface-variant">Retrieving analysis registry from Firestore...</p>
        </div>
      ) : error ? (
        <div className="p-4 bg-red-50 border border-red-200 text-red-700 rounded-xl text-sm flex items-center gap-3">
          <AlertTriangle className="w-5 h-5 text-red-500 shrink-0" />
          <span>{error}</span>
        </div>
      ) : filteredHistory.length === 0 ? (
        /* Empty state design matching professional aesthetic */
        <div className="glass-panel border border-outline-variant/30 rounded-2xl py-16 flex flex-col items-center justify-center text-center shadow-sm max-w-lg mx-auto">
          <div className="w-16 h-16 rounded-full bg-surface-container flex items-center justify-center mb-4">
            <FolderOpen className="w-8 h-8 text-outline" />
          </div>
          <h3 className="text-lg font-bold text-on-surface mb-1">No Scans Found</h3>
          <p className="text-sm text-on-surface-variant max-w-xs leading-relaxed">
            {searchTerm 
              ? `No logs match your search descriptor "${searchTerm}". Try a different phrase.` 
              : 'You have not uploaded or analyzed any document vaults yet.'}
          </p>
        </div>
      ) : (
        /* History lists */
        <div className="space-y-4">
          {filteredHistory.map((item) => (
            <div 
              key={item.id}
              onClick={() => onSelectRecord(item)}
              className="glass-card rounded-xl p-4 md:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:shadow-md hover:border-primary/50 cursor-pointer transition-all duration-200 bg-surface dark:bg-surface-container border border-outline-variant/60 group"
            >
              <div className="flex items-start gap-4 min-w-0">
                <div className="p-2.5 bg-surface-container dark:bg-surface-container-high/40 rounded-xl shrink-0">
                  {getFileIcon(item.name)}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h4 className="font-bold text-sm text-on-surface group-hover:text-primary transition-colors truncate">
                      {item.name}
                    </h4>
                    <span className="text-[10px] bg-slate-100 dark:bg-surface-container-high text-slate-600 dark:text-on-surface-variant px-2 py-0.5 rounded font-semibold shrink-0 uppercase">
                      {item.name.substring(item.name.lastIndexOf('.')).replace('.', '')}
                    </span>
                  </div>
                  <p className="text-xs text-on-surface-variant mt-1 line-clamp-1">
                    {item.summary || 'Summary not cached.'}
                  </p>
                  
                  {/* Metadata labels */}
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 mt-2.5 text-[11px] font-semibold text-on-surface-variant">
                    <span className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-on-surface-variant" />
                      {new Date(item.timestamp).toLocaleString(undefined, { 
                        month: 'short', 
                        day: 'numeric', 
                        hour: '2-digit', 
                        minute: '2-digit' 
                      })}
                    </span>
                    <span>{formatSize(item.size)}</span>
                    <span className="flex items-center gap-1">
                      {item.mode === 'offline' ? (
                        <>
                          <Server className="w-3 h-3 text-purple-500" />
                          Offline
                        </>
                      ) : (
                        <>
                          <CloudLightning className="w-3 h-3 text-amber-500" />
                          Online
                        </>
                      )}
                    </span>
                  </div>
                </div>
              </div>

              {/* Status chips and primary actions */}
              <div className="flex items-center justify-between md:justify-end gap-4 border-t md:border-none pt-3 md:pt-0 border-outline-variant/30">
                <div className="flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-red-100 dark:bg-red-950/80 text-red-700 dark:text-red-300 text-[10px] font-bold flex items-center justify-center" title="High Priority Findings">
                    {item.highCount}
                  </span>
                  <span className="w-5 h-5 rounded-full bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 text-[10px] font-bold flex items-center justify-center" title="Medium Priority Findings">
                    {item.mediumCount}
                  </span>
                  <span className="w-5 h-5 rounded-full bg-blue-100 dark:bg-blue-950/80 text-blue-700 dark:text-blue-300 text-[10px] font-bold flex items-center justify-center" title="Low Priority Findings">
                    {item.lowCount}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectRecord(item);
                    }}
                    className="p-2.5 min-h-[44px] min-w-[44px] flex items-center justify-center text-outline hover:text-primary hover:bg-primary/5 rounded-lg transition-colors active:scale-95"
                    title="View Details"
                  >
                    <Eye className="w-5 h-5" />
                  </button>
                  <button 
                    onClick={(e) => handleDelete(item.id, e)}
                    disabled={deletingId === item.id}
                    className="p-2.5 min-h-[44px] min-w-[44px] flex items-center justify-center text-outline hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors active:scale-95 disabled:opacity-50"
                    title="Delete Scan Record"
                  >
                    {deletingId === item.id ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                      <Trash2 className="w-5 h-5" />
                    )}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
