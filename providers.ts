import { GoogleGenAI, Type } from '@google/genai';

export interface ProviderConfig {
  apiKey: string;
  baseUrl?: string;
  model: string;
}

export async function fetchWithTimeout(
  url: string,
  options: RequestInit & { timeoutMs?: number } = {}
): Promise<Response> {
  const { timeoutMs = 60000, ...fetchOptions } = options;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      ...fetchOptions,
      signal: controller.signal
    });
    clearTimeout(timeoutId);
    return response;
  } catch (err: any) {
    clearTimeout(timeoutId);
    if (err.name === 'AbortError') {
      throw new Error(`PROVIDER_TIMEOUT: AI request timed out after ${timeoutMs / 1000} seconds`);
    }
    throw err;
  }
}


export interface StandardizedAnalysisResult {
  title: string;
  summary: string;
  topics: { title: string; explanation: string }[];
  definitions: { term: string; definition: string }[];
  keywords: string[];
  important_points: string[];
  revision_notes: string;
  exam_tips: string[];
  mcqs: { question: string; options: string[]; answer: string }[];
  short_questions: { question: string; answer: string }[];
  long_questions: { question: string; answer: string }[];
}

export interface AIProvider {
  initialize(config: ProviderConfig): void;
  testConnection(): Promise<{ success: boolean; message: string }>;
  analyzeDocument(text: string, originalName: string): Promise<StandardizedAnalysisResult>;
  generateMCQs(text: string): Promise<any[]>;
  generateSummary(text: string): Promise<string>;
  generateRevisionNotes(text: string): Promise<string>;
  extractKeywords(text: string): Promise<string[]>;
}

// Global Parser Helper to safely extract JSON from any provider response (e.g. stripping markdown fences)
export function parseJSONResponse(text: string): any {
  if (!text) throw new Error('Empty response from AI provider');
  
  let cleanText = text.trim();
  if (cleanText.startsWith('```json')) {
    cleanText = cleanText.substring(7);
  } else if (cleanText.startsWith('```')) {
    cleanText = cleanText.substring(3);
  }
  if (cleanText.endsWith('```')) {
    cleanText = cleanText.substring(0, cleanText.length - 3);
  }
  cleanText = cleanText.trim();
  
  try {
    return JSON.parse(cleanText);
  } catch (err: any) {
    console.error('Failed to parse direct JSON, attempting extraction regex on response:', text);
    const jsonMatch = cleanText.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      try {
        return JSON.parse(jsonMatch[0]);
      } catch (nestedErr: any) {
        throw new Error(`Invalid JSON format returned by provider: ${nestedErr.message}`);
      }
    }
    throw new Error(`Invalid JSON format returned by provider: ${err.message}`);
  }
}

// 1. Google Gemini Provider
export class GeminiProvider implements AIProvider {
  private config!: ProviderConfig;
  private ai!: GoogleGenAI;

  initialize(config: ProviderConfig): void {
    this.config = config;
    this.ai = new GoogleGenAI({ apiKey: config.apiKey });
  }

  async testConnection(): Promise<{ success: boolean; message: string }> {
    try {
      const response = await this.ai.models.generateContent({
        model: this.config.model || 'gemini-2.5-flash',
        contents: 'Ping',
        config: { maxOutputTokens: 5 }
      });
      if (response.text) {
        return { success: true, message: '✓ Connected Successfully' };
      }
      throw new Error('Empty response from model');
    } catch (err: any) {
      return { success: false, message: err.message || String(err) };
    }
  }

  async analyzeDocument(text: string, originalName: string): Promise<StandardizedAnalysisResult> {
    const prompt = `You are an expert academic document analyzer. Analyze the provided document text completely and produce a highly detailed, professional study report in a strictly standardized JSON format.
    
    Document Original Name: ${originalName}
    Document Text (up to 40,000 characters):
    ---
    ${text.slice(0, 40000)}
    ---

    CRITICAL RULES:
    1. Respond ONLY with a valid, parseable JSON object matching the requested schema.
    2. Do NOT use markdown formatting characters like **, #, _, or backticks inside the JSON string properties.
    3. Generate EXACTLY 10 MCQs, EXACTLY 10 Short Questions, and EXACTLY 5 Long Questions with accurate solutions.
    4. Provide EXACTLY 5 important topics and at least 5 key definitions.
    5. Ensure all important_points contain actual sentences/paragraphs extracted or summarized from the document.

    Your response must match this schema exactly:
    {
      "title": "A highly descriptive, professional title based on content",
      "summary": "A comprehensive 2-3 sentence executive summary of the document",
      "topics": [
        { "title": "Topic Name", "explanation": "Detailed pedagogical explanation of this topic" }
      ],
      "definitions": [
        { "term": "Key Term", "definition": "Core definition of the term" }
      ],
      "keywords": ["keyword1", "keyword2", "keyword3", "keyword4", "keyword5"],
      "important_points": ["Core key statement 1", "Core key statement 2", "Core key statement 3"],
      "revision_notes": "A dense, structured, one-page style revision summary",
      "exam_tips": ["Strategy tip 1", "Strategy tip 2"],
      "mcqs": [
        {
          "question": "A multiple choice question based on the text",
          "options": ["A) Choice A", "B) Choice B", "C) Choice C", "D) Choice D"],
          "answer": "A) Choice A"
        }
      ],
      "short_questions": [
        { "question": "Short question based on text", "answer": "Precise answer" }
      ],
      "long_questions": [
        { "question": "Detailed analytical question based on text", "answer": "Comprehensive essay-type answer" }
      ]
    }`;

    const systemInstruction = "You are an expert document analyzer that outputs structured study data strictly in JSON.";

    try {
      const response = await this.ai.models.generateContent({
        model: this.config.model || 'gemini-2.5-flash',
        contents: prompt,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              summary: { type: Type.STRING },
              topics: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    explanation: { type: Type.STRING }
                  },
                  required: ['title', 'explanation']
                }
              },
              definitions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    term: { type: Type.STRING },
                    definition: { type: Type.STRING }
                  },
                  required: ['term', 'definition']
                }
              },
              keywords: { type: Type.ARRAY, items: { type: Type.STRING } },
              important_points: { type: Type.ARRAY, items: { type: Type.STRING } },
              revision_notes: { type: Type.STRING },
              exam_tips: { type: Type.ARRAY, items: { type: Type.STRING } },
              mcqs: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    question: { type: Type.STRING },
                    options: { type: Type.ARRAY, items: { type: Type.STRING } },
                    answer: { type: Type.STRING }
                  },
                  required: ['question', 'options', 'answer']
                }
              },
              short_questions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    question: { type: Type.STRING },
                    answer: { type: Type.STRING }
                  },
                  required: ['question', 'answer']
                }
              },
              long_questions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    question: { type: Type.STRING },
                    answer: { type: Type.STRING }
                  },
                  required: ['question', 'answer']
                }
              }
            },
            required: [
              'title', 'summary', 'topics', 'definitions', 'keywords',
              'important_points', 'revision_notes', 'exam_tips',
              'mcqs', 'short_questions', 'long_questions'
            ]
          }
        }
      });

      const textVal = response.text;
      if (!textVal) throw new Error('No content returned from Gemini');
      return parseJSONResponse(textVal);
    } catch (err: any) {
      console.error('Gemini Provider Analysis Error:', err);
      throw err;
    }
  }

  async generateMCQs(text: string): Promise<any[]> {
    const res = await this.analyzeDocument(text, 'doc.txt');
    return res.mcqs;
  }

  async generateSummary(text: string): Promise<string> {
    const res = await this.analyzeDocument(text, 'doc.txt');
    return res.summary;
  }

  async generateRevisionNotes(text: string): Promise<string> {
    const res = await this.analyzeDocument(text, 'doc.txt');
    return res.revision_notes;
  }

  async extractKeywords(text: string): Promise<string[]> {
    const res = await this.analyzeDocument(text, 'doc.txt');
    return res.keywords;
  }
}

// 2. OpenAI Provider (and OpenAI-compatible base class)
export class OpenAICompatibleProvider implements AIProvider {
  protected config!: ProviderConfig;
  protected defaultBaseUrl: string = 'https://api.openai.com/v1';
  protected providerName: string = 'OpenAI';

  initialize(config: ProviderConfig): void {
    this.config = config;
    if (!this.config.baseUrl) {
      this.config.baseUrl = this.defaultBaseUrl;
    }
  }

  protected getHeaders(): HeadersInit {
    return {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${this.config.apiKey}`
    };
  }

  async testConnection(): Promise<{ success: boolean; message: string }> {
    try {
      const url = `${this.config.baseUrl}/chat/completions`;
      const response = await fetchWithTimeout(url, {
        method: 'POST',
        headers: this.getHeaders(),
        body: JSON.stringify({
          model: this.config.model,
          messages: [{ role: 'user', content: 'Ping' }],
          max_tokens: 5
        }),
        timeoutMs: 15000
      });

      if (!response.ok) {
        const errJson = await response.json().catch(() => ({}));
        const errMsg = errJson.error?.message || errJson.error || response.statusText;
        throw new Error(errMsg);
      }

      return { success: true, message: '✓ Connected Successfully' };
    } catch (err: any) {
      return { success: false, message: `${this.providerName}: ${err.message || String(err)}` };
    }
  }

  async analyzeDocument(text: string, originalName: string): Promise<StandardizedAnalysisResult> {
    const url = `${this.config.baseUrl}/chat/completions`;
    const prompt = `You are an expert academic document analyzer. Analyze the provided document text completely and produce a highly detailed, professional study report in a strictly standardized JSON format.
    
    Document Original Name: ${originalName}
    Document Text (up to 40,000 characters):
    ---
    ${text.slice(0, 40000)}
    ---

    CRITICAL RULES:
    1. Respond ONLY with a valid, parseable JSON object matching the requested schema.
    2. Do NOT use markdown formatting characters like **, #, _, or backticks inside the JSON string properties.
    3. Generate EXACTLY 10 MCQs, EXACTLY 10 Short Questions, and EXACTLY 5 Long Questions with accurate solutions.
    4. Provide EXACTLY 5 important topics and at least 5 key definitions.
    5. Ensure all important_points contain actual sentences/paragraphs extracted or summarized from the document.

    Your response must match this schema exactly:
    {
      "title": "A highly descriptive, professional title based on content",
      "summary": "A comprehensive 2-3 sentence executive summary of the document",
      "topics": [
        { "title": "Topic Name", "explanation": "Detailed pedagogical explanation of this topic" }
      ],
      "definitions": [
        { "term": "Key Term", "definition": "Core definition of the term" }
      ],
      "keywords": ["keyword1", "keyword2", "keyword3", "keyword4", "keyword5"],
      "important_points": ["Core key statement 1", "Core key statement 2", "Core key statement 3"],
      "revision_notes": "A dense, structured, one-page style revision summary",
      "exam_tips": ["Strategy tip 1", "Strategy tip 2"],
      "mcqs": [
        {
          "question": "A multiple choice question based on the text",
          "options": ["A) Choice A", "B) Choice B", "C) Choice C", "D) Choice D"],
          "answer": "A) Choice A"
        }
      ],
      "short_questions": [
        { "question": "Short question based on text", "answer": "Precise answer" }
      ],
      "long_questions": [
        { "question": "Detailed analytical question based on text", "answer": "Comprehensive essay-type answer" }
      ]
    }`;

    try {
      const response = await fetchWithTimeout(url, {
        method: 'POST',
        headers: this.getHeaders(),
        body: JSON.stringify({
          model: this.config.model,
          messages: [
            { role: 'system', content: 'You are an expert document analyzer that outputs structured study data strictly in JSON format.' },
            { role: 'user', content: prompt }
          ],
          response_format: { type: 'json_object' }
        }),
        timeoutMs: 90000
      });

      if (!response.ok) {
        const errJson = await response.json().catch(() => ({}));
        const errMsg = errJson.error?.message || errJson.error || response.statusText;
        throw new Error(errMsg);
      }

      const resJson = await response.json();
      const content = resJson.choices?.[0]?.message?.content;
      if (!content) throw new Error('No content returned from provider');
      return parseJSONResponse(content);
    } catch (err: any) {
      console.error(`${this.providerName} Analysis Error:`, err);
      throw err;
    }
  }

  async generateMCQs(text: string): Promise<any[]> {
    const res = await this.analyzeDocument(text, 'doc.txt');
    return res.mcqs;
  }

  async generateSummary(text: string): Promise<string> {
    const res = await this.analyzeDocument(text, 'doc.txt');
    return res.summary;
  }

  async generateRevisionNotes(text: string): Promise<string> {
    const res = await this.analyzeDocument(text, 'doc.txt');
    return res.revision_notes;
  }

  async extractKeywords(text: string): Promise<string[]> {
    const res = await this.analyzeDocument(text, 'doc.txt');
    return res.keywords;
  }
}

// Concrete OpenAI ChatGPT Provider
export class OpenAIProvider extends OpenAICompatibleProvider {
  constructor() {
    super();
    this.defaultBaseUrl = 'https://api.openai.com/v1';
    this.providerName = 'OpenAI';
  }
}

// 3. Anthropic Claude Provider
export class ClaudeProvider implements AIProvider {
  private config!: ProviderConfig;

  initialize(config: ProviderConfig): void {
    this.config = config;
    if (!this.config.baseUrl) {
      this.config.baseUrl = 'https://api.anthropic.com/v1';
    }
  }

  async testConnection(): Promise<{ success: boolean; message: string }> {
    try {
      const url = `${this.config.baseUrl}/messages`;
      const response = await fetchWithTimeout(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': this.config.apiKey,
          'anthropic-version': '2023-06-01'
        },
        body: JSON.stringify({
          model: this.config.model,
          messages: [{ role: 'user', content: 'Ping' }],
          max_tokens: 5
        }),
        timeoutMs: 15000
      });

      if (!response.ok) {
        const errJson = await response.json().catch(() => ({}));
        const errMsg = errJson.error?.message || errJson.error || response.statusText;
        throw new Error(errMsg);
      }

      return { success: true, message: '✓ Connected Successfully' };
    } catch (err: any) {
      return { success: false, message: `Anthropic: ${err.message || String(err)}` };
    }
  }

  async analyzeDocument(text: string, originalName: string): Promise<StandardizedAnalysisResult> {
    const url = `${this.config.baseUrl}/messages`;
    const prompt = `You are an expert academic document analyzer. Analyze the provided document text completely and produce a highly detailed, professional study report in a strictly standardized JSON format.
    
    Document Original Name: ${originalName}
    Document Text (up to 40,000 characters):
    ---
    ${text.slice(0, 40000)}
    ---

    CRITICAL RULES:
    1. Respond ONLY with a valid, parseable JSON object matching the requested schema.
    2. Do NOT use markdown formatting characters like **, #, _, or backticks inside the JSON string properties.
    3. Generate EXACTLY 10 MCQs, EXACTLY 10 Short Questions, and EXACTLY 5 Long Questions with accurate solutions.
    4. Provide EXACTLY 5 important topics and at least 5 key definitions.
    5. Ensure all important_points contain actual sentences/paragraphs extracted or summarized from the document.

    Your response must match this schema exactly:
    {
      "title": "A highly descriptive, professional title based on content",
      "summary": "A comprehensive 2-3 sentence executive summary of the document",
      "topics": [
        { "title": "Topic Name", "explanation": "Detailed pedagogical explanation of this topic" }
      ],
      "definitions": [
        { "term": "Key Term", "definition": "Core definition of the term" }
      ],
      "keywords": ["keyword1", "keyword2", "keyword3", "keyword4", "keyword5"],
      "important_points": ["Core key statement 1", "Core key statement 2", "Core key statement 3"],
      "revision_notes": "A dense, structured, one-page style revision summary",
      "exam_tips": ["Strategy tip 1", "Strategy tip 2"],
      "mcqs": [
        {
          "question": "A multiple choice question based on the text",
          "options": ["A) Choice A", "B) Choice B", "C) Choice C", "D) Choice D"],
          "answer": "A) Choice A"
        }
      ],
      "short_questions": [
        { "question": "Short question based on text", "answer": "Precise answer" }
      ],
      "long_questions": [
        { "question": "Detailed analytical question based on text", "answer": "Comprehensive essay-type answer" }
      ]
    }`;

    try {
      const response = await fetchWithTimeout(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': this.config.apiKey,
          'anthropic-version': '2023-06-01'
        },
        body: JSON.stringify({
          model: this.config.model,
          messages: [
            { role: 'user', content: prompt }
          ],
          max_tokens: 4000,
          system: 'You are an expert document analyzer that outputs structured study data strictly in JSON format.'
        }),
        timeoutMs: 90000
      });

      if (!response.ok) {
        const errJson = await response.json().catch(() => ({}));
        const errMsg = errJson.error?.message || errJson.error || response.statusText;
        throw new Error(errMsg);
      }

      const resJson = await response.json();
      const content = resJson.content?.[0]?.text;
      if (!content) throw new Error('No content returned from Anthropic');
      return parseJSONResponse(content);
    } catch (err: any) {
      console.error('Anthropic Analysis Error:', err);
      throw err;
    }
  }

  async generateMCQs(text: string): Promise<any[]> {
    const res = await this.analyzeDocument(text, 'doc.txt');
    return res.mcqs;
  }

  async generateSummary(text: string): Promise<string> {
    const res = await this.analyzeDocument(text, 'doc.txt');
    return res.summary;
  }

  async generateRevisionNotes(text: string): Promise<string> {
    const res = await this.analyzeDocument(text, 'doc.txt');
    return res.revision_notes;
  }

  async extractKeywords(text: string): Promise<string[]> {
    const res = await this.analyzeDocument(text, 'doc.txt');
    return res.keywords;
  }
}

// 4. DeepSeek Provider
export class DeepSeekProvider extends OpenAICompatibleProvider {
  constructor() {
    super();
    this.defaultBaseUrl = 'https://api.deepseek.com';
    this.providerName = 'DeepSeek';
  }
}

// 5. xAI Grok Provider
export class GrokProvider extends OpenAICompatibleProvider {
  constructor() {
    super();
    this.defaultBaseUrl = 'https://api.x.ai/v1';
    this.providerName = 'xAI Grok';
  }
}

// 6. Mistral AI Provider
export class MistralProvider extends OpenAICompatibleProvider {
  constructor() {
    super();
    this.defaultBaseUrl = 'https://api.mistral.ai/v1';
    this.providerName = 'Mistral AI';
  }
}

// 7. Cohere Provider
export class CohereProvider implements AIProvider {
  private config!: ProviderConfig;

  initialize(config: ProviderConfig): void {
    this.config = config;
    if (!this.config.baseUrl) {
      this.config.baseUrl = 'https://api.cohere.com/v1';
    }
  }

  async testConnection(): Promise<{ success: boolean; message: string }> {
    try {
      const url = `${this.config.baseUrl}/chat`;
      const response = await fetchWithTimeout(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.config.apiKey}`
        },
        body: JSON.stringify({
          message: 'Ping',
          max_tokens: 5
        }),
        timeoutMs: 15000
      });

      if (!response.ok) {
        const errJson = await response.json().catch(() => ({}));
        const errMsg = errJson.message || errJson.error || response.statusText;
        throw new Error(errMsg);
      }

      return { success: true, message: '✓ Connected Successfully' };
    } catch (err: any) {
      return { success: false, message: `Cohere: ${err.message || String(err)}` };
    }
  }

  async analyzeDocument(text: string, originalName: string): Promise<StandardizedAnalysisResult> {
    const url = `${this.config.baseUrl}/chat`;
    const prompt = `You are an expert academic document analyzer. Analyze the provided document text completely and produce a highly detailed, professional study report in a strictly standardized JSON format.
    
    Document Original Name: ${originalName}
    Document Text (up to 40,000 characters):
    ---
    ${text.slice(0, 40000)}
    ---

    CRITICAL RULES:
    1. Respond ONLY with a valid, parseable JSON object matching the requested schema.
    2. Do NOT use markdown formatting characters like **, #, _, or backticks inside the JSON string properties.
    3. Generate EXACTLY 10 MCQs, EXACTLY 10 Short Questions, and EXACTLY 5 Long Questions with accurate solutions.
    4. Provide EXACTLY 5 important topics and at least 5 key definitions.
    5. Ensure all important_points contain actual sentences/paragraphs extracted or summarized from the document.

    Your response must match this schema exactly:
    {
      "title": "A highly descriptive, professional title based on content",
      "summary": "A comprehensive 2-3 sentence executive summary of the document",
      "topics": [
        { "title": "Topic Name", "explanation": "Detailed pedagogical explanation of this topic" }
      ],
      "definitions": [
        { "term": "Key Term", "definition": "Core definition of the term" }
      ],
      "keywords": ["keyword1", "keyword2", "keyword3", "keyword4", "keyword5"],
      "important_points": ["Core key statement 1", "Core key statement 2", "Core key statement 3"],
      "revision_notes": "A dense, structured, one-page style revision summary",
      "exam_tips": ["Strategy tip 1", "Strategy tip 2"],
      "mcqs": [
        {
          "question": "A multiple choice question based on the text",
          "options": ["A) Choice A", "B) Choice B", "C) Choice C", "D) Choice D"],
          "answer": "A) Choice A"
        }
      ],
      "short_questions": [
        { "question": "Short question based on text", "answer": "Precise answer" }
      ],
      "long_questions": [
        { "question": "Detailed analytical question based on text", "answer": "Comprehensive essay-type answer" }
      ]
    }`;

    try {
      const response = await fetchWithTimeout(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.config.apiKey}`
        },
        body: JSON.stringify({
          model: this.config.model,
          message: prompt,
          preamble: 'You are an expert document analyzer that outputs structured study data strictly in JSON format.'
        }),
        timeoutMs: 90000
      });

      if (!response.ok) {
        const errJson = await response.json().catch(() => ({}));
        const errMsg = errJson.message || errJson.error || response.statusText;
        throw new Error(errMsg);
      }

      const resJson = await response.json();
      const content = resJson.text;
      if (!content) throw new Error('No content returned from Cohere');
      return parseJSONResponse(content);
    } catch (err: any) {
      console.error('Cohere Analysis Error:', err);
      throw err;
    }
  }

  async generateMCQs(text: string): Promise<any[]> {
    const res = await this.analyzeDocument(text, 'doc.txt');
    return res.mcqs;
  }

  async generateSummary(text: string): Promise<string> {
    const res = await this.analyzeDocument(text, 'doc.txt');
    return res.summary;
  }

  async generateRevisionNotes(text: string): Promise<string> {
    const res = await this.analyzeDocument(text, 'doc.txt');
    return res.revision_notes;
  }

  async extractKeywords(text: string): Promise<string[]> {
    const res = await this.analyzeDocument(text, 'doc.txt');
    return res.keywords;
  }
}

// 8. OpenRouter Provider
export class OpenRouterProvider extends OpenAICompatibleProvider {
  constructor() {
    super();
    this.defaultBaseUrl = 'https://openrouter.ai/api/v1';
    this.providerName = 'OpenRouter';
  }

  override getHeaders(): HeadersInit {
    return {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${this.config.apiKey}`,
      'HTTP-Referer': 'https://ai.studio/build',
      'X-Title': 'Prioris AI Document Analyzer'
    };
  }
}

function normalizeOllamaUrl(url?: string): string {
  let u = (url || 'http://127.0.0.1:11434').trim();
  if (!u.startsWith('http://') && !u.startsWith('https://')) {
    u = 'http://' + u;
  }
  return u.replace(/\/+$/, '');
}

// 9. Ollama Offline Provider
export class OllamaProvider implements AIProvider {
  private config!: ProviderConfig;

  initialize(config: ProviderConfig): void {
    this.config = config;
    if (!this.config.baseUrl) {
      this.config.baseUrl = process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434';
    }
    if (!this.config.model) {
      this.config.model = process.env.OLLAMA_MODEL || 'gemma4';
    }
  }

  async testConnection(): Promise<{ success: boolean; message: string }> {
    try {
      const url = normalizeOllamaUrl(this.config.baseUrl);
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3000);

      const res = await fetch(`${url}/api/tags`, {
        method: 'GET',
        signal: controller.signal as any
      });
      clearTimeout(timeout);

      if (!res.ok) {
        return {
          success: false,
          message: `Ollama is not running on ${url}. Please start Ollama.`
        };
      }

      const data = await res.json() as { models?: Array<{ name: string }> };
      const installedModels = data.models || [];
      const targetModel = this.config.model || 'gemma4';

      const hasModel = installedModels.some(m =>
        m.name.toLowerCase() === targetModel.toLowerCase() ||
        m.name.toLowerCase().startsWith(targetModel.toLowerCase().split(':')[0])
      );

      if (hasModel) {
        return { success: true, message: `✓ Ollama Connected! Active Model: '${targetModel}' ready.` };
      } else {
        const available = installedModels.map(m => m.name).join(', ') || 'none';
        return {
          success: true,
          message: `✓ Ollama is running! Model '${targetModel}' is not installed yet. Installed models: [${available}]. Run 'ollama pull ${targetModel}' or select an installed model.`
        };
      }
    } catch (err: any) {
      return {
        success: false,
        message: `Ollama is not running. Please start Ollama using 'ollama serve' in your terminal.`
      };
    }
  }

  async analyzeDocument(text: string, originalName: string): Promise<StandardizedAnalysisResult> {
    const baseUrl = normalizeOllamaUrl(this.config.baseUrl);
    const targetModel = this.config.model || 'gemma4';

    // Verify Ollama connectivity first
    const conn = await this.testConnection();
    if (!conn.success) {
      throw new Error(`OFFLINE_OLLAMA_UNAVAILABLE: ${conn.message}`);
    }

    const prompt = `You are an expert academic document analyzer. Analyze the provided document text completely and produce a highly detailed, professional study report in a strictly standardized JSON format.
    
    Document Original Name: ${originalName}
    Document Text (up to 30,000 characters):
    ---
    ${text.slice(0, 30000)}
    ---

    CRITICAL RULES:
    1. Respond ONLY with a valid, parseable JSON object matching the requested schema. Do NOT include markdown blocks or extra text.
    2. Do NOT use markdown formatting characters like **, #, _, or backticks inside the JSON string properties.
    3. Generate EXACTLY 10 MCQs, EXACTLY 10 Short Questions, and EXACTLY 5 Long Questions with accurate solutions.
    4. Provide EXACTLY 5 important topics and at least 5 key definitions.
    5. Ensure all important_points contain actual key statements extracted or summarized from the document.

    Your response must match this schema exactly:
    {
      "title": "A highly descriptive, professional title based on content",
      "summary": "A comprehensive 2-3 sentence executive summary of the document",
      "topics": [
        { "title": "Topic Name", "explanation": "Detailed pedagogical explanation of this topic" }
      ],
      "definitions": [
        { "term": "Key Term", "definition": "Core definition of the term" }
      ],
      "keywords": ["keyword1", "keyword2", "keyword3", "keyword4", "keyword5"],
      "important_points": ["Core key statement 1", "Core key statement 2", "Core key statement 3"],
      "revision_notes": "A dense, structured, one-page style revision summary",
      "exam_tips": ["Strategy tip 1", "Strategy tip 2"],
      "mcqs": [
        {
          "question": "A multiple choice question based on the text",
          "options": ["A) Choice A", "B) Choice B", "C) Choice C", "D) Choice D"],
          "answer": "A) Choice A"
        }
      ],
      "short_questions": [
        { "question": "Short question based on text", "answer": "Precise answer" }
      ],
      "long_questions": [
        { "question": "Detailed analytical question based on text", "answer": "Comprehensive essay-type answer" }
      ]
    }`;

    try {
      const response = await fetchWithTimeout(`${baseUrl}/api/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: targetModel,
          prompt,
          format: 'json',
          stream: false,
          options: {
            temperature: 0.7,
            num_predict: 4096,
            num_ctx: 8192
          }
        }),
        timeoutMs: 120000
      });

      if (!response.ok) {
        const errText = await response.text();
        if (response.status === 404 || errText.includes('not found')) {
          throw new Error(`OFFLINE_MODEL_NOT_FOUND: Model '${targetModel}' is not installed in local Ollama. Run 'ollama pull ${targetModel}' or select an installed model.`);
        }
        throw new Error(`Ollama Generation Error (${response.status}): ${errText}`);
      }

      const data = await response.json() as any;
      const content = data.response || '';
      if (!content) throw new Error('Empty response returned from Ollama model');

      return parseJSONResponse(content);
    } catch (err: any) {
      console.error('Ollama Analysis Error:', err);
      throw err;
    }
  }

  async generateMCQs(text: string): Promise<any[]> {
    const res = await this.analyzeDocument(text, 'doc.txt');
    return res.mcqs;
  }

  async generateSummary(text: string): Promise<string> {
    const res = await this.analyzeDocument(text, 'doc.txt');
    return res.summary;
  }

  async generateRevisionNotes(text: string): Promise<string> {
    const res = await this.analyzeDocument(text, 'doc.txt');
    return res.revision_notes;
  }

  async extractKeywords(text: string): Promise<string[]> {
    const res = await this.analyzeDocument(text, 'doc.txt');
    return res.keywords;
  }
}

// Factory to resolve the active provider by ID
export function getProviderInstance(providerId: string): AIProvider {
  switch (providerId) {
    case 'gemini':
      return new GeminiProvider();
    case 'openai':
      return new OpenAIProvider();
    case 'claude':
      return new ClaudeProvider();
    case 'deepseek':
      return new DeepSeekProvider();
    case 'grok':
      return new GrokProvider();
    case 'mistral':
      return new MistralProvider();
    case 'cohere':
      return new CohereProvider();
    case 'openrouter':
      return new OpenRouterProvider();
    case 'ollama':
      return new OllamaProvider();
    default:
      throw new Error(`Unknown AI Provider: ${providerId}`);
  }
}
