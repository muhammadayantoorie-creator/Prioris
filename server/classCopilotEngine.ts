import { GoogleGenAI } from '@google/genai';
import { generateOllamaContent, OllamaExecutionLog } from './ollamaService';

export interface ClassCopilotFeatureRequest {
  feature: 
    | 'summary'
    | 'quiz'
    | 'flashcards'
    | 'homework'
    | 'practice'
    | 'tutor'
    | 'notes'
    | 'weak_topics'
    | 'explanation'
    | 'translation'
    | 'teacher_assistant';
  prompt?: string;
  contextText?: string;
  subType?: 'lesson_plan' | 'question_bank' | 'exam_paper' | 'rubric';
  translationMode?: 'urdu' | 'english' | 'bilingual';
  provider?: string;
  apiKey?: string;
  model?: string;
  baseUrl?: string;
  temperature?: number;
  topP?: number;
  maxTokens?: number;
  contextWindow?: number;
  images?: string[];
}

export interface FeatureResponse {
  success: boolean;
  feature: string;
  data: any;
  rawText: string;
  modelUsed: string;
  log: OllamaExecutionLog;
  error?: string;
}

// Safely parse JSON from LLM output (stripping ```json blocks if present)
function parseJsonFromLlm(text: string): any {
  let cleaned = text.trim();
  if (cleaned.startsWith('```json')) {
    cleaned = cleaned.replace(/^```json\s*/i, '').replace(/\s*```$/, '');
  } else if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```\s*/, '').replace(/\s*```$/, '');
  }

  try {
    return JSON.parse(cleaned);
  } catch {
    // Attempt extracting first { ... } or [ ... ]
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      const jsonSub = cleaned.substring(firstBrace, lastBrace + 1);
      try {
        return JSON.parse(jsonSub);
      } catch {}
    }
    return null;
  }
}

export async function processClassCopilotFeature(req: ClassCopilotFeatureRequest): Promise<FeatureResponse> {
  const model = req.model || process.env.OLLAMA_MODEL || 'gemma4';
  const baseUrl = req.baseUrl || process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434';
  const context = req.contextText ? `\n\nDOCUMENT/CONTEXT:\n${req.contextText.slice(0, 30000)}` : '';
  const userPrompt = req.prompt || '';

  let systemPrompt = 'You are Class Copilot, a highly proficient offline AI Educational Engineer, Teacher Assistant, and Student Tutor. Always respond with clear, high-quality, accurate educational content.';
  let promptText = '';
  let jsonMode = true;

  switch (req.feature) {
    case 'summary':
      promptText = `Please analyze the provided material and produce a structured educational summary in JSON format.
      ${userPrompt ? `User Instruction: ${userPrompt}` : ''}
      ${context}

      JSON Schema required:
      {
        "title": "Document or Topic Title",
        "subject": "Academic Subject Area",
        "executiveSummary": "Comprehensive multi-paragraph summary",
        "keyTakeaways": ["Takeaway 1", "Takeaway 2", "Takeaway 3", "Takeaway 4"],
        "difficultyLevel": "Beginner/Intermediate/Advanced",
        "estimatedReadingTime": "e.g. 10 minutes"
      }`;
      break;

    case 'quiz':
      promptText = `Generate exactly 10 high-quality Multiple Choice Questions (MCQs) based on the material in JSON format.
      ${userPrompt ? `User Instruction: ${userPrompt}` : ''}
      ${context}

      JSON Schema required:
      {
        "title": "Quiz Title",
        "subject": "Subject Name",
        "mcqs": [
          {
            "id": 1,
            "question": "Clear question text?",
            "options": ["A) Option 1", "B) Option 2", "C) Option 3", "D) Option 4"],
            "answer": "A) Option 1",
            "explanation": "Detailed explanation of why this answer is correct."
          }
        ]
      }`;
      break;

    case 'flashcards':
      promptText = `Generate 10 structured Flashcards for quick revision in JSON format.
      ${userPrompt ? `User Instruction: ${userPrompt}` : ''}
      ${context}

      JSON Schema required:
      {
        "title": "Flashcards Set",
        "flashcards": [
          {
            "id": 1,
            "front": "Term or Concept / Question",
            "back": "Exact Definition or Answer Explanation",
            "category": "Key Concept / Formula / Fact",
            "difficulty": "Easy/Medium/Hard"
          }
        ]
      }`;
      break;

    case 'homework':
      promptText = `Create a structured Homework Assignment based on the content in JSON format.
      ${userPrompt ? `User Instruction: ${userPrompt}` : ''}
      ${context}

      JSON Schema required:
      {
        "assignmentTitle": "Homework Title",
        "subject": "Subject",
        "gradeLevel": "Target Grade/Level",
        "instructions": "Clear guidelines for completion",
        "dueDateRecommendation": "e.g. 3 days",
        "tasks": [
          {
            "id": 1,
            "task": "Specific task statement",
            "points": 10,
            "hint": "Helpful guiding hint"
          }
        ],
        "rubricHints": ["Criterion 1", "Criterion 2"]
      }`;
      break;

    case 'practice':
      promptText = `Generate Practice Exam Questions (5 Short Questions and 3 Long Essay Questions) in JSON format.
      ${userPrompt ? `User Instruction: ${userPrompt}` : ''}
      ${context}

      JSON Schema required:
      {
        "title": "Practice Question Bank",
        "shortQuestions": [
          {
            "id": 1,
            "question": "Question text?",
            "modelAnswer": "Comprehensive sample answer",
            "marks": 5
          }
        ],
        "longQuestions": [
          {
            "id": 1,
            "question": "In-depth essay question text?",
            "modelAnswer": "Detailed structured solution key",
            "keyPoints": ["Point 1", "Point 2", "Point 3"],
            "marks": 15
          }
        ]
      }`;
      break;

    case 'tutor':
      jsonMode = false;
      systemPrompt = `You are the Class Copilot AI Student Tutor. Provide clear, encouraging, step-by-step explanations. Break down complex concepts into digestible insights. Include examples where appropriate.`;
      promptText = `Student Request: ${userPrompt}\n${context}`;
      break;

    case 'notes':
      promptText = `Generate comprehensive, highly structured Study Notes and Smart Revision Guide in JSON format.
      ${userPrompt ? `User Instruction: ${userPrompt}` : ''}
      ${context}

      JSON Schema required:
      {
        "title": "Study Notes",
        "overview": "High-level overview",
        "keyDefinitions": [
          { "term": "Term", "definition": "Clear explanation" }
        ],
        "coreTopics": [
          { "title": "Topic Name", "content": "Detailed explanatory text and bullet points" }
        ],
        "smartRevisionSummary": "One-page condensed revision summary",
        "examTips": ["Tip 1", "Tip 2", "Tip 3"],
        "commonMistakes": ["Mistake 1", "Mistake 2"]
      }`;
      break;

    case 'weak_topics':
      promptText = `Perform a diagnostic Weak Topic Analysis on the student response or material in JSON format.
      ${userPrompt ? `User Assessment/Response: ${userPrompt}` : ''}
      ${context}

      JSON Schema required:
      {
        "overallAssessment": "Summary of student understanding and diagnostic health",
        "weakTopics": [
          {
            "topic": "Topic Name",
            "severity": "High/Medium/Low",
            "gapDescription": "Explanation of misconception or missing concept",
            "recommendedAction": "Actionable study steps to overcome weakness"
          }
        ],
        "strengths": ["Strength 1", "Strength 2"]
      }`;
      break;

    case 'explanation':
      jsonMode = false;
      systemPrompt = `You are Class Copilot Explanation Expert. Provide clear, logical step-by-step breakdowns of questions, formulas, or concepts.`;
      promptText = `Explain this step-by-step in detail:\n${userPrompt}\n${context}`;
      break;

    case 'translation':
      promptText = `Provide translation for the question or content in JSON format.
      Target Translation Mode: ${req.translationMode || 'bilingual'} (Options: 'urdu', 'english', 'bilingual').
      Text to translate: ${userPrompt}
      ${context}

      JSON Schema required:
      {
        "originalText": "${userPrompt}",
        "englishTranslation": "Clean English translation",
        "urduTranslation": "Urdu translation in Nastaliq/Arabic script (اردو)",
        "bilingualFormattedText": "Bilingual text combining English and Urdu side-by-side or line-by-line"
      }`;
      break;

    case 'teacher_assistant':
      const sub = req.subType || 'lesson_plan';
      if (sub === 'lesson_plan') {
        promptText = `Generate a complete, professional Lesson Plan for teachers in JSON format.
        ${userPrompt ? `Topic/Instruction: ${userPrompt}` : ''}
        ${context}

        JSON Schema required:
        {
          "lessonTitle": "Lesson Title",
          "subject": "Subject",
          "gradeLevel": "Grade/Level",
          "duration": "e.g. 45 minutes",
          "learningObjectives": ["Objective 1", "Objective 2", "Objective 3"],
          "materialsNeeded": ["Material 1", "Material 2"],
          "timeline": [
            { "phase": "Hook/Introduction", "time": "5 mins", "activities": "Description" },
            { "phase": "Direct Instruction", "time": "15 mins", "activities": "Description" },
            { "phase": "Guided Practice", "time": "15 mins", "activities": "Description" },
            { "phase": "Assessment & Wrap-up", "time": "10 mins", "activities": "Description" }
          ],
          "differentiation": "Strategies for advanced and struggling students",
          "assessmentStrategy": "Formative and summative assessment details"
        }`;
      } else if (sub === 'question_bank') {
        promptText = `Generate a Question Bank with Easy, Medium, and Hard categorized questions in JSON format.
        ${userPrompt ? `Topic/Instruction: ${userPrompt}` : ''}
        ${context}

        JSON Schema required:
        {
          "title": "Categorized Question Bank",
          "easyQuestions": [{ "question": "...", "answer": "..." }],
          "mediumQuestions": [{ "question": "...", "answer": "..." }],
          "hardQuestions": [{ "question": "...", "answer": "..." }]
        }`;
      } else if (sub === 'exam_paper') {
        promptText = `Generate a complete, ready-to-print Exam Paper with Section A (MCQs), Section B (Short Answer), and Section C (Long Essay Questions) plus Answer Key in JSON format.
        ${userPrompt ? `Exam Spec: ${userPrompt}` : ''}
        ${context}

        JSON Schema required:
        {
          "institution": "Class Copilot Assessment",
          "examTitle": "Final Exam Paper",
          "subject": "Subject",
          "totalMarks": 100,
          "timeAllowed": "2 Hours",
          "generalInstructions": ["Read all questions carefully", "Write legibly"],
          "sectionA_MCQs": [
            { "id": 1, "question": "...", "options": ["A)", "B)", "C)", "D)"], "marks": 2 }
          ],
          "sectionB_ShortAnswer": [
            { "id": 1, "question": "...", "marks": 5 }
          ],
          "sectionC_LongAnswer": [
            { "id": 1, "question": "...", "marks": 15 }
          ],
          "answerKey": {
            "sectionA": ["1: A", "2: C"],
            "sectionB_Hints": ["1: Core principle...", "2: Key definition..."],
            "sectionC_Rubrics": ["1: 5 marks for definition, 5 for diagram..."]
          }
        }`;
      } else {
        promptText = `Generate an Analytic Grading Rubric for assignments or exams in JSON format.
        ${userPrompt ? `Assignment/Instruction: ${userPrompt}` : ''}
        ${context}

        JSON Schema required:
        {
          "rubricTitle": "Analytic Assessment Rubric",
          "subject": "Subject",
          "criteria": [
            {
              "criterion": "Criterion Name",
              "weight": "25%",
              "levels": {
                "excellent": "Descriptor for 90-100%",
                "proficient": "Descriptor for 70-89%",
                "developing": "Descriptor for 50-69%",
                "unsatisfactory": "Descriptor for below 50%"
              }
            }
          ]
        }`;
      }
      break;
  }

  const activeProvider = req.provider || (process.env.GEMINI_API_KEY ? 'gemini' : 'ollama');

  if (activeProvider === 'gemini' || (activeProvider !== 'ollama' && (req.apiKey || process.env.GEMINI_API_KEY))) {
    const finalApiKey = req.apiKey || process.env.GEMINI_API_KEY;
    if (!finalApiKey) {
      throw new Error('Google Gemini API Key is missing. Please configure it in Settings.');
    }

    let modelName = req.model || 'gemini-3.6-flash';
    if (modelName.includes('2.5') || modelName.includes('1.5') || modelName.includes('2.0')) {
      modelName = 'gemini-3.6-flash';
    }

    const ai = new GoogleGenAI({
      apiKey: finalApiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } }
    });

    const response = await ai.models.generateContent({
      model: modelName,
      contents: promptText,
      config: {
        systemInstruction: systemPrompt,
        responseMimeType: jsonMode ? 'application/json' : undefined,
        temperature: req.temperature ?? 0.7,
      }
    });

    const rawText = response.text || '';
    let parsedData = null;
    if (jsonMode) {
      parsedData = parseJsonFromLlm(rawText);
    }

    return {
      success: true,
      feature: req.feature,
      data: parsedData || { content: rawText },
      rawText,
      modelUsed: modelName,
      log: {
        timestamp: new Date().toISOString(),
        model: modelName,
        promptLength: promptText.length,
        executionTimeMs: 0,
        responseLength: rawText.length,
        promptTokens: 0,
        completionTokens: 0,
        success: true
      }
    };
  }

  const result = await generateOllamaContent({
    baseUrl,
    model,
    prompt: promptText,
    system: systemPrompt,
    jsonMode,
    temperature: req.temperature ?? 0.7,
    topP: req.topP ?? 0.9,
    maxTokens: req.maxTokens ?? 4096,
    contextWindow: req.contextWindow ?? 8192,
    images: req.images
  });

  let parsedData = null;
  if (jsonMode) {
    parsedData = parseJsonFromLlm(result.text);
  }

  return {
    success: true,
    feature: req.feature,
    data: parsedData || { content: result.text },
    rawText: result.text,
    modelUsed: result.log.model,
    log: result.log
  };
}
