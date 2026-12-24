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
  res.json({ ok: true, configured: providers.length > 0, providers: providers.length, webSearchConfigured: Boolean(process.env.TAVILY_API_KEY), imageGenerationConfigured: Boolean(process.env.IMAGE_API_BASE_URL && process.env.IMAGE_API_KEY && process.env.IMAGE_MODEL) });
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
    const safeMessages = messages.slice(-30).map(m => {
      let content = '';
      if (typeof m.content === 'string') content = m.content.slice(0, 30000);
      else if (Array.isArray(m.content)) {
        content = m.content.slice(0, 4).map(part => {
          if (part?.type === 'text' && typeof part.text === 'string') {
            return { type: 'text', text: part.text.slice(0, 30000) };
          }
          if (part?.type === 'image_url' && typeof part.image_url?.url === 'string') {
            const url = part.image_url.url;
            const validImage = /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(url);
            if (validImage && url.length <= 8_000_000) {
              return { type: 'image_url', image_url: { url } };
            }
          }
          return null;
        }).filter(Boolean);
      }
      return {
        role: ['system', 'user', 'assistant'].includes(m.role) ? m.role : 'user',
        content
      };
    });
    const upstream = await fetch(provider.baseUrl.replace(/\/+$/, '') + '/chat/completions', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + provider.apiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: chosenModel,
        messages: safeMessages,
        temperature: Math.min(1.5, Math.max(0, Number(temperature) || 0.7))
      }),
      signal: AbortSignal.timeout(90_000)
    });
    const data = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      return res.status(upstream.status >= 500 ? 502 : upstream.status).json({
        error: data.error?.message || data.message || 'تعذر على مزود الذكاء الاصطناعي إكمال الطلب.'
      });
    }
    const answer = data.choices?.[0]?.message?.content;
    if (typeof answer !== 'string' || !answer.trim()) {
      return res.status(502).json({ error: 'وصل رد غير مفهوم من المزود.' });
    }
    res.json({ text: answer, usage: data.usage || null, model: chosenModel, provider: provider.id });
  } catch (error) {
    const timeout = error.name === 'TimeoutError' || error.name === 'AbortError';
    res.status(timeout ? 504 : 500).json({
      error: timeout ? 'انتهت مهلة الرد. حاول مرة أخرى.' : 'حدث خطأ داخلي في الخادم.'
    });
  }
});


app.post('/api/search', async (req, res) => {
  try {
    const query = String(req.body?.query || '').trim().slice(0, 500);
    if (!query) return res.status(400).json({ error: 'اكتب عبارة البحث أولاً.' });
    if (!process.env.TAVILY_API_KEY) return res.status(503).json({ error: 'البحث غير مفعّل: يجب ضبط TAVILY_API_KEY على الخادم.' });
    const response = await fetch('https://api.tavily.com/search', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ api_key: process.env.TAVILY_API_KEY, query, search_depth: 'basic', max_results: 6, include_answer: true }),
      signal: AbortSignal.timeout(25000)
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) return res.status(502).json({ error: data.message || 'تعذر تنفيذ البحث.' });
    res.json({ answer: data.answer || '', results: (data.results || []).slice(0, 6).map(x => ({ title: x.title, url: x.url, content: String(x.content || '').slice(0, 1200) })) });
  } catch { res.status(504).json({ error: 'انتهت مهلة البحث.' }); }
});

app.post('/api/images', async (req, res) => {
  try {
    const prompt = String(req.body?.prompt || '').trim().slice(0, 1500);
    if (!prompt) return res.status(400).json({ error: 'اكتب وصف الصورة أولاً.' });
    const baseUrl = process.env.IMAGE_API_BASE_URL;
    const apiKey = process.env.IMAGE_API_KEY;
    const model = process.env.IMAGE_MODEL;
    if (!baseUrl || !apiKey || !model) return res.status(503).json({ error: 'توليد الصور غير مفعّل: اضبط IMAGE_API_BASE_URL وIMAGE_API_KEY وIMAGE_MODEL على الخادم.' });
    const response = await fetch(baseUrl.replace(/\/+$/, '') + '/images/generations', {
      method: 'POST', headers: { Authorization: 'Bearer ' + apiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model, prompt, n: 1, size: '1024x1024', response_format: 'url' }),
      signal: AbortSignal.timeout(90000)
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) return res.status(502).json({ error: data.error?.message || 'فشل توليد الصورة لدى المزود.' });
    const imageUrl = data.data?.[0]?.url;
    let validImageUrl = false;
    try { validImageUrl = typeof imageUrl === 'string' && new URL(imageUrl).protocol === 'https:'; } catch {}
    if (!validImageUrl) return res.status(502).json({ error: 'استجابة مزود الصور غير صالحة.' });
    res.json({ url: imageUrl });
  } catch { res.status(504).json({ error: 'انتهت مهلة توليد الصورة.' }); }
});
\napp.get('*', (_req, res) => res.sendFile(path.join(__dirname, '..', 'www', 'index.html')));
app.listen(PORT, () => console.log('AL MOALLEM API listening on ' + PORT));
