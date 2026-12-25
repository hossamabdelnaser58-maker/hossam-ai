/**
 * عقد الواجهة — اختبارات تحمي أخطاء وقعت فعلاً في هذا الفرع.
 * يعمل داخل `npm test` تلقائياً، أي أن GitHub Actions يفحصه قبل بناء الـAPK.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const www = path.join(__dirname, '..', 'www');
const app = fs.readFileSync(path.join(www, 'app.js'), 'utf8');
const html = fs.readFileSync(path.join(www, 'index.html'), 'utf8');

test('لا توجد أسطر جديدة مهرّبة تصل إلى الشاشة', () => {
  // '\\n' في الملف يطبع \n حرفياً للمستخدم، و'\n' هو الصحيح.
  const bad = [...app.matchAll(/\\\\n/g)];
  assert.equal(bad.length, 0, `وُجد ${bad.length} موضع فيه \\\\n — استخدم \\n ليظهر سطر جديد حقيقي`);
});

test('نص نتائج البحث يُبنى بأسطر جديدة حقيقية', () => {
  const m = app.match(/const refs=(.+?);/);
  assert.ok(m, 'لم أجد بناء refs في www/app.js');
  const sample = {
    results: [
      { title: 'عنوان أول', content: 'محتوى أول', url: 'https://a.example' },
      { title: 'عنوان ثانٍ', content: 'محتوى ثانٍ', url: 'https://b.example' },
    ],
  };
  const refs = new Function('d', 'return ' + m[1])(sample);
  assert.ok(refs.includes('\n\n'), 'النتائج لم تُفصل بسطر جديد حقيقي');
  assert.equal(refs.includes('\\n'), false, 'ظهر \\n حرفياً داخل النص');
  assert.ok(refs.includes('https://a.example') && refs.includes('https://b.example'), 'الروابط اختفت من النص');
});

test('كل عنصر يستدعيه العميل موجود في الصفحة', () => {
  const used = new Set([...app.matchAll(/\$\('([A-Za-z0-9_-]+)'\)/g)].map((m) => m[1]));
  for (const m of app.matchAll(/getElementById\('([A-Za-z0-9_-]+)'\)/g)) used.add(m[1]);
  const declared = new Set([...html.matchAll(/id="([A-Za-z0-9_-]+)"/g)].map((m) => m[1]));
  const missing = [...used].filter((id) => !declared.has(id));
  assert.deepEqual(missing, [], 'عناصر يستدعيها الكود وغير موجودة في index.html: ' + missing.join(', '));
});

test('لا مفاتيح مزودين داخل كود العميل', () => {
  assert.equal(/sk-[A-Za-z0-9]{20,}/.test(app), false);
  assert.equal(/api[_-]?key\s*[:=]\s*['"][^'"]+['"]/i.test(app), false);
});
