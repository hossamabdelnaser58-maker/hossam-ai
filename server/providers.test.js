const test = require('node:test');
const assert = require('node:assert/strict');
const { listProviders, resolveProvider } = require('./providers');

test('legacy single-provider environment is supported', () => {
  process.env.AI_BASE_URL = 'https://api.example.test/v1';
  process.env.AI_API_KEY = 'test-secret';
  process.env.AI_MODEL = 'sample-model';
  delete process.env.AI_PROVIDERS_JSON;
  const providers = listProviders();
  assert.equal(providers.length, 1);
  assert.equal(providers[0].id, 'default');
  assert.equal(resolveProvider().models[0].id, 'sample-model');
});

test('multiple compatible providers are listed without exposing keys', () => {
  process.env.AI_PROVIDERS_JSON = JSON.stringify([
    { id: 'one', name: 'Provider One', baseUrl: 'https://one.example/v1', apiKey: 'secret-one', models: ['m1'] },
    { id: 'two', name: 'Provider Two', baseUrl: 'https://two.example/v1', apiKey: 'secret-two', models: [{ id: 'm2', name: 'Model Two' }] }
  ]);
  const providers = listProviders();
  assert.deepEqual(providers.map(p => p.id), ['one', 'two']);
  assert.equal(JSON.stringify(providers).includes('secret-'), false);
  assert.equal(resolveProvider('two').models[0].id, 'm2');
});
