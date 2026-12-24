function parseProviders() {
  if (process.env.AI_PROVIDERS_JSON) {
    let rows;
    try { rows = JSON.parse(process.env.AI_PROVIDERS_JSON); }
    catch { throw new Error('AI_PROVIDERS_JSON must be valid JSON'); }
    if (!Array.isArray(rows)) throw new Error('AI_PROVIDERS_JSON must be an array');
    return rows.filter(p => p && p.id && p.baseUrl && p.apiKey && Array.isArray(p.models))
      .map(p => ({
        id: String(p.id), name: String(p.name || p.id),
        baseUrl: String(p.baseUrl), apiKey: String(p.apiKey),
        models: p.models.map(m => typeof m === 'string' ? ({ id: m, name: m }) : ({ id: String(m.id), name: String(m.name || m.id) }))
      }));
  }
  const { AI_BASE_URL, AI_API_KEY, AI_MODEL } = process.env;
  if (AI_BASE_URL && AI_API_KEY && AI_MODEL) return [{
    id: 'default', name: 'المزود الافتراضي', baseUrl: AI_BASE_URL, apiKey: AI_API_KEY,
    models: [{ id: AI_MODEL, name: AI_MODEL }]
  }];
  return [];
}
function listProviders() {
  return parseProviders().map(p => ({ id: p.id, name: p.name, models: p.models }));
}
function resolveProvider(id) {
  const providers = parseProviders();
  return providers.find(p => p.id === id) || (!id ? providers[0] : null);
}
module.exports = { listProviders, resolveProvider };
