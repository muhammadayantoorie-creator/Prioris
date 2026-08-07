import fetch from 'node-fetch';

export interface OllamaModelDetail {
  name: string;
  model: string;
  modified_at: string;
  size: number;
  digest: string;
  details?: {
    parent_model?: string;
    format?: string;
    family?: string;
    families?: string[];
    parameter_size?: string;
    quantization_level?: string;
  };
}

export interface OllamaStatusResponse {
  running: boolean;
  baseUrl: string;
  activeModel: string;
  installedModels: OllamaModelDetail[];
  runningModels: string[];
  supportsVision: boolean;
  responseTimeMs?: number;
  error?: string;
}

export interface OllamaGenerateOptions {
  baseUrl?: string;
  model: string;
  prompt: string;
  system?: string;
  temperature?: number;
  topP?: number;
  maxTokens?: number;
  contextWindow?: number;
  images?: string[]; // base64 strings
  jsonMode?: boolean;
}

export interface OllamaExecutionLog {
  timestamp: string;
  model: string;
  promptLength: number;
  executionTimeMs: number;
  responseLength: number;
  promptTokens?: number;
  completionTokens?: number;
  success: boolean;
  error?: string;
}

const DEFAULT_OLLAMA_URL = process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434';
const DEFAULT_MODEL = process.env.OLLAMA_MODEL || 'gemma4';

// Helper to normalize base URL
export function normalizeUrl(url?: string): string {
  let u = (url || DEFAULT_OLLAMA_URL).trim();
  if (!u.startsWith('http://') && !u.startsWith('https://')) {
    u = 'http://' + u;
  }
  return u.replace(/\/+$/, '');
}

/**
 * Checks if Ollama server is running locally and lists installed models
 */
export async function getOllamaStatus(baseUrl?: string, preferredModel?: string): Promise<OllamaStatusResponse> {
  const url = normalizeUrl(baseUrl);
  const activeModel = preferredModel || DEFAULT_MODEL;
  const startTime = Date.now();

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3000);

    const tagsRes = await fetch(`${url}/api/tags`, {
      method: 'GET',
      signal: controller.signal as any
    });

    clearTimeout(timeout);
    const responseTimeMs = Date.now() - startTime;

    if (!tagsRes.ok) {
      return {
        running: false,
        baseUrl: url,
        activeModel,
        installedModels: [],
        runningModels: [],
        supportsVision: false,
        responseTimeMs,
        error: `Ollama returned HTTP status ${tagsRes.status}`
      };
    }

    const tagsData = (await tagsRes.json()) as { models?: OllamaModelDetail[] };
    const installedModels = tagsData.models || [];

    // Check running models
    let runningModels: string[] = [];
    try {
      const psRes = await fetch(`${url}/api/ps`, { method: 'GET' });
      if (psRes.ok) {
        const psData = (await psRes.json()) as { models?: Array<{ name: string }> };
        runningModels = (psData.models || []).map((m) => m.name);
      }
    } catch {
      // Ignore ps error
    }

    // Check vision support on active model
    const supportsVision = isVisionSupported(activeModel, installedModels);

    return {
      running: true,
      baseUrl: url,
      activeModel,
      installedModels,
      runningModels,
      supportsVision,
      responseTimeMs
    };
  } catch (err: any) {
    return {
      running: false,
      baseUrl: url,
      activeModel,
      installedModels: [],
      runningModels: [],
      supportsVision: false,
      responseTimeMs: Date.now() - startTime,
      error: err.name === 'AbortError' ? 'Ollama connection timed out' : err.message || 'Ollama server unreachable'
    };
  }
}

/**
 * Determines whether a given model string supports vision / multimodal inputs
 */
export function isVisionSupported(modelName: string, installedModels: OllamaModelDetail[] = []): boolean {
  const name = modelName.toLowerCase();
  
  // Vision keywords
  if (
    name.includes('vision') ||
    name.includes('llava') ||
    name.includes('bakllava') ||
    name.includes('moondream') ||
    name.includes('gemma3-v') ||
    name.includes('minicpm-v') ||
    name.includes('qwen-vl') ||
    name.includes('gemma4-vision')
  ) {
    return true;
  }

  // Check details if available in installedModels
  const match = installedModels.find(
    (m) => m.name.toLowerCase() === name || m.model.toLowerCase() === name
  );
  if (match && match.details?.families) {
    return match.details.families.some((f) => f.toLowerCase().includes('clip') || f.toLowerCase().includes('mrope') || f.toLowerCase().includes('vision'));
  }

  return false;
}

/**
 * Synchronous execution against Ollama
 */
export async function generateOllamaContent(options: OllamaGenerateOptions): Promise<{ text: string; log: OllamaExecutionLog }> {
  const url = normalizeUrl(options.baseUrl);
  const startTime = Date.now();
  const model = options.model || DEFAULT_MODEL;

  // First verify Ollama is running
  const status = await getOllamaStatus(url, model);
  if (!status.running) {
    throw new Error(`OFFLINE_OLLAMA_UNAVAILABLE: Ollama local server is not running on ${url}. Please start Ollama using 'ollama serve' in your terminal.`);
  }

  // Verify if model exists or match fuzzy
  const modelMatch = status.installedModels.find(
    (m) => m.name.toLowerCase() === model.toLowerCase() || m.name.toLowerCase().startsWith(model.toLowerCase().split(':')[0])
  );

  const modelToUse = modelMatch ? modelMatch.name : model;

  const payload: any = {
    model: modelToUse,
    prompt: options.prompt,
    stream: false,
    options: {
      temperature: options.temperature ?? 0.7,
      top_p: options.topP ?? 0.9,
      num_predict: options.maxTokens ?? 4096,
      num_ctx: options.contextWindow ?? 8192
    }
  };

  if (options.system) {
    payload.system = options.system;
  }

  if (options.jsonMode) {
    payload.format = 'json';
  }

  if (options.images && options.images.length > 0) {
    payload.images = options.images.map((img) => img.replace(/^data:image\/\w+;base64,/, ''));
  }

  try {
    const response = await fetch(`${url}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      const errText = await response.text();
      if (response.status === 404 || errText.includes('not found')) {
        throw new Error(`OFFLINE_MODEL_NOT_FOUND: Model '${model}' is not installed in local Ollama. Run 'ollama pull ${model}' or select an installed model in Settings.`);
      }
      throw new Error(`Ollama Generation Error (${response.status}): ${errText}`);
    }

    const data = (await response.json()) as any;
    const text = data.response || '';
    const executionTimeMs = Date.now() - startTime;

    const log: OllamaExecutionLog = {
      timestamp: new Date().toISOString(),
      model: modelToUse,
      promptLength: options.prompt.length,
      executionTimeMs,
      responseLength: text.length,
      promptTokens: data.prompt_eval_count,
      completionTokens: data.eval_count,
      success: true
    };

    console.log(`[OLLAMA LOG] Generated ${text.length} chars using model ${modelToUse} in ${executionTimeMs}ms`);
    return { text, log };
  } catch (err: any) {
    const executionTimeMs = Date.now() - startTime;
    const log: OllamaExecutionLog = {
      timestamp: new Date().toISOString(),
      model,
      promptLength: options.prompt.length,
      executionTimeMs,
      responseLength: 0,
      success: false,
      error: err.message
    };
    console.error(`[OLLAMA LOG ERROR] Model ${model} failed after ${executionTimeMs}ms:`, err.message);
    throw err;
  }
}

/**
 * Stream NDJSON output from Ollama directly to an Express Server-Sent Events (SSE) response
 */
export async function streamOllamaContent(
  options: OllamaGenerateOptions,
  onToken: (token: string) => void,
  onComplete: (fullText: string, log: OllamaExecutionLog) => void,
  onError: (error: Error) => void
): Promise<void> {
  const url = normalizeUrl(options.baseUrl);
  const startTime = Date.now();
  const model = options.model || DEFAULT_MODEL;

  const payload: any = {
    model,
    prompt: options.prompt,
    stream: true,
    options: {
      temperature: options.temperature ?? 0.7,
      top_p: options.topP ?? 0.9,
      num_predict: options.maxTokens ?? 4096,
      num_ctx: options.contextWindow ?? 8192
    }
  };

  if (options.system) {
    payload.system = options.system;
  }

  if (options.jsonMode) {
    payload.format = 'json';
  }

  if (options.images && options.images.length > 0) {
    payload.images = options.images.map((img) => img.replace(/^data:image\/\w+;base64,/, ''));
  }

  try {
    const response = await fetch(`${url}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      const errText = await response.text();
      if (response.status === 404 || errText.includes('not found')) {
        throw new Error(`OFFLINE_MODEL_NOT_FOUND: Model '${model}' is not installed in local Ollama. Run 'ollama pull ${model}' or select an installed model in Settings.`);
      }
      throw new Error(`Ollama Streaming Error (${response.status}): ${errText}`);
    }

    if (!response.body) {
      throw new Error('Ollama response body is empty');
    }

    let fullText = '';
    let promptTokens = 0;
    let completionTokens = 0;

    const bodyReader = response.body as unknown as NodeJS.ReadableStream;

    bodyReader.on('data', (chunk: Buffer) => {
      const lines = chunk.toString('utf-8').split('\n');
      for (const line of lines) {
        if (!line.trim()) continue;
        try {
          const parsed = JSON.parse(line);
          if (parsed.response) {
            fullText += parsed.response;
            onToken(parsed.response);
          }
          if (parsed.done) {
            promptTokens = parsed.prompt_eval_count || 0;
            completionTokens = parsed.eval_count || 0;
          }
        } catch {
          // Continue parsing remaining chunks
        }
      }
    });

    bodyReader.on('end', () => {
      const executionTimeMs = Date.now() - startTime;
      const log: OllamaExecutionLog = {
        timestamp: new Date().toISOString(),
        model,
        promptLength: options.prompt.length,
        executionTimeMs,
        responseLength: fullText.length,
        promptTokens,
        completionTokens,
        success: true
      };
      onComplete(fullText, log);
    });

    bodyReader.on('error', (err: Error) => {
      onError(err);
    });
  } catch (err: any) {
    onError(err);
  }
}
