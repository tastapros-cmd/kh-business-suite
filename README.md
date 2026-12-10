# ប្រព័ន្ធគ្រប់គ្រងអាជីវកម្ម (Multi-Branch Business, Unit-Cost & Auditing Suite)

Production-ready React + TypeScript + Tailwind CSS + Recharts + Gemini AI application for managing **two separate business lines across 16+ dynamic branches**:
1. **ការ៉េមឆា (Ice Cream Rolls)** — 8 Default Branches (`សាខាទី ១` – `សាខាទី ៨`) + Add/Rename Branches
2. **ទឹកទទឹមសុទ្ធ ១០០% (Pomegranate Fruit Juice 100%)** — 8 Default Branches (`សាខាទី ១` – `សាខាទី ៨`) + Add/Rename Branches

---

## Run in Google AI Studio (`aistudio.google.com/apps`)

This project is pre-configured for **Google AI Studio Build mode**:
- Includes `metadata.json` with `"requestFramePermissions": ["microphone"]` so the **AI Voice & Smart Closing Assistant** works inside AI Studio's preview iframe.
- Automatically reads `process.env.GEMINI_API_KEY` (injected automatically by Google AI Studio — zero API key setup required inside AI Studio).
- Works seamlessly in AI Studio's browser-only preview (`localStorage` persistence + direct Gemini `gemini-2.5-flash` multimodal audio/text API) as well as locally with multi-device Wi-Fi sync.

### Option A — Import via GitHub (Recommended 2-Way Sync in Google AI Studio)
1. Push this folder to a new GitHub repository:
   ```bash
   git init
   git add .
   git commit -m "Initial commit: KH Multi-Branch Business & Auditor Suite"
   git branch -M main
   git remote add origin https://github.com/tastapros-cmd/kh-business-suite.git
   git push -u origin main
   ```
2. Open **Google AI Studio Build Mode**: https://aistudio.google.com/apps
3. Click **`+` (Add / Create)** or **Import from GitHub** and select your `kh-business-suite` repository.
4. AI Studio loads every file, injects `GEMINI_API_KEY`, enables microphone permissions from `metadata.json`, and renders the live app immediately.

### Option B — Upload Source Files / ZIP Archive Directly
1. Open https://aistudio.google.com/apps -> **Start from a template / Blank React (TypeScript) app** (or upload via the **`+` -> Upload files / folder** button in the Code tab).
2. Extract `kh-business-suite-aistudio.zip` and upload/drop the root files (`metadata.json`, `package.json`, `index.html`, `vite.config.ts`, `tailwind.config.js`, `postcss.config.js`, `tsconfig.json`) and the `src/` folder into the AI Studio file tree.

---

## Local Quick Start

```powershell
cd C:\Users\User\.gemini\antigravity\scratch\kh-business-suite
npm install
npm run dev
```

Optional: copy `.env.example` to `.env.local` and set `GEMINI_API_KEY=...` (or paste your Gemini API key directly in the in-app **AI Voice & Smart Closing** card).

## Key Capabilities
- **100% Accurate True Cost per 1 Cup / 1 Bottle (`ថ្លៃដើមពិតប្រាកដ ១កែវ / ១ដប`)**: Full-absorption calendar-month accrual costing combining exact raw ingredients, packaging, wastage/shrinkage, store/booth rent (`ថ្លៃជួលកន្លែង`), electricity (`ថ្លៃភ្លើង`), staff wages (`ប្រាក់ខែបុគ្គលិក`), amortized booth build-out & machinery CapEx (`ថ្លៃដើមធ្វើតូប និងម៉ាស៊ីន`), and custom extra costs in both `$` and `៛`.
- **Separated Record Daily Closing (`កត់បិទបញ្ជីប្រចាំថ្ងៃ`) & Day/Month/Year Sales Browser (`មើលរបាយការណ៍លក់`)**:
  - Dedicated beginner-friendly recording screen with **Gemini `gemini-2.5-flash` Multimodal Voice & Smart Text Assistant** (speak Khmer/English or paste multi-branch Telegram reports).
  - Dedicated sales history browser strictly separated **Day-by-Day (`មើលម្តង ១ថ្ងៃ`)**, **Month-by-Month (`មើលម្តង ១ខែ`)**, or **Year-by-Year (`មើលម្តង ១ឆ្នាំ`)** with quick `< / >` period navigation and clickable day/month pills.
- **CPA-Grade Division Auditors & Executive Strategy Playbook**: Separate auditors for Ice Cream Rolls and Pomegranate Juice 100%, 4-quadrant branch classification, recoverable profit roadmap, and interactive What-If simulator.
- **Real-Time Multi-Device Sync (`សមកាលកម្មទិន្នន័យគ្រប់ឧបករណ៍`)**: Built-in live SSE + REST sync server (`0.0.0.0:5173/api/*`) plus optional Cloud Database URL connector (Firebase Realtime DB / REST JSON).
