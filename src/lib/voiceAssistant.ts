import type { Division, StoreBranch, UnitSpec } from '../types';
import { addDays } from './format';

const KH_DIGITS = '០១២៣៤៥៦៧៨៩';

function khmerDigitsToAscii(s: string): string {
  return s.replace(/[០-៩]/g, (ch) => String(KH_DIGITS.indexOf(ch)));
}

/** Converts common Khmer spoken number words & Cambodian currency multipliers (ម៉ឺន, សែន, លាន, ពាន់) into numeric values */
export function normalizeSpokenText(raw: string): string {
  let s = khmerDigitsToAscii(raw).toLowerCase();
  // Remove thousand-separator commas between digits: 120,000 -> 120000
  s = s.replace(/(\d),(\d{3})/g, '$1$2').replace(/(\d),(\d{3})/g, '$1$2');

  // Spoken Khmer tens + units when STT outputs Khmer words instead of digits
  const tensMap: [RegExp, number][] = [
    [/កៅសិប/g, 90],
    [/ប៉ែតសិប/g, 80],
    [/ចិតសិប/g, 70],
    [/ហុកសិប/g, 60],
    [/ហាសិប/g, 50],
    [/សែសិប/g, 40],
    [/សាមសិប/g, 30],
    [/ម្ភៃ/g, 20],
  ];
  const unitMap: [RegExp, number][] = [
    [/ដប់ប្រាំបួន/g, 19],
    [/ដប់ប្រាំបី/g, 18],
    [/ដប់ប្រាំពីរ|ដប់ប្រាំពីល/g, 17],
    [/ដប់ប្រាំមួយ/g, 16],
    [/ដប់ប្រាំ/g, 15],
    [/ដប់បួន/g, 14],
    [/ដប់បី/g, 13],
    [/ដប់ពីរ/g, 12],
    [/ដប់មួយ/g, 11],
    [/ដប់/g, 10],
    [/ប្រាំបួន/g, 9],
    [/ប្រាំបី/g, 8],
    [/ប្រាំពីរ|ប្រាំពីល/g, 7],
    [/ប្រាំមួយ/g, 6],
    [/ប្រាំ/g, 5],
    [/បួន/g, 4],
    [/បី/g, 3],
    [/ពីរ/g, 2],
    [/មួយ/g, 1],
  ];

  // Compound tens + units e.g. ម្ភៃប្រាំ -> 25
  for (const [tRe, tVal] of tensMap) {
    for (const [uRe, uVal] of unitMap) {
      if (uVal < 10) {
        const combo = new RegExp(`(${tRe.source})\\s*(${uRe.source})`, 'g');
        s = s.replace(combo, ` ${tVal + uVal} `);
      }
    }
    s = s.replace(tRe, ` ${tVal} `);
  }
  // Only replace standalone Khmer unit words when adjacent to branch/multiplier/unit keywords so we don't mangle words
  for (const [uRe, uVal] of unitMap) {
    const contextual = new RegExp(
      `(សាខាទី|សាខា|តូបទី|តូប|លក់បាន|បាន|ចំនួន)\\s*(${uRe.source})|(${uRe.source})\\s*(រយ|ពាន់|ម៉ឺន|មឺន|សែន|លាន|កែវ|ដប|ដុល្លារ|ដុល្លា|រៀល)`,
      'g',
    );
    s = s.replace(contextual, (_m, p1, _u1, _u2, p2) => (p1 ? `${p1} ${uVal}` : `${uVal} ${p2}`));
  }

  // Handle "<N> ម៉ឺន <M> ពាន់" e.g. "12 ម៉ឺន 5 ពាន់" -> "125000 រៀល"
  s = s.replace(/(\d+(?:\.\d+)?)\s*(?:ម៉ឺន|មឺន)\s*(\d+(?:\.\d+)?)\s*ពាន់/g, (_m, a, b) => `${Math.round(parseFloat(a) * 10000 + parseFloat(b) * 1000)} រៀល`);
  // Handle "<N> ម៉ឺនកន្លះ" -> (N + 0.5) * 10000 រៀល
  s = s.replace(/(\d+(?:\.\d+)?)\s*(?:ម៉ឺន|មឺន)\s*កន្លះ/g, (_m, a) => `${Math.round((parseFloat(a) + 0.5) * 10000)} រៀល`);
  // Handle "<N> ដុល្លារកន្លះ" -> (N + 0.5) ដុល្លារ
  s = s.replace(/(\d+(?:\.\d+)?)\s*(?:ដុល្លារ|ដុល្លា|\$)\s*កន្លះ/g, (_m, a) => `${parseFloat(a) + 0.5} ដុល្លារ`);

  // Multipliers: លាន (1,000,000), សែន (100,000), ម៉ឺន/មឺន (10,000), ពាន់ (1,000)
  s = s.replace(/(\d+(?:\.\d+)?)\s*លាន/g, (_m, n) => `${Math.round(parseFloat(n) * 1000000)} រៀល`);
  s = s.replace(/(\d+(?:\.\d+)?)\s*សែន/g, (_m, n) => `${Math.round(parseFloat(n) * 100000)} រៀល`);
  s = s.replace(/(\d+(?:\.\d+)?)\s*(?:ម៉ឺន|មឺន)/g, (_m, n) => `${Math.round(parseFloat(n) * 10000)} រៀល`);
  s = s.replace(/(\d+(?:\.\d+)?)\s*(?:ពាន់|k\b)/g, (_m, n) => `${Math.round(parseFloat(n) * 1000)} រៀល`);
  s = s.replace(/(\d+)\s*រយ(?!\s*%)/g, (_m, n) => `${parseInt(n, 10) * 100}`);

  return s.replace(/\s+/g, ' ').trim();
}

export interface ParsedVoiceSale {
  rawTranscript: string;
  normalized: string;
  division: Division;
  divisionExplicit: boolean;
  store: number;
  storeExplicit: boolean;
  date: string;
  qty: number | null;
  cashUSD: number;
  cashKHR: number;
  khqrUSD: number;
  khqrKHR: number;
  totalCashInUSD: number;
  totalKhqrInUSD: number;
  totalRevenueUSD: number;
  note: string;
  hasExplicitMoney: boolean;
  hasSaveKeyword: boolean;
  hasCancelKeyword: boolean;
  readyToAutoSave: boolean;
}

interface MoneyHit {
  usd: number;
  khr: number;
}

/** Extracts USD and/or KHR amounts inside a short phrase segment */
function extractMoneyInSegment(seg: string, rate: number): MoneyHit {
  let usd = 0;
  let khr = 0;
  const re = /(\d+(?:\.\d+)?)\s*(ដុល្លារ|ដុល្លា|ដុល្លា៎|\$|usd|dollars?|រៀល|៛|riel|khr)?/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(seg)) !== null) {
    const val = parseFloat(m[1]);
    if (!Number.isFinite(val) || val <= 0) continue;
    const unit = (m[2] || '').toLowerCase();
    const isRiel = /រៀល|៛|riel|khr/.test(unit) || (!unit && val >= 4000);
    if (isRiel) khr += val;
    else usd += val;
  }
  return { usd: Math.round((usd + khr / rate) * 100) / 100, khr };
}

export function parseVoiceSaleCommand(params: {
  transcript: string;
  fallbackDivision: Division;
  fallbackStore: number;
  today: string;
  rate: number;
  branches: StoreBranch[];
  unitSpecs: Record<Division, UnitSpec>;
}): ParsedVoiceSale {
  const { transcript, fallbackDivision, fallbackStore, today, rate, branches, unitSpecs } = params;
  const norm = normalizeSpokenText(transcript);

  const hasSaveKeyword = /រក្សាទុក|កត់ត្រាទុក|បញ្ចូលទិន្នន័យ|\bsave\b|\bconfirm\b|\brecord now\b/i.test(norm);
  const hasCancelKeyword = /បោះបង់|លុបចោល|\bcancel\b|\bstop\b/i.test(norm);

  // 1. Extract Note tail first so numbers inside notes don't confuse money/qty parsing
  let note = '';
  let working = norm;
  const noteMatch = rawNoteSplit(transcript, norm);
  if (noteMatch) {
    note = noteMatch.note;
    working = noteMatch.head;
  }

  // 2. Detect Business Line (ការ៉េមឆា vs ទឹកទទឹមសុទ្ធ ១០០%)
  let division: Division = fallbackDivision;
  let divisionExplicit = false;
  if (/ទទឹម|ទឹកទទឹម|ទឺកទទឹម|pomegranate|\bjuice\b|\bដប\b|\bbottles?\b/i.test(working)) {
    division = 'juice';
    divisionExplicit = true;
  }
  if (/ការ៉េម|ការេម|ice\s*cream|\brolls?\b|\bកែវ\b|\bcups?\b/i.test(working)) {
    // If explicitly said ទទឹម without ការ៉េម, keep juice; otherwise icecream
    if (!/ទទឹម|pomegranate/.test(working)) {
      division = 'icecream';
      divisionExplicit = true;
    }
  }

  // 3. Detect Date (ថ្ងៃនេះ / ម្សិលមិញ / yesterday)
  let date = today;
  if (/ម្សិលម៉្ងៃ|two days ago/i.test(working)) date = addDays(today, -2);
  else if (/ម្សិលមិញ|yesterday/i.test(working)) date = addDays(today, -1);

  // 4. Detect Store / Branch (by custom location/name OR branch number!)
  const divBranches = branches.filter((b) => b.division === division);
  let store = divBranches.some((b) => b.id === fallbackStore) ? fallbackStore : divBranches[0]?.id ?? 1;
  let storeExplicit = false;

  // Match custom branch location or custom name first
  for (const b of divBranches) {
    const loc = (b.location || '').toLowerCase().trim();
    const cleanKm = b.name.km.replace(/សាខាទី\s*[០-៩0-9]+/g, '').replace(/[()]/g, '').trim().toLowerCase();
    const cleanEn = b.name.en.replace(/branch\s*\d+/gi, '').replace(/[()]/g, '').trim().toLowerCase();
    if ((loc && loc.length >= 2 && working.includes(loc)) || (cleanKm && cleanKm.length >= 2 && working.includes(cleanKm)) || (cleanEn && cleanEn.length >= 3 && working.includes(cleanEn))) {
      store = b.id;
      storeExplicit = true;
      break;
    }
  }
  if (!storeExplicit) {
    const brMatch = working.match(/(?:សាខាទី|សាខា|តូបទី|តូប|ហាងទី|ហាង|branch|store)\s*#?\s*(\d{1,2})/i);
    if (brMatch) {
      const n = parseInt(brMatch[1], 10);
      if (divBranches.some((b) => b.id === n)) {
        store = n;
        storeExplicit = true;
      }
      // Remove matched branch number from `working` so "សាខា 2" isn't mistaken for qty/money!
      working = working.replace(brMatch[0], ' ');
    }
  }

  // 5. Extract Cups / Bottles Sold Today (`qty`)
  let qty: number | null = null;
  const qtyPatterns = [
    /(\d+)\s*(?:កែវ|ដប|cups?|bottles?|rolls?|units?)/i,
    /(?:លក់បាន|លក់អស់|លក់សរុប|ចំនួនលក់|ចំនួន|sold)\s*(\d+)/i,
  ];
  for (const re of qtyPatterns) {
    const m = working.match(re);
    if (m) {
      qty = parseInt(m[1], 10);
      working = working.replace(m[0], ' ');
      break;
    }
  }

  // 6. Extract Cash & KHQR amounts
  // Split remaining working text into clauses anchored by Cash keywords vs KHQR keywords vs Total keywords
  const tokenRe = /(សាច់ប្រាក់|លុយសុទ្ធ|ប្រាក់សុទ្ធ|លុយដៃ|ក្នុងថត|\bcash\b|khqr|\bqr\b|ស្កេន|ស្គេន|\bscan\b|\baba\b|អេប៊ីអេ|ធនាគារ|អនឡាញ|\bwing\b|acleda|សរុបបាន|លុយសរុប|ប្រាក់សរុប|\btotal\b)/gi;
  const parts: { kind: 'cash' | 'khqr' | 'total'; seg: string }[] = [];
  const matches = [...working.matchAll(tokenRe)];

  for (let i = 0; i < matches.length; i++) {
    const kw = matches[i][0].toLowerCase();
    const start = (matches[i].index ?? 0) + kw.length;
    const end = i + 1 < matches.length ? matches[i + 1].index ?? working.length : working.length;
    const seg = working.slice(start, end);
    const kind: 'cash' | 'khqr' | 'total' =
      /khqr|\bqr\b|ស្កេន|ស្គេន|scan|aba|អេប៊ីអេ|ធនាគារ|អនឡាញ|wing|acleda/.test(kw)
        ? 'khqr'
        : /សរុបបាន|លុយសរុប|ប្រាក់សរុប|total/.test(kw)
          ? 'total'
          : 'cash';
    parts.push({ kind, seg });
  }

  let cashUSD = 0;
  let cashKHR = 0;
  let khqrUSD = 0;
  let khqrKHR = 0;
  let spokenTotalUSD = 0;

  for (const p of parts) {
    const hit = extractMoneyInSegment(p.seg, rate);
    if (p.kind === 'cash') {
      cashUSD += hit.usd;
      cashKHR += hit.khr;
    } else if (p.kind === 'khqr') {
      khqrUSD += hit.usd;
      khqrKHR += hit.khr;
    } else {
      spokenTotalUSD += hit.usd;
    }
  }

  // Reconcile if user spoke Total + one channel (e.g. "បានសរុប 250$ KHQR 150$")
  if (spokenTotalUSD > 0) {
    if (khqrUSD > 0 && cashUSD === 0 && spokenTotalUSD > khqrUSD) {
      cashUSD = Math.round((spokenTotalUSD - khqrUSD) * 100) / 100;
    } else if (cashUSD > 0 && khqrUSD === 0 && spokenTotalUSD > cashUSD) {
      khqrUSD = Math.round((spokenTotalUSD - cashUSD) * 100) / 100;
    } else if (cashUSD === 0 && khqrUSD === 0) {
      cashUSD = Math.round(spokenTotalUSD * 0.4 * 100) / 100;
      khqrUSD = Math.round((spokenTotalUSD - cashUSD) * 100) / 100;
    }
  }

  // Handle "សុទ្ធទាំងអស់ / all cash" or "ស្កេនទាំងអស់ / all khqr" or "តាមតម្លៃស្តង់ដារ / standard price"
  const stdExpected = (qty ?? 0) * unitSpecs[division].sellingPriceUSD;
  let hasExplicitMoney = cashUSD > 0 || khqrUSD > 0 || spokenTotalUSD > 0;
  if (!hasExplicitMoney && qty && qty > 0) {
    if (/សុទ្ធទាំងអស់|all\s*cash/i.test(norm)) {
      cashUSD = Math.round(stdExpected * 100) / 100;
      hasExplicitMoney = true;
    } else if (/ស្កេនទាំងអស់|khqr\s*ទាំងអស់|all\s*khqr|all\s*qr/i.test(norm)) {
      khqrUSD = Math.round(stdExpected * 100) / 100;
      hasExplicitMoney = true;
    } else if (/តម្លៃស្តង់ដារ|តាមស្តង់ដារ|standard\s*price/i.test(norm)) {
      cashUSD = Math.round(stdExpected * 0.42 * 100) / 100;
      khqrUSD = Math.round((stdExpected - cashUSD) * 100) / 100;
      hasExplicitMoney = true;
    }
  }

  cashUSD = Math.round(cashUSD * 100) / 100;
  khqrUSD = Math.round(khqrUSD * 100) / 100;
  const totalRevenueUSD = Math.round((cashUSD + khqrUSD) * 100) / 100;
  const readyToAutoSave = !!qty && qty > 0 && hasExplicitMoney && totalRevenueUSD > 0 && !hasCancelKeyword;

  return {
    rawTranscript: transcript.trim(),
    normalized: norm,
    division,
    divisionExplicit,
    store,
    storeExplicit,
    date,
    qty,
    cashUSD,
    cashKHR,
    khqrUSD,
    khqrKHR,
    totalCashInUSD: cashUSD,
    totalKhqrInUSD: khqrUSD,
    totalRevenueUSD,
    note,
    hasExplicitMoney,
    hasSaveKeyword,
    hasCancelKeyword,
    readyToAutoSave,
  };
}

function rawNoteSplit(original: string, normalized: string): { head: string; note: string } | null {
  const kwRe = /(?:កំណត់សម្គាល់|ចំណាំ|សម្គាល់|\bnotes?\b|\bremarks?\b)\s*[:៖-]?\s*/i;
  const mNorm = normalized.match(kwRe);
  const mOrig = original.match(kwRe);
  if (!mNorm || mNorm.index === undefined) return null;
  const head = normalized.slice(0, mNorm.index);
  const rawTail =
    mOrig && mOrig.index !== undefined
      ? original.slice(mOrig.index + mOrig[0].length)
      : normalized.slice(mNorm.index + mNorm[0].length);
  const cleanNote = rawTail.replace(/(?:រក្សាទុក|កត់ត្រាទុក|\bsave\b|\bconfirm\b)\s*$/i, '').trim();
  return { head, note: cleanNote };
}
