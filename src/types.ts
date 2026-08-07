export interface SentenceAnalysis {
  sentence: string;
  importance: 'high' | 'medium' | 'low';
  priority?: 'critical' | 'important' | 'supporting';
  color?: 'red' | 'yellow' | 'green';
  reason?: string;
  page?: number;
  paragraph?: number;
  importance_score?: number;
  highlight_color?: string;
}

export interface AnalysisResult {
  summary: string;
  sentences: SentenceAnalysis[];
}

export interface ReportHeader {
  title: string;
  subject: string;
  uploadDate: string;
  totalPages: number;
  estimatedReadingTime: string;
  difficultyLevel: string;
  aiAnalysisDate: string;
}

export interface ReportStatistics {
  totalChapters: number;
  totalTopics: number;
  totalImportantConcepts: number;
  totalDefinitions: number;
  totalExamples: number;
  estimatedExamWeight: string;
}

export interface ReportDefinition {
  term: string;
  definition: string;
}

export interface ReportTopic {
  title: string;
  explanation: string;
}

export interface MCQQuestion {
  question: string;
  options: string[];
  answer: string;
}

export interface ShortQuestion {
  question: string;
  answer: string;
}

export interface LongQuestion {
  question: string;
  answer: string;
}

export interface ReportData {
  header: ReportHeader;
  executiveSummary: string;
  statistics: ReportStatistics;
  keyDefinitions: ReportDefinition[];
  importantTopics: ReportTopic[];
  keywords: string[];
  shortNotes: string[];
  smartRevision: string;
  examTips: string[];
  commonMistakes: string[];
  mcqs: MCQQuestion[];
  shortQuestions: ShortQuestion[];
  longQuestions: LongQuestion[];
  finalChecklist: string[];
}

export interface FileRecord {
  id: string;
  userId: string;
  name: string;
  size: number;
  type: string;
  timestamp: number;
  mode: 'online' | 'offline';
  summary: string;
  highCount: number;
  mediumCount: number;
  lowCount: number;
  results: AnalysisResult;
  report?: ReportData;
}

export interface UserProfile {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  createdAt: number;
}
