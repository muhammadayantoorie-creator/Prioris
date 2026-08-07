import { ReportData } from '../types';

export interface OllamaModel {
  name: string;
  size: number;
  sizeGb: string;
  modifiedAt?: string;
  digest?: string;
  details?: {
    parent_model?: string;
    format?: string;
    family?: string;
    parameter_size?: string;
    quantization_level?: string;
  };
}

export interface OllamaStatus {
  running: boolean;
  baseUrl: string;
  installedModels: OllamaModel[];
  selectedModel: string;
  gemma4Detected: boolean;
  responseTimeMs: number;
  error?: string;
}

export interface OllamaAnalysisOptions {
  baseUrl?: string;
  model?: string;
  temperature?: number;
  maxTokens?: number;
  contextWindow?: number;
}

export class OllamaService {
  private static defaultBaseUrl = 'http://127.0.0.1:11434';
  private static defaultModel = 'gemma4';

  /**
   * Normalizes standard URL format (adds http:// if omitted, strips trailing slashes)
   */
  public static normalizeUrl(url?: string): string {
    let u = (url || OllamaService.defaultBaseUrl).trim();
    if (!u.startsWith('http://') && !u.startsWith('https://')) {
      u = 'http://' + u;
    }
    return u.replace(/\/+$/, '');
  }

  /**
   * Health check ping to local Ollama server (defaults to http://127.0.0.1:11434)
   */
  public static async checkHealth(baseUrl?: string): Promise<boolean> {
    const url = OllamaService.normalizeUrl(baseUrl);
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3000);
      const res = await fetch(`${url}/api/version`, {
        method: 'GET',
        signal: controller.signal
      });
      clearTimeout(timeout);
      return res.ok;
    } catch {
      return false;
    }
  }

  /**
   * Fetches installed models directly from local Ollama /api/tags
   */
  public static async getInstalledModels(baseUrl?: string): Promise<OllamaModel[]> {
    const status = await OllamaService.checkStatus(baseUrl);
    return status.installedModels;
  }

  /**
   * Standardized generateResponse method maintaining AI request/response structure
   */
  public static async generateResponse(
    prompt: string,
    options?: OllamaAnalysisOptions
  ): Promise<string> {
    const url = OllamaService.normalizeUrl(options?.baseUrl);
    const model = options?.model || OllamaService.defaultModel;

    const response = await fetch(`${url}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        prompt,
        stream: false,
        options: {
          temperature: options?.temperature ?? 0.7,
          num_predict: options?.maxTokens ?? 4096,
          num_ctx: options?.contextWindow ?? 8192
        }
      })
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      throw new Error(`Ollama Generation Error (${response.status}): ${errText || 'Failed to generate response'}`);
    }

    const data = await response.json();
    return data.response || '';
  }

  /**
   * Streaming support for local Ollama responses
   */
  public static async generateResponseStream(
    prompt: string,
    onChunk: (chunk: string) => void,
    options?: OllamaAnalysisOptions
  ): Promise<string> {
    const url = OllamaService.normalizeUrl(options?.baseUrl);
    const model = options?.model || OllamaService.defaultModel;

    const response = await fetch(`${url}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        prompt,
        stream: true,
        options: {
          temperature: options?.temperature ?? 0.7,
          num_predict: options?.maxTokens ?? 4096,
          num_ctx: options?.contextWindow ?? 8192
        }
      })
    });

    if (!response.ok || !response.body) {
      throw new Error(`Ollama Streaming Error (${response.status})`);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let fullText = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      const chunk = decoder.decode(value, { stream: true });
      const lines = chunk.split('\n').filter(l => l.trim() !== '');
      for (const line of lines) {
        try {
          const parsed = JSON.parse(line);
          if (parsed.response) {
            fullText += parsed.response;
            onChunk(parsed.response);
          }
        } catch {
          // ignore incomplete stream lines
        }
      }
    }

    return fullText;
  }

  /**
   * Health check and status check for local Ollama server
   */
  public static async checkStatus(
    baseUrl?: string,
    preferredModel?: string
  ): Promise<OllamaStatus> {
    const url = OllamaService.normalizeUrl(baseUrl);
    const targetModel = preferredModel || OllamaService.defaultModel;
    const startTime = Date.now();

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 4000);

      const response = await fetch(`${url}/api/tags`, {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal
      });

      clearTimeout(timeout);
      const responseTimeMs = Date.now() - startTime;

      if (!response.ok) {
        return {
          running: false,
          baseUrl: url,
          installedModels: [],
          selectedModel: targetModel,
          gemma4Detected: false,
          responseTimeMs,
          error: `Ollama server returned HTTP ${response.status}`
        };
      }

      const data = (await response.json()) as {
        models?: Array<{
          name: string;
          size: number;
          modified_at?: string;
          digest?: string;
          details?: any;
        }>;
      };

      const rawModels = data.models || [];
      const installedModels: OllamaModel[] = rawModels.map((m) => ({
        name: m.name,
        size: m.size,
        sizeGb: (m.size / (1024 * 1024 * 1024)).toFixed(1),
        modifiedAt: m.modified_at,
        digest: m.digest,
        details: m.details
      }));

      const gemma4Detected = installedModels.some((m) =>
        m.name.toLowerCase().includes('gemma4') ||
        m.name.toLowerCase().includes('gemma-4') ||
        m.name.toLowerCase().includes('gemma:4')
      );

      // Auto-select Gemma 4 if available, or preferred model, or first available model
      let selectedModel = targetModel;
      if (gemma4Detected) {
        const found = installedModels.find((m) =>
          m.name.toLowerCase().includes('gemma4') ||
          m.name.toLowerCase().includes('gemma-4') ||
          m.name.toLowerCase().includes('gemma:4')
        );
        if (found) selectedModel = found.name;
      } else if (installedModels.length > 0 && !installedModels.some(m => m.name.toLowerCase() === targetModel.toLowerCase())) {
        selectedModel = installedModels[0].name;
      }

      return {
        running: true,
        baseUrl: url,
        installedModels,
        selectedModel,
        gemma4Detected,
        responseTimeMs
      };
    } catch (err: any) {
      return {
        running: false,
        baseUrl: url,
        installedModels: [],
        selectedModel: targetModel,
        gemma4Detected: false,
        responseTimeMs: Date.now() - startTime,
        error: err.name === 'AbortError' ? 'Ollama connection timed out (4s)' : err.message || 'Ollama is not running. Please start Ollama.'
      };
    }
  }

  /**
   * Tests connection and model presence with detailed diagnostic message
   */
  public static async testConnection(
    baseUrl?: string,
    model?: string
  ): Promise<{ success: boolean; message: string; responseTimeMs: number }> {
    const status = await OllamaService.checkStatus(baseUrl, model);
    if (!status.running) {
      return {
        success: false,
        message: `Ollama is not running at ${status.baseUrl}. Please run 'ollama serve' in your terminal.`,
        responseTimeMs: status.responseTimeMs
      };
    }

    const target = model || status.selectedModel || 'gemma4';
    const hasTargetModel = status.installedModels.some(
      (m) =>
        m.name.toLowerCase() === target.toLowerCase() ||
        m.name.toLowerCase().startsWith(target.toLowerCase().split(':')[0])
    );

    if (hasTargetModel) {
      return {
        success: true,
        message: `✓ Connected to Ollama (${status.baseUrl}). Active Model: '${target}' (${status.responseTimeMs}ms).`,
        responseTimeMs: status.responseTimeMs
      };
    } else {
      const installedNames = status.installedModels.map((m) => m.name).join(', ') || 'None';
      return {
        success: true,
        message: `✓ Ollama server connected! Model '${target}' is missing. Installed models: [${installedNames}]. Run 'ollama pull ${target}'.`,
        responseTimeMs: status.responseTimeMs
      };
    }
  }

  /**
   * Perform full offline document analysis via Ollama API
   */
  public static async analyzeDocument(
    text: string,
    originalName: string,
    options?: OllamaAnalysisOptions
  ): Promise<ReportData> {
    const url = OllamaService.normalizeUrl(options?.baseUrl);
    const model = options?.model || OllamaService.defaultModel;

    const response = await fetch('/api/analyze', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        mode: 'offline',
        providerId: 'ollama',
        modelId: model,
        text: text.slice(0, 30000),
        originalName
      })
    });

    if (!response.ok) {
      const errData = await response.json().catch(() => ({ error: 'Analysis failed' }));
      throw new Error(errData.error || `Offline analysis failed with status ${response.status}`);
    }

    const result = await response.json();
    return result.report;
  }
}
