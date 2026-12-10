import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

function syncServerPlugin() {
  const dataDir = path.resolve('data');
  const clients = new Map(); // room -> Set<res>

  const ensureDir = () => {
    if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
  };
  const safeRoom = (r) => String(r || 'default').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48) || 'default';
  const fileOf = (room) => path.join(dataDir, `room-${safeRoom(room)}.json`);
  const aiCfgFile = () => path.join(dataDir, 'ai-config.json');

  const readRoom = (room) => {
    ensureDir();
    const f = fileOf(room);
    if (!fs.existsSync(f)) return null;
    try {
      return JSON.parse(fs.readFileSync(f, 'utf8'));
    } catch {
      return null;
    }
  };

  const writeRoom = (room, doc) => {
    ensureDir();
    const f = fileOf(room);
    const tmp = `${f}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(doc), 'utf8');
    fs.renameSync(tmp, f);
  };

  const readSavedAiConfig = () => {
    ensureDir();
    const f = aiCfgFile();
    let saved = {};
    if (fs.existsSync(f)) {
      try {
        saved = JSON.parse(fs.readFileSync(f, 'utf8'));
      } catch {
        saved = {};
      }
    }
    const envGemini = process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY || '';
    const envOpenai = process.env.OPENAI_API_KEY || process.env.VITE_OPENAI_API_KEY || '';
    return {
      provider: saved.provider || (envOpenai && !envGemini ? 'openai' : 'gemini'),
      model: saved.model || '',
      baseUrl: saved.baseUrl || '',
      apiKey: saved.apiKey || envGemini || envOpenai || '',
      fromEnv: Boolean((envGemini || envOpenai) && !saved.apiKey),
    };
  };

  const writeSavedAiConfig = (cfg) => {
    ensureDir();
    fs.writeFileSync(aiCfgFile(), JSON.stringify(cfg, null, 2), 'utf8');
  };

  const getLanIps = () => {
    const nets = os.networkInterfaces();
    const ips = [];
    for (const list of Object.values(nets)) {
      for (const n of list || []) {
        if (n && n.family === 'IPv4' && !n.internal) ips.push(n.address);
      }
    }
    return ips;
  };

  const readJsonBody = (req) =>
    new Promise((resolve, reject) => {
      let body = '';
      req.on('data', (chunk) => {
        body += chunk;
      });
      req.on('end', () => {
        try {
          resolve(JSON.parse(body || '{}'));
        } catch (e) {
          reject(e);
        }
      });
      req.on('error', reject);
    });

  const attach = (middlewares) => {
    middlewares.use(async (req, res, next) => {
      if (!req.url || !req.url.startsWith('/api/')) return next();
      const url = new URL(req.url, 'http://localhost');
      const room = safeRoom(url.searchParams.get('room'));

      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
      if (req.method === 'OPTIONS') {
        res.statusCode = 204;
        return res.end();
      }

      if (url.pathname === '/api/info' && req.method === 'GET') {
        const cur = readRoom(room);
        const ai = readSavedAiConfig();
        res.setHeader('Content-Type', 'application/json');
        return res.end(
          JSON.stringify({
            ok: true,
            room,
            lanIps: getLanIps(),
            updatedAt: cur?.updatedAt ?? 0,
            hasServerAiKey: Boolean(ai.apiKey),
            aiProvider: ai.provider,
          }),
        );
      }

      // Shared AI config endpoint so saving API key on laptop makes it work automatically on all phones on Wi-Fi!
      if (url.pathname === '/api/ai-config' && req.method === 'GET') {
        const ai = readSavedAiConfig();
        res.setHeader('Content-Type', 'application/json');
        return res.end(
          JSON.stringify({
            ok: true,
            provider: ai.provider,
            model: ai.model,
            baseUrl: ai.baseUrl,
            hasKey: Boolean(ai.apiKey),
            maskedKey: ai.apiKey ? `${ai.apiKey.slice(0, 6)}...${ai.apiKey.slice(-4)}` : '',
            fromEnv: ai.fromEnv,
          }),
        );
      }

      if (url.pathname === '/api/ai-config' && req.method === 'PUT') {
        try {
          const incoming = await readJsonBody(req);
          const prev = readSavedAiConfig();
          const nextCfg = {
            provider: incoming.provider || prev.provider || 'gemini',
            model: incoming.model ?? prev.model ?? '',
            baseUrl: incoming.baseUrl ?? prev.baseUrl ?? '',
            apiKey: incoming.apiKey !== undefined ? String(incoming.apiKey).trim() : prev.apiKey,
          };
          writeSavedAiConfig(nextCfg);
          res.setHeader('Content-Type', 'application/json');
          return res.end(JSON.stringify({ ok: true, hasKey: Boolean(nextCfg.apiKey) }));
        } catch (err) {
          res.statusCode = 400;
          return res.end(JSON.stringify({ ok: false, error: String(err) }));
        }
      }

      // Server-side AI proxy (avoids browser CORS & uses shared server API key if client doesn't pass one)
      if (url.pathname === '/api/ai-generate' && req.method === 'POST') {
        try {
          const body = await readJsonBody(req);
          const saved = readSavedAiConfig();
          const provider = body.provider || saved.provider || 'gemini';
          const apiKey = (body.apiKey || saved.apiKey || '').trim();
          if (!apiKey) {
            res.statusCode = 400;
            res.setHeader('Content-Type', 'application/json');
            return res.end(JSON.stringify({ ok: false, code: 'NO_API_KEY', error: 'Missing AI API Key' }));
          }

          if (provider === 'gemini') {
            const model = body.model || saved.model || 'gemini-2.5-flash';
            const parts = [];
            if (body.systemAndPrompt) parts.push({ text: body.systemAndPrompt });
            if (body.audioBase64 && body.audioMimeType) {
              parts.push({ inlineData: { mimeType: body.audioMimeType, data: body.audioBase64 } });
            }
            const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
            const upstream = await fetch(endpoint, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                contents: [{ role: 'user', parts }],
                generationConfig: {
                  temperature: 0.1,
                  responseMimeType: 'application/json',
                },
              }),
            });
            const data = await upstream.json();
            if (!upstream.ok) {
              res.statusCode = upstream.status;
              res.setHeader('Content-Type', 'application/json');
              return res.end(JSON.stringify({ ok: false, error: data?.error?.message || `Gemini HTTP ${upstream.status}` }));
            }
            const rawText = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '{}';
            res.setHeader('Content-Type', 'application/json');
            return res.end(JSON.stringify({ ok: true, rawText }));
          } else {
            const model = body.model || saved.model || 'gpt-4o-mini';
            const base = (body.baseUrl || saved.baseUrl || 'https://api.openai.com/v1').replace(/\/+$/, '');
            const upstream = await fetch(`${base}/chat/completions`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${apiKey}`,
              },
              body: JSON.stringify({
                model,
                temperature: 0.1,
                response_format: { type: 'json_object' },
                messages: [
                  { role: 'system', content: 'You are a precise bilingual Khmer/English F&B store accounting AI. Always output valid JSON.' },
                  { role: 'user', content: body.systemAndPrompt || '' },
                ],
              }),
            });
            const data = await upstream.json();
            if (!upstream.ok) {
              res.statusCode = upstream.status;
              res.setHeader('Content-Type', 'application/json');
              return res.end(JSON.stringify({ ok: false, error: data?.error?.message || `OpenAI HTTP ${upstream.status}` }));
            }
            const rawText = data?.choices?.[0]?.message?.content || '{}';
            res.setHeader('Content-Type', 'application/json');
            return res.end(JSON.stringify({ ok: true, rawText }));
          }
        } catch (err) {
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json');
          return res.end(JSON.stringify({ ok: false, error: String(err) }));
        }
      }

      if (url.pathname === '/api/state' && req.method === 'GET') {
        const cur = readRoom(room);
        res.setHeader('Content-Type', 'application/json');
        return res.end(JSON.stringify(cur || { updatedAt: 0, payload: null }));
      }

      if (url.pathname === '/api/state' && req.method === 'PUT') {
        try {
          const incoming = await readJsonBody(req);
          const doc = {
            updatedAt: Number(incoming.updatedAt) || Date.now(),
            clientId: String(incoming.clientId || ''),
            payload: incoming.payload,
          };
          writeRoom(room, doc);
          const subs = clients.get(room);
          if (subs) {
            const msg = `data: ${JSON.stringify({ updatedAt: doc.updatedAt, clientId: doc.clientId })}\n\n`;
            for (const c of subs) {
              try {
                c.write(msg);
              } catch {
                subs.delete(c);
              }
            }
          }
          res.setHeader('Content-Type', 'application/json');
          return res.end(JSON.stringify({ ok: true, updatedAt: doc.updatedAt }));
        } catch (err) {
          res.statusCode = 400;
          return res.end(JSON.stringify({ ok: false, error: String(err) }));
        }
      }

      if (url.pathname === '/api/stream' && req.method === 'GET') {
        res.writeHead(200, {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache',
          Connection: 'keep-alive',
        });
        res.write(`data: ${JSON.stringify({ hello: true, room })}\n\n`);
        let subs = clients.get(room);
        if (!subs) clients.set(room, (subs = new Set()));
        subs.add(res);
        const keepAlive = setInterval(() => {
          try {
            res.write(': ping\n\n');
          } catch {
            clearInterval(keepAlive);
          }
        }, 20000);
        req.on('close', () => {
          clearInterval(keepAlive);
          subs.delete(res);
        });
        return;
      }

      next();
    });
  };

  return {
    name: 'kh-live-sync-server',
    configureServer(server) {
      attach(server.middlewares);
    },
    configurePreviewServer(server) {
      attach(server.middlewares);
    },
  };
}

export default defineConfig(({ mode }) => {
  // Google AI Studio injects GEMINI_API_KEY (or API_KEY) into the environment automatically
  const env = loadEnv(mode, process.cwd(), '');
  const geminiKey = env.GEMINI_API_KEY || env.API_KEY || process.env.GEMINI_API_KEY || process.env.API_KEY || '';
  return {
    plugins: [react(), syncServerPlugin()],
    define: {
      'process.env.GEMINI_API_KEY': JSON.stringify(geminiKey),
      'process.env.API_KEY': JSON.stringify(geminiKey),
    },
    server: { host: '0.0.0.0', port: Number(process.env.PORT) || 5173 },
    preview: { host: '0.0.0.0', port: Number(process.env.PORT) || 5173 },
    build: { chunkSizeWarningLimit: 1600 },
  };
});
