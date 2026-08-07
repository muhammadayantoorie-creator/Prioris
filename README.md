<div align="center">

<img src="assets/logo.png" alt="Prioris AI Logo" width="110" height="110" style="border-radius: 22px;" />

<h1>Prioris AI</h1>

<p><strong>Enterprise Document Intelligence Platform</strong></p>

<p>
  <em>Sentence-level semantic analysis · AI-powered study reports · Offline-first architecture</em>
</p>

<br/>

![Prioris AI Banner](assets/banner.png)

<br/>

<!-- Badges -->
<p>
  <img src="https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black" />
  <img src="https://img.shields.io/badge/TypeScript-5.8-3178C6?style=for-the-badge&logo=typescript&logoColor=white" />
  <img src="https://img.shields.io/badge/Vite-6-646CFF?style=for-the-badge&logo=vite&logoColor=white" />
  <img src="https://img.shields.io/badge/Express-4-000000?style=for-the-badge&logo=express&logoColor=white" />
  <img src="https://img.shields.io/badge/Firebase-12-FFCA28?style=for-the-badge&logo=firebase&logoColor=black" />
  <img src="https://img.shields.io/badge/Ollama-Offline-10B981?style=for-the-badge&logo=meta&logoColor=white" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white" />
</p>

<p>
  <img src="https://img.shields.io/badge/Author-Muhammad%20Ayan-6366F1?style=for-the-badge" />
  <img src="https://img.shields.io/badge/License-MIT-22C55E?style=for-the-badge" />
  <img src="https://img.shields.io/badge/Status-Production%20Ready-F59E0B?style=for-the-badge" />
</p>

</div>

---

## 📖 Table of Contents

- [Overview](#-overview)
- [Key Features](#-key-features)
- [Tech Stack](#-tech-stack)
- [Architecture](#-architecture)
- [Getting Started](#-getting-started)
- [Environment Variables](#-environment-variables)
- [Project Structure](#-project-structure)
- [AI Providers](#-ai-providers)
- [Offline Mode (Ollama)](#-offline-mode-ollama)
- [Firestore & Database](#-firestore--database)
- [Deployment](#-deployment)
- [Author](#-author)
- [License](#-license)

---

## 🌟 Overview

**Prioris AI** is a cutting-edge, full-stack enterprise SaaS platform for **document intelligence**. It ingests PDF, DOCX, and TXT files and uses large language models to automatically classify every sentence by its **importance level** — critical definitions, supporting examples, or background context — enabling students, researchers, and professionals to instantly identify what matters most in any document.

With **dual-mode AI processing**, Prioris works seamlessly both online (via cloud AI providers like Gemini, OpenAI, Claude, DeepSeek) and completely offline (via local Ollama + Gemma 4 models) — making it truly **air-gapped and privacy-first** when needed.

> *"Document intelligence, beautifully highlighted."*

---

## ✨ Key Features

### 🧠 Document Intelligence
| Feature | Description |
|---|---|
| **Sentence Importance Scoring** | AI classifies each sentence as 🔴 High / 🟡 Medium / 🔵 Low priority |
| **Multi-Format Support** | Analyzes PDF, DOCX, TXT, CSV, and XLSX files (up to 10 MB) |
| **Full Study Report** | Auto-generates executive summary, key definitions, MCQs, short & long questions, exam tips |
| **Smart Revision Notes** | Concise revision-ready summaries generated per document |
| **Export to PDF** | Download full study report as a formatted PDF via jsPDF |

### 🤖 AI Copilot Suite
| Feature | Description |
|---|---|
| **AI Tutor Chat** | Interactive conversational AI for learning assistance |
| **Teacher Toolkit** | Auto-generate lesson plans, exam papers, rubrics, question banks |
| **Bilingual Translator** | Convert study material to Urdu/English or bilingual format |
| **Weak Topics Analyzer** | Identifies knowledge gaps and suggests focus areas |
| **Practice Generator** | Custom practice question sets from any topic |

### ⚙️ Enterprise Architecture
| Feature | Description |
|---|---|
| **Offline-First (Air-Gapped)** | Complete offline operation via local Ollama server |
| **8 AI Provider Support** | Gemini, OpenAI, Claude, DeepSeek, Grok, Mistral, Cohere, OpenRouter |
| **Firebase Auth** | Secure Google SSO + Email/Password authentication |
| **Firestore Sync** | Auto-sync scan history to cloud with offline localStorage fallback |
| **Rate Limiting** | Built-in in-memory rate limiter (120 req/min per IP) |
| **Multi-Theme UI** | 4 color themes (Indigo, Emerald, Violet, Amber) × Dark/Light mode |
| **Global Keyboard Shortcuts** | ⌘K (Search), ⌘B (Sidebar), ⌘N (New Scan) |

---

## 🛠️ Tech Stack

### Frontend
```
React 19          — UI framework
TypeScript 5.8    — Type-safe development  
Vite 6            — Lightning-fast build tool & dev server
Tailwind CSS 4    — Utility-first styling
Motion (Framer)   — 3D animations & micro-interactions
Lucide React      — Premium icon library
jsPDF             — Client-side PDF generation
```

### Backend
```
Node.js + Express 4   — RESTful API server
TypeScript (tsx)      — Run TS directly in development
Firebase Admin SDK    — Server-side auth verification
Multer                — File upload handling
pdf-parse             — PDF text extraction
mammoth               — DOCX/Word text extraction
xlsx                  — Excel/CSV data parsing
```

### AI & Database
```
Google GenAI (@google/genai)   — Gemini 2.5 Flash/Pro integration
Ollama (local)                  — Gemma 4, Llama, Mistral offline models
Firebase Auth                   — Authentication
Cloud Firestore                 — Cloud database (with offline persistence)
```

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                        PRIORIS AI                           │
├──────────────────────┬──────────────────────────────────────┤
│   REACT FRONTEND     │         EXPRESS BACKEND              │
│                      │                                      │
│  ┌──────────────┐    │   ┌─────────────────────────────┐   │
│  │   App.tsx    │◄───┼───│  /api/analyze               │   │
│  │  (Router)    │    │   │  /api/settings              │   │
│  └──────┬───────┘    │   │  /api/copilot               │   │
│         │            │   │  /api/ollama/status         │   │
│  ┌──────▼───────┐    │   └──────────┬──────────────────┘   │
│  │  Dashboard   │    │              │                       │
│  │  Results     │    │   ┌──────────▼──────────────────┐   │
│  │  History     │    │   │     providers.ts             │   │
│  │  Copilot     │    │   │  GeminiProvider              │   │
│  │  Settings    │    │   │  OpenAIProvider              │   │
│  └──────────────┘    │   │  ClaudeProvider              │   │
│                      │   │  DeepSeekProvider            │   │
│  ┌──────────────┐    │   │  MistralProvider             │   │
│  │  Firebase    │    │   │  OllamaProvider (offline)    │   │
│  │  Auth/Store  │    │   └──────────────────────────────┘   │
│  └──────────────┘    │                                      │
└──────────────────────┴──────────────────────────────────────┘
              │                          │
    ┌─────────▼──────┐        ┌──────────▼──────┐
    │  Cloud Firestore│        │  Ollama (local) │
    │  (online sync) │        │  port 11434     │
    └────────────────┘        └─────────────────┘
```

---

## 🚀 Getting Started

### Prerequisites

- **Node.js** v18 or higher
- **npm** or **bun** package manager
- A **Firebase project** (for authentication & database)
- A **Gemini API key** (from [Google AI Studio](https://aistudio.google.com/))
- *(Optional)* **Ollama** installed locally for offline mode

### 1. Clone the Repository

```bash
git clone https://github.com/muhammadayantoorie-creator/Prioris.git
cd Prioris
```

### 2. Install Dependencies

```bash
npm install
# or
bun install
```

### 3. Configure Environment Variables

```bash
cp .env.example .env
```

Edit `.env` with your credentials (see [Environment Variables](#-environment-variables)).

### 4. Run in Development Mode

```bash
npm run dev
```

This starts the Express backend with Vite middleware on **http://localhost:3000**.

### 5. Build for Production

```bash
npm run build
npm start
```

---

## 🔐 Environment Variables

Create a `.env` file in the project root:

```env
# ─────────────────────────────────────────────────
# REQUIRED: Google Gemini API Key
# Get from: https://aistudio.google.com/app/apikey
# ─────────────────────────────────────────────────
GEMINI_API_KEY=your_gemini_api_key_here

# ─────────────────────────────────────────────────
# OPTIONAL: Additional AI Provider Keys
# Configure these in the Settings UI after launch
# ─────────────────────────────────────────────────
OPENAI_API_KEY=
ANTHROPIC_API_KEY=
DEEPSEEK_API_KEY=
XAI_API_KEY=
MISTRAL_API_KEY=
OPENROUTER_API_KEY=

# ─────────────────────────────────────────────────
# OPTIONAL: App deployment URL
# ─────────────────────────────────────────────────
APP_URL=http://localhost:3000
```

> **Note:** Firebase client configuration is embedded in `src/lib/firebase.ts`. For production, replace with your own Firebase project credentials.

---

## 📁 Project Structure

```
prioris/
├── 📂 src/                         # React Frontend Source
│   ├── 📂 components/              # UI Components
│   │   ├── App.tsx                 # Root app & layout shell
│   │   ├── Dashboard.tsx           # File upload & analysis trigger
│   │   ├── Results.tsx             # Sentence analysis & report viewer
│   │   ├── History.tsx             # Scan history with Firestore sync
│   │   ├── Settings.tsx            # AI provider configuration panel
│   │   ├── ClassCopilotSuite.tsx   # AI Tutor, Translator, Teacher tools
│   │   ├── Sidebar.tsx             # Desktop navigation sidebar
│   │   ├── TopNavigation.tsx       # Sticky top navbar
│   │   ├── GlobalSearchModal.tsx   # ⌘K command palette
│   │   ├── NotificationDrawer.tsx  # System alerts drawer
│   │   ├── HelpModal.tsx           # Keyboard shortcuts & guide
│   │   ├── Login.tsx               # Auth with 3D tilt animation
│   │   ├── OfflineSettings.tsx     # Ollama / local engine settings
│   │   ├── OfflineStatusBanner.tsx # Real-time offline status indicator
│   │   ├── Logo.tsx                # SVG brand logo component
│   │   ├── ThreeDVisualHero.tsx    # 3D animated hero section
│   │   ├── ThreeDCard.tsx          # Interactive 3D card component
│   │   ├── SkeletonLoaders.tsx     # Loading skeleton placeholders
│   │   ├── EmptyState.tsx          # Empty state illustrations
│   │   └── Breadcrumbs.tsx         # Navigation breadcrumbs
│   ├── 📂 lib/                     # Core libraries
│   │   ├── firebase.ts             # Firebase Auth & Firestore setup
│   │   └── theme.tsx               # Global theme context provider
│   ├── 📂 services/                # Client-side services
│   │   └── OllamaService.ts        # Ollama health check & generation
│   ├── types.ts                    # Shared TypeScript interfaces
│   ├── main.tsx                    # React entry point
│   └── index.css                   # Global design system tokens & styles
│
├── 📂 server/                      # Backend modules
│   ├── classCopilotEngine.ts       # AI Copilot feature processor
│   └── ollamaService.ts            # Server-side Ollama proxy client
│
├── 📂 assets/                      # Static assets
│   ├── logo.png                    # Brand logo
│   └── banner.png                  # README banner
│
├── server.ts                       # Express server entry point (2200+ lines)
├── providers.ts                    # AI provider implementations (Gemini, OpenAI, etc.)
├── vite.config.ts                  # Vite bundler configuration
├── tsconfig.json                   # TypeScript compiler config
├── firestore.rules                 # Firebase security rules
├── firebase-blueprint.json         # Firebase project blueprint
├── package.json                    # NPM scripts & dependencies
└── .env.example                    # Environment variable template
```

---

## 🤖 AI Providers

Prioris supports **8 cloud AI providers** configurable via the Settings panel:

| Provider | Models | Notes |
|---|---|---|
| **Google Gemini** | gemini-2.5-flash, gemini-2.5-pro, gemini-1.5-flash | Default & recommended |
| **OpenAI** | gpt-4o-mini, gpt-4o, gpt-4-turbo, gpt-3.5-turbo | Requires OpenAI API key |
| **Anthropic Claude** | claude-3-5-sonnet, claude-3-5-haiku, claude-3-opus | Requires Anthropic API key |
| **DeepSeek** | deepseek-chat, deepseek-reasoner | Cost-effective alternative |
| **xAI Grok** | grok-latest, grok-beta | Experimental Grok models |
| **Mistral AI** | mistral-large-latest, mistral-small-latest | EU-based alternative |
| **Cohere** | command-r-plus, command-r | Specialized for RAG |
| **OpenRouter** | 200+ models via unified API | Most flexible option |

All providers are standardized behind a common `AIProvider` interface — drop in any provider without changing analysis logic.

---

## 🔌 Offline Mode (Ollama)

Prioris runs **100% offline** with Ollama. No data ever leaves your machine.

### Setup Ollama

```bash
# 1. Install Ollama
# Download from: https://ollama.com/download

# 2. Start the Ollama server
ollama serve

# 3. Pull the recommended model
ollama pull gemma:4b
# or for larger context:
ollama pull gemma:27b

# 4. Verify it's running
curl http://localhost:11434/api/version
```

### Supported Offline Models

| Model | Size | Use Case |
|---|---|---|
| `gemma:4b` | ~3 GB | Fast, recommended for most tasks |
| `gemma:27b` | ~17 GB | Higher accuracy, needs 24GB+ RAM |
| `llama3.2` | ~2 GB | Alternative lightweight option |
| `qwen2.5` | ~4 GB | Strong multilingual support |
| `mistral` | ~4 GB | Excellent instruction following |

> Configure the Ollama URL and model from **Settings → Offline Local Engine**.

---

## 🔥 Firestore & Database

### Data Model

```
users/
  {userId}/
    analyses/
      {analysisId}/          ← FileRecord document
        id, name, size, type
        timestamp, mode
        summary, highCount, mediumCount, lowCount
        results { summary, sentences[] }
        report  { header, mcqs, shortQuestions, ... }

ai_settings/
  {userId}                   ← Per-user AI provider config

app_config/
  general                    ← Global app configuration
```

### Security Rules

User data is strictly isolated by Firebase Auth UID — users can only read/write their own documents.

---

## ☁️ Deployment

### Google Cloud Run (Recommended)

```bash
# Build production bundle
npm run build

# Build Docker image (or use Cloud Build)
gcloud builds submit --tag gcr.io/YOUR_PROJECT/prioris

# Deploy to Cloud Run
gcloud run deploy prioris \
  --image gcr.io/YOUR_PROJECT/prioris \
  --platform managed \
  --region us-central1 \
  --set-env-vars GEMINI_API_KEY=your_key
```

### Environment Requirements

- Node.js 18+ runtime
- At least 512 MB RAM (2 GB recommended for large document processing)
- Firebase project with Firestore enabled

---

## 🧪 Available Scripts

```bash
npm run dev      # Start development server (Express + Vite HMR)
npm run build    # Build frontend (Vite) + backend (esbuild)
npm run start    # Start production server
npm run lint     # TypeScript type checking
npm run clean    # Remove build artifacts
```

---

## 📸 Screenshots

| Dashboard | Analysis Results | AI Copilot |
|---|---|---|
| Upload zone with drag-and-drop | Color-coded sentence highlights | Chat with local Gemma 4 |

---

## 🤝 Contributing

Contributions are welcome! Please follow these steps:

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/your-feature-name`
3. Commit your changes: `git commit -m 'feat: add your feature'`
4. Push to the branch: `git push origin feature/your-feature-name`
5. Open a Pull Request

Please follow [Conventional Commits](https://www.conventionalcommits.org/) for commit messages.

---

## 📄 License

This project is licensed under the **MIT License** — see the [LICENSE](LICENSE) file for details.

---

## 👤 Author

<div align="center">

<img src="https://avatars.githubusercontent.com/muhammadayantoorie-creator" alt="Muhammad Ayan" width="80" height="80" style="border-radius:50%;" />

### **Muhammad Ayan**

*Full-Stack AI Developer · Enterprise SaaS Architect*

[![GitHub](https://img.shields.io/badge/GitHub-muhammadayantoorie--creator-181717?style=for-the-badge&logo=github)](https://github.com/muhammadayantoorie-creator)

</div>

---

<div align="center">

**Built with ❤️ by Muhammad Ayan**

*If you find Prioris useful, please consider giving it a ⭐ on GitHub!*

<br/>

<img src="assets/logo.png" alt="Prioris AI" width="48" />

</div>
