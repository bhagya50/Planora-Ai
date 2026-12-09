# PLANORA AI — Project Idea Planner & Roadmap Generator

**Tagline:** *THINK. PLAN. BUILD.*

PLANORA AI is a single-page, cyberpunk-themed AI chatbot built from the Google Stitch design (`code.html`). It uses **Google Gemini (`@google/genai`)** via an **Express.js** backend to generate structured project ideas, recommend technology stacks, and build week-by-week development roadmaps directly inside one chat interface.

---

## Project Structure

```text
planora-ai/
├── code.html                  # Original Google Stitch design reference
├── .gitignore                 # Ignores node_modules and .env files
├── README.md                  # Project documentation & setup guide
├── frontend/
│   ├── index.html             # Single-page chatbot UI (Tailwind CSS + Stitch theme)
│   ├── style.css              # Cyberpunk grid, glassmorphism, animations & scrollbars
│   ├── script.js              # Chat logic, structured card rendering & localStorage
│   └── assets/
│       ├── user-avatar.png    # User profile avatar extracted from Stitch design
│       └── planora-logo.svg   # Local SVG fallback for Planora AI core logo
└── backend/
    ├── server.js              # Express server & /api/chat Gemini integration
    ├── package.json           # Node.js dependencies
    ├── .env.example           # Template for environment variables
    └── .env                   # Your secret GEMINI_API_KEY (never commit!)
```

---

## Features

- **Stitch Cyberpunk Design:** Dark `#080812` surface with cyber-grid background, neon purple (`#A855F7`), electric cyan (`#00F5FF`), and pink (`#FF2BD6`) accents, glassmorphism cards, and `Alata` / `Instrument Sans` / `Spline Sans Mono` typography.
- **Structured AI Cards in Chat:**
  - **Project Idea Blueprints** (Title, Description, Problem Statement, Objectives, Main Features, Tech Stack, Difficulty, Estimated Timeline).
  - **Development Roadmaps** (Overview, Required Tech, Week-by-Week Phase Grid, Frontend/Backend/Database/Deployment notes, Learning Resources).
  - **Tech Stack Recommendations** (Frontend, Backend, Database cards).
- **Multi-turn Conversation Context:** Follow-up questions remember earlier messages in the conversation.
- **LocalStorage Persistence:** Recent Conversations, Saved (bookmarked) Conversations, User Profile, and Assistant Settings are saved in your browser.
- **Keyboard & File Brief Support:** `Enter` to send, `Shift + Enter` for a new line, and `.txt`/`.md`/`.json` project brief attachment.

---

## Setup & Run Locally

### 1. Get a Gemini API Key
1. Visit [Google AI Studio](https://aistudio.google.com/apikey).
2. Create or copy your Gemini API key.

### 2. Configure Environment Variables
Open `backend/.env` (or copy `backend/.env.example` to `backend/.env`) and add your key:

```env
GEMINI_API_KEY=your_actual_gemini_api_key
PORT=5000
GEMINI_MODEL=gemini-3.5-flash-lite
```

### 3. Install Backend Dependencies
In PowerShell or terminal:

```powershell
cd D:\planora-ai\backend
npm.cmd install
```
*(If your PowerShell execution policy allows scripts, `npm install` also works.)*

### 4. Start the Server
```powershell
cd D:\planora-ai\backend
npm.cmd start
```

### 5. Open the App
Open your browser and go to:
**http://localhost:5000**

---

## API Endpoints

- `GET /api/health` — Checks server health and whether `GEMINI_API_KEY` is configured.
- `POST /api/chat` — Accepts `{ message, history, preferences }` and returns structured Gemini AI JSON for rendering chat cards.
