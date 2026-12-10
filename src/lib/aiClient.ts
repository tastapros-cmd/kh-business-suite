import type { Division, StoreBranch, UnitSpec } from '../types';
import { parseVoiceSaleCommand } from './voiceAssistant';

export type AiProvider = 'gemini' | 'openai';

export interface AiSettings {
  provider: AiProvider;
  apiKey: string;
  model: string;
  baseUrl: string;
}

const AI_STORAGE_KEY = 'khbs:ai-settings:v1';

declare const process: { env: Record<string, string | undefined> };
/** Key injected at build time (Google AI Studio sets GEMINI_API_KEY automatically) */
const ENV_GEMINI_KEY: string = (() => {
  try {
    return String(process.env.GEMINI_API_KEY || process.env.API_KEY || '');
  } catch {
    return '';
  }
})();

export function loadAiSettings(): AiSettings {
  try {
    const raw = localStorage.getItem(AI_STORAGE_KEY);
    if (!raw) return { provider: 'gemini', apiKey: ENV_GEMINI_KEY, model: 'gemini-2.5-flash', baseUrl: '' };
    const j = JSON.parse(raw);
    return {
      provider: j.provider === 'openai' ? 'openai' : 'gemini',
      apiKey: String(j.apiKey || (j.provider === 'openai' ? '' : ENV_GEMINI_KEY)),
      model: String(j.model || (j.provider === 'openai' ? 'gpt-4o-mini' : 'gemini-2.5-flash')),
      baseUrl: String(j.baseUrl || ''),
    };
  } catch {
    return { provider: 'gemini', apiKey: ENV_GEMINI_KEY, model: 'gemini-2.5-flash', baseUrl: '' };
  }
}

export async function saveAiSettingsEverywhere(cfg: AiSettings): Promise<void> {
  try {
    localStorage.setItem(AI_STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    /* ignore */
  }
  try {
    await fetch('/api/ai-config', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(cfg),
    });
  } catch {
    /* ignore if static hosting */
  }
}

export async function fetchServerAiStatus(): Promise<{ hasKey: boolean; maskedKey: string; provider: AiProvider }> {
  try {
    const r = await fetch('/api/ai-config', { cache: 'no-store' });
    if (!r.ok) return { hasKey: false, maskedKey: '', provider: 'gemini' };
    const j = await r.json();
    return {
      hasKey: Boolean(j.hasKey),
      maskedKey: String(j.maskedKey || ''),
      provider: j.provider === 'openai' ? 'openai' : 'gemini',
    };
  } catch {
    return { hasKey: false, maskedKey: '', provider: 'gemini' };
  }
}

export interface AiExtractedRecord {
  division: Division;
  store: number;
  date: string;
  qty: number;
  cashUSD: number;
  khqrUSD: number;
  note?: string;
  confidence: number;
  warningKm?: string;
  warningEn?: string;
}

export interface AiClosingResult {
  source: 'ai-api' | 'local-nlu';
  transcript: string;
  replyKm: string;
  replyEn: string;
  records: AiExtractedRecord[];
  hasAnomaly: boolean;
  readyToAutoSave: boolean;
}

function buildClosingSystemPrompt(ctx: {
  today: string;
  rate: number;
  fallbackDivision: Division;
  fallbackStore: number;
  branches: StoreBranch[];
  unitSpecs: Record<Division, UnitSpec>;
  userText?: string;
}): string {
  const icList = ctx.branches
    .filter((b) => b.division === 'icecream')
    .map((b) => `  - id=${b.id}: "${b.name.km}" / "${b.name.en}" (location="${b.location || ''}")`)
    .join('\n');
  const jcList = ctx.branches
    .filter((b) => b.division === 'juice')
    .map((b) => `  - id=${b.id}: "${b.name.km}" / "${b.name.en}" (location="${b.location || ''}")`)
    .join('\n');

  return `You are an intelligent bilingual Khmer & English AI accounting assistant for a 2-division retail company in Cambodia:
1. division="icecream" -> ការ៉េមឆា (Ice Cream Rolls), standard price = $${ctx.unitSpecs.icecream.sellingPriceUSD.toFixed(2)} per cup (កែវ).
   Active icecream stores:
${icList}

2. division="juice" -> ទឹកទទឹមសុទ្ធ ១០០% (Pomegranate Juice 100%), standard price = $${ctx.unitSpecs.juice.sellingPriceUSD.toFixed(2)} per bottle (ដប).
   Active juice stores:
${jcList}

Context:
- Today's date: ${ctx.today} (if user says ម្សិលមិញ / yesterday, subtract 1 day; if no date mentioned, use "${ctx.today}").
- Exchange rate: $1.00 USD = ${ctx.rate} KHR (៛).
  IMPORTANT Khmer currency math:
  - 1 ម៉ឺន (មឺន) = 10,000 ៛
  - 1 សែន = 100,000 ៛
  - 1 លាន = 1,000,000 ៛
  - 1 ពាន់ = 1,000 ៛
  - Convert any Riel (៛) amounts into USD by dividing by ${ctx.rate} and ADD to any USD amount for that same payment channel!
  - Example: "លុយសុទ្ធ 80$ និង 40 ម៉ឺនរៀល" => cashUSD = 80 + (400000 / ${ctx.rate}).
  - "ស្កេន / ABA / ACLEDA / Wing / QR / KHQR" all count as khqrUSD.
  - "លុយសុទ្ធ / សាច់ប្រាក់ / ក្នុងថត / Cash" all count as cashUSD.
  - If user gives Total money + KHQR only, compute cashUSD = Total - khqrUSD (and vice versa).
  - If user says "តាមតម្លៃស្តង់ដារ / standard price" without exact money, compute total = qty * standardPrice (split 42% cashUSD, 58% khqrUSD unless "សុទ្ធទាំងអស់ / all cash" or "ស្កេនទាំងអស់ / all khqr").
  - Default division if unspecified: "${ctx.fallbackDivision}". Default store id if unspecified: ${ctx.fallbackStore}.
  - User may report ONE store OR MULTIPLE stores in one voice recording / message! Extract every store mentioned into "records".

Sanity & Anomaly Check:
- For each record, compare (cashUSD + khqrUSD) against expected (qty * standardPrice).
- If (cashUSD + khqrUSD) differs from expected by MORE than 18% (e.g. big cash shortage or missing money), populate "warningKm" and "warningEn" clearly explaining the discrepancy so the owner can verify before saving! Otherwise leave warningKm/warningEn empty string "".

${ctx.userText ? `User spoken/typed message:\n"""\n${ctx.userText}\n"""` : 'Listen carefully to the attached voice audio recording, transcribe it accurately in Khmer/English, and extract the store closing record(s).'}

Return STRICT JSON matching this exact schema:
{
  "transcript": "exact transcription of what the user said or typed",
  "replyKm": "short friendly 1-sentence confirmation or helpful note in natural Khmer",
  "replyEn": "short friendly 1-sentence confirmation or helpful note in English",
  "records": [
    {
      "division": "icecream" | "juice",
      "store": 1,
      "date": "${ctx.today}",
      "qty": 120,
      "cashUSD": 110.50,
      "khqrUSD": 189.50,
      "note": "optional note without filler keywords",
      "confidence": 0.96,
      "warningKm": "",
      "warningEn": ""
    }
  ]
}`;
}

async function callDirectBrowserAi(cfg: AiSettings, prompt: string, audioBase64?: string, audioMimeType?: string): Promise<string> {
  if (cfg.provider === 'gemini') {
    const model = cfg.model || 'gemini-2.5-flash';
    const parts: any[] = [{ text: prompt }];
    if (audioBase64 && audioMimeType) {
      parts.push({ inlineData: { mimeType: audioMimeType, data: audioBase64 } });
    }
    const r = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(cfg.apiKey.trim())}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts }],
          generationConfig: { temperature: 0.1, responseMimeType: 'application/json' },
        }),
      },
    );
    const data = await r.json();
    if (!r.ok) throw new Error(data?.error?.message || `Gemini HTTP ${r.status}`);
    return data?.candidates?.[0]?.content?.parts?.map((p: any) => p.text || '').join('') || '{}';
  }

  const model = cfg.model || 'gpt-4o-mini';
  const base = (cfg.baseUrl || 'https://api.openai.com/v1').replace(/\/+$/, '');
  const r = await fetch(`${base}/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${cfg.apiKey.trim()}` },
    body: JSON.stringify({
      model,
      temperature: 0.1,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: 'Output strict JSON only.' },
        { role: 'user', content: prompt },
      ],
    }),
  });
  const data = await r.json();
  if (!r.ok) throw new Error(data?.error?.message || `OpenAI HTTP ${r.status}`);
  return data?.choices?.[0]?.message?.content || '{}';
}

export async function analyzeClosingWithAI(params: {
  text?: string;
  audioBase64?: string;
  audioMimeType?: string;
  today: string;
  rate: number;
  fallbackDivision: Division;
  fallbackStore: number;
  branches: StoreBranch[];
  unitSpecs: Record<Division, UnitSpec>;
}): Promise<AiClosingResult> {
  const localCfg = loadAiSettings();
  const prompt = buildClosingSystemPrompt({
    today: params.today,
    rate: params.rate,
    fallbackDivision: params.fallbackDivision,
    fallbackStore: params.fallbackStore,
    branches: params.branches,
    unitSpecs: params.unitSpecs,
    userText: params.text,
  });

  let rawJsonText = '';
  // 1. When client already has an API key (e.g. Google AI Studio's injected GEMINI_API_KEY or user key),
  //    call Gemini / OpenAI directly from the browser first, falling back to /api/ai-generate proxy if needed.
  if (localCfg.apiKey.trim()) {
    try {
      rawJsonText = await callDirectBrowserAi(localCfg, prompt, params.audioBase64, params.audioMimeType);
    } catch (directErr) {
      try {
        const resp = await fetch('/api/ai-generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            provider: localCfg.provider,
            apiKey: localCfg.apiKey || undefined,
            model: localCfg.model || undefined,
            baseUrl: localCfg.baseUrl || undefined,
            systemAndPrompt: prompt,
            audioBase64: params.audioBase64,
            audioMimeType: params.audioMimeType,
          }),
        });
        if (resp.ok) {
          const j = await resp.json();
          if (j.ok && j.rawText) rawJsonText = j.rawText;
        }
      } catch {
        /* ignore proxy fallback error */
      }
      if (!rawJsonText && !params.text) throw directErr;
    }
  } else {
    // 2. No local key: try shared LAN server proxy (/api/ai-generate) saved on host PC
    try {
      const resp = await fetch('/api/ai-generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider: localCfg.provider,
          model: localCfg.model || undefined,
          baseUrl: localCfg.baseUrl || undefined,
          systemAndPrompt: prompt,
          audioBase64: params.audioBase64,
          audioMimeType: params.audioMimeType,
        }),
      });
      if (resp.ok) {
        const j = await resp.json();
        if (j.ok && j.rawText) {
          rawJsonText = j.rawText;
        } else if (j.code !== 'NO_API_KEY' && j.error) {
          throw new Error(j.error);
        }
      }
    } catch (err) {
      if (!params.text) throw err;
    }
  }

  // Parse AI JSON response if we got one
  if (rawJsonText) {
    const cleaned = rawJsonText.replace(/^```json\s*/i, '').replace(/```\s*$/, '').trim();
    const parsed = JSON.parse(cleaned);
    const rawRecs: any[] = Array.isArray(parsed.records) ? parsed.records : [];
    const records: AiExtractedRecord[] = rawRecs
      .map((r) => {
        const div: Division = r.division === 'juice' ? 'juice' : 'icecream';
        const divBranches = params.branches.filter((b) => b.division === div);
        const stNum = Number(r.store) || params.fallbackStore;
        const validStore = divBranches.some((b) => b.id === stNum) ? stNum : divBranches[0]?.id ?? 1;
        const qty = Math.max(0, Math.round(Number(r.qty) || 0));
        const cashUSD = Math.round(Math.max(0, Number(r.cashUSD) || 0) * 100) / 100;
        const khqrUSD = Math.round(Math.max(0, Number(r.khqrUSD) || 0) * 100) / 100;
        const stdExpected = qty * params.unitSpecs[div].sellingPriceUSD;
        const total = cashUSD + khqrUSD;
        let warningKm = String(r.warningKm || '').trim();
        let warningEn = String(r.warningEn || '').trim();
        if (!warningKm && qty > 0 && total > 0 && Math.abs(total - stdExpected) / Math.max(1, stdExpected) > 0.18) {
          warningKm = `ទឹកប្រាក់សរុប $${total.toFixed(2)} ខុសពីតម្លៃធម្មតា $${stdExpected.toFixed(2)} លើស 18% — សូមពិនិត្យមុនរក្សាទុក`;
          warningEn = `Total $${total.toFixed(2)} differs from expected $${stdExpected.toFixed(2)} by >18% — please verify`;
        }
        return {
          division: div,
          store: validStore,
          date: /^\d{4}-\d{2}-\d{2}$/.test(String(r.date || '')) ? String(r.date) : params.today,
          qty,
          cashUSD,
          khqrUSD,
          note: r.note ? String(r.note).trim() : undefined,
          confidence: Number(r.confidence) || 0.9,
          warningKm: warningKm || undefined,
          warningEn: warningEn || undefined,
        };
      })
      .filter((r) => r.qty > 0 && r.cashUSD + r.khqrUSD > 0);

    const hasAnomaly = records.some((r) => Boolean(r.warningKm || r.warningEn));
    return {
      source: 'ai-api',
      transcript: String(parsed.transcript || params.text || ''),
      replyKm: String(parsed.replyKm || (records.length ? 'AI បានវិភាគទិន្នន័យរួចរាល់!' : 'សូមបញ្ជាក់ចំនួនកែវ/ដប និងទឹកប្រាក់បន្ថែម')),
      replyEn: String(parsed.replyEn || (records.length ? 'AI extracted your store closing!' : 'Please specify cup/bottle count and money collected')),
      records,
      hasAnomaly,
      readyToAutoSave: records.length > 0 && !hasAnomaly,
    };
  }

  // Graceful Smart Offline Fallback when no AI API key is configured yet
  const fallback = parseVoiceSaleCommand({
    transcript: params.text || '',
    fallbackDivision: params.fallbackDivision,
    fallbackStore: params.fallbackStore,
    today: params.today,
    rate: params.rate,
    branches: params.branches,
    unitSpecs: params.unitSpecs,
  });

  const recs: AiExtractedRecord[] =
    fallback.qty && fallback.qty > 0 && fallback.totalRevenueUSD > 0
      ? [
          {
            division: fallback.division,
            store: fallback.store,
            date: fallback.date,
            qty: fallback.qty,
            cashUSD: fallback.cashUSD,
            khqrUSD: fallback.khqrUSD,
            note: fallback.note || undefined,
            confidence: 0.85,
          },
        ]
      : [];

  return {
    source: 'local-nlu',
    transcript: params.text || '',
    replyKm: recs.length
      ? 'បានបំបែកទិន្នន័យរួចរាល់ (ភ្ជាប់ Gemini API Key ដើម្បីឲ្យ AI ស្តាប់សំឡេងផ្ទាល់ និងវិភាគកាន់តែឆ្លាតវៃ!)'
      : 'សូមនិយាយ ឬវាយបញ្ចូល សាខា ចំនួនកែវ/ដប និងលុយ Cash + KHQR',
    replyEn: recs.length
      ? 'Extracted via built-in parser (connect Gemini API Key for full AI audio & multi-store intelligence!)'
      : 'Please speak or type store, cups/bottles sold, and Cash + KHQR amounts',
    records: recs,
    hasAnomaly: false,
    readyToAutoSave: fallback.readyToAutoSave,
  };
}
