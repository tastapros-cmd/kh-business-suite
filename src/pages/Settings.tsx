import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Download, ExternalLink, KeyRound, RefreshCw, RotateCcw, Upload } from 'lucide-react';
import { useApp } from '../state/AppContext';
import { PageHeader } from '../components/Layout';
import { Card, cx, Field, Money } from '../components/ui';
import { fetchServerAiStatus, loadAiSettings, saveAiSettingsEverywhere, type AiProvider } from '../lib/aiClient';
import { fmtInt } from '../lib/format';

export default function Settings() {
  const {
    t,
    lang,
    setLang,
    rate,
    setRate,
    resetAll,
    userCount,
    branches,
    sales,
    expenses,
    spoilage,
    syncConfig,
    setSyncConfig,
    syncStatus,
    syncNow,
    exportSnapshot,
    importSnapshot,
    notify,
  } = useApp();

  const [rateText, setRateText] = useState(String(rate));
  const [roomText, setRoomText] = useState(syncConfig.room);
  const [cloudText, setCloudText] = useState(syncConfig.cloudUrl);
  const [secretText, setSecretText] = useState(syncConfig.cloudSecret ?? '');
  const [copied, setCopied] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // AI API Settings state
  const initialAi = loadAiSettings();
  const [aiProvider, setAiProvider] = useState<AiProvider>(initialAi.provider);
  const [aiKey, setAiKey] = useState(initialAi.apiKey);
  const [aiModel, setAiModel] = useState(initialAi.model);
  const [aiBaseUrl, setAiBaseUrl] = useState(initialAi.baseUrl);
  const [serverAi, setServerAi] = useState<{ hasKey: boolean; maskedKey: string }>({ hasKey: false, maskedKey: '' });

  useEffect(() => {
    fetchServerAiStatus().then((st) => setServerAi({ hasKey: st.hasKey, maskedKey: st.maskedKey }));
  }, []);

  const port = typeof window !== 'undefined' ? window.location.port || '5173' : '5173';

  const saveAi = async () => {
    const cfg = {
      provider: aiProvider,
      apiKey: aiKey.trim(),
      model: aiModel.trim() || (aiProvider === 'gemini' ? 'gemini-2.5-flash' : 'gpt-4o-mini'),
      baseUrl: aiBaseUrl.trim(),
    };
    await saveAiSettingsEverywhere(cfg);
    const st = await fetchServerAiStatus();
    setServerAi({ hasKey: st.hasKey, maskedKey: st.maskedKey });
    notify(lang === 'km' ? 'បានរក្សាទុក AI API Key រួចរាល់! គ្រប់ឧបករណ៍អាចប្រើ AI ឆ្លាតវៃបានហើយ ✓' : 'AI API Key saved & shared with your server! ✓');
  };

  const saveSyncSettings = () => {
    setSyncConfig({
      room: roomText.trim() || 'kh-company-16',
      cloudUrl: cloudText.trim(),
      cloudSecret: secretText.trim() || undefined,
    });
    setTimeout(() => syncNow(), 100);
    notify(lang === 'km' ? 'បានរក្សាទុកការកំណត់ Sync និងភ្ជាប់ឧបករណ៍! ✓' : 'Sync configuration saved & connected! ✓');
  };

  const downloadBackup = () => {
    const blob = new Blob([exportSnapshot()], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kh-business-sync-${syncConfig.room}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const aiConnected = Boolean(aiKey.trim() || serverAi.hasKey);

  return (
    <div>
      <PageHeader title={t('settings')} period={false} />

      {/* 1. AI Assistant API Integration Card */}
      <Card
        className="mb-5"
        tint="lavender"
        title={lang === 'km' ? '១. ភ្ជាប់ AI Assistant API (សម្រាប់កត់ត្រាការលក់ដោយសំឡេង និងសារឆ្លាតវៃ)' : '1. AI Assistant API Integration (Gemini / OpenAI)'}
        subtitle={
          lang === 'km'
            ? 'ដាក់ API Key តែម្តង ប្រព័ន្ធ AI អាចស្តាប់សំឡេងភាសាខ្មែរផ្ទាល់ បំបែកសារ Telegram ច្រើនសាខា និងត្រួតពិនិត្យកំហុសលុយខ្វះ/លើសដោយស្វ័យប្រវត្តិ!'
            : 'Connect your Gemini or OpenAI API Key once—enables multimodal Khmer audio understanding, multi-store Telegram message extraction, and automatic math sanity checks!'
        }
        action={
          <span className={cx('rounded-[9px] border px-3 py-1 text-xs font-bold', aiConnected ? 'border-[#2E8555]/20 bg-[#E6F4EC] text-[#1B6B3F]' : 'border-[#151720]/10 bg-white text-charcoal-500')}>
            {aiConnected ? 'API ACTIVE' : 'NOT SET'}
          </span>
        }
      >
        <div className="grid grid-cols-1 gap-4 rounded-2xl bg-white p-4 lg:grid-cols-2">
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2 rounded-full bg-cloud p-1">
              {([
                ['gemini', 'Google Gemini (ណែនាំ)'],
                ['openai', 'OpenAI / Compatible'],
              ] as const).map(([p, label]) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => {
                    setAiProvider(p);
                    setAiModel(p === 'gemini' ? 'gemini-2.5-flash' : 'gpt-4o-mini');
                  }}
                  className={cx(
                    'rounded-full py-2 text-xs font-semibold transition',
                    aiProvider === p ? 'bg-charcoal text-white' : 'text-charcoal-500',
                  )}
                >
                  {label}
                </button>
              ))}
            </div>

            <Field label={`API Key ${serverAi.hasKey && !aiKey ? `(Server Active: ${serverAi.maskedKey})` : ''}`}>
              <input
                type="password"
                className="input font-mono text-xs"
                value={aiKey}
                onChange={(e) => setAiKey(e.target.value)}
                placeholder={aiProvider === 'gemini' ? 'AIzaSy...' : 'sk-...'}
              />
            </Field>
          </div>

          <div className="space-y-3">
            <Field label="AI Model">
              <input
                className="input font-mono text-xs"
                value={aiModel}
                onChange={(e) => setAiModel(e.target.value)}
                placeholder={aiProvider === 'gemini' ? 'gemini-2.5-flash' : 'gpt-4o-mini'}
              />
            </Field>

            {aiProvider === 'openai' ? (
              <Field label="Base URL (OpenAI / OpenRouter / Groq)">
                <input
                  className="input font-mono text-xs"
                  value={aiBaseUrl}
                  onChange={(e) => setAiBaseUrl(e.target.value)}
                  placeholder="https://api.openai.com/v1"
                />
              </Field>
            ) : (
              <div className="neo-well p-3 text-xs text-charcoal-500">
                <ExternalLink size={13} className="mr-1.5 inline text-charcoal" />
                {lang === 'km' ? (
                  <>
                    យក Google Gemini API Key ឥតគិតថ្លៃពី{' '}
                    <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer" className="font-bold text-charcoal underline">
                      aistudio.google.com/apikey
                    </a>
                  </>
                ) : (
                  <>
                    Get a free Gemini API key at{' '}
                    <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer" className="font-bold text-charcoal underline">
                      aistudio.google.com/apikey
                    </a>
                  </>
                )}
              </div>
            )}

            <button className="btn-dark w-full !py-2 text-xs" onClick={saveAi}>
              <KeyRound size={14} /> {lang === 'km' ? 'រក្សាទុក AI API Key ✓' : 'Save AI API Key ✓'}
            </button>
          </div>
        </div>
      </Card>

      {/* 2. Cross-Device Real-Time Sync Card */}
      <Card
        className="mb-5"
        tint="mint"
        title={`២. ${t('syncTitle')}`}
        subtitle={
          lang === 'km'
            ? 'រាល់ការកត់ត្រាការលក់ប្រចាំថ្ងៃ បន្ថែម/កែឈ្មោះសាខា ថ្លៃដើម ១កែវ/១ដប និងចំណាយ នឹង Sync ភ្លាមៗទៅគ្រប់ទូរស័ព្ទ និងកុំព្យូទ័រ!'
            : 'Every daily store closing, branch edit, unit cost & expense syncs live across phones, tablets & PCs!'
        }
        action={
          <button className="btn-dark !py-1.5 text-xs" onClick={() => syncNow()}>
            <RefreshCw size={13} className={cx(syncStatus.syncing && 'animate-spin')} /> {t('syncNow')}
          </button>
        }
      >
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-2xl bg-white p-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold">
                {lang === 'km' ? 'បើកមើលលើទូរស័ព្ទក្នុង Wi-Fi តែមួយ' : 'Open on Phones on Same Wi-Fi'}
              </span>
              <span
                className={cx(
                  'rounded-[8px] border px-2.5 py-0.5 text-[11px] font-bold',
                  syncStatus.connected ? 'border-[#2E8555]/20 bg-mint text-mint-700' : 'border-[#151720]/10 bg-cloud text-charcoal-500',
                )}
              >
                {syncStatus.connected ? 'LIVE SYNC' : 'LOCAL'}
              </span>
            </div>
            <div className="mt-3 space-y-2">
              {(syncStatus.lanIps.length ? syncStatus.lanIps : ['127.0.0.1']).map((ip) => {
                const url = `http://${ip}:${port}`;
                return (
                  <div key={ip} className="flex items-center justify-between gap-2 rounded-xl bg-cloud px-3 py-2 text-xs">
                    <code className="num font-bold text-charcoal">{url}</code>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(url);
                        setCopied(url);
                        setTimeout(() => setCopied(null), 1800);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold hover:bg-cloud-200"
                    >
                      {copied === url ? <Check size={12} /> : <Copy size={12} />}
                      {copied === url ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-2.5 rounded-2xl bg-white p-4">
            <div className="text-sm font-bold">
              {lang === 'km' ? 'Cloud Sync ឆ្លងកាត់អ៊ីនធឺណិតគ្រប់ទីកន្លែង (4G/5G)' : 'Internet Cloud Sync Anywhere (4G / 5G)'}
            </div>
            <Field label={t('syncRoom')}>
              <input className="input num text-xs font-bold" value={roomText} onChange={(e) => setRoomText(e.target.value)} placeholder="kh-company-16" />
            </Field>
            <Field label={t('cloudEndpoint')}>
              <input
                className="input text-xs"
                value={cloudText}
                onChange={(e) => setCloudText(e.target.value)}
                placeholder="https://your-project-default-rtdb.asia-southeast1.firebasedatabase.app"
              />
            </Field>
            <Field label={lang === 'km' ? 'កូដសម្ងាត់ Cloud Token (បើមាន)' : 'Cloud Auth Token (optional)'}>
              <input type="password" className="input text-xs" value={secretText} onChange={(e) => setSecretText(e.target.value)} placeholder="Optional" />
            </Field>
            {syncStatus.error && <div className="text-xs text-red-600">{syncStatus.error}</div>}
            <div className="flex flex-wrap gap-2 pt-1">
              <button className="btn-dark !py-1.5 text-xs" onClick={saveSyncSettings}>
                {t('save')} & Sync
              </button>
              <button className="btn-soft !py-1.5 text-xs" onClick={downloadBackup}>
                <Download size={13} /> {lang === 'km' ? 'ទាញយកទិន្នន័យ (.json)' : 'Backup (.json)'}
              </button>
              <button className="btn-soft !py-1.5 text-xs" onClick={() => fileRef.current?.click()}>
                <Upload size={13} /> {lang === 'km' ? 'បញ្ចូលទិន្នន័យ' : 'Restore'}
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="application/json"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  f.text().then((txt) => {
                    if (importSnapshot(txt)) notify(lang === 'km' ? 'បានបញ្ចូលទិន្នន័យជោគជ័យ! ✓' : 'Backup restored! ✓');
                  });
                }}
              />
            </div>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <Card title={t('exchangeRate')} subtitle={t('rateHint')} tint="cloud">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold">$1.00 =</span>
            <input
              type="number"
              min="100"
              step="1"
              className="input num !w-36 font-bold"
              value={rateText}
              onChange={(e) => {
                setRateText(e.target.value);
                const v = parseFloat(e.target.value);
                if (v > 0) setRate(v);
              }}
            />
            <span className="text-sm font-semibold">៛ (KHR)</span>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {[4000, 4050, 4073, 4100, 4150].map((preset) => (
              <button
                key={preset}
                className={cx('pill', rate === preset ? 'pill-active' : 'bg-white text-charcoal hover:bg-white/70')}
                onClick={() => {
                  setRate(preset);
                  setRateText(String(preset));
                }}
              >
                <span className="num">{fmtInt(preset)} ៛</span>
              </button>
            ))}
          </div>
          <div className="mt-4 rounded-2xl bg-white p-3 text-xs">
            <div className="text-charcoal-500">{t('previewDual')}:</div>
            <Money usd={1250} size="lg" className="mt-1" />
          </div>
        </Card>

        <Card title={t('language')} tint="cloud">
          <div className="grid grid-cols-2 gap-3">
            {([
              ['km', 'ភាសាខ្មែរ (ខ្មែរ)', 'លំនាំដើម • Kantumruy Pro'],
              ['en', 'English (EN)', 'Secondary display'],
            ] as const).map(([code, label, sub]) => (
              <button
                key={code}
                onClick={() => setLang(code)}
                className={cx(
                  'rounded-2xl border p-4 text-left transition',
                  lang === code ? 'border-charcoal bg-charcoal text-white' : 'border-black/10 bg-white hover:bg-cloud',
                )}
              >
                <div className="font-bold">{label}</div>
                <div className={cx('mt-1 text-xs', lang === code ? 'text-white/75' : 'text-charcoal-500')}>{sub}</div>
              </button>
            ))}
          </div>
        </Card>

        <Card className="md:col-span-2" title="Database & Sample Data" subtitle={t('dataInfo')} tint="white">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <div className="rounded-2xl bg-cloud p-3">
              <div className="text-xs text-charcoal-500">{t('store')}</div>
              <div className="num mt-1 text-xl font-bold">{fmtInt(branches.length)}</div>
            </div>
            <div className="rounded-2xl bg-cloud p-3">
              <div className="text-xs text-charcoal-500">{t('sales')}</div>
              <div className="num mt-1 text-xl font-bold">{fmtInt(sales.length)}</div>
            </div>
            <div className="rounded-2xl bg-cloud p-3">
              <div className="text-xs text-charcoal-500">{t('expenses')}</div>
              <div className="num mt-1 text-xl font-bold">{fmtInt(expenses.length)}</div>
            </div>
            <div className="rounded-2xl bg-cloud p-3">
              <div className="text-xs text-charcoal-500">{t('spoilTab')}</div>
              <div className="num mt-1 text-xl font-bold">{fmtInt(spoilage.length)}</div>
            </div>
            <div className="rounded-2xl bg-cloud p-3">
              <div className="text-xs text-charcoal-500">{t('userEntries')}</div>
              <div className="num mt-1 text-xl font-bold">{fmtInt(userCount)}</div>
            </div>
          </div>

          <div className="mt-4">
            <button
              className="btn bg-red-600 text-white hover:bg-red-700"
              onClick={() => {
                if (confirm(t('resetConfirm'))) {
                  resetAll();
                  notify(t('resetData'));
                }
              }}
            >
              <RotateCcw size={15} /> {t('resetData')}
            </button>
          </div>
        </Card>
      </div>
    </div>
  );
}
