import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, AudioLines, Check, KeyRound, Loader2, Mic, Send, Square, Volume2, X } from 'lucide-react';
import { useApp } from '../state/AppContext';
import { parseVoiceSaleCommand, type ParsedVoiceSale } from '../lib/voiceAssistant';
import {
  analyzeClosingWithAI,
  fetchServerAiStatus,
  loadAiSettings,
  saveAiSettingsEverywhere,
  type AiClosingResult,
  type AiExtractedRecord,
  type AiProvider,
} from '../lib/aiClient';
import { DIVISION_META } from '../data/catalog';
import { fmtDate, fmtDual, fmtInt } from '../lib/format';
import { cx, Field, Modal, Money } from './ui';
import type { Division } from '../types';

interface Props {
  activeDivision: Division;
  activeStore: number;
  onLiveParsed?: (p: ParsedVoiceSale) => void;
  onAiExtractedSingle?: (r: AiExtractedRecord) => void;
  onAutoRecorded?: (summaryText: string) => void;
}

const SAMPLE_PROMPTS = [
  {
    km: 'ការ៉េមឆា សាខាទី ២ លក់បាន ១២៥ កែវ លុយសុទ្ធ ៩០$ និង ១០ម៉ឺនរៀល ស្កេន ABA ១៩៨$ ចំណាំ លក់ដាច់ពេលល្ងាច',
    en: 'Ice cream store 2 sold 125 cups cash $90 and 100,000 riel KHQR $198 note busy evening',
  },
  {
    km: 'ទឹកទទឹម សាខាទី ១ លក់បាន ៨០ ដប Cash ១០០$ KHQR ១៦០$ និង សាខាទី ៣ លក់បាន ៦៥ ដប Cash ៨៥$ KHQR ១២៦$',
    en: 'Pomegranate store 1 sold 80 bottles cash $100 KHQR $160 and store 3 sold 65 bottles cash $85 KHQR $126',
  },
];

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const s = String(reader.result || '');
      const idx = s.indexOf(',');
      resolve(idx >= 0 ? s.slice(idx + 1) : s);
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

export function VoiceClosingAssistant({ activeDivision, activeStore, onLiveParsed, onAiExtractedSingle, onAutoRecorded }: Props) {
  const { lang, rate, today, branches, branchName, unitSpecs, saveDailySale, notify, L } = useApp();

  const [aiCfg, setAiCfg] = useState(() => loadAiSettings());
  const [serverHasKey, setServerHasKey] = useState(false);
  const [serverMasked, setServerMasked] = useState('');
  const [keyModalOpen, setKeyModalOpen] = useState(false);

  const [providerDraft, setProviderDraft] = useState<AiProvider>(aiCfg.provider);
  const [keyDraft, setKeyDraft] = useState(aiCfg.apiKey);
  const [modelDraft, setModelDraft] = useState(aiCfg.model);
  const [baseDraft, setBaseDraft] = useState(aiCfg.baseUrl);

  const [voiceLang, setVoiceLang] = useState<'km-KH' | 'en-US'>(lang === 'km' ? 'km-KH' : 'en-US');
  const [recording, setRecording] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [autoRecord, setAutoRecord] = useState(true);
  const [inputText, setInputText] = useState('');
  const [aiResult, setAiResult] = useState<AiClosingResult | null>(null);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedBanner, setSavedBanner] = useState<string | null>(null);

  const speechRecRef = useRef<any>(null);
  const mediaRecRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const committedSpeechRef = useRef('');

  const hasAiApi = Boolean(aiCfg.apiKey.trim() || serverHasKey);

  useEffect(() => {
    fetchServerAiStatus().then((st) => {
      setServerHasKey(st.hasKey);
      setServerMasked(st.maskedKey);
    });
  }, []);

  // Instant local NLU preview while user is typing/speaking
  const liveLocal = useMemo(
    () =>
      parseVoiceSaleCommand({
        transcript: inputText,
        fallbackDivision: activeDivision,
        fallbackStore: activeStore,
        today,
        rate,
        branches,
        unitSpecs,
      }),
    [inputText, activeDivision, activeStore, today, rate, branches, unitSpecs],
  );

  useEffect(() => {
    if (inputText.trim() && !aiResult) {
      onLiveParsed?.(liveLocal);
    }
  }, [liveLocal, inputText, aiResult]);

  const speakConfirmation = (kmText: string, enText: string) => {
    try {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(lang === 'km' ? kmText : enText);
      u.lang = lang === 'km' ? 'km-KH' : 'en-US';
      u.rate = 1.04;
      window.speechSynthesis.speak(u);
    } catch {
      /* ignore */
    }
  };

  const commitSaveRecords = (recs: AiExtractedRecord[]) => {
    if (!recs.length) return;
    setCountdown(null);
    const summaries: string[] = [];
    for (const r of recs) {
      saveDailySale({
        division: r.division,
        store: r.store,
        date: r.date,
        qty: r.qty,
        cashUSD: r.cashUSD,
        khqrUSD: r.khqrUSD,
        note: r.note,
        currency: 'USD',
      });
      const bLabel = branchName(r.division, r.store);
      const uWord = L(DIVISION_META[r.division].unitLabel);
      summaries.push(`${bLabel}: ${fmtInt(r.qty)} ${uWord} (${fmtDual(r.cashUSD + r.khqrUSD, rate)})`);
    }
    const joined = summaries.join(' • ');
    const banner =
      lang === 'km'
        ? `បានកត់ត្រាដោយ AI ជោគជ័យ (${recs.length} សាខា)៖ ${joined}`
        : `AI Recorded (${recs.length} store${recs.length > 1 ? 's' : ''}): ${joined}`;
    setSavedBanner(banner);
    notify(banner);
    onAutoRecorded?.(joined);
    speakConfirmation(
      `បានកត់ត្រា ${recs.length} សាខា រួចរាល់`,
      `Recorded ${recs.length} store closing${recs.length > 1 ? 's' : ''}`,
    );

    setAiResult(null);
    committedSpeechRef.current = '';
    setInputText('');
    setTimeout(() => setSavedBanner(null), 6000);
  };

  const runAiAnalysis = async (opts: { text?: string; audioBase64?: string; audioMimeType?: string }) => {
    setAnalyzing(true);
    setErrorMsg(null);
    setSavedBanner(null);
    setCountdown(null);
    try {
      const res = await analyzeClosingWithAI({
        text: opts.text,
        audioBase64: opts.audioBase64,
        audioMimeType: opts.audioMimeType,
        today,
        rate,
        fallbackDivision: activeDivision,
        fallbackStore: activeStore,
        branches,
        unitSpecs,
      });
      setAiResult(res);
      if (res.transcript && !opts.text) {
        setInputText(res.transcript);
      }
      if (res.records.length === 1) {
        onAiExtractedSingle?.(res.records[0]);
      }
      // If Auto-Save is ON and AI detected valid records with zero anomalies, start 2s hands-free auto-save!
      if (autoRecord && res.readyToAutoSave && res.records.length > 0) {
        setCountdown(2);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || String(err));
    } finally {
      setAnalyzing(false);
    }
  };

  useEffect(() => {
    if (countdown === null) return;
    if (countdown <= 0) {
      if (aiResult?.records.length) {
        commitSaveRecords(aiResult.records);
      }
      return;
    }
    const t = window.setTimeout(() => setCountdown((c) => (c !== null ? c - 1 : null)), 950);
    return () => clearTimeout(t);
  }, [countdown, aiResult]);

  const stopVoiceCapture = async (shouldAnalyze = true) => {
    setRecording(false);
    try {
      speechRecRef.current?.stop();
    } catch {
      /* ignore */
    }

    const mr = mediaRecRef.current;
    if (mr && mr.state !== 'inactive') {
      await new Promise<void>((resolve) => {
        mr.onstop = async () => {
          const mime = mr.mimeType || 'audio/webm';
          const blob = new Blob(audioChunksRef.current, { type: mime });
          audioChunksRef.current = [];
          mediaStreamRef.current?.getTracks().forEach((tr) => tr.stop());
          mediaStreamRef.current = null;
          if (shouldAnalyze && blob.size > 800 && hasAiApi && aiCfg.provider === 'gemini') {
            const b64 = await blobToBase64(blob);
            await runAiAnalysis({ text: inputText.trim() || undefined, audioBase64: b64, audioMimeType: mime });
          } else if (shouldAnalyze && inputText.trim()) {
            await runAiAnalysis({ text: inputText.trim() });
          }
          resolve();
        };
        mr.stop();
      });
      return;
    }

    mediaStreamRef.current?.getTracks().forEach((tr) => tr.stop());
    mediaStreamRef.current = null;
    if (shouldAnalyze && inputText.trim()) {
      await runAiAnalysis({ text: inputText.trim() });
    }
  };

  const startVoiceCapture = async () => {
    setErrorMsg(null);
    setSavedBanner(null);
    setAiResult(null);
    committedSpeechRef.current = '';
    setInputText('');

    let startedAny = false;

    // 1. If Gemini API is connected and MediaRecorder works, capture real high-accuracy digital audio for Gemini!
    if (hasAiApi && aiCfg.provider === 'gemini' && navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined') {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaStreamRef.current = stream;
        const mime = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
          ? 'audio/webm;codecs=opus'
          : MediaRecorder.isTypeSupported('audio/mp4')
            ? 'audio/mp4'
            : '';
        const mr = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
        audioChunksRef.current = [];
        mr.ondataavailable = (ev) => {
          if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
        };
        mr.start();
        mediaRecRef.current = mr;
        startedAny = true;
      } catch {
        /* fall through to Web Speech or helpful prompt */
      }
    }

    // 2. Also start live browser SpeechRecognition for real-time text preview as user talks
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SR) {
      try {
        const rec = new SR();
        rec.lang = voiceLang;
        rec.continuous = true;
        rec.interimResults = true;
        rec.onresult = (event: any) => {
          let interim = '';
          let finalChunk = '';
          for (let i = event.resultIndex; i < event.results.length; i++) {
            const piece = event.results[i][0].transcript;
            if (event.results[i].isFinal) finalChunk += ' ' + piece;
            else interim += ' ' + piece;
          }
          if (finalChunk) committedSpeechRef.current = (committedSpeechRef.current + ' ' + finalChunk).trim();
          setInputText((committedSpeechRef.current + ' ' + interim).trim());
        };
        rec.start();
        speechRecRef.current = rec;
        startedAny = true;
      } catch {
        /* ignore if MediaRecorder already running */
      }
    }

    if (startedAny) {
      setRecording(true);
    } else {
      setErrorMsg(
        lang === 'km'
          ? 'មិនអាចបើកមីក្រូហ្វូនផ្ទាល់បានទេ — សូមវាយ ឬចុចរូបមីក្រូហ្វូនលើក្តារចុចទូរស័ព្ទក្នុងប្រអប់ខាងក្រោម រួចចុច "ឲ្យ AI កត់ត្រា"!'
          : 'Direct microphone unavailable — type or use your phone keyboard mic in the box below, then tap "AI Analyze & Record"!',
      );
    }
  };

  useEffect(() => () => {
    mediaStreamRef.current?.getTracks().forEach((tr) => tr.stop());
    try {
      speechRecRef.current?.stop();
    } catch {
      /* ignore */
    }
  }, []);

  const saveApiKeyModal = async () => {
    const next = {
      provider: providerDraft,
      apiKey: keyDraft.trim(),
      model: modelDraft.trim() || (providerDraft === 'gemini' ? 'gemini-2.5-flash' : 'gpt-4o-mini'),
      baseUrl: baseDraft.trim(),
    };
    await saveAiSettingsEverywhere(next);
    setAiCfg(next);
    const st = await fetchServerAiStatus();
    setServerHasKey(st.hasKey);
    setServerMasked(st.maskedKey);
    setKeyModalOpen(false);
    notify(lang === 'km' ? 'បានភ្ជាប់ AI API រួចរាល់! ឥឡូវ AI អាចវិភាគសំឡេង និងសារឆ្លាតវៃហើយ ✓' : 'AI API Key connected across your server & device! ✓');
  };

  return (
    <div className="mb-4">
      <div className="overflow-hidden rounded-[18px] border border-[#EED8C8] bg-white shadow-soft">
        {/* Warm MIS Amber Header Band */}
        <div className="flex flex-wrap items-center justify-between gap-2 bg-[#F5A345] px-4 py-2.5 text-white">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-[#F4794B]">
              <AudioLines size={16} />
            </span>
            <div>
              <div className="text-xs font-bold sm:text-sm">
                {lang === 'km' ? 'និយាយសំឡេង ឬ Paste សារបុគ្គលិក (AI Auto-Record)' : 'AI Voice & Smart Text Closing'}
              </div>
              <div className="text-[10.5px] text-white/90">
                {lang === 'km'
                  ? 'គណនាលុយ $ និង ៛ ពិនិត្យកំហុស និងកត់ត្រាស្វ័យប្រវត្តិ'
                  : 'Calculates $ & ៛, checks math & records automatically'}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setProviderDraft(aiCfg.provider);
              setKeyDraft(aiCfg.apiKey);
              setModelDraft(aiCfg.model);
              setBaseDraft(aiCfg.baseUrl);
              setKeyModalOpen(true);
            }}
            className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[10.5px] font-bold text-[#D96538] shadow-sm"
          >
            <KeyRound size={11} />
            <span>
              {hasAiApi
                ? `${aiCfg.provider === 'gemini' ? 'Gemini' : 'OpenAI'} ✓`
                : lang === 'km'
                  ? 'ដាក់ API Key'
                  : 'API Key'}
            </span>
          </button>
        </div>

        <div className="p-3.5 sm:p-4">
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {([
                ['km-KH', 'ខ្មែរ'],
                ['en-US', 'EN'],
              ] as const).map(([code, lbl]) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setVoiceLang(code)}
                  className={cx(
                    'rounded-full px-3 py-1 text-xs font-semibold transition',
                    voiceLang === code ? 'pill-active' : 'pill-idle',
                  )}
                >
                  {lbl}
                </button>
              ))}
            </div>

            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[#CFD5DC] bg-white px-3 py-1 text-xs font-semibold text-charcoal">
              <input type="checkbox" checked={autoRecord} onChange={(e) => setAutoRecord(e.target.checked)} className="accent-[#F4794B]" />
              <span>{lang === 'km' ? 'កត់ស្វ័យប្រវត្តិ' : 'Auto-Save'}</span>
            </label>
          </div>

          {/* Voice + Textarea + Coral Search/Analyze Button */}
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-stretch">
            <button
              type="button"
              disabled={analyzing}
              onClick={() => (recording ? stopVoiceCapture(true) : startVoiceCapture())}
              className={cx(
                'flex min-h-[46px] shrink-0 items-center justify-center gap-2 rounded-[11px] px-4 py-2.5 text-xs font-bold text-white transition active:scale-[0.98] sm:w-40 sm:text-sm',
                recording ? 'bg-[#C43232]' : 'btn-dark',
              )}
            >
              {recording ? (
                <>
                  <Square size={14} fill="currentColor" />
                  <span>{lang === 'km' ? 'ឈប់ & កត់ត្រា' : 'Stop & Save'}</span>
                </>
              ) : (
                <>
                  <Mic size={16} />
                  <span>{lang === 'km' ? 'ចុចនិយាយ' : 'Speak'}</span>
                </>
              )}
            </button>

            <div className="relative flex-1">
              <textarea
                rows={2}
                value={inputText}
                onChange={(e) => {
                  setInputText(e.target.value);
                  if (aiResult) setAiResult(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && inputText.trim()) {
                    e.preventDefault();
                    runAiAnalysis({ text: inputText.trim() });
                  }
                }}
                placeholder={
                  lang === 'km'
                    ? 'និយាយ ឬ Paste សារ Telegram ទីនេះ (ឧ. សាខាទី២ លក់បាន ១២៥កែវ លុយសុទ្ធ ១១៥$ KHQR ១៩៥$)...'
                    : 'Speak or paste Telegram store report here...'
                }
                className="input h-full pr-8 text-base sm:text-xs"
              />
              {inputText && (
                <button
                  type="button"
                  onClick={() => {
                    setInputText('');
                    setAiResult(null);
                    setCountdown(null);
                  }}
                  className="absolute right-2 top-2 rounded-full bg-[#F5F2EE] p-1 text-charcoal-500 hover:text-charcoal"
                >
                  <X size={13} />
                </button>
              )}
            </div>

            <button
              type="button"
              disabled={analyzing || !inputText.trim() || recording}
              onClick={() => runAiAnalysis({ text: inputText.trim() })}
              className="btn-dark shrink-0 !px-4 !py-2.5 text-xs"
            >
              {analyzing ? <Loader2 size={15} className="animate-spin" /> : <Send size={14} />}
              <span>{analyzing ? (lang === 'km' ? 'កំពុងវិភាគ...' : 'Analyzing...') : lang === 'km' ? 'កត់ត្រា' : 'Record'}</span>
            </button>
          </div>

          {/* 1-Tap Sample Prompts */}
          {!inputText && !savedBanner && !analyzing && (
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="font-semibold text-charcoal-500">{lang === 'km' ? 'គំរូ៖' : 'Sample:'}</span>
              {SAMPLE_PROMPTS.map((sp, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => {
                    const txt = lang === 'km' ? sp.km : sp.en;
                    setInputText(txt);
                    runAiAnalysis({ text: txt });
                  }}
                  className="pill-idle inline-flex max-w-full items-center gap-1 rounded-full px-2.5 py-1 font-medium"
                >
                  <Volume2 size={11} className="shrink-0 text-[#F4794B]" />
                  <span className="max-w-[220px] truncate">{lang === 'km' ? sp.km : sp.en}</span>
                </button>
              ))}
            </div>
          )}

          {errorMsg && (
            <div className="mt-3 flex items-start gap-2 rounded-[12px] border border-[#C43232]/20 bg-[#FDECEC] px-3 py-2 text-xs text-[#C43232]">
              <AlertCircle size={15} className="mt-0.5 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {savedBanner && (
            <div className="mt-3 flex items-center gap-2 rounded-[12px] border border-[#2E8B63]/20 bg-[#E7F6EE] px-3.5 py-2.5 text-xs font-bold text-[#1A6E4A]">
              <Check size={16} className="shrink-0" />
              <span>{savedBanner}</span>
            </div>
          )}

          {aiResult && (
            <div className="mt-3 space-y-2 rounded-[14px] border border-[#EAE5DF] bg-[#FAF8F5] p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="rounded-full bg-[#FFF1E6] px-2.5 py-0.5 text-[10.5px] font-bold text-[#D96538]">
                    {aiResult.source === 'ai-api' ? 'GEMINI' : 'PARSER'}
                  </span>
                  <span className="font-semibold text-charcoal">{lang === 'km' ? aiResult.replyKm : aiResult.replyEn}</span>
                </div>

                {countdown !== null ? (
                  <div className="flex items-center gap-1.5">
                    <span className="badge-up">
                      {lang === 'km' ? `រក្សាទុកក្នុង ${countdown} វិនាទី` : `Saving in ${countdown}s`}
                    </span>
                    <button
                      type="button"
                      onClick={() => setCountdown(null)}
                      className="pill-idle rounded-full px-2.5 py-0.5 text-[11px] font-semibold"
                    >
                      {lang === 'km' ? 'ផ្អាក' : 'Pause'}
                    </button>
                  </div>
                ) : (
                  aiResult.records.length > 0 && (
                    <button type="button" onClick={() => commitSaveRecords(aiResult.records)} className="btn-dark !min-h-[32px] !rounded-full !px-3.5 !py-1 text-xs">
                      <Check size={13} />{' '}
                      {lang === 'km'
                        ? `រក្សាទុក (${aiResult.records.length})`
                        : `Save (${aiResult.records.length})`}
                    </button>
                  )
                )}
              </div>

              {aiResult.records.map((r, idx) => {
                const uWord = L(DIVISION_META[r.division].unitLabel);
                const warn = lang === 'km' ? r.warningKm : r.warningEn;
                return (
                  <div key={idx} className={cx('rounded-[12px] border p-3 text-xs', warn ? 'border-[#EA734A]/40 bg-[#FFF1EA]' : 'border-[#EAE5DF] bg-white')}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="font-bold text-charcoal">
                        {L(DIVISION_META[r.division].short)} • {branchName(r.division, r.store)} ({fmtDate(r.date, lang)})
                      </div>
                      <div className="num font-bold text-[#E06335]">
                        {fmtInt(r.qty)} {uWord}
                      </div>
                    </div>
                    <div className="mt-2 grid grid-cols-3 gap-2">
                      <div>
                        <div className="text-[10.5px] text-charcoal-500">Cash</div>
                        <Money usd={r.cashUSD} size="xs" />
                      </div>
                      <div>
                        <div className="text-[10.5px] text-charcoal-500">KHQR</div>
                        <Money usd={r.khqrUSD} size="xs" />
                      </div>
                      <div>
                        <div className="text-[10.5px] text-charcoal-500">{lang === 'km' ? 'សរុប' : 'Total'}</div>
                        <Money usd={r.cashUSD + r.khqrUSD} size="xs" tone="auto" />
                      </div>
                    </div>
                    {r.note && <div className="mt-1.5 text-[11px] text-charcoal-500">{r.note}</div>}
                    {warn && (
                      <div className="mt-2 flex items-center gap-1.5 rounded-[10px] border border-[#C43232]/20 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#C43232]">
                        <AlertCircle size={13} className="shrink-0" />
                        <span>{warn}</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Simple Modal to Paste Gemini / OpenAI API Key */}
      <Modal
        open={keyModalOpen}
        onClose={() => setKeyModalOpen(false)}
        title={lang === 'km' ? 'ភ្ជាប់ AI API Key (សម្រាប់ភាពឆ្លាតវៃពេញលេញ)' : 'Connect AI API Key'}
      >
        <div className="space-y-3.5">
          <div className="rounded-2xl bg-cloud p-3.5 text-xs text-charcoal-500">
            {lang === 'km' ? (
              <>
                ណែនាំឲ្យប្រើ <b>Google Gemini API (gemini-2.5-flash)</b> ព្រោះវាអាចស្តាប់សំឡេងភាសាខ្មែរផ្ទាល់ បំបែកបានច្រើនសាខាក្នុងពេលតែមួយ និងអាចបង្កើត Key ឥតគិតថ្លៃពី{' '}
                <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer" className="font-bold text-charcoal underline">
                  Google AI Studio
                </a>
                ។ នៅពេលរក្សាទុក ឧបករណ៍ទាំងអស់ក្នុងហាងនឹងប្រើ AI នេះបានរួមគ្នា!
              </>
            ) : (
              <>
                We recommend <b>Google Gemini API (gemini-2.5-flash)</b> for native Khmer voice audio understanding & multi-store extraction (get a free key at{' '}
                <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer" className="font-bold text-charcoal underline">
                  Google AI Studio
                </a>
                ). Once saved, all phones connected to your server share AI intelligence automatically!
              </>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2 rounded-full bg-cloud p-1">
            {([
              ['gemini', 'Google Gemini (ណែនាំ)'],
              ['openai', 'OpenAI / Compatible'],
            ] as const).map(([p, label]) => (
              <button
                key={p}
                type="button"
                onClick={() => {
                  setProviderDraft(p);
                  setModelDraft(p === 'gemini' ? 'gemini-2.5-flash' : 'gpt-4o-mini');
                }}
                className={cx(
                  'rounded-full py-2 text-xs font-semibold transition',
                  providerDraft === p ? 'bg-charcoal text-white' : 'text-charcoal-500',
                )}
              >
                {label}
              </button>
            ))}
          </div>

          <Field label={`API Key ${serverHasKey && !keyDraft ? `(Server Key Active: ${serverMasked})` : ''}`}>
            <input
              type="password"
              className="input text-xs font-mono"
              value={keyDraft}
              onChange={(e) => setKeyDraft(e.target.value)}
              placeholder={providerDraft === 'gemini' ? 'AIzaSy...' : 'sk-...'}
            />
          </Field>

          <Field label="Model">
            <input
              className="input text-xs font-mono"
              value={modelDraft}
              onChange={(e) => setModelDraft(e.target.value)}
              placeholder={providerDraft === 'gemini' ? 'gemini-2.5-flash' : 'gpt-4o-mini'}
            />
          </Field>

          {providerDraft === 'openai' && (
            <Field label={lang === 'km' ? 'Base URL (ទុកទទេសម្រាប់ OpenAI ផ្លូវការ ឬដាក់ OpenRouter/Groq)' : 'Custom Base URL (optional)'}>
              <input
                className="input text-xs font-mono"
                value={baseDraft}
                onChange={(e) => setBaseDraft(e.target.value)}
                placeholder="https://api.openai.com/v1"
              />
            </Field>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button className="btn-soft" onClick={() => setKeyModalOpen(false)}>
              {lang === 'km' ? 'បិទ' : 'Cancel'}
            </button>
            <button className="btn-dark" onClick={saveApiKeyModal}>
              {lang === 'km' ? 'រក្សាទុក & ភ្ជាប់ AI ✓' : 'Save & Connect AI ✓'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
