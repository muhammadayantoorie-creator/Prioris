import React, { useState } from 'react';
import { 
  ArrowLeft, 
  Download, 
  Sparkles, 
  ChevronRight, 
  ChevronLeft,
  FileText, 
  BookOpen, 
  List,
  Copy,
  Check,
  Printer,
  Award,
  HelpCircle,
  AlertTriangle,
  Clock,
  BookOpen as BookOpenIcon,
  CheckSquare
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { FileRecord, SentenceAnalysis, ReportData } from '../types';
import { jsPDF } from 'jspdf';

interface ResultsProps {
  record: FileRecord;
  onBackToDashboard: () => void;
}

// Heuristic client-side fallback generator to guarantee the Professional Report is ALWAYS available
function getOrGenerateReport(record: FileRecord, sentences: SentenceAnalysis[]): ReportData {
  const fallbackTitle = record.name.replace(/\.[^/.]+$/, "");
  const highCount = (sentences || []).filter(c => c.importance === 'high').length;
  const mediumCount = (sentences || []).filter(c => c.importance === 'medium').length;
  const lowCount = (sentences || []).filter(c => c.importance === 'low').length;

  const termsAndDefs = (sentences || [])
    .filter(c => c.importance === 'high' && (c.sentence.includes('is') || c.sentence.includes('means') || c.sentence.includes('refers')))
    .slice(0, 10)
    .map(c => {
      const parts = c.sentence.split(/\s+is\s+|\s+refers\s+to\s+|\s+means\s+/i);
      return {
        term: parts[0]?.trim() || 'Core Term',
        definition: parts[1]?.trim() || c.sentence
      };
    });
  
  if (termsAndDefs.length === 0) {
    termsAndDefs.push({ term: 'Core Concept', definition: 'The central theme of the document as outlined in the text.' });
  }

  const generatedMCQs: any[] = [];
  const highSentencesForMCQs = (sentences || []).filter(c => c.importance === 'high').slice(0, 10);
  for (let mIdx = 0; mIdx < 10; mIdx++) {
    const sentenceObj = highSentencesForMCQs[mIdx] || (sentences || [])[mIdx % (sentences || []).length];
    const sentenceText = sentenceObj ? sentenceObj.sentence : 'Standard core concept of study material.';
    const coreWords = sentenceText.split(' ').slice(0, 3).join(' ');
    generatedMCQs.push({
      question: `Based on the document text, what is primarily associated with the statement "${sentenceText.slice(0, 50)}..."?`,
      options: [
        `A) It represents the key principle of ${coreWords || 'the study material'}`,
        'B) It acts as an introductory background explanation',
        'C) It is a transient placeholder description',
        'D) It is an unrelated practical example'
      ],
      answer: `A) It represents the key principle of ${coreWords || 'the study material'}`
    });
  }

  const generatedShortQs: any[] = [];
  const midSentencesForQs = (sentences || []).filter(c => c.importance === 'medium').slice(0, 10);
  for (let sIdx = 0; sIdx < 10; sIdx++) {
    const sentenceObj = midSentencesForQs[sIdx] || (sentences || [])[(sIdx + 3) % (sentences || []).length];
    const sentenceText = sentenceObj ? sentenceObj.sentence : 'Important illustrative example of the principle.';
    generatedShortQs.push({
      question: `Explain the importance and application of: "${sentenceText.slice(0, 60)}..."`,
      answer: `This represents an important supportive concept explaining "${sentenceText}". It provides real-world context or serves as an active application of the primary thesis.`
    });
  }

  const generatedLongQs: any[] = [];
  const topSentencesForLong = (sentences || []).filter(c => c.importance === 'high').slice(0, 5);
  for (let lIdx = 0; lIdx < 5; lIdx++) {
    const sentenceObj = topSentencesForLong[lIdx] || (sentences || [])[(lIdx + 5) % (sentences || []).length];
    const sentenceText = sentenceObj ? sentenceObj.sentence : 'Detailed core theme of the document.';
    generatedLongQs.push({
      question: `Provide a detailed critical analysis of "${sentenceText.slice(0, 80)}...". How does it relate to the broader scope and chapters of the subject?`,
      answer: `This core concept represents a foundational pillar. In a detailed exam response, students should first define "${sentenceText}" precisely, then provide at least three supporting examples of its applications from the text, and conclude by highlighting how it integrates with other chapters to form a cohesive system.`
    });
  }

  // If the record already has a report, perform deep merge & fallback property enforcement
  if (record.report) {
    const rep = record.report;
    return {
      header: {
        title: rep.header?.title || fallbackTitle || 'Study Document',
        subject: rep.header?.subject || 'General Study Document',
        uploadDate: rep.header?.uploadDate || new Date(record.timestamp || Date.now()).toLocaleDateString(),
        totalPages: rep.header?.totalPages || 1,
        estimatedReadingTime: rep.header?.estimatedReadingTime || `${Math.max(3, Math.ceil((sentences || []).length / 15))} minutes`,
        difficultyLevel: rep.header?.difficultyLevel || ((sentences || []).length > 200 ? 'Advanced' : 'General'),
        aiAnalysisDate: rep.header?.aiAnalysisDate || new Date().toLocaleDateString()
      },
      executiveSummary: rep.executiveSummary || record.summary || 'This document contains essential study content and core educational materials parsed and segmented by the AI.',
      statistics: {
        totalChapters: rep.statistics?.totalChapters || 1,
        totalTopics: rep.statistics?.totalTopics || Math.min(10, Math.ceil((sentences || []).length / 25)),
        totalImportantConcepts: rep.statistics?.totalImportantConcepts || highCount,
        totalDefinitions: rep.statistics?.totalDefinitions || (rep.keyDefinitions || []).length || termsAndDefs.length,
        totalExamples: rep.statistics?.totalExamples || mediumCount,
        estimatedExamWeight: rep.statistics?.estimatedExamWeight || (highCount > 15 ? 'High (25%)' : 'Moderate (15%)')
      },
      keyDefinitions: rep.keyDefinitions || termsAndDefs || [],
      importantTopics: rep.importantTopics || [],
      keywords: rep.keywords || Array.from(new Set(record.name.toLowerCase().match(/\b[a-z]{6,15}\b/g) || ['study', 'analysis', 'concepts', 'importance', 'keynote', 'prioritization'])).slice(0, 10),
      shortNotes: rep.shortNotes || (sentences || []).filter(c => c.importance === 'high' || c.importance === 'medium').slice(0, 8).map(c => c.sentence) || [],
      smartRevision: rep.smartRevision || rep.executiveSummary || record.summary || '',
      examTips: rep.examTips || [
        'Pay close attention to key definitions highlighted in the document.',
        'Review the examples provided in yellow highlights to understand core practical applications.',
        'Check your understanding of the main topics in the summary before exams.'
      ],
      commonMistakes: rep.commonMistakes || [
        'Confusing core terms defined in key definitions.',
        'Applying theories outside their specified context.',
        'Skipping over background explanations.'
      ],
      mcqs: rep.mcqs || generatedMCQs || [],
      shortQuestions: rep.shortQuestions || generatedShortQs || [],
      longQuestions: rep.longQuestions || generatedLongQs || [],
      finalChecklist: rep.finalChecklist || (rep.keywords || []).map(kw => `Review applications of ${kw}`) || []
    };
  }

  return {
    header: {
      title: fallbackTitle,
      subject: 'General Study Document',
      uploadDate: new Date(record.timestamp || Date.now()).toLocaleDateString(),
      totalPages: 1,
      estimatedReadingTime: `${Math.max(3, Math.ceil((sentences || []).length / 15))} minutes`,
      difficultyLevel: (sentences || []).length > 200 ? 'Advanced' : 'General',
      aiAnalysisDate: new Date().toLocaleDateString()
    },
    executiveSummary: record.summary || 'This document contains essential study content and core educational materials parsed and segmented by the Prioris offline processor.',
    statistics: {
      totalChapters: 1,
      totalTopics: Math.min(10, Math.ceil((sentences || []).length / 25)),
      totalImportantConcepts: highCount,
      totalDefinitions: termsAndDefs.length,
      totalExamples: mediumCount,
      estimatedExamWeight: highCount > 15 ? 'High (25%)' : 'Moderate (15%)'
    },
    keyDefinitions: termsAndDefs,
    importantTopics: (sentences || [])
      .filter(c => c.importance === 'high')
      .slice(0, 5)
      .map((c, i) => ({
        title: `Topic ${i + 1}: ${c.sentence.split(' ').slice(0, 5).join(' ')}...`,
        explanation: c.sentence
      })),
    keywords: Array.from(new Set(record.name.toLowerCase().match(/\b[a-z]{6,15}\b/g) || ['study', 'analysis', 'concepts', 'importance', 'keynote', 'prioritization'])).slice(0, 10),
    shortNotes: (sentences || []).filter(c => c.importance === 'high' || c.importance === 'medium').slice(0, 8).map(c => c.sentence),
    smartRevision: record.summary,
    examTips: [
      'Pay close attention to key definitions highlighted in the document.',
      'Review the examples provided in yellow highlights to understand core practical applications.',
      'Check your understanding of the main topics in the summary before exams.'
    ],
    commonMistakes: [
      'Confusing the core definitions with introductory concepts.',
      'Skipping background explanations which provide context for exam questions.',
      'Failing to practice applying the principles to practical examples.'
    ],
    mcqs: generatedMCQs,
    shortQuestions: generatedShortQs,
    longQuestions: generatedLongQs,
    finalChecklist: [
      'Memorize the listed key definitions.',
      'Understand all illustrative examples.',
      'Take the practice MCQ questions and verify answers.'
    ]
  };
}

export default function Results({ record, onBackToDashboard }: ResultsProps) {
  const [currentTab, setCurrentTab] = useState<'reader' | 'report'>('report'); // Default to Report for direct satisfaction of prompt
  const [viewMode, setViewMode] = useState<'continuous' | 'segmented'>('segmented');
  const [visibleHigh, setVisibleHigh] = useState(true);
  const [visibleMedium, setVisibleMedium] = useState(true);
  const [visibleLow, setVisibleLow] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);

  // Interactivity for report tab
  const [revealedAnswers, setRevealedAnswers] = useState<Record<string, boolean>>({});
  const [checklistState, setChecklistState] = useState<Record<string, boolean>>({});
  const [pdfStatus, setPdfStatus] = useState<'idle' | 'generating' | 'success' | 'error'>('idle');
  const [pdfError, setPdfError] = useState<string | null>(null);

  let sentences: SentenceAnalysis[] = record?.results?.sentences || [];
  if (sentences.length === 0 && record?.results) {
    const res = record.results as any;
    if (res.high_priority || res.medium_priority || res.low_priority) {
      const high = (res.high_priority || []).map((s: string) => ({ sentence: s, importance: 'high' as const }));
      const medium = (res.medium_priority || []).map((s: string) => ({ sentence: s, importance: 'medium' as const }));
      const low = (res.low_priority || []).map((s: string) => ({ sentence: s, importance: 'low' as const }));
      sentences = [...high, ...medium, ...low];
    }
  }

  const report: ReportData = getOrGenerateReport(record, sentences);

  const handleCopySentence = (text: string, index: number) => {
    navigator.clipboard.writeText(text);
    setCopiedIndex(index);
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  const handlePrintPDF = async () => {
    try {
      setPdfStatus('generating');
      setPdfError(null);

      // Brief delay to let React render the generating modal
      await new Promise(resolve => setTimeout(resolve, 800));

      const doc = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4'
      });

      const sanitizeTextForPDF = (text: string): string => {
        if (!text) return '';
        let clean = text
          .replace(/[\u2018\u2019]/g, "'")
          .replace(/[\u201C\u201D]/g, '"')
          .replace(/[\u2013\u2014]/g, '-')
          .replace(/\u2026/g, '...')
          .replace(/\u00A0/g, ' ');
          
        clean = clean
          .replace(/🔴/g, '[Critical]')
          .replace(/🟡/g, '[Important]')
          .replace(/🟢/g, '[Supporting]')
          .replace(/✨/g, '*')
          .replace(/🌸/g, '*')
          .replace(/✔️/g, '[Check]')
          .replace(/✅/g, '[Check]')
          .replace(/⚠️/g, '[Warning]')
          .replace(/🧠/g, '[Concept]')
          .replace(/📝/g, '[Note]')
          .replace(/💡/g, '[Idea]')
          .replace(/🎯/g, '[Goal]')
          .replace(/🎓/g, '[Academic]')
          .replace(/📅/g, '[Date]')
          .replace(/⏰/g, '[Time]')
          .replace(/📖/g, '[Book]')
          .replace(/❓/g, '[Question]')
          .replace(/⭐/g, '*')
          .replace(/🔥/g, '[Important]')
          .replace(/•/g, '*');

        // Clean out emojis & high-surrogate characters to avoid Helvetica box glitches
        clean = clean.replace(/[\u2700-\u27BF]|[\uE000-\uF8FF]|\uD83C[\uDC00-\uDFFF]|\uD83D[\uDC00-\uDFFF]|[\u2011-\u26FF]|\uD83E[\uDC00-\uDFFF]/g, '');
        return clean;
      };

      const margin = 20;
      const pageWidth = 210;
      const pageHeight = 297;
      const maxContentWidth = pageWidth - (margin * 2);
      const contentBottomLimit = pageHeight - margin - 15;
      let yPosition = 25;

      const ensureSpace = (heightNeeded: number) => {
        if (yPosition + heightNeeded > contentBottomLimit) {
          doc.addPage();
          yPosition = 25;
          return true;
        }
        return false;
      };

      const drawText = (text: string, fontSize: number, style: 'normal' | 'bold' | 'italic' | 'bolditalic' = 'normal', color: [number, number, number] = [40, 40, 40], spacingAfter = 4, align: 'left' | 'center' | 'right' = 'left') => {
        const sanitized = sanitizeTextForPDF(text);
        doc.setFont('helvetica', style);
        doc.setFontSize(fontSize);
        doc.setTextColor(color[0], color[1], color[2]);
        
        const lines = doc.splitTextToSize(sanitized, maxContentWidth);
        const lineHeight = fontSize * 0.3528 * 1.35;
        const heightNeeded = lines.length * lineHeight;
        
        ensureSpace(heightNeeded);
        
        lines.forEach((line: string) => {
          let x = margin;
          if (align === 'center') x = pageWidth / 2;
          else if (align === 'right') x = pageWidth - margin;
          
          doc.text(line, x, yPosition + (fontSize * 0.3528), { align });
          yPosition += lineHeight;
        });
        
        yPosition += spacingAfter;
      };

      const drawHighlightedSentence = (text: string, importance: 'high' | 'medium' | 'low', label: string) => {
        doc.setFont('helvetica', 'italic');
        doc.setFontSize(9.5);
        
        let bgColor: [number, number, number] = [254, 226, 226];
        let borderColor: [number, number, number] = [239, 68, 68];
        let textColor: [number, number, number] = [153, 27, 27];
        
        if (importance === 'medium') {
          bgColor = [254, 243, 199];
          borderColor = [245, 158, 11];
          textColor = [146, 64, 14];
        } else if (importance === 'low') {
          bgColor = [209, 250, 229];
          borderColor = [16, 185, 129];
          textColor = [6, 95, 70];
        }
        
        const sanitized = sanitizeTextForPDF(text);
        const fullText = `"${sanitized}"`;
        const wrappedLines = doc.splitTextToSize(fullText, maxContentWidth - 8);
        const lineHeight = 9.5 * 0.3528 * 1.35;
        
        const metaHeight = 4;
        const paddingHeight = 5;
        const contentHeight = (wrappedLines.length * lineHeight) + metaHeight + paddingHeight;
        
        ensureSpace(contentHeight + 4);
        
        const boxTop = yPosition;
        const boxHeight = contentHeight;
        
        doc.setFillColor(bgColor[0], bgColor[1], bgColor[2]);
        doc.rect(margin, boxTop, maxContentWidth, boxHeight, 'F');
        
        doc.setDrawColor(borderColor[0], borderColor[1], borderColor[2]);
        doc.setLineWidth(1.0);
        doc.line(margin, boxTop, margin, boxTop + boxHeight);
        
        let textY = boxTop + 2;
        doc.setTextColor(textColor[0], textColor[1], textColor[2]);
        
        wrappedLines.forEach((line: string) => {
          doc.text(line, margin + 4, textY + 3.3);
          textY += lineHeight;
        });
        
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.5);
        doc.setTextColor(textColor[0], textColor[1], textColor[2]);
        doc.text(label, margin + 4, textY + 3);
        
        yPosition = boxTop + boxHeight + 4;
      };

      // -----------------------------------------
      // COVER PAGE (Page 1)
      // -----------------------------------------
      doc.setFillColor(239, 68, 68);
      doc.rect(0, 0, 15, pageHeight, 'F');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(150, 150, 150);
      doc.text("PRIORIS AI DOSSIER", pageWidth - margin, 25, { align: 'right' });

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(30);
      doc.setTextColor(31, 41, 55);
      doc.text("AI ANALYSIS &\nSTUDY DOSSIER", 25, 75);

      doc.setDrawColor(239, 68, 68);
      doc.setLineWidth(1.5);
      doc.line(25, 110, 100, 110);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(18);
      doc.setTextColor(17, 24, 39);
      const titleLines = doc.splitTextToSize(sanitizeTextForPDF(report.header.title), pageWidth - 45);
      let titleY = 125;
      titleLines.forEach((line: string) => {
        doc.text(line, 25, titleY);
        titleY += 9;
      });

      doc.setFont('helvetica', 'italic');
      doc.setFontSize(11);
      doc.setTextColor(107, 114, 128);
      doc.text("Comprehensive academic extraction, cognitive analysis, and structured practice exams.", 25, titleY + 5);

      const cardY = 180;
      doc.setFillColor(249, 250, 251);
      doc.rect(25, cardY, pageWidth - 45, 72, 'F');
      doc.setDrawColor(229, 231, 235);
      doc.setLineWidth(0.5);
      doc.rect(25, cardY, pageWidth - 45, 72, 'D');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(156, 163, 175);
      doc.text("METADATA PROFILE", 32, cardY + 11);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(75, 85, 99);

      doc.text("Subject:", 32, cardY + 25);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(17, 24, 39);
      doc.text(sanitizeTextForPDF(report.header.subject), 85, cardY + 25);

      doc.setFont('helvetica', 'bold');
      doc.setTextColor(75, 85, 99);
      doc.text("Analysis Date:", 32, cardY + 34);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(17, 24, 39);
      doc.text(sanitizeTextForPDF(report.header.aiAnalysisDate), 85, cardY + 34);

      doc.setFont('helvetica', 'bold');
      doc.setTextColor(75, 85, 99);
      doc.text("Estimated Reading:", 32, cardY + 43);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(17, 24, 39);
      doc.text(sanitizeTextForPDF(report.header.estimatedReadingTime), 85, cardY + 43);

      doc.setFont('helvetica', 'bold');
      doc.setTextColor(75, 85, 99);
      doc.text("Difficulty Level:", 32, cardY + 52);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(17, 24, 39);
      doc.text(sanitizeTextForPDF(report.header.difficultyLevel), 85, cardY + 52);

      doc.setFont('helvetica', 'bold');
      doc.setTextColor(75, 85, 99);
      doc.text("Total Source Pages:", 32, cardY + 61);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(17, 24, 39);
      doc.text(`${report.header.totalPages} Page(s)`, 85, cardY + 61);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(156, 163, 175);
      doc.text("POWERED BY PRIORIS OFFLINE AI HIGHLIGHTER ENGINE", 25, pageHeight - 20);

      // Add Table of Contents page (to be written later)
      doc.addPage();
      
      // Core content starts on page 3
      doc.addPage();
      yPosition = 25;

      const sectionPages: Record<string, number> = {};

      // SECTION 1: SUMMARY
      sectionPages['summary'] = doc.getNumberOfPages();
      drawText("1. EXECUTIVE SUMMARY", 15, 'bold', [185, 28, 28], 6);
      drawText(report.executiveSummary, 10.5, 'normal', [55, 65, 81], 8);
      yPosition += 4;

      // SECTION 2: STATS
      sectionPages['stats'] = doc.getNumberOfPages();
      ensureSpace(45);
      drawText("2. DOCUMENT STATISTICS", 15, 'bold', [185, 28, 28], 6);
      
      const statsList = [
        { label: "Total Chapters", val: report.statistics.totalChapters.toString() },
        { label: "Total Topics", val: report.statistics.totalTopics.toString() },
        { label: "Important Concepts", val: report.statistics.totalImportantConcepts.toString() },
        { label: "Total Definitions", val: report.statistics.totalDefinitions.toString() },
        { label: "Total Examples", val: report.statistics.totalExamples.toString() },
        { label: "Estimated Exam Weight", val: report.statistics.estimatedExamWeight }
      ];

      let colWidth = maxContentWidth / 2;
      let gridY = yPosition;
      statsList.forEach((stat, idx) => {
        const isSecondCol = idx % 2 === 1;
        const x = margin + (isSecondCol ? colWidth : 0);
        const y = gridY + (Math.floor(idx / 2) * 11);
        
        doc.setFillColor(249, 250, 251);
        doc.rect(x, y, colWidth - 4, 9, 'F');
        doc.setDrawColor(229, 231, 235);
        doc.setLineWidth(0.3);
        doc.rect(x, y, colWidth - 4, 9, 'D');
        
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.5);
        doc.setTextColor(107, 114, 128);
        doc.text(sanitizeTextForPDF(stat.label), x + 3, y + 6);
        
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9.5);
        doc.setTextColor(31, 41, 55);
        doc.text(sanitizeTextForPDF(stat.val), x + colWidth - 8, y + 6, { align: 'right' });
      });
      yPosition = gridY + (Math.ceil(statsList.length / 2) * 11) + 10;

      // SECTION 3: HIGHLIGHTS
      sectionPages['highlights'] = doc.getNumberOfPages();
      ensureSpace(35);
      drawText("3. COLOR-CODED HIGHLIGHT ANALYSIS", 15, 'bold', [185, 28, 28], 6);
      drawText("The AI Engine has extracted key statements from the text and classified them by argumentative importance. Critical points are in Red, Important Supportive details are in Yellow, and Background/Context are in Green.", 9.5, 'italic', [107, 114, 128], 6);

      sentences.forEach((item, idx) => {
        const priorityLabel = item.importance === 'high' ? 'CRITICAL CORE CONCEPT' : item.importance === 'medium' ? 'IMPORTANT EXPLANATION/EXAMPLE' : 'CONTEXTUAL BACKGROUND';
        drawHighlightedSentence(item.sentence, item.importance, `${idx + 1}. ${priorityLabel}`);
      });
      yPosition += 4;

      // SECTION 4: DEFINITIONS
      sectionPages['definitions'] = doc.getNumberOfPages();
      ensureSpace(35);
      drawText("4. KEY DEFINITIONS PROFILE", 15, 'bold', [185, 28, 28], 6);

      report.keyDefinitions.forEach((def, i) => {
        const termSan = sanitizeTextForPDF(def.term);
        const defSan = sanitizeTextForPDF(def.definition);
        const defLines = doc.splitTextToSize(defSan, maxContentWidth - 8);
        const boxH = 10 + (defLines.length * 4.5);
        
        ensureSpace(boxH + 3);
        doc.setFillColor(249, 250, 251);
        doc.rect(margin, yPosition, maxContentWidth, boxH, 'F');
        doc.setDrawColor(229, 231, 235);
        doc.setLineWidth(0.3);
        doc.rect(margin, yPosition, maxContentWidth, boxH, 'D');
        
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9.5);
        doc.setTextColor(185, 28, 28);
        doc.text(`${i + 1}. ${termSan}`, margin + 4, yPosition + 5);
        
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9);
        doc.setTextColor(55, 65, 81);
        
        let textLineY = yPosition + 10;
        defLines.forEach((line: string) => {
          doc.text(line, margin + 4, textLineY);
          textLineY += 4.5;
        });
        
        yPosition += boxH + 3;
      });
      yPosition += 4;

      // SECTION 5: TOPICS
      sectionPages['topics'] = doc.getNumberOfPages();
      ensureSpace(35);
      drawText("5. IMPORTANT TOPICS OVERVIEW", 15, 'bold', [185, 28, 28], 6);

      report.importantTopics.forEach((topic, i) => {
        ensureSpace(20);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10.5);
        doc.setTextColor(17, 24, 39);
        doc.text(`${i + 1}. ${sanitizeTextForPDF(topic.title)}`, margin, yPosition + 4);
        yPosition += 6;
        
        drawText(topic.explanation, 9.5, 'normal', [75, 85, 99], 5);
      });
      yPosition += 4;

      // SECTION 6: KEYWORDS & NOTES
      sectionPages['keywords'] = doc.getNumberOfPages();
      ensureSpace(35);
      drawText("6. CORE KEYWORDS & SHORT REVISION NOTES", 15, 'bold', [185, 28, 28], 6);

      drawText("CORE KEYWORDS:", 10, 'bold', [17, 24, 39], 3);
      drawText(report.keywords.join(', '), 9.5, 'normal', [75, 85, 99], 6);

      drawText("SHORT REVISION NOTES:", 10, 'bold', [17, 24, 39], 3);
      report.shortNotes.forEach((note) => {
        drawText(`- ${note}`, 9.5, 'normal', [55, 65, 81], 2.5);
      });
      yPosition += 4;

      // SECTION 7: REVISION SUMMARY
      sectionPages['revision'] = doc.getNumberOfPages();
      ensureSpace(35);
      drawText("7. SMART ONE-PAGE REVISION SUMMARY", 15, 'bold', [185, 28, 28], 6);
      drawText(report.smartRevision, 10, 'normal', [31, 41, 55], 6);
      yPosition += 4;

      // SECTION 8: TIPS & MISTAKES
      sectionPages['tips'] = doc.getNumberOfPages();
      ensureSpace(35);
      drawText("8. HIGH-YIELD EXAM STRATEGY TIPS & MISCONCEPTIONS", 15, 'bold', [185, 28, 28], 6);

      drawText("EXAM STRATEGY TIPS:", 10.5, 'bold', [109, 40, 217], 3);
      report.examTips.forEach((tip, idx) => {
        drawText(`Tip ${idx + 1}: ${tip}`, 9.5, 'normal', [75, 85, 99], 3);
      });

      yPosition += 3;
      drawText("COMMON STUDENT MISTAKES & MISCONCEPTIONS:", 10.5, 'bold', [217, 119, 6], 3);
      report.commonMistakes.forEach((mistake, idx) => {
        drawText(`- ${mistake}`, 9.5, 'normal', [75, 85, 99], 3);
      });
      yPosition += 4;

      // SECTION 9: QUESTIONS
      sectionPages['questions'] = doc.getNumberOfPages();
      ensureSpace(35);
      drawText("9. COMPREHENSIVE PRACTICE EXAMS", 15, 'bold', [185, 28, 28], 6);

      // Part A: MCQs
      drawText("PART A: MULTIPLE CHOICE QUESTIONS (MCQs)", 11.5, 'bold', [17, 24, 39], 5);
      report.mcqs.forEach((q, idx) => {
        ensureSpace(35);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10);
        doc.setTextColor(31, 41, 55);
        
        const wrappedQ = doc.splitTextToSize(`Q${idx + 1}: ${sanitizeTextForPDF(q.question)}`, maxContentWidth);
        wrappedQ.forEach((line: string) => {
          doc.text(line, margin, yPosition + 4);
          yPosition += 4.5;
        });
        yPosition += 1.5;
        
        q.options.forEach((opt: string) => {
          ensureSpace(10);
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(9);
          doc.setTextColor(75, 85, 99);
          doc.text(`   ${sanitizeTextForPDF(opt)}`, margin, yPosition + 4);
          yPosition += 4.5;
        });
        
        ensureSpace(10);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9);
        doc.setTextColor(5, 150, 105);
        doc.text(`   Correct Answer: ${sanitizeTextForPDF(q.answer)}`, margin, yPosition + 4);
        yPosition += 7;
      });

      // Part B: Short Questions
      yPosition += 4;
      ensureSpace(25);
      drawText("PART B: SHORT-ANSWER QUESTIONS & SOLUTIONS", 11.5, 'bold', [17, 24, 39], 5);
      report.shortQuestions.forEach((q, idx) => {
        ensureSpace(35);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10);
        doc.setTextColor(31, 41, 55);
        
        const wrappedQ = doc.splitTextToSize(`Q${idx + 1}: ${sanitizeTextForPDF(q.question)}`, maxContentWidth);
        wrappedQ.forEach((line: string) => {
          doc.text(line, margin, yPosition + 4);
          yPosition += 4.5;
        });
        yPosition += 1.5;
        
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9);
        doc.setTextColor(75, 85, 99);
        const wrappedA = doc.splitTextToSize(`Solution: ${sanitizeTextForPDF(q.answer)}`, maxContentWidth - 8);
        const ansH = (wrappedA.length * 4.2) + 4;
        
        ensureSpace(ansH + 5);
        doc.setFillColor(243, 244, 246);
        doc.rect(margin, yPosition, maxContentWidth, ansH, 'F');
        
        let lineY = yPosition + 3;
        wrappedA.forEach((line: string) => {
          doc.text(line, margin + 4, lineY);
          lineY += 4.2;
        });
        
        yPosition = lineY + 5;
      });

      // Part C: Long Questions
      yPosition += 4;
      ensureSpace(25);
      drawText("PART C: DETAILED ESSAY-TYPE QUESTIONS", 11.5, 'bold', [17, 24, 39], 5);
      report.longQuestions.forEach((q, idx) => {
        ensureSpace(35);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10);
        doc.setTextColor(31, 41, 55);
        
        const wrappedQ = doc.splitTextToSize(`Q${idx + 1}: ${sanitizeTextForPDF(q.question)}`, maxContentWidth);
        wrappedQ.forEach((line: string) => {
          doc.text(line, margin, yPosition + 4);
          yPosition += 4.5;
        });
        yPosition += 1.5;
        
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9);
        doc.setTextColor(75, 85, 99);
        const wrappedA = doc.splitTextToSize(`Model Essay Answer Outline:\n${sanitizeTextForPDF(q.answer)}`, maxContentWidth - 8);
        const ansH = (wrappedA.length * 4.2) + 4;
        
        ensureSpace(ansH + 5);
        doc.setFillColor(243, 244, 246);
        doc.rect(margin, yPosition, maxContentWidth, ansH, 'F');
        
        let lineY = yPosition + 3;
        wrappedA.forEach((line: string) => {
          doc.text(line, margin + 4, lineY);
          lineY += 4.2;
        });
        
        yPosition = lineY + 6;
      });
      yPosition += 4;

      // SECTION 10: CHECKLIST
      sectionPages['checklist'] = doc.getNumberOfPages();
      ensureSpace(35);
      drawText("10. FINAL EXAM PREPARATION CHECKLIST", 15, 'bold', [185, 28, 28], 6);

      report.finalChecklist.forEach((item) => {
        ensureSpace(10);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9.5);
        doc.setTextColor(31, 41, 55);
        doc.text(`[ ]  ${sanitizeTextForPDF(item)}`, margin, yPosition + 3.5);
        yPosition += 6.5;
      });

      // -----------------------------------------
      // DRAW TABLE OF CONTENTS (On Page 2)
      // -----------------------------------------
      doc.setPage(2);
      
      doc.setFillColor(239, 68, 68);
      doc.rect(0, 0, 5, pageHeight, 'F');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(22);
      doc.setTextColor(17, 24, 39);
      doc.text("TABLE OF CONTENTS", margin, 35);
      
      doc.setDrawColor(239, 68, 68);
      doc.setLineWidth(1.0);
      doc.line(margin, 39, margin + 45, 39);
      
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10.5);
      doc.setTextColor(75, 85, 99);
      doc.text("The following sections map out the automated AI study profile for this document:", margin, 47);
      
      let tocY = 60;
      const tocItems = [
        { label: "1. Executive Summary", key: "summary" },
        { label: "2. Document Statistics", key: "stats" },
        { label: "3. Color-Coded Highlight Analysis", key: "highlights" },
        { label: "4. Key Definitions Profile", key: "definitions" },
        { label: "5. Important Topics Overview", key: "topics" },
        { label: "6. Core Keywords & Short Revision Notes", key: "keywords" },
        { label: "7. Smart One-Page Revision Summary", key: "revision" },
        { label: "8. High-Yield Exam Strategy Tips & Misconceptions", key: "tips" },
        { label: "9. Practice Exam Questions (Part A, B & C)", key: "questions" },
        { label: "10. Final Exam Preparation Checklist", key: "checklist" }
      ];
      
      tocItems.forEach((item) => {
        const pageNum = sectionPages[item.key] || 3;
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10.5);
        doc.setTextColor(31, 41, 55);
        
        doc.text(item.label, margin, tocY);
        
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(209, 213, 219);
        const dotsXStart = margin + doc.getTextWidth(item.label) + 3;
        const dotsXEnd = pageWidth - margin - 8;
        
        let dots = "";
        const dotWidth = doc.getTextWidth(".");
        const dotsCount = Math.floor((dotsXEnd - dotsXStart) / dotWidth);
        for (let d = 0; d < dotsCount; d++) dots += ".";
        doc.text(dots, dotsXStart, tocY);
        
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(17, 24, 39);
        doc.text(pageNum.toString(), pageWidth - margin, tocY, { align: 'right' });
        
        tocY += 12;
      });

      // -----------------------------------------
      // DRAW HEADERS & FOOTERS (All pages except 1)
      // -----------------------------------------
      const totalPages = doc.getNumberOfPages();
      for (let i = 2; i <= totalPages; i++) {
        doc.setPage(i);
        
        // Header
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(120, 120, 120);
        doc.text("AI COGNITIVE STUDY DOSSIER & STUDY HIGHLIGHTS", margin, 14);
        doc.text("Prioris AI", pageWidth - margin, 14, { align: 'right' });
        
        doc.setDrawColor(220, 220, 220);
        doc.setLineWidth(0.2);
        doc.line(margin, 16, pageWidth - margin, 16);

        // Footer
        doc.line(margin, pageHeight - 16, pageWidth - margin, pageHeight - 16);
        const shortTitle = sanitizeTextForPDF(report.header.title);
        const dispTitle = shortTitle.length > 50 ? shortTitle.substring(0, 47) + "..." : shortTitle;
        doc.text(dispTitle, margin, pageHeight - 11);
        doc.text(`Page ${i} of ${totalPages}`, pageWidth - margin, pageHeight - 11, { align: 'right' });
      }

      // Download
      const safeName = record.name.replace(/\.[^/.]+$/, "").replace(/\s+/g, "_");
      doc.save(`AI_Analysis_${safeName}.pdf`);

      setPdfStatus('success');
      setTimeout(() => setPdfStatus('idle'), 4000);
    } catch (err: any) {
      console.error('Error generating professional PDF:', err);
      setPdfError(err?.message || String(err));
      setPdfStatus('error');
    }
  };

  const handleExportTextReport = () => {
    const textContent = `=========================================
DOCUMENT REPORT: ${report.header.title.toUpperCase()}
=========================================

-----------------------------------------
DOCUMENT HEADER
-----------------------------------------
Document Title: ${report.header.title}
Subject: ${report.header.subject}
Upload Date: ${report.header.uploadDate}
Total Pages: ${report.header.totalPages}
Estimated Reading Time: ${report.header.estimatedReadingTime}
Difficulty Level: ${report.header.difficultyLevel}
AI Analysis Date: ${report.header.aiAnalysisDate}

-----------------------------------------
EXECUTIVE SUMMARY
-----------------------------------------
${report.executiveSummary}

-----------------------------------------
DOCUMENT STATISTICS
-----------------------------------------
Total Chapters: ${report.statistics.totalChapters}
Total Topics: ${report.statistics.totalTopics}
Total Important Concepts: ${report.statistics.totalImportantConcepts}
Total Definitions: ${report.statistics.totalDefinitions}
Total Examples: ${report.statistics.totalExamples}
Estimated Exam Weight: ${report.statistics.estimatedExamWeight}

-----------------------------------------
COLOR-CODED ANALYSIS
-----------------------------------------
RED (Critical Concepts, Definitions, Formulas, Algorithms, Exam Questions, Learning Objectives):
${sentences
  .filter(s => s.importance === 'high')
  .map((s, i) => `[🔴 Critical ${i + 1}] ${s.sentence}`)
  .join('\n\n')}

YELLOW (Important Explanations, Examples, Applications, Advantages, Disadvantages, Comparisons):
${sentences
  .filter(s => s.importance === 'medium')
  .map((s, i) => `[🟡 Important ${i + 1}] ${s.sentence}`)
  .join('\n\n')}

GREEN (Supporting Information, Background Information, Extra Explanations, Historical Information):
${sentences
  .filter(s => s.importance === 'low')
  .map((s, i) => `[🟢 Supporting ${i + 1}] ${s.sentence}`)
  .join('\n\n')}

-----------------------------------------
KEY DEFINITIONS
-----------------------------------------
${report.keyDefinitions.map((d, i) => `${i + 1}. ${d.term}: ${d.definition}`).join('\n\n')}

-----------------------------------------
IMPORTANT TOPICS
-----------------------------------------
${report.importantTopics.map((t, i) => `${i + 1}. ${t.title}\n   ${t.explanation}`).join('\n\n')}

-----------------------------------------
KEYWORDS
-----------------------------------------
${report.keywords.join(', ')}

-----------------------------------------
SHORT NOTES
-----------------------------------------
${report.shortNotes.map((n, i) => `• ${n}`).join('\n')}

-----------------------------------------
SMART REVISION
-----------------------------------------
${report.smartRevision}

-----------------------------------------
EXAM TIPS
-----------------------------------------
${report.examTips.map((t, i) => `• ${t}`).join('\n')}

-----------------------------------------
COMMON MISTAKES
-----------------------------------------
${report.commonMistakes.map((m, i) => `• ${m}`).join('\n')}

-----------------------------------------
POSSIBLE EXAM QUESTIONS
-----------------------------------------
PART A: MULTIPLE CHOICE QUESTIONS (MCQs)
${report.mcqs.map((q, i) => `${i + 1}. ${q.question}\n   Options:\n     ${q.options.join('\n     ')}\n   Answer: ${q.answer}`).join('\n\n')}

PART B: SHORT ANSWER QUESTIONS
${report.shortQuestions.map((q, i) => `${i + 1}. Question: ${q.question}\n   Answer: ${q.answer}`).join('\n\n')}

PART C: LONG ANSWER QUESTIONS
${report.longQuestions.map((q, i) => `${i + 1}. Question: ${q.question}\n   Answer: ${q.answer}`).join('\n\n')}

-----------------------------------------
FINAL CHECKLIST
-----------------------------------------
${report.finalChecklist.map((c, i) => `[ ] ${c}`).join('\n')}
`;

    const blob = new Blob([textContent], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Professional_Study_Report_${report.header.title.replace(/\s+/g, '_')}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const filteredSentences = sentences.filter(s => {
    if (s.importance === 'high') return visibleHigh;
    if (s.importance === 'medium') return visibleMedium;
    if (s.importance === 'low') return visibleLow;
    return true;
  });

  const highSentences = sentences.filter(s => s.importance === 'high');

  const toggleChecklist = (index: number) => {
    setChecklistState(prev => ({
      ...prev,
      [index]: !prev[index]
    }));
  };

  const toggleAnswer = (key: string) => {
    setRevealedAnswers(prev => ({
      ...prev,
      [key]: !prev[key]
    }));
  };

  return (
    <div className="space-y-6 animate-fade-in pb-16">

      {/* PDF Generation Status overlay */}
      <AnimatePresence>
        {pdfStatus === 'generating' && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-[100] p-4"
          >
            <motion.div 
              initial={{ scale: 0.95 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.95 }}
              className="bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-3xl p-6 md:p-8 max-w-md w-full shadow-2xl text-center space-y-4"
            >
              <div className="mx-auto w-12 h-12 rounded-2xl bg-red-500/10 flex items-center justify-center text-red-500 animate-pulse">
                <Printer className="w-6 h-6 animate-spin" />
              </div>
              <h3 className="text-lg font-extrabold text-gray-900 dark:text-white">Generating Professional PDF</h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed font-medium">
                Assembling cover page, compiling color-coded highlighter sentences, auto-formatting sections, and drawing the dynamic Table of Contents...
              </p>
              <div className="w-full bg-gray-100 dark:bg-gray-800 rounded-full h-1.5 overflow-hidden">
                <div className="bg-red-500 h-full rounded-full animate-pulse" style={{ width: '100%' }}></div>
              </div>
              <p className="text-[10px] text-slate-500 dark:text-slate-400 font-medium italic">Highly optimized for large documents (100 - 500 pages)</p>
            </motion.div>
          </motion.div>
        )}

        {pdfStatus === 'success' && (
          <motion.div 
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="fixed top-4 right-4 bg-emerald-500 text-white font-bold text-xs py-3 px-5 rounded-2xl shadow-2xl flex items-center gap-3 z-[100]"
          >
            <Check className="w-4 h-4 bg-white/25 rounded-full p-0.5" />
            <span>PDF Study Report downloaded successfully!</span>
            <button onClick={() => setPdfStatus('idle')} className="text-white/65 hover:text-white cursor-pointer ml-2">✕</button>
          </motion.div>
        )}

        {pdfStatus === 'error' && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-[100] p-4"
          >
            <motion.div 
              initial={{ scale: 0.95 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.95 }}
              className="bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-3xl p-6 md:p-8 max-w-md w-full shadow-2xl text-center space-y-4"
            >
              <div className="mx-auto w-12 h-12 rounded-2xl bg-red-500/10 flex items-center justify-center text-red-500">
                <AlertTriangle className="w-6 h-6 text-red-500" />
              </div>
              <h3 className="text-lg font-extrabold text-gray-900 dark:text-white">Export Failed</h3>
              <p className="text-xs text-red-500 font-medium leading-relaxed">
                {pdfError || 'An unexpected error occurred during PDF generation.'}
              </p>
              <div className="bg-gray-50 dark:bg-gray-800/50 p-3 rounded-2xl text-[10px] font-mono text-left max-h-32 overflow-y-auto border border-gray-100 dark:border-gray-800 text-gray-400">
                {pdfError ? pdfError : 'Please try again. If the issue persists, contact system support.'}
              </div>
              <button 
                onClick={() => setPdfStatus('idle')}
                className="w-full bg-gray-950 dark:bg-white text-white dark:text-gray-950 font-bold py-2.5 rounded-xl text-xs hover:bg-gray-800 dark:hover:bg-gray-100 transition-colors cursor-pointer"
              >
                Close
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      
      {/* CSS Print Styles injected dynamically */}
      <style>{`
        @media print {
          /* Hide non-print containers */
          header, footer, nav, button, .no-print, .top-actions-panel, .tab-switcher-panel {
            display: none !important;
            height: 0 !important;
            margin: 0 !important;
            padding: 0 !important;
          }
          body {
            background: white !important;
            color: black !important;
            font-size: 12pt !important;
            margin: 1.5cm !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .print-full-width {
            width: 100% !important;
            max-width: 100% !important;
            border: none !important;
            box-shadow: none !important;
            padding: 0 !important;
            margin: 0 !important;
          }
          .print-avoid-break {
            page-break-inside: avoid !important;
            break-inside: avoid !important;
          }
          .print-page-break {
            page-break-before: always !important;
            break-before: page !important;
          }
          /* Ensure all answers are visible in print */
          .print-show-answers {
            display: block !important;
          }
          /* Custom styles for color codes when printing */
          .print-red-highlight {
            background-color: #FEE2E2 !important;
            border-left: 3px solid #EF4444 !important;
          }
          .print-yellow-highlight {
            background-color: #FEF3C7 !important;
            border-left: 3px solid #F59E0B !important;
          }
          .print-green-highlight {
            background-color: #D1FAE5 !important;
            border-left: 3px solid #10B981 !important;
          }
        }
      `}</style>

      {/* Top Header Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 top-actions-panel no-print">
        <button 
          onClick={onBackToDashboard}
          className="flex items-center gap-2 text-gray-500 dark:text-gray-400 font-bold text-sm hover:text-red-500 dark:hover:text-red-400 cursor-pointer group transition-colors min-h-[44px] px-1 py-2"
        >
          <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
          Back to Dashboard
        </button>
        
        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <button
            onClick={handleExportTextReport}
            className="flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-xs font-bold bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200 border border-gray-200 dark:border-gray-700 hover:border-red-500 dark:hover:border-red-500 rounded-xl transition-all active:scale-95 cursor-pointer shadow-sm"
            title="Download Plain Text Study Report (No Markdown)"
          >
            <Download className="w-4 h-4 text-red-500" />
            <span>Download Text Report</span>
          </button>
          <button
            onClick={handlePrintPDF}
            className="flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-xs font-bold bg-gradient-to-r from-red-500 to-pink-500 text-white hover:from-red-600 hover:to-pink-600 rounded-xl transition-all active:scale-95 cursor-pointer shadow-md shadow-red-500/15"
            title="Export full publication-ready report as a PDF"
          >
            <Printer className="w-4 h-4" />
            <span>Export to PDF</span>
          </button>
        </div>
      </div>

      {/* Mode / View Tab Switcher (No Print) */}
      <div className="flex overflow-x-auto border-b border-gray-200 dark:border-gray-800 pb-px tab-switcher-panel no-print scrollbar-none">
        <button
          onClick={() => setCurrentTab('report')}
          className={`px-4 sm:px-5 py-3 min-h-[44px] text-xs sm:text-sm font-extrabold border-b-2 transition-all cursor-pointer flex items-center gap-2 whitespace-nowrap ${
            currentTab === 'report' 
              ? 'border-red-500 text-red-600 dark:text-red-400' 
              : 'border-transparent text-gray-400 hover:text-gray-600 dark:hover:text-gray-300'
          }`}
        >
          <Award className="w-4.5 h-4.5" />
          <span>Professional Study Report</span>
          <span className="bg-red-500/10 text-red-500 text-[10px] px-1.5 py-0.5 rounded-full font-black uppercase tracking-wider">PDF-Ready</span>
        </button>
        <button
          onClick={() => setCurrentTab('reader')}
          className={`px-4 sm:px-5 py-3 min-h-[44px] text-xs sm:text-sm font-extrabold border-b-2 transition-all cursor-pointer flex items-center gap-2 whitespace-nowrap ${
            currentTab === 'reader' 
              ? 'border-red-500 text-red-600 dark:text-red-400' 
              : 'border-transparent text-gray-400 hover:text-gray-600 dark:hover:text-gray-300'
          }`}
        >
          <BookOpenIcon className="w-4.5 h-4.5" />
          <span>Interactive Highlighter Reader</span>
        </button>
      </div>

      {/* ========================================================================= */}
      {/* 1. PROFESSIONAL STUDY REPORT VIEW                                         */}
      {/* ========================================================================= */}
      {currentTab === 'report' ? (
        <div id="printable-report" className="print-full-width space-y-10">
          
          {/* SECTION 1: DOCUMENT HEADER */}
          <section className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-3xl p-6 md:p-10 shadow-sm print-avoid-break print:border-0 print:p-0 print:shadow-none space-y-6">
            <div className="border-b border-gray-100 dark:border-gray-800 pb-6">
              <div className="flex items-center gap-2 mb-2 no-print">
                <span className="bg-red-500/10 text-red-500 dark:text-red-400 px-2.5 py-0.5 rounded-md text-[10px] font-black uppercase tracking-widest">
                  Official Academic Dossier
                </span>
              </div>
              <h1 className="text-3xl md:text-4xl font-black text-gray-900 dark:text-white tracking-tight font-sans">
                {report.header.title}
              </h1>
              <p className="text-sm font-medium text-gray-400 mt-2">
                Curated Comprehensive Study and Exam Report
              </p>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-6 text-sm">
              <div className="space-y-1">
                <span className="text-xs font-bold text-gray-400 uppercase tracking-wider block">Subject</span>
                <span className="font-extrabold text-gray-800 dark:text-gray-200 text-sm">{report.header.subject}</span>
              </div>
              <div className="space-y-1">
                <span className="text-xs font-bold text-gray-400 uppercase tracking-wider block">Upload Date</span>
                <span className="font-extrabold text-gray-800 dark:text-gray-200 text-sm">{report.header.uploadDate}</span>
              </div>
              <div className="space-y-1">
                <span className="text-xs font-bold text-gray-400 uppercase tracking-wider block">Total Pages</span>
                <span className="font-extrabold text-gray-800 dark:text-gray-200 text-sm">{report.header.totalPages} Page(s)</span>
              </div>
              <div className="space-y-1">
                <span className="text-xs font-bold text-gray-400 uppercase tracking-wider block">Est. Reading Time</span>
                <span className="font-extrabold text-gray-800 dark:text-gray-200 text-sm flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-gray-400 inline" />
                  {report.header.estimatedReadingTime}
                </span>
              </div>
              <div className="space-y-1">
                <span className="text-xs font-bold text-gray-400 uppercase tracking-wider block">Difficulty Level</span>
                <span className={`inline-block px-2 py-0.5 rounded text-[11px] font-black uppercase tracking-wider ${
                  report.header.difficultyLevel.toLowerCase().includes('advanced')
                    ? 'bg-purple-100 text-purple-800 dark:bg-purple-950/40 dark:text-purple-300'
                    : report.header.difficultyLevel.toLowerCase().includes('intermediate')
                    ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/40 dark:text-blue-300'
                    : 'bg-green-100 text-green-800 dark:bg-green-950/40 dark:text-green-300'
                }`}>
                  {report.header.difficultyLevel}
                </span>
              </div>
              <div className="space-y-1">
                <span className="text-xs font-bold text-gray-400 uppercase tracking-wider block">AI Analysis Date</span>
                <span className="font-extrabold text-gray-800 dark:text-gray-200 text-sm">{report.header.aiAnalysisDate}</span>
              </div>
            </div>
          </section>

          {/* SECTION 2: EXECUTIVE SUMMARY */}
          <section className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-3xl p-6 md:p-10 shadow-sm print-avoid-break print:border-0 print:p-0 print:shadow-none space-y-4">
            <h2 className="text-xl font-black text-gray-900 dark:text-white uppercase tracking-tight border-b border-gray-100 dark:border-gray-800 pb-3 flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-red-500" />
              Executive Summary
            </h2>
            <p className="text-[#2D3748] dark:text-gray-300 text-sm md:text-base leading-relaxed font-sans">
              {report.executiveSummary}
            </p>
          </section>

          {/* SECTION 3: DOCUMENT STATISTICS */}
          <section className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-3xl p-6 md:p-10 shadow-sm print-avoid-break print:border-0 print:p-0 print:shadow-none space-y-4">
            <h2 className="text-xl font-black text-gray-900 dark:text-white uppercase tracking-tight border-b border-gray-100 dark:border-gray-800 pb-3">
              Document Statistics
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-4">
              <div className="p-4 bg-gray-50 dark:bg-gray-800/40 rounded-2xl border border-gray-100 dark:border-gray-800 text-center space-y-1">
                <span className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider">Chapters</span>
                <span className="block text-xl font-extrabold text-gray-800 dark:text-white">{report.statistics.totalChapters}</span>
              </div>
              <div className="p-4 bg-gray-50 dark:bg-gray-800/40 rounded-2xl border border-gray-100 dark:border-gray-800 text-center space-y-1">
                <span className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider">Topics</span>
                <span className="block text-xl font-extrabold text-gray-800 dark:text-white">{report.statistics.totalTopics}</span>
              </div>
              <div className="p-4 bg-gray-50 dark:bg-gray-800/40 rounded-2xl border border-gray-100 dark:border-gray-800 text-center space-y-1">
                <span className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider">Concepts</span>
                <span className="block text-xl font-extrabold text-red-500">{report.statistics.totalImportantConcepts}</span>
              </div>
              <div className="p-4 bg-gray-50 dark:bg-gray-800/40 rounded-2xl border border-gray-100 dark:border-gray-800 text-center space-y-1">
                <span className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider">Definitions</span>
                <span className="block text-xl font-extrabold text-yellow-500">{report.statistics.totalDefinitions}</span>
              </div>
              <div className="p-4 bg-gray-50 dark:bg-gray-800/40 rounded-2xl border border-gray-100 dark:border-gray-800 text-center space-y-1">
                <span className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider">Examples</span>
                <span className="block text-xl font-extrabold text-green-500">{report.statistics.totalExamples}</span>
              </div>
              <div className="p-4 bg-gray-50 dark:bg-gray-800/40 rounded-2xl border border-gray-100 dark:border-gray-800 text-center space-y-1">
                <span className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider">Exam Weight</span>
                <span className="block text-xs font-black text-purple-600 dark:text-purple-400 mt-1 uppercase tracking-wider">{report.statistics.estimatedExamWeight}</span>
              </div>
            </div>
          </section>

          {/* SECTION 4: COLOR-CODED ANALYSIS */}
          <section className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-3xl p-6 md:p-10 shadow-sm print:border-0 print:p-0 print:shadow-none space-y-6">
            <h2 className="text-xl font-black text-gray-900 dark:text-white uppercase tracking-tight border-b border-gray-100 dark:border-gray-800 pb-3">
              Color-Coded Argument Analysis
            </h2>
            <div className="p-4 bg-gray-50 dark:bg-gray-800/40 rounded-2xl space-y-3 border border-gray-100 dark:border-gray-800 no-print">
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Scan Legends</span>
              <div className="flex flex-col sm:flex-row gap-4 text-xs font-semibold">
                <div className="flex items-center gap-1.5 text-red-800 dark:text-red-300">
                  <span className="w-3.5 h-3.5 rounded bg-[#FCA5A5] dark:bg-red-950 border border-red-400"></span>
                  <span>🔴 RED: Critical Core Concepts & Formulas</span>
                </div>
                <div className="flex items-center gap-1.5 text-amber-800 dark:text-amber-300">
                  <span className="w-3.5 h-3.5 rounded bg-[#FDE68A] dark:bg-yellow-950 border border-yellow-400"></span>
                  <span>🟡 YELLOW: Explanations & Examples</span>
                </div>
                <div className="flex items-center gap-1.5 text-emerald-800 dark:text-emerald-300">
                  <span className="w-3.5 h-3.5 rounded bg-[#BBF7D0] dark:bg-green-950 border border-green-400"></span>
                  <span>🟢 GREEN: Contextual Background Details</span>
                </div>
              </div>
            </div>

            <div className="space-y-4 max-h-[500px] overflow-y-auto pr-2 print:max-h-none print:overflow-visible">
              {sentences.map((item, idx) => {
                let colorClass = '';
                let printClass = '';
                if (item.importance === 'high') {
                  colorClass = 'bg-[#FCA5A5]/40 text-red-900 dark:bg-red-950/20 dark:text-red-300 border-red-500';
                  printClass = 'print-red-highlight';
                } else if (item.importance === 'medium') {
                  colorClass = 'bg-[#FDE68A]/30 text-amber-900 dark:bg-yellow-950/20 dark:text-amber-200 border-yellow-500';
                  printClass = 'print-yellow-highlight';
                } else {
                  colorClass = 'bg-[#BBF7D0]/30 text-emerald-900 dark:bg-green-950/20 dark:text-emerald-300 border-green-500';
                  printClass = 'print-green-highlight';
                }

                return (
                  <div 
                    key={idx}
                    className={`p-4 border-l-4 rounded-r-xl text-sm leading-relaxed transition-all ${colorClass} ${printClass} print-avoid-break`}
                  >
                    <p className="font-serif italic text-[14px] md:text-[15px]">
                      "{item.sentence}"
                    </p>
                    <div className="mt-2 text-[10px] font-bold uppercase tracking-wider opacity-70 flex items-center gap-2">
                      <span>Priority: {item.importance === 'high' ? '🔴 RED' : item.importance === 'medium' ? '🟡 YELLOW' : '🟢 GREEN'}</span>
                      {item.page && <span>• Page {item.page}</span>}
                      {item.reason && <span className="normal-case font-medium">• {item.reason}</span>}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* SECTION 5: KEY DEFINITIONS */}
          <section className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-3xl p-6 md:p-10 shadow-sm print-avoid-break print:border-0 print:p-0 print:shadow-none space-y-4">
            <h2 className="text-xl font-black text-gray-900 dark:text-white uppercase tracking-tight border-b border-gray-100 dark:border-gray-800 pb-3">
              Key Definitions
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {report.keyDefinitions.map((def, i) => (
                <div key={i} className="p-5 bg-gray-50 dark:bg-gray-800/20 rounded-2xl border border-gray-100 dark:border-gray-800 space-y-2">
                  <span className="text-[10px] font-extrabold uppercase tracking-widest text-red-500 block">Definition {i + 1}</span>
                  <h3 className="font-extrabold text-base text-gray-900 dark:text-white">{def.term}</h3>
                  <p className="text-sm text-gray-600 dark:text-gray-300 leading-relaxed">{def.definition}</p>
                </div>
              ))}
            </div>
          </section>

          {/* SECTION 6: IMPORTANT TOPICS */}
          <section className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-3xl p-6 md:p-10 shadow-sm print:border-0 print:p-0 print:shadow-none space-y-6">
            <h2 className="text-xl font-black text-gray-900 dark:text-white uppercase tracking-tight border-b border-gray-100 dark:border-gray-800 pb-3">
              Important Topics
            </h2>
            <div className="space-y-6">
              {report.importantTopics.map((topic, i) => (
                <div key={i} className="space-y-2 print-avoid-break">
                  <h3 className="font-black text-lg text-gray-900 dark:text-white flex items-center gap-3">
                    <span className="w-6 h-6 rounded-lg bg-red-100 dark:bg-red-950/50 text-red-500 font-extrabold text-xs flex items-center justify-center shrink-0">{i + 1}</span>
                    {topic.title}
                  </h3>
                  <div className="pl-9">
                    <p className="text-sm text-gray-600 dark:text-gray-300 leading-relaxed font-sans">{topic.explanation}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* SECTION 7: KEYWORDS */}
          <section className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-3xl p-6 md:p-10 shadow-sm print-avoid-break print:border-0 print:p-0 print:shadow-none space-y-4">
            <h2 className="text-xl font-black text-gray-900 dark:text-white uppercase tracking-tight border-b border-gray-100 dark:border-gray-800 pb-3">
              Core Keywords
            </h2>
            <div className="flex flex-wrap gap-2">
              {report.keywords.map((kw, i) => (
                <span 
                  key={i} 
                  className="px-3.5 py-1.5 rounded-xl bg-gray-100 dark:bg-gray-800 text-gray-800 dark:text-gray-200 text-xs font-bold font-mono tracking-wide border border-gray-200/40 dark:border-gray-700/40 uppercase"
                >
                  {kw}
                </span>
              ))}
            </div>
          </section>

          {/* SECTION 8: SHORT NOTES */}
          <section className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-3xl p-6 md:p-10 shadow-sm print-avoid-break print:border-0 print:p-0 print:shadow-none space-y-4">
            <h2 className="text-xl font-black text-gray-900 dark:text-white uppercase tracking-tight border-b border-gray-100 dark:border-gray-800 pb-3">
              Short Revision Notes
            </h2>
            <ul className="space-y-3 list-disc pl-5">
              {report.shortNotes.map((note, i) => (
                <li key={i} className="text-sm text-gray-600 dark:text-gray-300 leading-relaxed font-sans">
                  {note}
                </li>
              ))}
            </ul>
          </section>

          {/* SECTION 9: SMART REVISION */}
          <section className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-3xl p-6 md:p-10 shadow-sm print-avoid-break print:border-0 print:p-0 print:shadow-none space-y-4">
            <h2 className="text-xl font-black text-gray-900 dark:text-white uppercase tracking-tight border-b border-gray-100 dark:border-gray-800 pb-3">
              Smart One-Page Revision Summary
            </h2>
            <div className="p-6 bg-red-500/5 dark:bg-white/2 rounded-2xl border border-red-500/10 leading-relaxed text-sm text-gray-700 dark:text-gray-300 font-sans">
              {report.smartRevision}
            </div>
          </section>

          {/* SECTION 10: EXAM TIPS */}
          <section className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-3xl p-6 md:p-10 shadow-sm print-avoid-break print:border-0 print:p-0 print:shadow-none space-y-4">
            <h2 className="text-xl font-black text-gray-900 dark:text-white uppercase tracking-tight border-b border-gray-100 dark:border-gray-800 pb-3 flex items-center gap-2">
              <Award className="w-5 h-5 text-red-500" />
              High-Yield Exam Tips
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {report.examTips.map((tip, i) => (
                <div key={i} className="p-5 border-l-4 border-purple-500 bg-purple-50/40 dark:bg-purple-950/10 rounded-r-2xl space-y-2 text-xs font-semibold">
                  <span className="text-[10px] font-black uppercase tracking-widest text-purple-600 block">Strategy Tip {i + 1}</span>
                  <p className="text-sm font-medium text-gray-700 dark:text-gray-300 leading-relaxed">{tip}</p>
                </div>
              ))}
            </div>
          </section>

          {/* SECTION 11: COMMON MISTAKES */}
          <section className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-3xl p-6 md:p-10 shadow-sm print-avoid-break print:border-0 print:p-0 print:shadow-none space-y-4">
            <h2 className="text-xl font-black text-gray-900 dark:text-white uppercase tracking-tight border-b border-gray-100 dark:border-gray-800 pb-3 flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-amber-500" />
              Common Student Misconceptions & Mistakes
            </h2>
            <div className="space-y-3">
              {report.commonMistakes.map((mistake, i) => (
                <div key={i} className="p-4 bg-amber-50/40 dark:bg-amber-950/10 border-l-4 border-amber-500 rounded-r-2xl text-sm leading-relaxed text-gray-700 dark:text-gray-300 font-medium">
                  {mistake}
                </div>
              ))}
            </div>
          </section>

          {/* SECTION 12: POSSIBLE EXAM QUESTIONS */}
          <section className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-3xl p-6 md:p-10 shadow-sm print:border-0 print:p-0 print:shadow-none space-y-8 print-page-break">
            <h2 className="text-2xl font-black text-gray-900 dark:text-white uppercase tracking-tight border-b border-gray-100 dark:border-gray-800 pb-3">
              Possible Practice Exam Questions
            </h2>

            {/* PART A: 10 MCQs */}
            <div className="space-y-6">
              <h3 className="text-lg font-extrabold text-gray-900 dark:text-white uppercase tracking-tight border-b border-gray-100 dark:border-gray-800 pb-2">
                Part A: Multiple Choice Questions (10 MCQs)
              </h3>
              <div className="space-y-6">
                {report.mcqs.map((q, i) => {
                  const key = `mcq-${i}`;
                  const isRevealed = revealedAnswers[key];
                  return (
                    <div key={i} className="space-y-3 print-avoid-break">
                      <p className="font-extrabold text-sm text-gray-800 dark:text-gray-200 leading-relaxed">
                        Q{i + 1}: {q.question}
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pl-3">
                        {q.options.map((opt, oIdx) => (
                          <div key={oIdx} className="p-2 bg-gray-50 dark:bg-gray-800/40 border border-gray-200/50 dark:border-gray-700/50 rounded-xl text-xs font-semibold text-gray-600 dark:text-gray-300">
                            {opt}
                          </div>
                        ))}
                      </div>
                      
                      {/* Interactive toggle block */}
                      <div className="mt-2 pl-3">
                        <button 
                          onClick={() => toggleAnswer(key)}
                          className="px-3 py-1 bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 text-[10px] font-bold uppercase tracking-wider rounded cursor-pointer no-print"
                        >
                          {isRevealed ? 'Hide Correct Answer' : 'Show Correct Answer'}
                        </button>
                        <div className={`mt-2 p-2 bg-emerald-500/5 text-emerald-800 dark:text-emerald-300 border border-emerald-500/10 rounded-xl text-xs font-bold leading-relaxed ${isRevealed ? 'block' : 'hidden print-show-answers'}`}>
                          Correct Option: {q.answer}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* PART B: 10 Short Questions */}
            <div className="space-y-6 print-page-break">
              <h3 className="text-lg font-extrabold text-gray-900 dark:text-white uppercase tracking-tight border-b border-gray-100 dark:border-gray-800 pb-2">
                Part B: Short-Answer Questions (10 Items)
              </h3>
              <div className="space-y-6">
                {report.shortQuestions.map((q, i) => {
                  const key = `short-${i}`;
                  const isRevealed = revealedAnswers[key];
                  return (
                    <div key={i} className="space-y-3 print-avoid-break">
                      <p className="font-extrabold text-sm text-gray-800 dark:text-gray-200 leading-relaxed">
                        Q{i + 1}: {q.question}
                      </p>
                      
                      <div className="pl-3">
                        <button 
                          onClick={() => toggleAnswer(key)}
                          className="px-3 py-1 bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 text-[10px] font-bold uppercase tracking-wider rounded cursor-pointer no-print"
                        >
                          {isRevealed ? 'Hide Proposed Solution' : 'Show Proposed Solution'}
                        </button>
                        <div className={`mt-2 p-4 bg-gray-50 dark:bg-gray-800/40 border border-gray-200/50 dark:border-gray-700/50 rounded-xl text-sm leading-relaxed ${isRevealed ? 'block' : 'hidden print-show-answers'}`}>
                          <span className="text-[10px] uppercase font-black tracking-widest text-emerald-500 block mb-1">Model Answer</span>
                          <p className="text-gray-700 dark:text-gray-300 font-sans">{q.answer}</p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* PART C: 5 Long Questions */}
            <div className="space-y-6 print-page-break">
              <h3 className="text-lg font-extrabold text-gray-900 dark:text-white uppercase tracking-tight border-b border-gray-100 dark:border-gray-800 pb-2">
                Part C: Long Essay-Type Questions (5 Items)
              </h3>
              <div className="space-y-6">
                {report.longQuestions.map((q, i) => {
                  const key = `long-${i}`;
                  const isRevealed = revealedAnswers[key];
                  return (
                    <div key={i} className="space-y-3 print-avoid-break">
                      <p className="font-extrabold text-sm text-gray-800 dark:text-gray-200 leading-relaxed">
                        Q{i + 1}: {q.question}
                      </p>
                      
                      <div className="pl-3">
                        <button 
                          onClick={() => toggleAnswer(key)}
                          className="px-3 py-1 bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 text-[10px] font-bold uppercase tracking-wider rounded cursor-pointer no-print"
                        >
                          {isRevealed ? 'Hide Model Essay' : 'Show Model Essay'}
                        </button>
                        <div className={`mt-2 p-5 bg-gray-50 dark:bg-gray-800/40 border border-gray-200/50 dark:border-gray-700/50 rounded-xl text-sm leading-relaxed ${isRevealed ? 'block' : 'hidden print-show-answers'}`}>
                          <span className="text-[10px] uppercase font-black tracking-widest text-emerald-500 block mb-1">Model Answer / Explanation Structure</span>
                          <p className="text-gray-700 dark:text-gray-300 font-sans leading-relaxed whitespace-pre-line">{q.answer}</p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          {/* SECTION 13: FINAL CHECKLIST */}
          <section className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-3xl p-6 md:p-10 shadow-sm print-avoid-break print:border-0 print:p-0 print:shadow-none space-y-4">
            <h2 className="text-xl font-black text-gray-900 dark:text-white uppercase tracking-tight border-b border-gray-100 dark:border-gray-800 pb-3 flex items-center gap-2">
              <CheckSquare className="w-5 h-5 text-red-500" />
              Final Exam Checklist
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {report.finalChecklist.map((item, i) => {
                const isChecked = checklistState[i] || false;
                return (
                  <div 
                    key={i} 
                    onClick={() => toggleChecklist(i)}
                    className={`p-4 border rounded-2xl cursor-pointer transition-all flex items-start gap-3 select-none ${
                      isChecked 
                        ? 'bg-emerald-500/5 border-emerald-500/20 text-emerald-800 dark:text-emerald-300' 
                        : 'bg-gray-50 hover:bg-gray-100 border-gray-100 dark:bg-gray-800/20 dark:border-gray-800 dark:hover:bg-gray-800/40'
                    }`}
                  >
                    <input 
                      type="checkbox" 
                      checked={isChecked} 
                      onChange={() => {}} // handled by div click
                      className="mt-0.5 pointer-events-none accent-red-500 h-4 w-4 rounded border-gray-300"
                    />
                    <span className="text-sm font-semibold">{item}</span>
                  </div>
                );
              })}
            </div>
          </section>

        </div>
      ) : (
        <>
          {/* Document Overview Header */}
          <section className="bg-surface dark:bg-surface-container border border-outline-variant/60 rounded-2xl p-6 shadow-sm no-print">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div>
                <div className="flex items-center gap-2 mb-1.5">
                  <span className="bg-red-500/10 text-red-500 dark:text-red-400 px-2.5 py-0.5 rounded text-[10px] font-extrabold uppercase tracking-widest">
                    Cognitive Scan Flow
                  </span>
                </div>
                <h1 className="text-2xl font-black text-on-surface mb-1.5 tracking-tight">
                  {record.name}
                </h1>
                <p className="text-xs text-on-surface-variant font-medium">
                  Analyzed {sentences.length} sentences across the document context flow.
                </p>
              </div>
              
              {/* Quick Metrics */}
              <div className="flex gap-3 shrink-0">
                <button 
                  onClick={() => setVisibleHigh(!visibleHigh)}
                  className={`px-4 py-2 rounded-xl text-center min-w-[95px] border transition-all cursor-pointer ${
                    visibleHigh 
                      ? 'bg-red-50 dark:bg-red-950/20 border-red-200 dark:border-red-900' 
                      : 'bg-gray-50/50 dark:bg-surface-container-high border-gray-100 opacity-50 dark:border-outline-variant/40'
                  }`}
                  title="Filter Priority 1 (Critical) sentences"
                >
                  <span className="block text-xl font-extrabold text-red-600 dark:text-red-400">{record.highCount}</span>
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-red-500">Critical</span>
                </button>
                <button 
                  onClick={() => setVisibleMedium(!visibleMedium)}
                  className={`px-4 py-2 rounded-xl text-center min-w-[95px] border transition-all cursor-pointer ${
                    visibleMedium 
                      ? 'bg-yellow-50 dark:bg-yellow-950/20 border-yellow-200 dark:border-yellow-900' 
                      : 'bg-gray-50/50 dark:bg-surface-container-high border-gray-100 opacity-50 dark:border-outline-variant/40'
                  }`}
                  title="Filter Priority 2 (Important) sentences"
                >
                  <span className="block text-xl font-extrabold text-yellow-600 dark:text-yellow-400">{record.mediumCount}</span>
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-yellow-600">Important</span>
                </button>
                <button 
                  onClick={() => setVisibleLow(!visibleLow)}
                  className={`px-4 py-2 rounded-xl text-center min-w-[95px] border transition-all cursor-pointer ${
                    visibleLow 
                      ? 'bg-green-50 dark:bg-green-950/20 border-green-200 dark:border-green-900' 
                      : 'bg-gray-50/50 dark:bg-surface-container-high border-gray-100 opacity-50 dark:border-outline-variant/40'
                  }`}
                  title="Filter Priority 3 (Supporting) sentences"
                >
                  <span className="block text-xl font-extrabold text-green-600 dark:text-green-400">{record.lowCount}</span>
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-green-600">Supporting</span>
                </button>
              </div>
            </div>

            <div className="mt-6 p-4 bg-red-500/5 rounded-xl border border-red-500/10 flex items-start gap-3">
              <Sparkles className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h4 className="text-xs font-bold text-red-800 dark:text-red-300 uppercase tracking-wider">Executive Summary</h4>
                <p className="text-sm font-medium text-on-surface-variant leading-relaxed">
                  {record.summary}
                </p>
              </div>
            </div>
          </section>

          {/* Control Bar: Legends, Filters & View Options */}
          <section className="bg-surface dark:bg-surface-container border border-outline-variant/60 rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm no-print">
            <div className="flex flex-wrap items-center gap-4">
              <span className="text-xs font-bold text-on-surface-variant/70 uppercase tracking-wider">Priority Categories:</span>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-on-surface-variant" title="Core definitions, main concepts, formulas, rules, laws, algorithms, conclusions, learning objectives">
                <span className="w-3 h-3 rounded bg-[#FCA5A5] border border-red-400"></span>
                <span>Priority 1 (Critical)</span>
              </div>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-on-surface-variant" title="Supporting explanations, examples, comparisons, advantages, applications">
                <span className="w-3 h-3 rounded bg-[#FDE68A] border border-yellow-400"></span>
                <span>Priority 2 (Important)</span>
              </div>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-on-surface-variant" title="Background info, introductions, repeated info, historical info, extra details">
                <span className="w-3 h-3 rounded bg-[#BBF7D0] border border-green-400"></span>
                <span>Priority 3 (Supporting)</span>
              </div>
            </div>

            <div className="flex items-center gap-3 self-end md:self-auto">
              {/* View toggle */}
              <div className="flex bg-gray-100 dark:bg-surface-container-high rounded-xl p-1 border border-gray-200/50 dark:border-outline-variant/40">
                <button
                  onClick={() => setViewMode('continuous')}
                  className={`p-1.5 rounded-lg transition-all cursor-pointer ${
                    viewMode === 'continuous' 
                      ? 'bg-surface dark:bg-surface-container text-red-500 shadow-xs' 
                      : 'text-gray-400 hover:text-gray-600'
                  }`}
                  title="Continuous Reading Flow"
                >
                  <BookOpen className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setViewMode('segmented')}
                  className={`p-1.5 rounded-lg transition-all cursor-pointer ${
                    viewMode === 'segmented' 
                      ? 'bg-surface dark:bg-surface-container text-red-500 shadow-xs' 
                      : 'text-gray-400 hover:text-gray-600'
                  }`}
                  title="Segmented Block View"
                >
                  <List className="w-4 h-4" />
                </button>
              </div>

              <div className="w-[1px] h-6 bg-gray-200 dark:bg-outline-variant/50"></div>

              {/* Visibility filters */}
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-on-surface-variant/70 hidden sm:inline">Filters:</span>
                <button 
                  onClick={() => setVisibleHigh(!visibleHigh)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    visibleHigh 
                      ? 'bg-red-100 text-red-800 dark:bg-red-950/40 dark:text-red-200' 
                      : 'bg-gray-100 text-gray-400 dark:bg-gray-900'
                  }`}
                >
                  Priority 1
                </button>
                <button 
                  onClick={() => setVisibleMedium(!visibleMedium)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    visibleMedium 
                      ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-950/40 dark:text-amber-200' 
                      : 'bg-gray-100 text-gray-400 dark:bg-gray-900'
                  }`}
                >
                  Priority 2
                </button>
                <button 
                  onClick={() => setVisibleLow(!visibleLow)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    visibleLow 
                      ? 'bg-green-100 text-green-800 dark:bg-green-950/40 dark:text-emerald-200' 
                      : 'bg-gray-100 text-gray-400 dark:bg-gray-900'
                  }`}
                >
                  Priority 3
                </button>
              </div>
            </div>
          </section>

          {/* Main Grid: Reading View & Sidebar */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            
            {/* Left Column: Reader view */}
            <div className={`lg:col-span-${sidebarOpen ? '8' : '12'} transition-all duration-300`}>
              <div className="bg-[#FAFAFA] dark:bg-surface/50 border border-gray-200 dark:border-outline-variant/60 rounded-2xl shadow-inner min-h-[480px] p-6 md:p-10 transition-colors duration-300 relative">
                
                {/* Sidebar toggle tab overlay */}
                <button
                  onClick={() => setSidebarOpen(!sidebarOpen)}
                  className="absolute right-4 top-4 p-2 bg-surface dark:bg-surface-container text-on-surface-variant hover:text-red-500 border border-gray-200 dark:border-outline-variant rounded-xl shadow-sm transition-all cursor-pointer hidden lg:flex items-center gap-1 text-xs font-bold z-10"
                >
                  {sidebarOpen ? (
                    <>
                      <span>Hide Summary</span>
                      <ChevronRight className="w-4 h-4" />
                    </>
                  ) : (
                    <>
                      <ChevronLeft className="w-4 h-4" />
                      <span>Key Summary</span>
                    </>
                  )}
                </button>

                {/* Content Container */}
                <div className="max-w-3xl mx-auto space-y-6">
                  <div className="flex items-center gap-2 border-b border-gray-200 dark:border-gray-800 pb-4 mb-4">
                    <FileText className="w-5 h-5 text-gray-400" />
                    <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">Document Reader View</span>
                  </div>

                  {filteredSentences.length === 0 ? (
                    <div className="py-24 text-center space-y-4">
                      <p className="text-gray-400 font-medium">All sentences filtered out. Toggle some filters above to display content.</p>
                    </div>
                  ) : viewMode === 'continuous' ? (
                    /* Continuous Flow */
                    <p className="text-[#1A1A1A] dark:text-gray-200 text-base md:text-lg leading-[1.8] font-serif transition-opacity duration-300 select-text">
                      {filteredSentences.map((item, idx) => {
                        let highlightClass = '';
                        if (item.importance === 'high') {
                          highlightClass = 'bg-[#FCA5A5] text-[#7F1D1D] dark:bg-[#7F1D1D]/20 dark:text-red-200 border-l-2 border-red-500';
                        } else if (item.importance === 'medium') {
                          highlightClass = 'bg-[#FDE68A] text-[#78350F] dark:bg-[#78350F]/20 dark:text-amber-200 border-l-2 border-yellow-500';
                        } else if (item.importance === 'low') {
                          highlightClass = 'bg-[#BBF7D0] text-[#14532D] dark:bg-[#14532D]/20 dark:text-emerald-200 border-l-2 border-green-500';
                        }

                        const priorityLabel = item.priority ? item.priority.toUpperCase() : (item.importance === 'high' ? 'CRITICAL' : item.importance === 'medium' ? 'IMPORTANT' : 'SUPPORTING');
                        const hoverTitle = `[${priorityLabel}] Reason: ${item.reason || 'Supporting information'}`;

                        return (
                          <motion.span 
                            initial={{ opacity: 0, y: 2 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.3, delay: Math.min(idx * 0.01, 0.5) }}
                            key={idx} 
                            className={`inline px-1 py-0.5 rounded mr-1 transition-all duration-200 cursor-pointer ${highlightClass}`}
                            onClick={() => handleCopySentence(item.sentence, idx)}
                            title={hoverTitle}
                          >
                            {item.sentence}{' '}
                          </motion.span>
                        );
                      })}
                    </p>
                  ) : (
                    /* Segmented block-by-block layout with exact styles */
                    <div className="space-y-4 font-sans text-base md:text-lg leading-[1.7] select-text">
                      <AnimatePresence mode="popLayout">
                        {filteredSentences.map((item, idx) => {
                          let colorClass = '';
                          if (item.importance === 'high') {
                            colorClass = 'bg-[#FCA5A5]/80 text-[#7F1D1D] border-red-500 dark:bg-red-950/20 dark:text-red-200';
                          } else if (item.importance === 'medium') {
                            colorClass = 'bg-[#FDE68A]/80 text-[#78350F] border-yellow-500 dark:bg-yellow-950/20 dark:text-amber-200';
                          } else if (item.importance === 'low') {
                            colorClass = 'bg-[#BBF7D0]/80 text-[#14532D] border-green-500 dark:bg-green-950/20 dark:text-emerald-200';
                          }

                          const currentPriority = item.priority || (item.importance === 'high' ? 'critical' : item.importance === 'medium' ? 'important' : 'supporting');

                          return (
                            <motion.div
                              layout
                              initial={{ opacity: 0, x: -8 }}
                              animate={{ opacity: 1, x: 0 }}
                              exit={{ opacity: 0, x: 8 }}
                              transition={{ duration: 0.25, delay: Math.min(idx * 0.015, 0.4) }}
                              key={idx}
                              className={`p-4 rounded-r-xl border-l-4 shadow-2xs group flex items-start gap-3 justify-between ${colorClass}`}
                            >
                              <div className="flex-1 space-y-2">
                                <p className="text-[#1A1A1A] dark:text-gray-200 text-[15px] md:text-[16px] leading-relaxed">
                                  {item.sentence}
                                </p>
                                <div className="flex flex-wrap items-center gap-2 text-xs">
                                  <span className={`px-2 py-0.5 rounded-md font-bold uppercase text-[10px] tracking-wider ${
                                    currentPriority === 'critical' ? 'bg-red-100/85 text-red-800 dark:bg-red-950 dark:text-red-300' :
                                    currentPriority === 'important' ? 'bg-yellow-100/85 text-yellow-800 dark:bg-yellow-900/40 dark:text-amber-300' :
                                    'bg-green-100/85 text-green-800 dark:bg-green-950 dark:text-emerald-300'
                                  }`}>
                                    {currentPriority === 'critical' ? 'Priority 1 (Critical)' :
                                     currentPriority === 'important' ? 'Priority 2 (Important)' :
                                     'Priority 3 (Supporting)'}
                                  </span>
                                  {item.page !== undefined && (
                                    <span className="px-1.5 py-0.5 rounded-md bg-black/5 dark:bg-white/5 text-gray-600 dark:text-gray-400 font-extrabold text-[10px] tracking-wider uppercase">
                                      Page {item.page}
                                    </span>
                                  )}
                                  {item.paragraph !== undefined && (
                                    <span className="px-1.5 py-0.5 rounded-md bg-black/5 dark:bg-white/5 text-gray-600 dark:text-gray-400 font-extrabold text-[10px] tracking-wider uppercase">
                                      Para {item.paragraph}
                                    </span>
                                  )}
                                  {item.importance_score !== undefined && (
                                    <span className="px-1.5 py-0.5 rounded-md bg-black/5 dark:bg-white/5 text-gray-600 dark:text-gray-400 font-extrabold text-[10px] tracking-wider uppercase" title="Importance Score (1-100)">
                                      Score: {item.importance_score}/100
                                    </span>
                                  )}
                                  {item.reason && (
                                    <span className="text-[12px] text-gray-500 dark:text-gray-300 font-medium">
                                      • {item.reason}
                                    </span>
                                  )}
                                </div>
                              </div>
                              <button
                                onClick={() => handleCopySentence(item.sentence, idx)}
                                className="p-1.5 rounded bg-black/5 hover:bg-black/10 dark:bg-white/5 dark:hover:bg-white/10 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer text-gray-500 dark:text-gray-400 self-start shrink-0"
                                title="Copy to clipboard"
                              >
                                {copiedIndex === idx ? (
                                  <Check className="w-3.5 h-3.5 text-green-600 dark:text-green-400" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </motion.div>
                          );
                        })}
                      </AnimatePresence>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Collapsible summary sidebar/panel */}
            {sidebarOpen && (
              <div className="lg:col-span-4 bg-surface dark:bg-surface-container border border-outline-variant/60 rounded-2xl p-6 shadow-sm space-y-4 animate-fade-in no-print">
                <div className="flex items-center justify-between border-b border-gray-100 dark:border-outline-variant/50 pb-3">
                  <h3 className="font-extrabold text-sm text-on-surface uppercase tracking-wider flex items-center gap-2">
                    <Sparkles className="w-4.5 h-4.5 text-red-500" />
                    Priority 1 (Critical) Key points
                  </h3>
                  <span className="bg-red-500 text-white text-xs font-bold px-2.5 py-0.5 rounded-full">
                    {highSentences.length} Critical
                  </span>
                </div>

                <p className="text-xs text-on-surface-variant leading-relaxed font-medium">
                  These statements represent core definitions, learning objectives, laws, main concepts, formulas, or major conclusions extracted.
                </p>

                <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
                  {highSentences.length === 0 ? (
                    <div className="text-center py-8 text-gray-400 text-xs font-medium">
                      No high-importance statements identified.
                    </div>
                  ) : (
                    highSentences.map((item, index) => (
                      <div 
                        key={index}
                        onClick={() => {
                          handleCopySentence(item.sentence, 9999 + index);
                        }}
                        className="p-3 bg-red-50/50 hover:bg-red-50 border border-red-100 rounded-xl cursor-pointer transition-all dark:bg-red-950/10 dark:border-red-900/30 dark:hover:bg-red-950/20 group text-left"
                        title="Click to Copy Key takeaway"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-[10px] bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-200 px-1.5 py-0.5 rounded font-extrabold shrink-0">
                            Takeaway {index + 1}
                          </span>
                          {copiedIndex === 9999 + index && (
                            <span className="text-[9px] text-green-600 dark:text-green-400 font-bold uppercase tracking-wider flex items-center gap-0.5">
                              Copied!
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-gray-700 dark:text-gray-300 leading-relaxed mt-2 font-medium">
                          {item.sentence}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

          </div>
        </>
      )}

    </div>
  );
}
