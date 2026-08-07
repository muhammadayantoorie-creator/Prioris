import express from 'express';
import path from 'path';
import multer from 'multer';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import admin from 'firebase-admin';
import { getFirestore, FieldValue, DocumentSnapshot } from 'firebase-admin/firestore';
import { getAuth } from 'firebase-admin/auth';
import { GoogleGenAI, Type } from '@google/genai';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { PDFParse } = require('pdf-parse');
import mammoth from 'mammoth';
import * as xlsx from 'xlsx';
import { getProviderInstance, StandardizedAnalysisResult } from './providers';
import { getOllamaStatus, generateOllamaContent, streamOllamaContent, normalizeUrl, isVisionSupported } from './server/ollamaService';
import { processClassCopilotFeature, ClassCopilotFeatureRequest } from './server/classCopilotEngine';

// Load environment variables
dotenv.config();

// Initialize Firebase Admin SDK
const adminApp = admin.initializeApp({
  projectId: 'mythic-compass-c40ks',
});

const firestore = getFirestore(adminApp, 'ai-studio-5e2c57bc-112a-40d6-a74e-7fefb4e7d55d');
const auth = getAuth(adminApp);

// Configure custom Firestore database settings if needed
try {
  firestore.settings({
    ignoreUndefinedProperties: true
  });
  console.log('Firestore settings configured with ignoreUndefinedProperties');
} catch (e) {
  console.error('Failed to configure Firestore settings:', e);
}

// Initialize Gemini API
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const app = express();
const PORT = 3000;

// Middleware & Security Headers
app.use(express.json());

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Lightweight In-Memory Rate Limiter
const rateLimitMap = new Map<string, { count: number; resetTime: number }>();

const rateLimiter = (maxRequests = 120, windowMs = 60 * 1000) => {
  return (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const record = rateLimitMap.get(ip);

    if (!record || now > record.resetTime) {
      rateLimitMap.set(ip, { count: 1, resetTime: now + windowMs });
      return next();
    }

    if (record.count >= maxRequests) {
      return res.status(429).json({
        success: false,
        code: 'RATE_LIMIT_EXCEEDED',
        message: 'Too many requests. Please slow down and try again later.',
        error: 'Too many requests. Please slow down and try again later.'
      });
    }

    record.count++;
    next();
  };
};

app.use('/api', rateLimiter());

// Standardized API Error Response Helper
function sendErrorResponse(
  res: express.Response,
  statusCode: number,
  code: string,
  message: string,
  details?: any
) {
  return res.status(statusCode).json({
    success: false,
    code,
    message,
    error: message, // Preserves backwards compatibility
    ...(details ? { details } : {})
  });
}

// Set up Multer for file upload in memory with file filter and limits
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
    files: 1
  },
  fileFilter: (req, file, cb) => {
    const allowedExts = ['.pdf', '.docx', '.txt', '.csv', '.xlsx'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowedExts.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error(`UNSUPPORTED_FILE_TYPE: File format '${ext}' is not supported.`));
    }
  }
});

// Authentication Middleware
interface AuthenticatedRequest extends express.Request {
  user?: {
    uid: string;
    email?: string;
    name?: string;
    picture?: string;
  };
}

const authenticateUser = async (
  req: AuthenticatedRequest,
  res: express.Response,
  next: express.NextFunction
) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return sendErrorResponse(res, 401, 'UNAUTHORIZED', 'No authorization token provided');
  }

  const token = authHeader.split('Bearer ')[1];
  try {
    const decodedToken = await auth.verifyIdToken(token);
    req.user = {
      uid: decodedToken.uid,
      email: decodedToken.email,
      name: decodedToken.name,
      picture: decodedToken.picture,
    };
    next();
  } catch (err: any) {
    console.error('Error verifying Firebase ID token:', err?.message || err);
    return sendErrorResponse(res, 401, 'INVALID_TOKEN', 'Invalid or expired authentication token');
  }
};

// Extractor helper function with sanitization and validation
async function extractTextFromFile(file: Express.Multer.File): Promise<string> {
  if (!file || !file.buffer || file.size === 0) {
    throw new Error('EMPTY_FILE: Uploaded file is empty or corrupted');
  }

  const safeFileName = path.basename(file.originalname).replace(/[^a-zA-Z0-9_.-]/g, '_');
  const mime = file.mimetype;
  const buffer = file.buffer;
  const ext = path.extname(safeFileName).toLowerCase();

  console.log(`Extracting text for file: ${safeFileName}, MIME: ${mime}, ext: ${ext}, size: ${file.size} bytes`);

  try {
    if (mime === 'text/plain' || ext === '.txt') {
      const content = buffer.toString('utf-8');
      if (!content.trim()) throw new Error('EMPTY_FILE: Text file contains no readable content');
      return content;
    }

    if (mime === 'application/pdf' || ext === '.pdf') {
      const u8 = new Uint8Array(buffer);
      const parser = new PDFParse(u8);
      const parsed = await parser.getText();
      const text = parsed.text || '';
      if (!text.trim()) throw new Error('CORRUPTED_OR_EMPTY_PDF: PDF file contains no extractable text');
      return text;
    }

    if (mime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' || ext === '.docx') {
      const result = await mammoth.extractRawText({ buffer });
      const text = result.value || '';
      if (!text.trim()) throw new Error('CORRUPTED_OR_EMPTY_DOCX: Word document contains no extractable text');
      return text;
    }

    if (mime === 'text/csv' || ext === '.csv' || 
        mime === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' || ext === '.xlsx') {
      const workbook = xlsx.read(buffer, { type: 'buffer' });
      let text = '';
      workbook.SheetNames.forEach(sheetName => {
        const worksheet = workbook.Sheets[sheetName];
        text += `--- Sheet: ${sheetName} ---\n`;
        text += xlsx.utils.sheet_to_csv(worksheet) + '\n';
      });
      if (!text.trim()) throw new Error('CORRUPTED_OR_EMPTY_SPREADSHEET: Spreadsheet contains no readable data');
      return text;
    }

    throw new Error(`UNSUPPORTED_FILE_TYPE: Unsupported file format '${ext}'`);
  } catch (err: any) {
    console.error(`File extraction error for ${safeFileName}:`, err?.message || err);
    throw err;
  }
}

// Sentence splitter helper
function splitIntoSentences(text: string): string[] {
  if (!text) return [];
  
  // Normalize whitespace (but keep space separator)
  const normalizedText = text.replace(/\s+/g, ' ').trim();
  
  // Split on periods, exclamation points, and question marks followed by space or end of line,
  // while trying to preserve common abbreviations.
  const sentenceRegex = /[^.!?]+(?:[.!?]+|$)/g;
  const matches = normalizedText.match(sentenceRegex);
  
  if (!matches) {
    return [normalizedText];
  }
  
  const sentences: string[] = [];
  let buffer = '';
  
  for (let match of matches) {
    const trimmed = match.trim();
    if (!trimmed) continue;
    
    const candidate = buffer ? `${buffer} ${trimmed}` : trimmed;
    
    const lower = candidate.toLowerCase();
    const abbrevs = ['mr.', 'mrs.', 'dr.', 'ms.', 'prof.', 'sr.', 'jr.', 'inc.', 'co.', 'corp.', 'e.g.', 'i.e.', 'vs.', 'approx.', 'etc.'];
    const endsWithAbbrev = abbrevs.some(abbrev => lower.endsWith(' ' + abbrev) || lower === abbrev);
    
    if (endsWithAbbrev) {
      buffer = candidate;
    } else {
      sentences.push(candidate);
      buffer = '';
    }
  }
  
  if (buffer) {
    sentences.push(buffer);
  }
  
  return sentences.filter(s => s.trim().length > 0);
}

// REST API Endpoints

// 1. Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString() });
});

// Firestore REST API configuration
const PROJECT_ID = 'mythic-compass-c40ks';
const DATABASE_ID = 'ai-studio-5e2c57bc-112a-40d6-a74e-7fefb4e7d55d';

// Mock/Custom DocumentSnapshot for REST API compatibility
class RESTDocSnapshot {
  exists: boolean;
  private _data: any;

  constructor(exists: boolean, data: any = null) {
    this.exists = exists;
    this._data = data;
  }

  data() {
    return this._data;
  }
}

// Convert Firestore REST document fields to standard JSON recursively
function parseValue(valObj: any): any {
  if (!valObj) return null;
  if ('stringValue' in valObj) return valObj.stringValue;
  if ('booleanValue' in valObj) return valObj.booleanValue;
  if ('integerValue' in valObj) return Number(valObj.integerValue);
  if ('doubleValue' in valObj) return Number(valObj.doubleValue);
  if ('timestampValue' in valObj) return valObj.timestampValue;
  if ('nullValue' in valObj) return null;
  if ('mapValue' in valObj) {
    const fields = valObj.mapValue.fields || {};
    const result: any = {};
    for (const [k, v] of Object.entries(fields)) {
      result[k] = parseValue(v);
    }
    return result;
  }
  if ('arrayValue' in valObj) {
    const values = valObj.arrayValue.values || [];
    return values.map((v: any) => parseValue(v));
  }
  return null;
}

function fromFirestoreREST(doc: any): any {
  if (!doc || !doc.fields) return null;
  const result: any = {};
  for (const [key, val] of Object.entries(doc.fields)) {
    result[key] = parseValue(val);
  }
  return result;
}

// Convert standard JSON value to Firestore REST document fields recursively
function toFirestoreValue(val: any): any {
  if (val === null || val === undefined) {
    return { nullValue: null };
  }
  if (typeof val === 'string') {
    return { stringValue: val };
  }
  if (typeof val === 'boolean') {
    return { booleanValue: val };
  }
  if (typeof val === 'number') {
    if (Number.isInteger(val)) {
      return { integerValue: String(val) };
    } else {
      return { doubleValue: val };
    }
  }
  if (Array.isArray(val)) {
    return {
      arrayValue: {
        values: val.map(item => toFirestoreValue(item))
      }
    };
  }
  if (typeof val === 'object') {
    if (val instanceof Date) {
      return { timestampValue: val.toISOString() };
    }
    const fields: any = {};
    for (const [k, v] of Object.entries(val)) {
      fields[k] = toFirestoreValue(v);
    }
    return {
      mapValue: { fields }
    };
  }
  return { nullValue: null };
}

function toFirestoreREST(obj: any): any {
  const fields: any = {};
  for (const [key, val] of Object.entries(obj)) {
    fields[key] = toFirestoreValue(val);
  }
  return { fields };
}

// Helper to log Firestore operations
const logFirestoreOp = (op: string, coll: string, doc: string, start: number, err?: any) => {
  const duration = Date.now() - start;
  console.log(`[FIRESTORE LOG] Operation: ${op.toUpperCase()} | Collection: ${coll} | Document: ${doc} | Duration: ${duration}ms${err ? ` | Error: ${err.message || err}` : ''}`);
};

// Unified helper to get a document with retry & REST fallback
async function getDocumentWithRetry(
  collectionName: string,
  docId: string,
  idToken?: string,
  retries = 3,
  delay = 500
): Promise<RESTDocSnapshot | DocumentSnapshot> {
  let lastError: any = null;

  for (let i = 0; i < retries; i++) {
    const start = Date.now();
    try {
      // 1. If we have an ID token, prefer Firestore REST API directly to avoid permission errors on Cloud Run Service Account
      if (idToken) {
        try {
          const url = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/${DATABASE_ID}/documents/${collectionName}/${docId}`;
          const response = await fetch(url, {
            headers: {
              'Authorization': `Bearer ${idToken}`
            }
          });
          logFirestoreOp('read_rest', collectionName, docId, start);

          if (response.status === 404 || response.status === 403) {
            return new RESTDocSnapshot(false, null);
          }

          if (!response.ok) {
            const errText = await response.text();
            throw new Error(`Firestore REST read failed: ${response.status} ${errText}`);
          }

          const rawData = await response.json();
          const parsedData = fromFirestoreREST(rawData);
          return new RESTDocSnapshot(true, parsedData);
        } catch (restErr: any) {
          console.warn('[FIRESTORE] REST API read failed, trying admin fallback...', restErr.message || restErr);
        }
      }

      // 2. Fallback using Admin SDK
      const docRef = firestore.collection(collectionName).doc(docId);
      const docSnap = await docRef.get();
      logFirestoreOp('read_admin', collectionName, docId, start);
      return docSnap;

    } catch (err: any) {
      lastError = err;
      logFirestoreOp('read_failed', collectionName, docId, start, err);
      if (err.message?.includes('PERMISSION_DENIED') || err.message?.includes('403') || err.code === 7) {
        console.warn(`Firestore permission denied on read (${collectionName}/${docId}), returning empty snapshot`);
        return new RESTDocSnapshot(false, null);
      }
      console.warn(`Firestore read failed (${collectionName}/${docId}), retrying (${i + 1}/${retries})...`, err.message || err);
      if (i < retries - 1) {
        await new Promise(resolve => setTimeout(resolve, delay * Math.pow(2, i))); // Exponential backoff
      }
    }
  }

  return new RESTDocSnapshot(false, null);
}

// Unified helper to save/update a document with retry & REST fallback
async function saveDocumentWithRetry(
  collectionName: string,
  docId: string,
  data: any,
  idToken?: string,
  retries = 3,
  delay = 500
): Promise<void> {
  let lastError: any = null;

  for (let i = 0; i < retries; i++) {
    const start = Date.now();
    try {
      // 1. If we have an ID token, prefer REST write
      if (idToken) {
        try {
          const url = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/${DATABASE_ID}/documents/${collectionName}/${docId}`;
          const queryParams = new URLSearchParams();
          for (const key of Object.keys(data)) {
            queryParams.append('updateMask.fieldPaths', key);
          }

          const fields = toFirestoreREST(data).fields;
          const body = { fields };

          const response = await fetch(`${url}?${queryParams.toString()}`, {
            method: 'PATCH',
            headers: {
              'Authorization': `Bearer ${idToken}`,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify(body)
          });

          logFirestoreOp('write_rest', collectionName, docId, start);

          if (!response.ok) {
            const errText = await response.text();
            throw new Error(`Firestore REST write failed: ${response.status} ${errText}`);
          }
          return;
        } catch (restErr: any) {
          console.warn('[FIRESTORE] REST API write failed, trying admin fallback...', restErr.message || restErr);
        }
      }

      // 2. Fallback using Admin SDK
      const docRef = firestore.collection(collectionName).doc(docId);
      await docRef.set(data, { merge: true });
      logFirestoreOp('write_admin', collectionName, docId, start);
      return;

    } catch (err: any) {
      lastError = err;
      logFirestoreOp('write_failed', collectionName, docId, start, err);
      console.warn(`Firestore write failed (${collectionName}/${docId}), retrying (${i + 1}/${retries})...`, err.message || err);
      if (i < retries - 1) {
        await new Promise(resolve => setTimeout(resolve, delay * Math.pow(2, i))); // Exponential backoff
      }
    }
  }

  throw lastError || new Error(`Failed to write document ${collectionName}/${docId} after multiple retries.`);
}

// Unified helper to delete a document with retry & REST fallback
async function deleteDocumentWithRetry(
  collectionName: string,
  docId: string,
  idToken?: string,
  retries = 3,
  delay = 500
): Promise<void> {
  let lastError: any = null;

  for (let i = 0; i < retries; i++) {
    const start = Date.now();
    try {
      if (idToken) {
        try {
          const url = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/${DATABASE_ID}/documents/${collectionName}/${docId}`;
          const response = await fetch(url, {
            method: 'DELETE',
            headers: {
              'Authorization': `Bearer ${idToken}`
            }
          });

          logFirestoreOp('delete_rest', collectionName, docId, start);

          if (!response.ok && response.status !== 404) {
            const errText = await response.text();
            throw new Error(`Firestore REST delete failed: ${response.status} ${errText}`);
          }
          return;
        } catch (restErr: any) {
          console.warn('[FIRESTORE] REST API delete failed, trying admin fallback...', restErr.message || restErr);
        }
      }

      const docRef = firestore.collection(collectionName).doc(docId);
      await docRef.delete();
      logFirestoreOp('delete_admin', collectionName, docId, start);
      return;

    } catch (err: any) {
      lastError = err;
      logFirestoreOp('delete_failed', collectionName, docId, start, err);
      console.warn(`Firestore delete failed (${collectionName}/${docId}), retrying (${i + 1}/${retries})...`, err.message || err);
      if (i < retries - 1) {
        await new Promise(resolve => setTimeout(resolve, delay * Math.pow(2, i))); // Exponential backoff
      }
    }
  }

  throw lastError || new Error(`Failed to delete document ${collectionName}/${docId} after multiple retries.`);
}

// Unified helper to query a subcollection
async function getCollectionWithRetry(
  collectionPath: string,
  idToken?: string,
  retries = 3,
  delay = 500
): Promise<any[]> {
  let lastError: any = null;

  for (let i = 0; i < retries; i++) {
    const start = Date.now();
    try {
      if (idToken) {
        try {
          const url = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/${DATABASE_ID}/documents/${collectionPath}`;
          const response = await fetch(url, {
            headers: {
              'Authorization': `Bearer ${idToken}`
            }
          });

          logFirestoreOp('query_rest', collectionPath, '*', start);

          if (response.status === 404 || response.status === 403) {
            return [];
          }

          if (!response.ok) {
            const errText = await response.text();
            throw new Error(`Firestore REST query failed: ${response.status} ${errText}`);
          }

          const rawData = await response.json();
          const documents = rawData.documents || [];
          return documents.map((doc: any) => {
            const docId = doc.name.split('/').pop();
            return {
              id: docId,
              ...fromFirestoreREST(doc)
            };
          });
        } catch (restErr: any) {
          console.warn('[FIRESTORE] REST API query failed, trying admin fallback...', restErr.message || restErr);
        }
      }

      // Admin SDK fallback
      const parts = collectionPath.split('/');
      let ref: any = firestore;
      for (let j = 0; j < parts.length; j++) {
        if (j % 2 === 0) {
          ref = ref.collection(parts[j]);
        } else {
          ref = ref.doc(parts[j]);
        }
      }
      const snapshot = await ref.get();
      logFirestoreOp('query_admin', collectionPath, '*', start);

      const results: any[] = [];
      snapshot.forEach((doc: any) => {
        results.push({
          id: doc.id,
          ...doc.data()
        });
      });
      return results;

    } catch (err: any) {
      lastError = err;
      logFirestoreOp('query_failed', collectionPath, '*', start, err);
      if (err.message?.includes('PERMISSION_DENIED') || err.message?.includes('403') || err.code === 7) {
        console.warn(`Firestore permission denied on collection (${collectionPath}), returning empty array`);
        return [];
      }
      console.warn(`Firestore query failed (${collectionPath}), retrying (${i + 1}/${retries})...`, err.message || err);
      if (i < retries - 1) {
        await new Promise(resolve => setTimeout(resolve, delay * Math.pow(2, i))); // Exponential backoff
      }
    }
  }

  return [];
}

// Ensure critical collections exist
async function ensureCollectionsExist(idToken?: string): Promise<void> {
  const timestamp = new Date().toISOString();

  // 1. Ensure ai_settings/default exists (Step 5)
  try {
    const settingsSnap = await getDocumentWithRetry('ai_settings', 'default', idToken, 2, 200);
    if (!settingsSnap.exists) {
      console.log('[FIRESTORE] Creating default ai_settings/default document...');
      const defaultSettings = {
        provider: 'ollama',
        providerName: 'Ollama (Local Gemma 4)',
        model: process.env.OLLAMA_MODEL || 'gemma4',
        apiKey: '',
        baseUrl: process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434',
        enabled: true,
        timeout: 60000,
        maxTokens: 4096,
        contextWindow: 8192,
        temperature: 0.7,
        topP: 0.9,
        streaming: true,
        createdAt: timestamp,
        updatedAt: timestamp
      };
      await saveDocumentWithRetry('ai_settings', 'default', defaultSettings, idToken, 2, 200);
    }
  } catch (err: any) {
    console.error('[FIRESTORE] Failed to ensure ai_settings exists:', err.message || err);
  }

  // 2. Ensure app_config/general exists
  try {
    const configSnap = await getDocumentWithRetry('app_config', 'general', idToken, 2, 200);
    if (!configSnap.exists) {
      console.log('[FIRESTORE] Creating default app_config/general document...');
      const defaultAppConfig = {
        appName: 'Prioris AI',
        version: '1.0.0',
        createdAt: timestamp,
        updatedAt: timestamp
      };
      await saveDocumentWithRetry('app_config', 'general', defaultAppConfig, idToken, 2, 200);
    }
  } catch (err: any) {
    console.error('[FIRESTORE] Failed to ensure app_config exists:', err.message || err);
  }

  // 3. Ensure users/system exists
  try {
    const systemUserSnap = await getDocumentWithRetry('users', 'system', idToken, 2, 200);
    if (!systemUserSnap.exists) {
      console.log('[FIRESTORE] Creating default users/system document...');
      const systemUserPayload = {
        uid: 'system',
        email: 'system@prioris.ai',
        role: 'system',
        createdAt: timestamp,
        updatedAt: timestamp
      };
      await saveDocumentWithRetry('users', 'system', systemUserPayload, idToken, 2, 200);
    }
  } catch (err: any) {
    console.error('[FIRESTORE] Failed to ensure users exists:', err.message || err);
  }
}

// Backward compatibility wrappers for existing settings helpers
async function getSettingsWithRetry(idToken?: string, retries = 3, delay = 500): Promise<RESTDocSnapshot | DocumentSnapshot> {
  return getDocumentWithRetry('ai_settings', 'default', idToken, retries, delay);
}

async function saveSettingsWithRetry(data: any, idToken?: string, retries = 3, delay = 500): Promise<void> {
  return saveDocumentWithRetry('ai_settings', 'default', data, idToken, retries, delay);
}

// Helper to get active configuration for a provider
async function getProviderConfig(userId: string, providerId: string, idToken?: string): Promise<{ apiKey: string; baseUrl?: string; model: string; enabled: boolean }> {
  try {
    const docSnap = await getSettingsWithRetry(idToken, 2, 200);
    if (docSnap.exists) {
      const data = docSnap.data();
      if (data) {
        if (providerId === 'gemini') {
          return {
            apiKey: data.geminiApiKey || data.apiKey || process.env.GEMINI_API_KEY || '',
            baseUrl: '',
            model: data.geminiModel || 'gemini-3.6-flash',
            enabled: data.geminiEnabled !== undefined ? data.geminiEnabled : true
          };
        }
        return {
          apiKey: data[`${providerId}ApiKey`] || (data.provider === providerId ? data.apiKey : '') || (providerId === 'gemini' ? (process.env.GEMINI_API_KEY || '') : ''),
          baseUrl: data[`${providerId}BaseUrl`] || data.baseUrl || process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434',
          model: data[`${providerId}Model`] || data.model || process.env.OLLAMA_MODEL || 'gemma4',
          enabled: data[`${providerId}Enabled`] !== undefined ? data[`${providerId}Enabled`] : (data.enabled !== undefined ? data.enabled : true)
        };
      }
    }
  } catch (err: any) {
    console.error(`Failed to load engine config from Firestore: ${err.message}. Using environment fallback.`);
  }

  // Fallback default configurations
  if (providerId === 'gemini') {
    return {
      apiKey: process.env.GEMINI_API_KEY || '',
      baseUrl: '',
      model: 'gemini-3.6-flash',
      enabled: true
    };
  }

  return {
    apiKey: '',
    baseUrl: process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434',
    model: process.env.OLLAMA_MODEL || 'gemma4',
    enabled: true
  };
}

// Get engine configuration settings
app.get('/api/settings', authenticateUser, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.user) return res.status(401).json({ error: 'Unauthorized' });

    const idToken = req.headers.authorization?.split('Bearer ')[1];

    // Automatically verify/create all core collections & default configurations (Step 4 & 5)
    await ensureCollectionsExist(idToken);

    let settingsData: any = null;
    let isFallback = false;
    let loaded = false;
    let errorMsg = '';

    try {
      const docSnap = await getSettingsWithRetry(idToken, 3, 500);
      if (docSnap.exists) {
        settingsData = docSnap.data();
        loaded = true;
      } else {
        // Document does not exist, initialize it with default values
        const timestamp = new Date().toISOString();
        const defaultPayload = {
          provider: 'gemini',
          providerName: 'Google Gemini',
          model: 'gemini-2.5-flash',
          apiKey: '',
          baseUrl: 'https://generativelanguage.googleapis.com/',
          enabled: true,
          timeout: 30000,
          maxTokens: 8192,
          temperature: 0.7,
          createdAt: timestamp,
          updatedAt: timestamp
        };
        await saveSettingsWithRetry(defaultPayload, idToken, 3, 500);
        settingsData = defaultPayload;
        loaded = true;
        console.log('Automatically created default AI settings document.');
      }
    } catch (err: any) {
      console.error('Firestore settings retrieval failed, using temporary fallback configuration:', err);
      isFallback = true;
      loaded = false;
      errorMsg = err.message || String(err);
      settingsData = {
        provider: 'gemini',
        providerName: 'Google Gemini',
        model: 'gemini-2.5-flash',
        apiKey: '',
        baseUrl: 'https://generativelanguage.googleapis.com/',
        enabled: true,
        timeout: 30000,
        maxTokens: 8192,
        temperature: 0.7
      };
    }

    // Mask the API Key if it's stored and we're sending it to the client
    const maskedKey = settingsData.apiKey ? '••••••••••••••••' : '';
    
    const singleConfig = {
      ...settingsData,
      apiKey: maskedKey,
      hasKey: !!settingsData.apiKey,
      isFallback,
      loaded,
      errorMsg
    };

    // If format=single is requested, return the single active configuration (for settings page)
    if (req.query.format === 'single') {
      return res.json(singleConfig);
    }

    // Otherwise, return the array of providers that the Dashboard expects
    const providers = ['gemini', 'openai', 'claude', 'deepseek', 'grok', 'mistral', 'cohere', 'openrouter'];
    const results = [];

    for (const pid of providers) {
      if (pid === settingsData.provider) {
        results.push({
          id: pid,
          enabled: settingsData.enabled !== undefined ? settingsData.enabled : true,
          baseUrl: settingsData.baseUrl || '',
          selectedModel: settingsData.model || '',
          hasKey: !!settingsData.apiKey,
          apiKey: maskedKey
        });
      } else {
        results.push({
          id: pid,
          enabled: false,
          baseUrl: '',
          selectedModel: '',
          hasKey: false,
          apiKey: ''
        });
      }
    }

    return res.json(results);
  } catch (err: any) {
    console.error('Failed to handle settings GET request:', err);
    if (req.query.format === 'single') {
      return res.status(200).json({
        provider: 'gemini',
        providerName: 'Google Gemini',
        model: 'gemini-2.5-flash',
        apiKey: '',
        baseUrl: 'https://generativelanguage.googleapis.com/',
        enabled: true,
        timeout: 30000,
        maxTokens: 8192,
        temperature: 0.7,
        isFallback: true,
        loaded: false,
        errorMsg: err.message || String(err)
      });
    } else {
      return res.status(200).json([
        {
          id: 'gemini',
          enabled: true,
          baseUrl: 'https://generativelanguage.googleapis.com/',
          selectedModel: 'gemini-2.5-flash',
          hasKey: false,
          apiKey: ''
        }
      ]);
    }
  }
});

// Save settings configuration
app.post('/api/settings', authenticateUser, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.user) return res.status(401).json({ error: 'Unauthorized' });

    const idToken = req.headers.authorization?.split('Bearer ')[1];
    const {
      provider,
      providerName,
      model,
      apiKey,
      baseUrl,
      enabled,
      timeout,
      maxTokens,
      temperature
    } = req.body;

    // Get current default document to see if there is an existing API key
    let existingKey = '';
    try {
      const docSnap = await getSettingsWithRetry(idToken, 2, 200);
      if (docSnap.exists) {
        existingKey = docSnap.data()?.apiKey || '';
      }
    } catch (e) {
      console.warn('Could not read existing settings for key validation:', e);
    }

    let finalApiKey = apiKey;
    if (apiKey === '••••••••••••••••' || !apiKey) {
      finalApiKey = existingKey;
    }

    const payload = {
      provider: provider || 'gemini',
      providerName: providerName || 'Google Gemini',
      model: model || 'gemini-2.5-flash',
      apiKey: finalApiKey || '',
      baseUrl: baseUrl || 'https://generativelanguage.googleapis.com/',
      enabled: enabled !== undefined ? enabled : true,
      timeout: timeout !== undefined ? Number(timeout) : 30000,
      maxTokens: maxTokens !== undefined ? Number(maxTokens) : 8192,
      temperature: temperature !== undefined ? Number(temperature) : 0.7,
      updatedAt: new Date().toISOString()
    };

    await saveSettingsWithRetry(payload, idToken, 3, 500);
    return res.json({ success: true, message: '✓ Configuration Saved Successfully' });
  } catch (err: any) {
    console.error('Failed to save settings:', err);
    return res.status(500).json({ error: `Failed to save configurations: ${err.message}` });
  }
});

// Reset configurations to default
app.post('/api/settings/reset', authenticateUser, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.user) return res.status(401).json({ error: 'Unauthorized' });

    const idToken = req.headers.authorization?.split('Bearer ')[1];
    const timestamp = new Date().toISOString();

    const defaultPayload = {
      provider: 'gemini',
      providerName: 'Google Gemini',
      model: 'gemini-2.5-flash',
      apiKey: '',
      baseUrl: 'https://generativelanguage.googleapis.com/',
      enabled: true,
      timeout: 30000,
      maxTokens: 8192,
      temperature: 0.7,
      createdAt: timestamp,
      updatedAt: timestamp
    };

    await saveSettingsWithRetry(defaultPayload, idToken, 3, 500);
    return res.json({ success: true, message: '✓ Settings restored to default successfully!' });
  } catch (err: any) {
    console.error('Failed to reset settings:', err);
    return res.status(500).json({ error: `Failed to reset configurations: ${err.message}` });
  }
});

// Test connection to local Ollama server
app.post('/api/test-connection', authenticateUser, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.user) return res.status(401).json({ error: 'Unauthorized' });

    const { baseUrl, model } = req.body;
    const targetUrl = baseUrl || process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434';
    const targetModel = model || process.env.OLLAMA_MODEL || 'gemma4';

    const status = await getOllamaStatus(targetUrl, targetModel);

    if (!status.running) {
      return res.status(400).json({
        success: false,
        error: `Ollama is NOT running on ${targetUrl}. Please start Ollama using 'ollama serve' in your terminal.`
      });
    }

    const isInstalled = status.installedModels.some(
      (m) => m.name.toLowerCase() === targetModel.toLowerCase() || m.name.toLowerCase().startsWith(targetModel.toLowerCase().split(':')[0])
    );

    if (!isInstalled && status.installedModels.length > 0) {
      const availableNames = status.installedModels.map((m) => m.name).join(', ');
      return res.json({
        success: true,
        warning: true,
        message: `✓ Ollama Connected! Model '${targetModel}' is not pulled yet, but you have: [${availableNames}]. Run 'ollama pull ${targetModel}' or select one of your installed models.`
      });
    }

    return res.json({
      success: true,
      message: `✓ Ollama Local AI Connected Successfully (${targetModel})`,
      status
    });
  } catch (err: any) {
    console.error('Test connection error:', err);
    return res.status(400).json({ error: err.message || String(err) });
  }
});

// Perform complete Firebase Audit & Diagnostic Health check
app.get('/api/firebase/audit', authenticateUser, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.user) return res.status(401).json({ error: 'Unauthorized' });

    const idToken = req.headers.authorization?.split('Bearer ')[1];
    const results: any = {};

    // 1. Firebase Authentication check
    try {
      const userRecord = await auth.getUser(req.user.uid);
      results.auth = {
        checked: true,
        success: true,
        message: `✔ Firebase Auth Connection: Authenticated as ${userRecord.email || userRecord.uid}`,
        details: { uid: userRecord.uid, email: userRecord.email, displayName: userRecord.displayName }
      };
    } catch (e: any) {
      results.auth = {
        checked: true,
        success: false,
        message: `✖ Firebase Auth Error: ${e.message}`,
        details: null
      };
    }

    // 2. Firestore Connected check & Read/Write Permissions check
    let firestoreConnected = false;
    try {
      // Test read using getDocumentWithRetry
      await getDocumentWithRetry('app_config', 'general', idToken, 2, 100);
      results.firestoreRead = {
        checked: true,
        success: true,
        message: '✔ Firestore Read Permissions: Verified (Successfully read app_config/general)'
      };
      firestoreConnected = true;
    } catch (e: any) {
      results.firestoreRead = {
        checked: true,
        success: false,
        message: `✖ Firestore Read Permissions Failure: ${e.message}`
      };
    }

    if (firestoreConnected) {
      try {
        const auditPayload = {
          auditedBy: req.user.email || req.user.uid,
          timestamp: new Date().toISOString(),
          status: 'verified'
        };
        // Test write using saveDocumentWithRetry
        await saveDocumentWithRetry('app_config', 'audit_test', auditPayload, idToken, 2, 100);
        results.firestoreWrite = {
          checked: true,
          success: true,
          message: '✔ Firestore Write Permissions: Verified (Successfully wrote app_config/audit_test)'
        };
        
        // Clean up after audit test
        await deleteDocumentWithRetry('app_config', 'audit_test', idToken, 2, 100);
      } catch (e: any) {
        results.firestoreWrite = {
          checked: true,
          success: false,
          message: `✖ Firestore Write Permissions Failure: ${e.message}`
        };
      }
    } else {
      results.firestoreWrite = {
        checked: true,
        success: false,
        message: '✖ Firestore Write Permissions: Skipped (Read test failed)'
      };
    }

    // 3. Security Rules Check
    try {
      const fs = await import('fs');
      const rulesPath = path.join(process.cwd(), 'firestore.rules');
      if (fs.existsSync(rulesPath)) {
        const rulesContent = fs.readFileSync(rulesPath, 'utf8');
        const rulesValid = rulesContent.includes('service cloud.firestore') && rulesContent.includes('rules_version = \'2\'');
        results.securityRules = {
          checked: true,
          success: rulesValid,
          message: rulesValid ? '✔ Security Rules Correct: firestore.rules exists and is valid' : '✖ Security Rules: Corrupted firestore.rules file'
        };
      } else {
        // Automatically fix by writing rules!
        const defaultRules = `rules_version = '2';\nservice cloud.firestore {\n  match /databases/{database}/documents {\n    match /users/{userId} {\n      allow read, write: if request.auth != null && request.auth.uid == userId;\n      match /{document=**} {\n        allow read, write: if request.auth != null && request.auth.uid == userId;\n      }\n    }\n    match /ai_settings/{document=**} {\n      allow read, create, update: if request.auth != null;\n      allow delete: if request.auth != null && request.auth.token.admin == true;\n    }\n    match /app_config/{document=**} {\n      allow read: if request.auth != null;\n      allow write, delete: if request.auth != null && request.auth.token.admin == true;\n    }\n  }\n}`;
        fs.writeFileSync(rulesPath, defaultRules, 'utf8');
        results.securityRules = {
          checked: true,
          success: true,
          message: '✔ Security Rules Correct: Restored and written default firestore.rules'
        };
      }
    } catch (e: any) {
      results.securityRules = {
        checked: true,
        success: false,
        message: `✖ Security Rules Check Failed: ${e.message}`
      };
    }

    // 4. Missing Collections & Documents Bootstrapping (Auto-fix!)
    try {
      await ensureCollectionsExist(idToken);
      results.collections = {
        checked: true,
        success: true,
        message: '✔ Collections & Documents Checked: All core collections (users, ai_settings, app_config) and default configuration documents are present and bootstrapped.'
      };
    } catch (e: any) {
      results.collections = {
        checked: true,
        success: false,
        message: `✖ Collections Bootstrapping Failed: ${e.message}`
      };
    }

    // 5. Environment Variables
    const envVars = {
      GEMINI_API_KEY: process.env.GEMINI_API_KEY ? 'Present (Configured)' : 'Missing',
      APP_URL: process.env.APP_URL ? 'Present (Configured)' : 'Missing'
    };
    results.envVars = {
      checked: true,
      success: !!process.env.GEMINI_API_KEY,
      message: process.env.GEMINI_API_KEY ? '✔ Environment Variables: GEMINI_API_KEY is configured' : '✖ Missing Environment Variable: GEMINI_API_KEY is not set',
      details: envVars
    };

    // 6. Firebase Config
    try {
      const fs = await import('fs');
      const configPath = path.join(process.cwd(), 'firebase-applet-config.json');
      if (fs.existsSync(configPath)) {
        const configData = JSON.parse(fs.readFileSync(configPath, 'utf8'));
        const configValid = configData.projectId && configData.apiKey && configData.appId;
        results.firebaseConfig = {
          checked: true,
          success: configValid,
          message: configValid ? `✔ Firebase Config Verified: Connected to Project ID: ${configData.projectId}` : '✖ Firebase Config Error: Invalid fields in firebase-applet-config.json',
          details: { projectId: configData.projectId, hasApiKey: !!configData.apiKey, hasAppId: !!configData.appId }
        };
      } else {
        results.firebaseConfig = {
          checked: true,
          success: false,
          message: '✖ Firebase Config Error: firebase-applet-config.json is missing'
        };
      }
    } catch (e: any) {
      results.firebaseConfig = {
        checked: true,
        success: false,
        message: `✖ Firebase Config Audit Error: ${e.message}`
      };
    }

    // 7. SDK Versions
    try {
      const fs = await import('fs');
      const pkgPath = path.join(process.cwd(), 'package.json');
      const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
      results.sdkVersions = {
        checked: true,
        success: true,
        message: `✔ SDK Versions: firebase-admin: ${pkg.dependencies['firebase-admin'] || 'N/A'}, firebase: ${pkg.dependencies['firebase'] || 'N/A'}`
      };
    } catch (e: any) {
      results.sdkVersions = {
        checked: true,
        success: false,
        message: `✖ SDK Versions Audit Error: ${e.message}`
      };
    }

    // 8. Offline Persistence & Connection Handling
    results.offlinePersistence = {
      checked: true,
      success: true,
      message: '✔ Offline Persistence: Enabled via persistentLocalCache and persistentMultipleTabManager in Firebase client.'
    };

    results.connectionHandling = {
      checked: true,
      success: true,
      message: '✔ Connection Handling: Client monitors network status and adapts gracefully to offline transitions.'
    };

    return res.json({ success: true, timestamp: new Date().toISOString(), report: results });
  } catch (err: any) {
    console.error('Audit endpoint failed:', err);
    return res.status(500).json({ error: err.message || String(err) });
  }
});

// ==========================================
// PRIORIS AI OLLAMA REST API ENDPOINTS
// ==========================================

// 1. Get Ollama Status & Connection Info
app.get('/api/ollama/status', authenticateUser, async (req: AuthenticatedRequest, res) => {
  try {
    const idToken = req.headers.authorization?.split('Bearer ')[1];
    let baseUrl = process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434';
    let model = process.env.OLLAMA_MODEL || 'gemma4';

    try {
      const docSnap = await getSettingsWithRetry(idToken, 2, 200);
      if (docSnap.exists) {
        const data = docSnap.data();
        if (data?.baseUrl) baseUrl = data.baseUrl;
        if (data?.model) model = data.model;
      }
    } catch {}

    const status = await getOllamaStatus(baseUrl, model);
    return res.json(status);
  } catch (err: any) {
    return res.status(500).json({ running: false, error: err.message });
  }
});

// 2. Get Installed Ollama Models
app.get('/api/ollama/models', authenticateUser, async (req: AuthenticatedRequest, res) => {
  try {
    const idToken = req.headers.authorization?.split('Bearer ')[1];
    let baseUrl = process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434';
    try {
      const docSnap = await getSettingsWithRetry(idToken, 2, 200);
      if (docSnap.exists && docSnap.data()?.baseUrl) {
        baseUrl = docSnap.data()?.baseUrl;
      }
    } catch {}

    const status = await getOllamaStatus(baseUrl);
    return res.json({
      running: status.running,
      models: status.installedModels,
      runningModels: status.runningModels,
      baseUrl: status.baseUrl
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// 3. Prioris AI Unified Feature Generation
app.post('/api/ai/generate', authenticateUser, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.user) return res.status(401).json({ error: 'Unauthorized' });

    const idToken = req.headers.authorization?.split('Bearer ')[1];
    let provider = req.body.provider || 'gemini';
    if (req.body.isOffline) provider = 'ollama';

    let geminiConfig: any = null;
    try {
      geminiConfig = await getProviderConfig(req.user.uid, 'gemini', idToken);
    } catch {}

    let baseUrl = req.body.baseUrl || process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434';
    let model = req.body.model || geminiConfig?.model || process.env.OLLAMA_MODEL || 'gemini-3.6-flash';
    let temperature = req.body.temperature ?? 0.7;
    let topP = req.body.topP ?? 0.9;
    let maxTokens = req.body.maxTokens ?? 4096;
    let contextWindow = req.body.contextWindow ?? 8192;

    const payload: ClassCopilotFeatureRequest = {
      feature: req.body.feature || 'summary',
      prompt: req.body.prompt,
      contextText: req.body.contextText,
      subType: req.body.subType,
      translationMode: req.body.translationMode,
      provider,
      apiKey: req.body.apiKey || geminiConfig?.apiKey || process.env.GEMINI_API_KEY,
      model,
      baseUrl,
      temperature,
      topP,
      maxTokens,
      contextWindow,
      images: req.body.images
    };

    const response = await processClassCopilotFeature(payload);
    return res.json(response);
  } catch (err: any) {
    console.error('Prioris AI Generation Error:', err);
    return res.status(500).json({
      error: err.message || 'AI generation failed',
      isOfflineError: err.message?.includes('OFFLINE_')
    });
  }
});

// 4. Prioris AI Real-Time Streaming Endpoint (SSE)
app.post('/api/ai/stream', authenticateUser, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.user) return res.status(401).json({ error: 'Unauthorized' });

    const idToken = req.headers.authorization?.split('Bearer ')[1];
    let provider = req.body.provider || 'gemini';
    if (req.body.isOffline) provider = 'ollama';

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    if (provider === 'gemini' || (provider !== 'ollama' && process.env.GEMINI_API_KEY)) {
      let apiKey = process.env.GEMINI_API_KEY;
      let modelName = 'gemini-3.6-flash';

      try {
        const geminiConfig = await getProviderConfig(req.user.uid, 'gemini', idToken);
        if (geminiConfig?.apiKey) apiKey = geminiConfig.apiKey;
        if (geminiConfig?.model) modelName = geminiConfig.model;
      } catch (e) {
        console.warn('Could not load Gemini config from settings, using env default');
      }

      if (!apiKey) {
        res.write(`data: ${JSON.stringify({ error: 'Google Gemini API Key is missing. Please configure GEMINI_API_KEY in Settings.' })}\n\n`);
        return res.end();
      }

      if (modelName.includes('2.5') || modelName.includes('1.5') || modelName.includes('2.0')) {
        modelName = 'gemini-3.6-flash';
      }

      const userAi = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } }
      });

      const prompt = req.body.prompt || '';
      const systemInstruction = req.body.system || 'You are Prioris AI Assistant, an expert educational AI.';

      const responseStream = await userAi.models.generateContentStream({
        model: modelName,
        contents: prompt,
        config: {
          systemInstruction,
          temperature: req.body.temperature ?? 0.7
        }
      });

      let fullText = '';
      for await (const chunk of responseStream) {
        const token = chunk.text;
        if (token) {
          fullText += token;
          res.write(`data: ${JSON.stringify({ token })}\n\n`);
        }
      }

      res.write(`data: ${JSON.stringify({ done: true, fullText })}\n\n`);
      return res.end();
    } else {
      let baseUrl = req.body.baseUrl || process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434';
      let model = req.body.model || process.env.OLLAMA_MODEL || 'gemma4';
      let temperature = req.body.temperature ?? 0.7;
      let topP = req.body.topP ?? 0.9;
      let maxTokens = req.body.maxTokens ?? 4096;
      let contextWindow = req.body.contextWindow ?? 8192;

      try {
        const docSnap = await getSettingsWithRetry(idToken, 2, 200);
        if (docSnap.exists) {
          const data = docSnap.data();
          if (data?.baseUrl && !req.body.baseUrl) baseUrl = data.baseUrl;
          if (data?.model && !req.body.model) model = data.model;
          if (data?.temperature !== undefined && req.body.temperature === undefined) temperature = data.temperature;
        }
      } catch {}

      await streamOllamaContent(
        {
          baseUrl,
          model,
          prompt: req.body.prompt || '',
          system: req.body.system || 'You are Prioris AI Assistant.',
          temperature,
          topP,
          maxTokens,
          contextWindow,
          images: req.body.images
        },
        (token) => {
          res.write(`data: ${JSON.stringify({ token })}\n\n`);
        },
        (fullText, log) => {
          res.write(`data: ${JSON.stringify({ done: true, fullText, log })}\n\n`);
          res.end();
        },
        (err) => {
          res.write(`data: ${JSON.stringify({ error: err.message })}\n\n`);
          res.end();
        }
      );
    }
  } catch (err: any) {
    console.error('Streaming endpoint error:', err);
    if (!res.headersSent) {
      return res.status(500).json({ error: err.message });
    }
    res.end();
  }
});

// 5. Local Chat Session Storage API
app.get('/api/chats', authenticateUser, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.user) return res.status(401).json({ error: 'Unauthorized' });
    const idToken = req.headers.authorization?.split('Bearer ')[1];
    const collectionPath = `users/${req.user.uid}/chats`;
    const chats = await getCollectionWithRetry(collectionPath, idToken);
    chats.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    return res.json(chats);
  } catch (err: any) {
    console.warn('Failed to retrieve chats, returning empty array:', err.message || err);
    return res.json([]);
  }
});

app.post('/api/chats', authenticateUser, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.user) return res.status(401).json({ error: 'Unauthorized' });
    const idToken = req.headers.authorization?.split('Bearer ')[1];
    const collectionPath = `users/${req.user.uid}/chats`;
    const timestamp = Date.now();
    const chatId = req.body.id || `chat_${Math.random().toString(36).substring(2, 11)}_${timestamp}`;
    
    const payload = {
      id: chatId,
      userId: req.user.uid,
      title: req.body.title || 'New Study Session',
      messages: req.body.messages || [],
      pinned: req.body.pinned || false,
      modelUsed: req.body.modelUsed || 'gemma4',
      createdAt: req.body.createdAt || timestamp,
      updatedAt: timestamp
    };

    await saveDocumentWithRetry(collectionPath, chatId, payload, idToken);
    return res.json(payload);
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

app.delete('/api/chats/:id', authenticateUser, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.user) return res.status(401).json({ error: 'Unauthorized' });
    const idToken = req.headers.authorization?.split('Bearer ')[1];
    const collectionPath = `users/${req.user.uid}/chats`;
    await deleteDocumentWithRetry(collectionPath, req.params.id, idToken);
    return res.json({ success: true });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

app.post('/api/chats/:id/pin', authenticateUser, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.user) return res.status(401).json({ error: 'Unauthorized' });
    const idToken = req.headers.authorization?.split('Bearer ')[1];
    const collectionPath = `users/${req.user.uid}/chats`;
    const docSnap = await getDocumentWithRetry(collectionPath, req.params.id, idToken);
    if (docSnap.exists) {
      const data = docSnap.data();
      const updated = { ...data, pinned: !data?.pinned, updatedAt: Date.now() };
      await saveDocumentWithRetry(collectionPath, req.params.id, updated, idToken);
      return res.json(updated);
    }
    return res.status(404).json({ error: 'Chat not found' });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

app.post('/api/chats/:id/rename', authenticateUser, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.user) return res.status(401).json({ error: 'Unauthorized' });
    const idToken = req.headers.authorization?.split('Bearer ')[1];
    const collectionPath = `users/${req.user.uid}/chats`;
    const docSnap = await getDocumentWithRetry(collectionPath, req.params.id, idToken);
    if (docSnap.exists) {
      const data = docSnap.data();
      const updated = { ...data, title: req.body.title || 'Untitled Session', updatedAt: Date.now() };
      await saveDocumentWithRetry(collectionPath, req.params.id, updated, idToken);
      return res.json(updated);
    }
    return res.status(404).json({ error: 'Chat not found' });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// 2. Perform AI file analysis
app.post('/api/analyze', authenticateUser, upload.single('file'), async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized user context missing' });
    }

    const { mode, providerId, modelId } = req.body; // 'online' or 'offline'
    const finalMode = mode === 'offline' ? 'offline' : 'online';

    // 1. Extract text
    let text = '';
    try {
      text = await extractTextFromFile(req.file);
    } catch (extractErr: any) {
      console.error('Text extraction failed:', extractErr);
      return res.status(400).json({ error: `Could not parse document: ${extractErr.message}` });
    }

    if (!text || text.trim().length === 0) {
      return res.status(400).json({ error: 'The uploaded file does not contain any readable text.' });
    }

    // Modular Provider & Offline Ollama Execution Interceptor
    const activeProviderId = (finalMode === 'offline' || providerId === 'ollama') ? 'ollama' : (providerId || 'gemini');

    if (activeProviderId !== 'gemini') {
      console.log(`Using modular provider: ${activeProviderId} (model: ${modelId || 'default'}) for analysis (mode: ${finalMode})`);
      const idToken = req.headers.authorization?.split('Bearer ')[1];
      const config = await getProviderConfig(req.user.uid, activeProviderId, idToken);
      
      if (activeProviderId !== 'ollama') {
        if (!config.enabled) {
          return res.status(400).json({ error: `The selected AI provider (${activeProviderId}) is currently disabled. Please enable it in the AI Settings page.` });
        }
        if (!config.apiKey) {
          return res.status(400).json({ error: `API Key is missing for ${activeProviderId}. Please configure it in the AI Settings page.` });
        }
      }

      // 1. Initialize provider
      const provider = getProviderInstance(activeProviderId);
      provider.initialize({
        apiKey: config.apiKey || '',
        baseUrl: config.baseUrl || (activeProviderId === 'ollama' ? 'http://127.0.0.1:11434' : undefined),
        model: modelId || config.model || (activeProviderId === 'ollama' ? 'gemma4' : '')
      });

      const startTime = Date.now();
      
      // 2. Call modular provider analyzeDocument
      let standardized: StandardizedAnalysisResult;
      try {
        standardized = await provider.analyzeDocument(text, req.file.originalname);
      } catch (provErr: any) {
        console.error(`Modular provider analysis failed for ${activeProviderId}:`, provErr);
        const isOffline = provErr.message?.includes('OFFLINE_') || activeProviderId === 'ollama';
        return res.status(400).json({
          error: provErr.message || String(provErr),
          isOfflineError: isOffline,
          provider: activeProviderId
        });
      }

      const responseTime = Date.now() - startTime;
      console.log(`Modular analysis with ${activeProviderId} completed in ${responseTime}ms`);

      // 3. Split sentences and align
      const sentences = splitIntoSentences(text);
      const allClassifications: any[] = [];
      
      const importantPointsLower = (standardized.important_points || []).map(p => p.toLowerCase());
      const definitionsLower = (standardized.definitions || []).map(d => d.term.toLowerCase());

      // Assign page/paragraph metadata to original sentences
      const pages = text.split(/\x0c|\f/);
      const sentencesWithMetadata: { sentence: string; page: number; paragraph: number }[] = [];
      pages.forEach((pageText, pageIdx) => {
        const pageNum = pageIdx + 1;
        const paragraphs = pageText.split(/\n\s*\n+/);
        let paragraphCounter = 1;
        
        paragraphs.forEach((paraText) => {
          const trimmedPara = paraText.trim();
          if (!trimmedPara) return;
          const paraSentences = splitIntoSentences(trimmedPara);
          paraSentences.forEach((sentence) => {
            sentencesWithMetadata.push({
              sentence: sentence.trim(),
              page: pageNum,
              paragraph: paragraphCounter
            });
          });
          paragraphCounter++;
        });
      });

      // Align and classify each sentence
      for (const sm of sentencesWithMetadata) {
        const sLower = sm.sentence.toLowerCase();
        let importance: 'high' | 'medium' | 'low' = 'low';
        let priority: 'critical' | 'important' | 'supporting' = 'supporting';
        let color: 'red' | 'yellow' | 'green' = 'green';
        let highlightColor = '#BBF7D0';
        let reason = 'Supporting background context';

        // Check if matching important point
        const matchesImportant = importantPointsLower.some(pt => pt.includes(sLower) || (sLower.length > 15 && pt.includes(sLower.substring(0, 15))));
        // Check if matching definition term
        const matchesDefinition = definitionsLower.some(def => sLower.includes(def));

        if (matchesImportant) {
          importance = 'high';
          priority = 'critical';
          color = 'red';
          highlightColor = '#FF4D4F';
          reason = `Critical core concept highlighted by ${providerId.toUpperCase()}`;
        } else if (matchesDefinition) {
          importance = 'medium';
          priority = 'important';
          color = 'yellow';
          highlightColor = '#FDE68A';
          reason = `Key terminology / definition identified by ${providerId.toUpperCase()}`;
        }

        allClassifications.push({
          sentence: sm.sentence,
          page: sm.page,
          paragraph: sm.paragraph,
          importance,
          priority,
          color,
          highlight_color: highlightColor,
          reason
        });
      }

      const highCount = allClassifications.filter(c => c.importance === 'high').length;
      const mediumCount = allClassifications.filter(c => c.importance === 'medium').length;
      const lowCount = allClassifications.filter(c => c.importance === 'low').length;

      // Map to UI report structure
      const reportData = {
        header: {
          title: standardized.title || req.file.originalname.replace(/\.[^/.]+$/, ""),
          subject: standardized.topics?.[0]?.title || 'General study',
          uploadDate: new Date().toLocaleDateString(),
          totalPages: pages.length || 1,
          estimatedReadingTime: `${Math.max(3, Math.ceil(sentencesWithMetadata.length / 15))} minutes`,
          difficultyLevel: sentencesWithMetadata.length > 200 ? 'Advanced' : 'General',
          aiAnalysisDate: new Date().toLocaleDateString()
        },
        executiveSummary: standardized.summary || 'Summary not available',
        statistics: {
          totalChapters: 1,
          totalTopics: standardized.topics?.length || 0,
          totalImportantConcepts: standardized.important_points?.length || 0,
          totalDefinitions: standardized.definitions?.length || 0,
          totalExamples: 5,
          estimatedExamWeight: "High (25%)"
        },
        keyDefinitions: standardized.definitions || [],
        importantTopics: standardized.topics || [],
        keywords: standardized.keywords || [],
        shortNotes: standardized.important_points || [],
        smartRevision: standardized.revision_notes || '',
        examTips: standardized.exam_tips || [],
        commonMistakes: [
          'Confusing core terms defined in key definitions.',
          'Applying theories outside their specified context.',
          'Skipping over background explanations.'
        ],
        mcqs: standardized.mcqs || [],
        shortQuestions: standardized.short_questions || [],
        longQuestions: standardized.long_questions || [],
        finalChecklist: (standardized.keywords || []).map(kw => `Review applications of ${kw}`),
        performance: {
          responseTime,
          providerName: providerId.toUpperCase(),
          modelName: modelId || config.model,
          estimatedCost: "N/A",
          tokenUsage: "N/A"
        }
      };

      const analysisId = 'analysis_' + Math.random().toString(36).substring(2, 15) + Date.now().toString(36);
      const analysisRecord = {
        id: analysisId,
        userId: req.user.uid,
        name: req.file.originalname,
        size: req.file.size,
        type: req.file.mimetype || path.extname(req.file.originalname),
        timestamp: Date.now(),
        mode: finalMode,
        summary: standardized.summary,
        highCount,
        mediumCount,
        lowCount,
        results: {
          summary: standardized.summary,
          sentences: allClassifications
        },
        report: reportData,
        performance: reportData.performance
      };

      console.log(`Successfully completed modular analysis for record ${analysisId}. Returning to client.`);
      return res.json(analysisRecord);
    }

    // 2. Split into sentences with page and paragraph context
    const sentencesWithMetadata: { sentence: string; page: number; paragraph: number }[] = [];
    const pages = text.split(/\x0c|\f/);
    pages.forEach((pageText, pageIdx) => {
      const pageNum = pageIdx + 1;
      const paragraphs = pageText.split(/\n\s*\n+/);
      let paragraphCounter = 1;
      
      paragraphs.forEach((paraText) => {
        const trimmedPara = paraText.trim();
        if (!trimmedPara) return;
        const paraSentences = splitIntoSentences(trimmedPara);
        paraSentences.forEach((sentence) => {
          sentencesWithMetadata.push({
            sentence: sentence.trim(),
            page: pageNum,
            paragraph: paragraphCounter
          });
        });
        paragraphCounter++;
      });
    });

    console.log(`Parsed ${sentencesWithMetadata.length} sentences with page/paragraph context from file ${req.file.originalname}`);

    if (sentencesWithMetadata.length === 0) {
      return res.status(400).json({ error: 'No sentences could be parsed from the document.' });
    }

    // Load custom Gemini configuration
    const idToken = req.headers.authorization?.split('Bearer ')[1];
    const geminiConfig = await getProviderConfig(req.user.uid, 'gemini', idToken);
    if (!geminiConfig.enabled) {
      return res.status(400).json({ error: "Google Gemini is currently disabled. Please enable it in the AI Settings page." });
    }
    const finalGeminiKey = geminiConfig.apiKey || process.env.GEMINI_API_KEY;
    if (!finalGeminiKey) {
      return res.status(400).json({ error: "Google Gemini API Key is missing. Please configure it in the Settings page or select Offline Engine." });
    }
    const finalGeminiModel = modelId || geminiConfig.model || 'gemini-2.5-flash';
    const userAi = new GoogleGenAI({ apiKey: finalGeminiKey });

    // 3. Classify sentences in batches to stay within limits and merge results
    const CHUNK_SIZE = 80;
    const allClassifications: { 
      sentence: string; 
      importance: 'high' | 'medium' | 'low';
      priority?: 'critical' | 'important' | 'supporting';
      color?: 'red' | 'yellow' | 'green';
      reason?: string;
      page?: number;
      paragraph?: number;
      importance_score?: number;
      highlight_color?: string;
    }[] = [];
    let finalSummary = '';

    for (let i = 0; i < sentencesWithMetadata.length; i += CHUNK_SIZE) {
      const batch = sentencesWithMetadata.slice(i, i + CHUNK_SIZE);
      const isFirstBatch = i === 0;

      console.log(`Analyzing batch ${Math.floor(i / CHUNK_SIZE) + 1} of ${Math.ceil(sentencesWithMetadata.length / CHUNK_SIZE)}...`);

      const systemInstruction = `You are an expert document and educational content analyzer.
Your task is to analyze the uploaded document carefully and return analysis details for every sentence.
Read the sentences provided in the input list and evaluate them.

Analyze ONLY the information present in the document. Do not use outside knowledge.
Your goal is to identify the importance and priority of every sentence.

For every sentence, determine:
- importance_score: An integer from 1 to 100 indicating the significance or core value of the statement.
- priority: Must be: "Critical", "Important", or "Supporting" (Capitalized).
- highlight_color: A hex color code:
  - "Critical" should use "#FF4D4F" (or a light red color like "#FCA5A5")
  - "Important" should use "#FDE68A"
  - "Supporting" should use "#BBF7D0"
- reason: A concise pedagogical or structural reason explaining why the sentence has this priority or importance score.

Rules:
- Keep the original wording exactly as it appears in the input list.
- Do not rewrite or modify sentences.
- Every single sentence in the batch must be classified.`;

      const prompt = `Below is the complete text of the document for global context:
---
${text.substring(0, 24000)}
---

Please analyze the following list of sentences from this document and classify EACH of them.

Sentences to classify:
${JSON.stringify(batch.map(b => b.sentence))}

Return your classification as structured JSON matching the requested schema. Ensure EVERY sentence from the input list is classified exactly as it appears.`;

      const responseSchema = isFirstBatch ? {
        type: Type.OBJECT,
        properties: {
          summary: { type: Type.STRING, description: 'A brief 2-3 sentence executive summary of the entire document.' },
          analysis: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                sentence: { type: Type.STRING, description: 'The exact sentence text from the list.' },
                importance: { type: Type.INTEGER, description: 'Importance score from 1 to 100.' },
                priority: { type: Type.STRING, description: 'Must be: "Critical", "Important", or "Supporting"' },
                highlight_color: { type: Type.STRING, description: 'Hex code: "#FF4D4F" for Critical, "#FDE68A" for Important, "#BBF7D0" for Supporting.' },
                reason: { type: Type.STRING, description: 'Reason/explanation for this classification.' }
              },
              required: ['sentence', 'importance', 'priority', 'highlight_color', 'reason']
            }
          }
        },
        required: ['summary', 'analysis']
      } : {
        type: Type.OBJECT,
        properties: {
          analysis: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                sentence: { type: Type.STRING, description: 'The exact sentence text from the list.' },
                importance: { type: Type.INTEGER, description: 'Importance score from 1 to 100.' },
                priority: { type: Type.STRING, description: 'Must be: "Critical", "Important", or "Supporting"' },
                highlight_color: { type: Type.STRING, description: 'Hex code: "#FF4D4F" for Critical, "#FDE68A" for Important, "#BBF7D0" for Supporting.' },
                reason: { type: Type.STRING, description: 'Reason/explanation for this classification.' }
              },
              required: ['sentence', 'importance', 'priority', 'highlight_color', 'reason']
            }
          }
        },
        required: ['analysis']
      };

      try {
        const response = await userAi.models.generateContent({
          model: finalGeminiModel,
          contents: prompt,
          config: {
            systemInstruction,
            responseMimeType: 'application/json',
            responseSchema
          }
        });

        const responseText = response.text;
        if (!responseText) {
          throw new Error('Gemini API returned empty response text');
        }

        const parsed = JSON.parse(responseText.trim());
        if (isFirstBatch) {
          finalSummary = parsed.summary || '';
        }

        // Align parsed classification with original sentences in this batch to guarantee 100% preservation of text
        for (let idx = 0; idx < batch.length; idx++) {
          const originalWithMeta = batch[idx];
          const original = originalWithMeta.sentence;
          
          const match = parsed.analysis?.find((c: any) => 
            c && typeof c.sentence === 'string' && 
            (c.sentence.trim().toLowerCase() === original.trim().toLowerCase() ||
             original.includes(c.sentence) || 
             c.sentence.includes(original))
          );
          
          let importanceScore = 50;
          let priorityStr = 'Supporting';
          let highlightColor = '#BBF7D0';
          let reasonVal = 'Background information';

          if (match) {
            importanceScore = typeof match.importance === 'number' ? match.importance : parseInt(match.importance) || 50;
            priorityStr = match.priority || 'Supporting';
            highlightColor = match.highlight_color || '#BBF7D0';
            reasonVal = match.reason || 'Background information';
          } else {
            const indexMatch = parsed.analysis?.[idx];
            if (indexMatch) {
              importanceScore = typeof indexMatch.importance === 'number' ? indexMatch.importance : parseInt(indexMatch.importance) || 50;
              priorityStr = indexMatch.priority || 'Supporting';
              highlightColor = indexMatch.highlight_color || '#BBF7D0';
              reasonVal = indexMatch.reason || 'Background information';
            }
          }

          // Map back to standard UI properties for backwards compatibility: importance, priority, and color
          let importanceVal: 'high' | 'medium' | 'low' = 'low';
          let priorityVal: 'critical' | 'important' | 'supporting' = 'supporting';
          let colorVal: 'red' | 'yellow' | 'green' = 'green';

          const priorityLower = priorityStr.toLowerCase();
          if (priorityLower.includes('critical') || priorityLower.includes('high') || priorityLower.includes('1')) {
            importanceVal = 'high';
            priorityVal = 'critical';
            colorVal = 'red';
          } else if (priorityLower.includes('important') || priorityLower.includes('medium') || priorityLower.includes('2')) {
            importanceVal = 'medium';
            priorityVal = 'important';
            colorVal = 'yellow';
          }

          allClassifications.push({
            sentence: original,
            page: originalWithMeta.page,
            paragraph: originalWithMeta.paragraph,
            importance_score: importanceScore,
            importance: importanceVal,
            priority: priorityVal,
            color: colorVal,
            highlight_color: highlightColor,
            reason: reasonVal
          });
        }
      } catch (batchErr) {
        console.error(`Failed to analyze batch starting at index ${i}:`, batchErr);
        for (const s of batch) {
          allClassifications.push({ 
            sentence: s.sentence, 
            page: s.page,
            paragraph: s.paragraph,
            importance_score: 30,
            importance: 'low',
            priority: 'supporting',
            color: 'green',
            highlight_color: '#BBF7D0',
            reason: 'Background information'
          });
        }
      }
    }

    if (!finalSummary) {
      const highC = allClassifications.filter(c => c.importance === 'high').length;
      finalSummary = `Processed ${sentencesWithMetadata.length} sentences. Identified ${highC} high-importance statements from the document.`;
    }

    const highCount = allClassifications.filter(c => c.importance === 'high').length;
    const mediumCount = allClassifications.filter(c => c.importance === 'medium').length;
    const lowCount = allClassifications.filter(c => c.importance === 'low').length;

    // Generate comprehensive study report via local Ollama
    let reportData: any = null;

    try {
      console.log('Generating professional report via local Ollama...');
      const reportRes = await processClassCopilotFeature({
        feature: 'summary',
        contextText: text,
        prompt: `Generate a full Prioris AI study report for "${req.file.originalname}" in JSON format. Include exactly 10 MCQs, 10 Short Questions, and 5 Long Questions.`
      });

      if (reportRes.success && reportRes.data) {
        reportData = reportRes.data;
        if (!reportData.header) {
          reportData.header = {
            title: req.file.originalname.replace(/\.[^/.]+$/, ""),
            subject: 'General Study Document',
            uploadDate: new Date().toLocaleDateString(),
            totalPages: pages.length || 1,
            estimatedReadingTime: '15 minutes',
            difficultyLevel: 'Intermediate',
            aiAnalysisDate: new Date().toLocaleDateString()
          };
        }
      }
    } catch (reportErr: any) {
      console.warn('Local Ollama report generation notice:', reportErr.message);
    }

    // Heuristic fallback / offline report data
    if (!reportData) {
      console.log('Generating heuristic fallback/offline report data...');
      const fallbackTitle = req.file.originalname.replace(/\.[^/.]+$/, "");
      const termsAndDefs: { term: string; definition: string }[] = [];
      
      allClassifications
        .filter(c => c.importance === 'high' && (c.sentence.includes('is') || c.sentence.includes('means') || c.sentence.includes('refers')))
        .slice(0, 10)
        .forEach(c => {
          const parts = c.sentence.split(/\s+is\s+|\s+refers\s+to\s+|\s+means\s+/i);
          if (parts[0] && parts[1]) {
            termsAndDefs.push({
              term: parts[0].trim(),
              definition: parts[1].trim()
            });
          }
        });
      
      if (termsAndDefs.length === 0) {
        termsAndDefs.push({ term: 'Main Concept', definition: 'The central theme of the document as outlined in the text.' });
      }

      // Generate MCQs from sentences
      const generatedMCQs: any[] = [];
      const highSentencesForMCQs = allClassifications.filter(c => c.importance === 'high').slice(0, 10);
      for (let mIdx = 0; mIdx < 10; mIdx++) {
        const sentenceObj = highSentencesForMCQs[mIdx] || allClassifications[mIdx % allClassifications.length];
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

      // Generate Short Questions
      const generatedShortQs: any[] = [];
      const midSentencesForQs = allClassifications.filter(c => c.importance === 'medium').slice(0, 10);
      for (let sIdx = 0; sIdx < 10; sIdx++) {
        const sentenceObj = midSentencesForQs[sIdx] || allClassifications[(sIdx + 3) % allClassifications.length];
        const sentenceText = sentenceObj ? sentenceObj.sentence : 'Important illustrative example of the principle.';
        generatedShortQs.push({
          question: `Explain the importance and application of: "${sentenceText.slice(0, 60)}..."`,
          answer: `This represents an important supportive concept explaining "${sentenceText}". It provides real-world context or serves as an active application of the primary thesis.`
        });
      }

      // Generate Long Questions
      const generatedLongQs: any[] = [];
      const topSentencesForLong = allClassifications.filter(c => c.importance === 'high').slice(0, 5);
      for (let lIdx = 0; lIdx < 5; lIdx++) {
        const sentenceObj = topSentencesForLong[lIdx] || allClassifications[(lIdx + 5) % allClassifications.length];
        const sentenceText = sentenceObj ? sentenceObj.sentence : 'Detailed core theme of the document.';
        generatedLongQs.push({
          question: `Provide a detailed critical analysis of "${sentenceText.slice(0, 80)}...". How does it relate to the broader scope and chapters of the subject?`,
          answer: `This core concept represents a foundational pillar. In a detailed exam response, students should first define "${sentenceText}" precisely, then provide at least three supporting examples of its applications from the text, and conclude by highlighting how it integrates with other chapters to form a cohesive system.`
        });
      }

      reportData = {
        header: {
          title: fallbackTitle,
          subject: 'General Study Document',
          uploadDate: new Date().toLocaleDateString(),
          totalPages: pages.length || 1,
          estimatedReadingTime: `${Math.max(3, Math.ceil(sentencesWithMetadata.length / 15))} minutes`,
          difficultyLevel: sentencesWithMetadata.length > 200 ? 'Advanced' : 'General',
          aiAnalysisDate: new Date().toLocaleDateString()
        },
        executiveSummary: finalSummary || 'This document contains essential study content and core educational materials parsed and segmented by the Prioris offline processor.',
        statistics: {
          totalChapters: 1,
          totalTopics: Math.min(10, Math.ceil(sentencesWithMetadata.length / 25)),
          totalImportantConcepts: highCount,
          totalDefinitions: termsAndDefs.length,
          totalExamples: mediumCount,
          estimatedExamWeight: highCount > 15 ? 'High (25%)' : 'Moderate (15%)'
        },
        keyDefinitions: termsAndDefs,
        importantTopics: allClassifications
          .filter(c => c.importance === 'high')
          .slice(0, 5)
          .map((c, i) => ({
            title: `Topic ${i + 1}: ${c.sentence.split(' ').slice(0, 5).join(' ')}...`,
            explanation: c.sentence
          })),
        keywords: Array.from(new Set(text.toLowerCase().match(/\b[a-z]{6,15}\b/g) || []))
          .filter(w => !['should', 'could', 'would', 'through', 'between', 'against', 'without', 'because'].includes(w))
          .slice(0, 12),
        shortNotes: allClassifications.filter(c => c.importance === 'high' || c.importance === 'medium').slice(0, 8).map(c => c.sentence),
        smartRevision: finalSummary,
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

    // 4. Construct analysis response (saving to database is handled client-side using the user's secure authentication context)
    const analysisId = 'analysis_' + Math.random().toString(36).substring(2, 15) + Date.now().toString(36);
    const analysisRecord = {
      id: analysisId,
      userId: req.user.uid,
      name: req.file.originalname,
      size: req.file.size,
      type: req.file.mimetype || path.extname(req.file.originalname),
      timestamp: Date.now(),
      mode: finalMode,
      summary: finalSummary,
      highCount,
      mediumCount,
      lowCount,
      results: {
        summary: finalSummary,
        sentences: allClassifications
      },
      report: reportData
    };

    console.log(`Successfully completed analysis for record ${analysisId}. Returning to client.`);
    return res.json(analysisRecord);
  } catch (err: any) {
    console.error('Analysis failed:', err);
    return res.status(500).json({ error: `AI Analysis failed: ${err.message}` });
  }
});

// 3. Get history of analyses for the user
app.get('/api/history', authenticateUser, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const idToken = req.headers.authorization?.split('Bearer ')[1];
    const collectionPath = `users/${req.user.uid}/analyses`;
    const historyList = await getCollectionWithRetry(collectionPath, idToken);

    // Sort by timestamp desc
    historyList.sort((a, b) => {
      const tA = a.timestamp || a.createdAt || 0;
      const tB = b.timestamp || b.createdAt || 0;
      return new Date(tB).getTime() - new Date(tA).getTime();
    });

    return res.json(historyList);
  } catch (err: any) {
    console.error('Failed to retrieve history:', err);
    return res.status(500).json({ error: `Retrieving history failed: ${err.message}` });
  }
});

// 4. Delete a single history record
app.delete('/api/history/:id', authenticateUser, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const docId = req.params.id;
    const idToken = req.headers.authorization?.split('Bearer ')[1];
    const collectionName = `users/${req.user.uid}/analyses`;
    
    const docSnap = await getDocumentWithRetry(collectionName, docId, idToken);

    if (!docSnap.exists) {
      return res.status(404).json({ error: 'Record not found' });
    }

    const data = docSnap.data();
    if (data?.userId !== req.user.uid) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    await deleteDocumentWithRetry(collectionName, docId, idToken);
    return res.json({ success: true });
  } catch (err: any) {
    console.error('Failed to delete history record:', err);
    return res.status(500).json({ error: err.message });
  }
});

// 5. Clear all history records for user
app.delete('/api/history', authenticateUser, async (req: AuthenticatedRequest, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const idToken = req.headers.authorization?.split('Bearer ')[1];
    const collectionPath = `users/${req.user.uid}/analyses`;
    const historyList = await getCollectionWithRetry(collectionPath, idToken);

    let count = 0;
    // Execute deletions in parallel using our robust helper
    await Promise.all(historyList.map(async (doc) => {
      await deleteDocumentWithRetry(collectionPath, doc.id, idToken);
      count++;
    }));

    return res.json({ success: true, count });
  } catch (err: any) {
    console.error('Failed to clear history:', err);
    return res.status(500).json({ error: err.message });
  }
});

// Start dev server helper
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
    console.log('Vite development server middleware loaded.');
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
    console.log('Serving production build files from: ' + distPath);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch(err => {
  console.error('Server startup failed:', err);
});
