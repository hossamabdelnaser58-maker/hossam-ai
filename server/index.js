const express = require('express');
const helmet = require('helmet');
const path = require('path');
const { listProviders, resolveProvider } = require('./providers');

const app = express();
app.disable('x-powered-by');
app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: '12mb' }));

const PORT = Number(process.env.PORT || 8787);
const WINDOW_MS = 60_000;
const MAX_REQUESTS = Number(process.env.RATE_LIMIT_PER_MINUTE || 20);
const requests = new Map();

app.use((req, res, next) => {
  const key = req.ip || req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const entry = requests.get(key) || { start: now, count: 0 };
  if (now - entry.start >= WINDOW_MS) { entry.start = now; entry.count = 0; }
  entry.count += 1;
  requests.set(key, entry);
  if (entry.count > MAX_REQUESTS) return res.status(429).json({ error: 'طلبات كثيرة. انتظر دقيقة ثم حاول مجدداً.' });
  next();
});

app.use(express.static(path.join(__dirname, '..', 'www')));

app.get('/api/health', (_req, res) => {
  const providers = listProviders();
  res.json({ ok: true, configured: providers.length > 0, providers: providers.length });
});

app.get('/api/models', (_req, res) => {
  res.json({ providers: listProviders().map(p => ({ id: p.id, name: p.name, models: p.models })) });
});

app.post('/api/chat', async (req, res) => {
  try {
    const { messages, model, provider: providerId, temperature = 0.7 } = req.body || {};
    if (!Array.isArray(messages) || messages.length < 1 || messages.length > 40) {
      return res.status(400).json({ error: 'الرسائل غير صالحة أو عددها أكبر من المسموح.' });
    }
    const provider = resolveProvider(providerId);
    if (!provider) return res.status(503).json({ error: 'لا يوجد مزود AI مضبوط على الخادم.' });
    const chosenModel = model || provider.models[0]?.id;
    if (!chosenModel || !provider.models.some(m => m.id === chosenModel)) {
      return res.status(400).json({ error: 'النموذج غير متاح لدى المزود المحدد.' });
    }
    const safeMessages = messages.slice(-30).map(m => ({
      role: ['system', 'user', 'assistant'].includes(m.role) ? m.role : 'user',
      content: typeof m.content === 'string' ? m.content.slice(0, 30000) : (Array.isArray(m.content) ? m.content.slice(0, 4).map(part => {
        if (part?.type === 'text' && typeof part.text === 'string') return { type: 'text', text: part.text.slice(0, 30000) };
        if (part?.type === 'image_url' && typeof part.image_url?.url === 'string' && new RegExp('^data:image/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+ && part.image_url.url.length <= 8_000_000) return { type: 'image_url', image_url: { url: part.image_url.url } };
        return null;
      }).filter(Boolean) : ''
    }));
    const upstream = await fetch(provider.baseUrl.replace(/\/+$/, '') + '/chat/completions', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + provider.apiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: chosenModel, messages: safeMessages, temperature: Math.min(1.5, Math.max(0, Number(temperature) || 0.7)) }),
      signal: AbortSignal.timeout(90_000)
    });
    const data = await upstream.json().catch(() => ({}));
    if (!upstream.ok) return res.status(upstream.status >= 500 ? 502 : upstream.status).json({ error: data.error?.message || data.message || 'تعذر على مزود الذكاء الاصطناعي إكمال الطلب.' });
    const answer = data.choices?.[0]?.message?.content;
    if (typeof answer !== 'string' || !answer.trim()) return res.status(502).json({ error: 'وصل رد غير مفهوم من المزود.' });
    res.json({ text: answer, usage: data.usage || null, model: chosenModel, provider: provider.id });
  } catch (error) {
    const timeout = error.name === 'TimeoutError' || error.name === 'AbortError';
    res.status(timeout ? 504 : 500).json({ error: timeout ? 'انتهت مهلة الرد. حاول مرة أخرى.' : 'حدث خطأ داخلي في الخادم.' });
  }
});

app.get('*', (_req, res) => res.sendFile(path.join(__dirname, '..', 'www', 'index.html')));
app.listen(PORT, () => console.log('AL MOALLEM API listening on ' + PORT));
).test(part.image_url.url) && part.image_url.url.length <= 8_000_000) return { type: 'image_url', image_url: { url: part.image_url.url } };
        return null;
      }).filter(Boolean) : ''
    }));
    const upstream = await fetch(provider.baseUrl.replace(/\/+$/, '') + '/chat/completions', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + provider.apiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: chosenModel, messages: safeMessages, temperature: Math.min(1.5, Math.max(0, Number(temperature) || 0.7)) }),
      signal: AbortSignal.timeout(90_000)
    });
    const data = await upstream.json().catch(() => ({}));
    if (!upstream.ok) return res.status(upstream.status >= 500 ? 502 : upstream.status).json({ error: data.error?.message || data.message || 'تعذر على مزود الذكاء الاصطناعي إكمال الطلب.' });
    const answer = data.choices?.[0]?.message?.content;
    if (typeof answer !== 'string' || !answer.trim()) return res.status(502).json({ error: 'وصل رد غير مفهوم من المزود.' });
    res.json({ text: answer, usage: data.usage || null, model: chosenModel, provider: provider.id });
  } catch (error) {
    const timeout = error.name === 'TimeoutError' || error.name === 'AbortError';
    res.status(timeout ? 504 : 500).json({ error: timeout ? 'انتهت مهلة الرد. حاول مرة أخرى.' : 'حدث خطأ داخلي في الخادم.' });
  }
});

app.get('*', (_req, res) => res.sendFile(path.join(__dirname, '..', 'www', 'index.html')));
app.listen(PORT, () => console.log('AL MOALLEM API listening on ' + PORT));
