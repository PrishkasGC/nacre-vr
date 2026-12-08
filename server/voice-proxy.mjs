#!/usr/bin/env node
/**
 * Petit proxy Node (zero dependance) pour la Grok Voice Agent API.
 *
 *  GET  /api/voice-status -> { live: boolean }   (live = une cle est configuree)
 *  POST /api/voice-token  -> { value, expires_at } jeton ephemere (300 s)
 *
 * La cle est lue UNIQUEMENT depuis l'environnement (XAI_API_KEY), jamais
 * ecrite dans le code ni renvoyee au client. Sans cle : 503 et mode simule.
 * Lancement : XAI_API_KEY=... node server/voice-proxy.mjs  (port 8787)
 * ATTENTION : avec une cle, chaque session vocale est facturee par xAI.
 */
import http from 'node:http';

const PORT = Number(process.env.VOICE_PROXY_PORT || 8787);
const KEY = process.env.XAI_API_KEY || '';
const TTL = Number(process.env.VOICE_TOKEN_TTL || 300);
const hits = new Map(); // limite simple : 10 jetons / minute / IP

function json(res, code, body) {
  res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' });
  res.end(JSON.stringify(body));
}

http
  .createServer(async (req, res) => {
    if (req.url === '/api/voice-status') return json(res, 200, { live: KEY.length > 0, model: 'grok-voice-latest' });
    if (req.url === '/api/voice-token' && req.method === 'POST') {
      if (!KEY) return json(res, 503, { error: 'voix live non configuree (XAI_API_KEY absente) : mode simule' });
      const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress;
      const now = Date.now();
      const recent = (hits.get(ip) || []).filter((t) => now - t < 60_000);
      if (recent.length >= 10) return json(res, 429, { error: 'trop de demandes' });
      hits.set(ip, [...recent, now]);
      try {
        const r = await fetch('https://api.x.ai/v1/realtime/client_secrets', {
          method: 'POST',
          headers: { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ expires_after: { seconds: TTL } }),
        });
        if (!r.ok) return json(res, 502, { error: `fournisseur voix : ${r.status}` });
        const { value, expires_at } = await r.json();
        return json(res, 200, { value, expires_at });
      } catch {
        return json(res, 502, { error: 'fournisseur voix injoignable' });
      }
    }
    json(res, 404, { error: 'introuvable' });
  })
  .listen(PORT, '127.0.0.1', () => console.log(`[voice-proxy] http://127.0.0.1:${PORT} live=${KEY.length > 0}`));
