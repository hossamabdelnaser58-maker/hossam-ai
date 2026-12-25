#!/usr/bin/env node
/**
 * agent.mjs - a small, dependency-free project harness for AI coding agents.
 *
 * Implements the plan -> execute -> review -> test loop as commands that either
 * produce evidence or fail. Nothing here claims success on its own: every check
 * returns PASS, FAIL, or SKIP with a reason, and SKIP is never counted as a pass.
 *
 * Commands:
 *   init                      create .agent/ in the current project
 *   backup [--note TEXT]      snapshot the tree before a change (git-aware)
 *   backups                   list snapshots
 *   restore-check <file>      show how a snapshot differs from the current tree
 *   plan --goal TEXT --file F load a plan (JSON) and write .agent/plan.md
 *   plan status               progress with evidence per step
 *   plan done <id> --evidence TEXT
 *   plan fail <id> --evidence TEXT
 *   gate [--quick] [--json]   detect stack, run checks + project contracts
 *   profile <name|none>      remember the contract profile this project uses
 *   review [--diff] [--json]  run reviewer lenses over changed files
 *   memory add --key K --text T [--kind fact|decision|gotcha] [--source S]
 *   memory search <query>
 *   memory context [--budget N]
 *   fixloop [--max N]         gate -> classify failure -> targeted next action
 *   status                    plan + last gate + last review + memory
 *
 * Exit codes: 0 all checks passed, 1 a check failed, 2 usage/environment error.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = process.cwd();
const AGENT_DIR = path.join(ROOT, '.agent');
const argv = process.argv.slice(2);
const cmd = argv[0];

// ---------------------------------------------------------------- utilities
const now = () => new Date().toISOString();
const stamp = () => now().replace(/[:.]/g, '-');
const arg = (name, dflt = undefined) => {
  const i = argv.indexOf('--' + name);
  if (i === -1) return dflt;
  const v = argv[i + 1];
  return v === undefined || v.startsWith('--') ? true : v;
};
const has = (name) => argv.includes('--' + name);
const rest = () => argv.slice(1).filter((a) => !a.startsWith('--'));
const log = (...a) => console.log(...a);
const die = (msg) => { console.error('error: ' + msg); process.exit(2); };

function ensureAgentDir() {
  for (const d of ['', 'backups', 'reports', 'reviews']) fs.mkdirSync(path.join(AGENT_DIR, d), { recursive: true });
  const cfg = path.join(AGENT_DIR, 'config.json');
  if (!fs.existsSync(cfg)) {
    fs.writeFileSync(cfg, JSON.stringify({
      version: 1,
      created_at: now(),
      // contract profiles are opt-in per project; see profiles/*.json
      profile: null,
      ignore: ['node_modules', '.git', '.agent/backups', 'build', 'dist', '.gradle', 'Pods'],
    }, null, 2) + '\n');
  }
  const mem = path.join(AGENT_DIR, 'memory.jsonl');
  if (!fs.existsSync(mem)) fs.writeFileSync(mem, '');
}
function config() {
  ensureAgentDir();
  return JSON.parse(fs.readFileSync(path.join(AGENT_DIR, 'config.json'), 'utf8'));
}
function saveConfig(c) { fs.writeFileSync(path.join(AGENT_DIR, 'config.json'), JSON.stringify(c, null, 2) + '\n'); }

function walk(dir, out = [], ignore = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    const rel = path.relative(ROOT, p);
    if (ignore.some((i) => rel === i || rel.startsWith(i + path.sep) || e.name === i)) continue;
    if (e.isDirectory()) walk(p, out, ignore);
    else out.push(rel);
  }
  return out;
}

function run(cmdline, args, opts = {}) {
  const t0 = Date.now();
  const r = spawnSync(cmdline, args, {
    cwd: opts.cwd || ROOT,
    encoding: 'utf8',
    timeout: opts.timeout || 180000,
    env: { ...process.env, ...(opts.env || {}) },
    shell: false,
  });
  return {
    command: [cmdline, ...args].join(' '),
    status: r.error ? 'missing' : (r.status === 0 ? 'ok' : 'fail'),
    exit: r.status,
    ms: Date.now() - t0,
    stdout: (r.stdout || '').slice(-8000),
    stderr: (r.stderr || '').slice(-8000),
    error: r.error ? String(r.error.message) : null,
  };
}

// ------------------------------------------------------------ stack detection
function detectStacks() {
  const hasFile = (f) => fs.existsSync(path.join(ROOT, f));
  const found = [];
  if (hasFile('pubspec.yaml')) found.push('flutter');
  if (hasFile('settings.gradle') || hasFile('settings.gradle.kts') || hasFile('build.gradle') ||
      hasFile('build.gradle.kts') || hasFile('android/gradlew')) found.push('android');
  if (hasFile('package.json')) found.push('node');
  if (hasFile('www/index.html') || hasFile('index.html')) found.push('web');
  return [...new Set(found)];
}

// ------------------------------------------------------------------- backup
function gitInfo() {
  const head = run('git', ['rev-parse', 'HEAD']);
  const branch = run('git', ['rev-parse', '--abbrev-ref', 'HEAD']);
  const dirty = run('git', ['status', '--porcelain']);
  return {
    head: head.status === 'ok' ? head.stdout.trim() : null,
    branch: branch.status === 'ok' ? branch.stdout.trim() : null,
    dirty_files: dirty.status === 'ok' ? dirty.stdout.trim().split('\n').filter(Boolean) : [],
    is_git: head.status === 'ok',
  };
}

function cmdBackup() {
  const note = typeof arg('note') === 'string' ? arg('note') : 'manual';
  const cfg = config();
  const info = gitInfo();
  const ts = stamp();
  const base = path.join(AGENT_DIR, 'backups', ts + '-' + note.replace(/[^a-z0-9\-_]+/gi, '-').slice(0, 40));
  fs.mkdirSync(base, { recursive: true });

  const manifest = {
    created_at: now(), note, git: info, root: ROOT,
    files: walk(ROOT, [], cfg.ignore).map((f) => ({ path: f, bytes: fs.statSync(path.join(ROOT, f)).size })),
  };
  fs.writeFileSync(path.join(base, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');

  // A tar of the working tree is the restore point. git users also get a bundle
  // when there is history, so branches and tags survive independently.
  const tar = run('tar', ['-czf', path.join(base, 'tree.tar.gz'),
    '--exclude=node_modules', '--exclude=.git', '--exclude=.agent/backups',
    '--exclude=build', '--exclude=dist', '--exclude=.gradle', '.']);
  let bundle = null;
  if (info.is_git) {
    const b = run('git', ['bundle', 'create', path.join(base, 'repo.bundle'), '--all']);
    bundle = b.status === 'ok' ? 'repo.bundle' : 'git bundle failed: ' + (b.stderr || '').trim().slice(0, 200);
  }
  const ok = tar.status === 'ok';
  log(JSON.stringify({
    snapshot: path.relative(ROOT, base),
    files: manifest.files.length,
    bytes: manifest.files.reduce((n, f) => n + f.bytes, 0),
    commit: info.head, branch: info.branch, dirty_files: info.dirty_files.length,
    tree_archive: ok ? 'tree.tar.gz' : 'FAILED: ' + tar.stderr.slice(0, 200),
    repo_bundle: bundle,
    verified: ok && fs.existsSync(path.join(base, 'tree.tar.gz')) &&
      fs.statSync(path.join(base, 'tree.tar.gz')).size > 0,
  }, null, 2));
  process.exit(ok ? 0 : 1);
}

function cmdBackups() {
  ensureAgentDir();
  const dirs = fs.readdirSync(path.join(AGENT_DIR, 'backups')).sort();
  if (!dirs.length) return log('no snapshots yet');
  for (const d of dirs) {
    const mf = path.join(AGENT_DIR, 'backups', d, 'manifest.json');
    const m = fs.existsSync(mf) ? JSON.parse(fs.readFileSync(mf, 'utf8')) : {};
    log(`${d}  files=${m.files?.length ?? '?'}  commit=${m.git?.head?.slice(0, 8) ?? 'none'}  note=${m.note}`);
  }
}

function cmdRestoreCheck() {
  const target = rest()[0] || die('restore-check needs a file path');
  ensureAgentDir();
  const dirs = fs.readdirSync(path.join(AGENT_DIR, 'backups')).sort();
  if (!dirs.length) die('no snapshots');
  const latest = path.join(AGENT_DIR, 'backups', dirs[dirs.length - 1], 'tree.tar.gz');
  const tmp = fs.mkdtempSync(path.join(process.env.TMPDIR || '/tmp', 'agent-restore-'));
  let r = run('tar', ['-xzf', latest, '-C', tmp, target]);
  if (r.status !== 'ok') r = run('tar', ['-xzf', latest, '-C', tmp, './' + target]);
  if (r.status !== 'ok') die('could not extract ' + target + ' from snapshot: ' + r.stderr.slice(0, 300));
  const d = run('diff', ['-u', path.join(tmp, target), path.join(ROOT, target)]);
  log(d.stdout || `no difference between snapshot and current ${target}`);
  log(`\nsnapshot file is at ${path.join(tmp, target)} (nothing was overwritten)`);
}

// --------------------------------------------------------------------- plan
function planPath() { return path.join(AGENT_DIR, 'plan.json'); }

function renderPlan(plan) {
  const lines = [`# خطة العمل — ${plan.goal}`, '', `أُنشئت: ${plan.created_at}`, ''];
  for (const s of plan.steps) {
    const mark = s.status === 'done' ? '[x]' : s.status === 'failed' ? '[!]' : '[ ]';
    lines.push(`${mark} **${s.id}** ${s.title}`);
    if (s.why) lines.push(`    - لماذا: ${s.why}`);
    if (s.done_when) lines.push(`    - معيار الإنجاز: ${s.done_when}`);
    if (s.verify) lines.push(`    - التحقق: ${s.verify}`);
    if (s.status !== 'pending') lines.push(`    - الحالة: ${s.status}${s.evidence ? ' — الدليل: ' + s.evidence : ''}`);
    lines.push('');
  }
  const done = plan.steps.filter((s) => s.status === 'done').length;
  lines.push(`التقدم: ${done}/${plan.steps.length}`);
  return lines.join('\n') + '\n';
}
function savePlan(plan) {
  plan.updated_at = now();
  fs.writeFileSync(planPath(), JSON.stringify(plan, null, 2) + '\n');
  fs.writeFileSync(path.join(AGENT_DIR, 'plan.md'), renderPlan(plan));
}
function loadPlan() {
  if (!fs.existsSync(planPath())) die('no plan yet: run `plan --goal ... --file plan.json`');
  return JSON.parse(fs.readFileSync(planPath(), 'utf8'));
}

function cmdPlan() {
  ensureAgentDir();
  const sub = rest()[0];
  if (sub === 'status') {
    const p = loadPlan();
    log(renderPlan(p));
    return;
  }
  if (sub === 'done' || sub === 'fail') {
    const id = rest()[1] || die('plan ' + sub + ' needs a step id');
    const evidence = arg('evidence');
    if (!evidence || evidence === true) die('refusing to mark a step without --evidence: a step is done only with proof');
    const p = loadPlan();
    const step = p.steps.find((s) => s.id === id) || die('unknown step ' + id);
    step.status = sub === 'done' ? 'done' : 'failed';
    step.evidence = String(evidence);
    step.closed_at = now();
    savePlan(p);
    log(`step ${id} -> ${step.status}`);
    return;
  }
  const goal = arg('goal');
  if (!goal || goal === true) die('plan needs --goal');
  const file = arg('file');
  let steps = [];
  if (file && file !== true) {
    const raw = JSON.parse(fs.readFileSync(path.resolve(ROOT, file), 'utf8'));
    steps = Array.isArray(raw) ? raw : raw.steps;
  }
  steps = (steps || []).map((s, i) => ({
    id: String(s.id ?? 'S' + (i + 1)), title: String(s.title || ''), why: s.why || '', done_when: s.done_when || '',
    verify: s.verify || '', status: 'pending',
  }));
  if (!steps.length) die('plan file produced no steps');
  const plan = { goal: String(goal), created_at: now(), steps };
  savePlan(plan);
  log(renderPlan(plan));
}

// --------------------------------------------------------------------- gate
function checksForNode() {
  const checks = [];
  const files = walk(ROOT, [], ['node_modules', '.git', '.agent', 'build', 'dist', 'android'])
    .filter((f) => /\.(c|m)?js$/.test(f) && !/\.test\.(c|m)?js$/.test(f));
  for (const f of files) {
    checks.push({ id: 'syntax:' + f, kind: 'syntax', run: () => run('node', ['--check', f]) });
  }
  let pkg = {};
  try { pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')); } catch { /* reported below */ }
  if (pkg.scripts?.test) {
    checks.push({ id: 'unit-tests', kind: 'test', run: () => run('npm', ['test', '--silent'], { timeout: 300000 }) });
  } else {
    checks.push({ id: 'unit-tests', kind: 'test', skip: 'package.json has no test script' });
  }
  return checks;
}
function checksForFlutter() {
  return [
    { id: 'flutter-analyze', kind: 'static', run: () => run('flutter', ['analyze'], { timeout: 300000 }) },
    { id: 'flutter-test', kind: 'test', run: () => run('flutter', ['test'], { timeout: 600000 }) },
  ];
}
function checksForAndroid(quick) {
  const gradlew = fs.existsSync(path.join(ROOT, 'gradlew')) ? './gradlew'
    : fs.existsSync(path.join(ROOT, 'android/gradlew')) ? './android/gradlew' : null;
  if (!gradlew) return [{ id: 'android-build', kind: 'build', skip: 'no gradlew wrapper in project root or android/' }];
  const cwd = gradlew.startsWith('./android') ? path.join(ROOT, 'android') : ROOT;
  if (quick) return [{ id: 'android-unit', kind: 'test', run: () => run(gradlew, ['-q', 'testDebugUnitTest'], { cwd, timeout: 600000 }) }];
  return [{ id: 'android-build', kind: 'build', run: () => run(gradlew, ['-q', 'assembleDebug'], { cwd, timeout: 900000 }) }];
}

// Project contracts: the rules that catch this project's own recurring bugs.
function contractChecks(profileName) {
  if (!profileName) return [];
  const dirs = [path.join(path.dirname(fileURLToPath(import.meta.url)), 'profiles'), path.join(AGENT_DIR, 'profiles')];
  let prof = null;
  if (path.isAbsolute(profileName) && fs.existsSync(profileName)) {
    prof = { file: profileName, data: JSON.parse(fs.readFileSync(profileName, 'utf8')) };
  }
  for (const d of dirs) {
    if (prof) break;
    const p = path.join(d, profileName.endsWith('.json') ? profileName : profileName + '.json');
    if (fs.existsSync(p) && fs.statSync(p).isFile()) { prof = { file: p, data: JSON.parse(fs.readFileSync(p, 'utf8')) }; break; }
  }
  if (!prof) return [{ id: 'profile:' + profileName, kind: 'contract', skip: 'profile not found' }];
  const read = (f) => {
    if (!f) return '';
    const p = path.join(ROOT, f);
    try { return fs.statSync(p).isFile() ? fs.readFileSync(p, 'utf8') : ''; } catch { return ''; }
  };
  return (prof.data.rules || []).map((rule, i) => ({
    id: 'contract:' + (rule.name || rule.type + '-' + i), kind: 'contract',
    run: () => {
      const problems = applyRule(rule, read);
      return { status: problems.length ? 'fail' : 'ok', exit: problems.length ? 1 : 0, command: 'rule:' + rule.type, stdout: problems.join('\n'), stderr: '', ms: 0 };
    },
  }));
}

function applyRule(rule, read) {
  const out = [];
  const js = read(rule.js || '');
  const html = read(rule.html || '');
  switch (rule.type) {
    case 'ids-in-html': {
      const used = new Set([...js.matchAll(/\$\('([A-Za-z0-9_-]+)'\)/g)].map((m) => m[1]));
      for (const m of js.matchAll(/getElementById\('([A-Za-z0-9_-]+)'\)/g)) used.add(m[1]);
      const declared = new Set([...html.matchAll(/id="([A-Za-z0-9_-]+)"/g)].map((m) => m[1]));
      for (const id of used) if (!declared.has(id)) out.push(`js uses id "${id}" but ${rule.html} has no such element`);
      break;
    }
    case 'mode-pairs': {
      if (!js) out.push(`${rule.js} not found or empty`);
      if (!html) out.push(`${rule.html} not found or empty`);
      const buttons = new Set([...html.matchAll(/data-mode="([A-Za-z0-9_-]+)"/g)].map((m) => m[1]));
      const promptBlock = js.match(/const\s+prompts\s*=\s*\{([\s\S]*?)\};/);
      const labelsBlock = js.match(/const\s+names\s*=\s*\{([\s\S]*?)\};/);
      const keys = (b) => new Set(b ? [...b[1].matchAll(/([A-Za-z0-9_]+)\s*:/g)].map((m) => m[1]) : []);
      const prompts = keys(promptBlock), labels = keys(labelsBlock);
      for (const b of buttons) {
        if (!prompts.has(b)) out.push(`mode button "${b}" has no system prompt`);
        if (!labels.has(b)) out.push(`mode button "${b}" has no label`);
      }
      for (const p of prompts) if (!buttons.has(p)) out.push(`prompt "${p}" has no button in ${rule.html}`);
      break;
    }
    case 'api-routes': {
      if (!read(rule.js)) out.push(`${rule.js} not found or empty`);
      if (!read(rule.server)) out.push(`${rule.server} not found or empty`);
      // Any /api/... string literal in the client counts as a call: the app builds
      // URLs as state.server.replace(...)+'/api/chat', so matching around fetch()
      // would miss them.
      const called = new Set([...js.matchAll(/\/api\/([A-Za-z0-9_/-]+)/g)].map((m) => '/api/' + m[1]));
      const served = new Set([...read(rule.server || '').matchAll(/app\.(?:get|post|put|delete)\('(\/api\/[A-Za-z0-9_/-]+)'/g)].map((m) => m[1]));
      for (const c of called) if (!served.has(c)) out.push(`app calls ${c} but the server does not define it`);
      for (const s of served) if (!called.has(s)) out.push(`server defines ${s} but no client call uses it`);
      break;
    }
    case 'escaped-newline': {
      // Two backslashes before an n inside a quoted string ('\\n' in the file)
      // is a literal backslash-n that reaches the screen. The correct form is
      // '\n' in the file, which becomes a real line break. This project shipped
      // the wrong form twice, so the rule makes the next one impossible.
      const lines = js.split('\n');
      lines.forEach((line, i) => {
        if (/\\\\n/.test(line) && /(textContent|innerText|\.join\(|\+\s*'|value\s*[+=])/.test(line)) {
          out.push(`line ${i + 1}: literal \\n inside rendered text (shows as \\n on screen, not a line break)`);
        }
      });
      break;
    }
    case 'forbidden': {
      const src = read(rule.file || '');
      for (const pat of rule.patterns || []) {
        const re = new RegExp(pat, 'g');
        const hits = [...src.matchAll(re)];
        if (hits.length) out.push(`${rule.file}: pattern /${pat}/ matched ${hits.length}x`);
      }
      break;
    }
    case 'required': {
      const src = read(rule.file || '');
      for (const pat of rule.patterns || []) if (!new RegExp(pat).test(src)) out.push(`${rule.file}: required pattern /${pat}/ missing`);
      break;
    }
    default:
      out.push('unknown rule type ' + rule.type);
  }
  return out;
}

function runChecks(checks) {
  const results = [];
  for (const c of checks) {
    if (c.skip) { results.push({ id: c.id, kind: c.kind, status: 'skip', reason: c.skip }); continue; }
    let r;
    try { r = c.run(); } catch (e) { r = { status: 'fail', exit: 1, stdout: '', stderr: String(e), command: c.id, ms: 0 }; }
    if (r.status === 'missing') {
      results.push({ id: c.id, kind: c.kind, status: 'skip', reason: 'tool not installed: ' + r.command.split(' ')[0], command: r.command });
      continue;
    }
    results.push({
      id: c.id, kind: c.kind, status: r.status === 'ok' ? 'pass' : 'fail',
      command: r.command, exit: r.exit, ms: r.ms,
      output_tail: ((r.stdout || '') + (r.stderr || '')).trim().split('\n').slice(-12).join('\n'),
    });
  }
  return results;
}

function summarize(results) {
  const n = (s) => results.filter((r) => r.status === s).length;
  return { pass: n('pass'), fail: n('fail'), skip: n('skip'), total: results.length };
}

function cmdGate() {
  const cfg = config();
  const quick = has('quick');
  const stacks = detectStacks();
  if (!stacks.length) die('could not detect a project stack (no package.json / pubspec.yaml / gradle / index.html)');
  let checks = [];
  if (stacks.includes('node')) checks = checks.concat(checksForNode());
  if (stacks.includes('flutter')) checks = checks.concat(checksForFlutter());
  if (stacks.includes('android')) checks = checks.concat(checksForAndroid(quick));
  if (stacks.includes('web') && !stacks.includes('node')) {
    checks.push({ id: 'html-present', kind: 'syntax', run: () => ({ status: 'ok', exit: 0, command: 'exists index.html', stdout: '', stderr: '', ms: 0 }) });
  }
  const profile = arg('profile') !== undefined ? arg('profile') : cfg.profile;
  if (profile && profile !== true) checks = checks.concat(contractChecks(profile));

  const results = runChecks(checks);
  const sum = summarize(results);
  const report = { at: now(), root: ROOT, stacks, profile: profile || null, quick, summary: sum, results };
  fs.mkdirSync(path.join(AGENT_DIR, 'reports'), { recursive: true });
  const file = path.join(AGENT_DIR, 'reports', 'gate-' + stamp() + '.json');
  fs.writeFileSync(file, JSON.stringify(report, null, 2) + '\n');
  fs.writeFileSync(path.join(AGENT_DIR, 'reports', 'gate-latest.json'), JSON.stringify(report, null, 2) + '\n');

  if (has('json')) { log(JSON.stringify(report, null, 2)); }
  else {
    log(`stack: ${stacks.join(', ')}${profile ? '  profile: ' + profile : ''}${quick ? '  (quick)' : ''}`);
    for (const r of results) {
      const mark = r.status === 'pass' ? 'PASS' : r.status === 'fail' ? 'FAIL' : 'SKIP';
      log(`  ${mark}  ${r.id}${r.reason ? '  — ' + r.reason : ''}${r.status === 'fail' && r.output_tail ? '\n' + r.output_tail.split('\n').map((l) => '        ' + l).join('\n') : ''}`);
    }
    log(`\n${sum.pass} passed, ${sum.fail} failed, ${sum.skip} skipped (skipped checks are NOT passes)`);
    log('report: ' + path.relative(ROOT, file));
  }
  process.exit(sum.fail ? 1 : 0);
}

// ------------------------------------------------------------------- review
function changedFiles() {
  const info = gitInfo();
  if (!info.is_git) return walk(ROOT, [], ['node_modules', '.git', '.agent']).filter((f) => /\.(c|m)?js$|\.ts$|\.kt$|\.dart$|\.html$|\.json$/.test(f));
  const diff = run('git', ['diff', '--name-only', 'HEAD~1', 'HEAD']);
  const uncommitted = run('git', ['diff', '--name-only']);
  const staged = run('git', ['diff', '--name-only', '--cached']);
  const all = [diff, uncommitted, staged].map((r) => (r.status === 'ok' ? r.stdout : '')).join('\n');
  const files = [...new Set(all.split('\n').map((s) => s.trim()).filter(Boolean))]
    .filter((f) => fs.existsSync(path.join(ROOT, f)));
  return files.length ? files : walk(ROOT, [], ['node_modules', '.git', '.agent']).filter((f) => /\.(c|m)?js$|\.kt$|\.dart$|\.html$/.test(f));
}

const LENSES = {
  secrets: {
    title: 'أسرار ومفاتيح',
    patterns: [
      [/sk-[A-Za-z0-9]{20,}/g, 'high', 'مفتاح يشبه مفتاح OpenAI داخل الشيفرة'],
      [/ghp_[A-Za-z0-9]{20,}/g, 'high', 'GitHub token داخل الشيفرة'],
      [/AKIA[0-9A-Z]{16}/g, 'high', 'AWS access key داخل الشيفرة'],
      [/-----BEGIN (?:RSA |EC )?PRIVATE KEY-----/g, 'high', 'مفتاح خاص داخل الشيفرة'],
      [/(api[_-]?key|secret|password)\s*[:=]\s*['"][^'"]{8,}['"]/gi, 'medium', 'قيمة سرية مكتوبة مباشرة'],
    ],
  },
  security: {
    title: 'أمان التنفيذ',
    patterns: [
      [/\beval\s*\(/g, 'high', 'استخدام eval'],
      [/new\s+Function\s*\(/g, 'high', 'توليد دالة من نص'],
      [/innerHTML\s*=\s*[^'";]*(?:\+|\$\{)/g, 'medium', 'إدخال HTML مبني على متغير (خطر XSS)'],
      [/\bhttp:\/\//g, 'medium', 'رابط غير مشفر'],
      [/dangerouslySetInnerHTML/g, 'medium', 'إدخال HTML خام'],
    ],
  },
  correctness: {
    title: 'صحة التنفيذ',
    patterns: [
      [/\\\\n/g, 'medium', 'newline مهرّب داخل نص (يظهر حرفياً \\n)'],
      [/catch\s*\([^)]*\)\s*\{\s*\}/g, 'medium', 'catch فارغ يخفي الخطأ'],
      [/\bTODO\b|\bFIXME\b/g, 'low', 'عمل مؤجل معلَّم في الكود'],
      [/\.then\s*\([^)]*\)\s*;?\s*$/gm, 'low', 'promise بدون catch ظاهر'],
    ],
  },
  tests: {
    title: 'تغطية الاختبار',
    patterns: [],
    custom: (files) => {
      const out = [];
      const src = files.filter((f) => /\.(c|m)?js$/.test(f) && !/\.test\./.test(f) && !/node_modules/.test(f));
      const tests = walk(ROOT, [], ['node_modules', '.git', '.agent']).filter((f) => /\.test\.(c|m)?js$/.test(f));
      const testText = tests.map((t) => fs.readFileSync(path.join(ROOT, t), 'utf8')).join('\n');
      for (const f of src) {
        const base = path.basename(f).replace(/\.(c|m)?js$/, '');
        if (base && !new RegExp(base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).test(testText)) {
          out.push({ file: f, severity: 'low', message: `لا يوجد اختبار يذكر ${base} (${tests.length} ملف اختبار في المشروع)` });
        }
      }
      return out;
    },
  },
  deps: {
    title: 'الاعتماديات',
    patterns: [],
    custom: (files) => {
      const out = [];
      if (!files.includes('package.json')) return out;
      const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
      for (const [name, v] of Object.entries({ ...pkg.dependencies, ...pkg.devDependencies })) {
        if (v === '*' || v === 'latest' || v === '') out.push({ file: 'package.json', severity: 'medium', message: `${name} بدون نسخة مثبتة (${v})` });
      }
      return out;
    },
  },
};

function refute(finding) {
  const p = path.join(ROOT, finding.file);
  let text = '';
  try { text = fs.readFileSync(p, 'utf8'); } catch { return 'الملف لم يعد موجوداً'; }
  const line = text.split('\n')[finding.line - 1];
  if (line === undefined) return 'رقم السطر لم يعد موجوداً (الملف تغيّر)';
  const trimmed = line.trim();
  if (/^(\/\/|\*|\/\*|#)/.test(trimmed)) return 'السطر تعليق وليس كوداً منفذاً';
  const idx = line.indexOf(finding.evidence || '');
  if (finding.evidence && idx > -1) {
    const before = line.slice(0, idx);
    const slashes = before.lastIndexOf('//');
    const quoteBefore = (before.match(/'/g) || []).length;
    if (slashes > -1 && quoteBefore % 2 === 0) return 'النص داخل تعليق في نفس السطر';
  }
  if (/\.test\.|\.spec\./.test(finding.file) && /secret|key|token/i.test(finding.message)) {
    return 'داخل ملف اختبار: قيمة وهمية مقصودة';
  }
  return null;
}

function cmdReview() {
  ensureAgentDir();
  const files = changedFiles();
  const useDiff = has('diff');
  const findings = [];
  for (const [name, lens] of Object.entries(LENSES)) {
    if (lens.custom) {
      for (const f of lens.custom(files)) findings.push({ lens: name, ...f });
      continue;
    }
    for (const f of files) {
      let text = '';
      try { text = fs.readFileSync(path.join(ROOT, f), 'utf8'); } catch { continue; }
      const lines = text.split('\n');
      for (const [re, severity, message] of lens.patterns) {
        lines.forEach((line, i) => {
          re.lastIndex = 0;
          if (re.test(line)) findings.push({ lens: name, file: f, line: i + 1, severity, message, evidence: line.trim().slice(0, 160) });
        });
      }
    }
  }
  const order = { high: 0, medium: 1, low: 2 };
  findings.sort((a, b) => (order[a.severity] - order[b.severity]) || a.file.localeCompare(b.file) || (a.line || 0) - (b.line || 0));

  // Adversarial verification: every finding above `low` has to survive a second
  // look before it can block. This is the Verify phase of ECC's orch-review:
  // a reviewer that cannot be argued with is a reviewer that cries wolf.
  let refuted = [];
  if (has('verify')) {
    refuted = [];
    for (const f of findings) {
      if (f.severity === 'low' || !f.line) continue;
      const r = refute(f);
      f.verified = !r;
      if (r) { f.refuted_because = r; refuted.push(f); }
    }
  }
  const blocking = findings.filter((f) => f.severity === 'high' && f.verified !== false);
  const counts = { high: 0, medium: 0, low: 0 };
  for (const f of findings) if (f.verified !== false) counts[f.severity]++;
  const verdict = blocking.length ? 'BLOCK' : counts.medium ? 'REVIEW' : 'CLEAR';

  const report = { at: now(), files_reviewed: files, lenses: Object.keys(LENSES), scope: useDiff ? 'changed-files' : 'all-source', counts, verdict, verified: has('verify'), refuted: refuted.map((f) => ({ file: f.file, line: f.line, message: f.message, because: f.refuted_because })), findings };
  const file = path.join(AGENT_DIR, 'reviews', 'review-' + stamp() + '.json');
  fs.writeFileSync(file, JSON.stringify(report, null, 2) + '\n');
  fs.writeFileSync(path.join(AGENT_DIR, 'reviews', 'review-latest.json'), JSON.stringify(report, null, 2) + '\n');

  if (has('json')) log(JSON.stringify(report, null, 2));
  else {
    log(`reviewed ${files.length} file(s) with ${Object.keys(LENSES).length} lenses — verdict: ${verdict}`);
    for (const [name, lens] of Object.entries(LENSES)) {
      const mine = findings.filter((f) => f.lens === name);
      if (!mine.length) { log(`  ${lens.title}: نظيف`); continue; }
      log(`  ${lens.title}: ${mine.length}`);
      for (const f of mine.slice(0, 12)) log(`    [${f.severity}] ${f.file}${f.line ? ':' + f.line : ''} — ${f.message}`);
      if (mine.length > 12) log(`    ... و${mine.length - 12} أخرى`);
    }
    log('\nreport: ' + path.relative(ROOT, file));
  }
  process.exit(counts.high ? 1 : 0);
}

// ------------------------------------------------------------------- memory
function memPath() { return path.join(AGENT_DIR, 'memory.jsonl'); }
function memRead() {
  ensureAgentDir();
  return fs.readFileSync(memPath(), 'utf8').split('\n').filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
}
function cmdMemory() {
  ensureAgentDir();
  const sub = rest()[0];
  if (sub === 'add') {
    const key = arg('key'); const text = arg('text') || rest().slice(1).join(' ');
    if (!key || key === true) die('memory add needs --key');
    if (!text || text === true) die('memory add needs --text');
    const entry = { ts: now(), key: String(key), kind: String(arg('kind', 'fact')), text: String(text), source: String(arg('source', 'agent')) };
    fs.appendFileSync(memPath(), JSON.stringify(entry) + '\n');
    log(`remembered ${entry.key} (${entry.kind})`);
    return;
  }
  if (sub === 'search') {
    const q = rest().slice(1).join(' ').toLowerCase() || die('memory search needs a query');
    const hits = memRead().map((e) => {
      const hay = (e.key + ' ' + e.text + ' ' + e.kind).toLowerCase();
      let score = 0;
      for (const term of q.split(/\s+/).filter(Boolean)) if (hay.includes(term)) score += 1;
      return { e, score };
    }).filter((x) => x.score > 0).sort((a, b) => b.score - a.score || (a.e.ts < b.e.ts ? 1 : -1));
    if (!hits.length) return log('لا يوجد ما يطابق: ' + q);
    for (const { e } of hits.slice(0, 15)) log(`[${e.kind}] ${e.key} — ${e.text}  (${e.ts.slice(0, 10)}, ${e.source})`);
    return;
  }
  if (sub === 'context') {
    const budget = Number(arg('budget', 1500)) || 1500;
    const all = memRead();
    const decisions = all.filter((e) => e.kind === 'decision' || e.kind === 'gotcha');
    const recent = all.slice(-25);
    const pick = [...decisions.slice(-15), ...recent.filter((r) => !decisions.includes(r))];
    const lines = ['# ذاكرة المشروع', ''];
    let used = 0;
    for (const e of pick.reverse()) {
      const line = `- [${e.kind}] ${e.key}: ${e.text}`;
      if (used + line.length > budget) break;
      used += line.length; lines.push(line);
    }
    lines.push('', `(${all.length} entries total, ${used} chars shown)`);
    log(lines.join('\n'));
    return;
  }
  log('usage: memory add|search|context');
}

// ------------------------------------------------------------------ fixloop
function classify(failures) {
  const out = [];
  for (const f of failures) {
    const tail = f.output_tail || '';
    let kind = 'unknown';
    if (/SyntaxError|Unexpected token|Unexpected end of input/.test(tail)) kind = 'syntax';
    else if (f.kind === 'test') kind = 'test';
    else if (f.kind === 'contract') kind = 'contract';
    else if (f.kind === 'build') kind = 'build';
    const loc = (tail.match(/([A-Za-z0-9_./-]+\.(?:js|mjs|ts|kt|dart|json|html)):(\d+)/) || [])[0] || null;
    out.push({ check: f.id, kind, location: loc, hint: tail.split('\n').filter(Boolean).slice(0, 4) });
  }
  return out;
}

function cmdFixloop() {
  const max = Number(arg('max', 3)) || 3;
  const attempts = [];
  let lastFail = null;
  for (let i = 1; i <= max; i++) {
    const cfg = config();
    const stacks = detectStacks();
    let checks = [];
    if (stacks.includes('node')) checks = checks.concat(checksForNode());
    if (stacks.includes('flutter')) checks = checks.concat(checksForFlutter());
    if (stacks.includes('android')) checks = checks.concat(checksForAndroid(true));
    if (cfg.profile) checks = checks.concat(contractChecks(cfg.profile));
    const results = runChecks(checks);
    const fails = results.filter((r) => r.status === 'fail');
    attempts.push({ attempt: i, at: now(), summary: summarize(results), failures: classify(fails) });
    log(`attempt ${i}: ${summarize(results).pass} pass / ${fails.length} fail / ${summarize(results).skip} skip`);
    if (!fails.length) {
      log('gate is green. nothing to fix.');
      break;
    }
    for (const c of classify(fails)) log(`  -> ${c.check} (${c.kind})${c.location ? ' at ' + c.location : ''}\n     ${c.hint.join('\n     ')}`);
    lastFail = fails;
    if (i < max) log('  apply the fix, then run fixloop again (this run cannot edit code on its own).');
    break; // one diagnosis per run: the loop is closed by a human or agent change
  }
  const report = { at: now(), max, attempts, status: lastFail ? 'blocked-on-fix' : 'green' };
  fs.writeFileSync(path.join(AGENT_DIR, 'reports', 'fixloop-' + stamp() + '.json'), JSON.stringify(report, null, 2) + '\n');
  process.exit(lastFail ? 1 : 0);
}

// ------------------------------------------------------------------- status
function cmdStatus() {
  const cfg = config();
  const planFile = planPath();
  log('project: ' + ROOT);
  log('stacks: ' + (detectStacks().join(', ') || 'none detected') + '  profile: ' + (cfg.profile || 'none'));
  if (fs.existsSync(planFile)) {
    const p = JSON.parse(fs.readFileSync(planFile, 'utf8'));
    const done = p.steps.filter((s) => s.status === 'done').length;
    log(`plan: ${done}/${p.steps.length} done — ${p.goal}`);
    for (const s of p.steps) if (s.status !== 'done') log(`  [${s.status}] ${s.id} ${s.title}`);
  } else log('plan: none');
  const g = path.join(AGENT_DIR, 'reports', 'gate-latest.json');
  if (fs.existsSync(g)) {
    const r = JSON.parse(fs.readFileSync(g, 'utf8'));
    log(`last gate: ${r.at} — ${r.summary.pass} pass / ${r.summary.fail} fail / ${r.summary.skip} skip`);
  }
  const rv = path.join(AGENT_DIR, 'reviews', 'review-latest.json');
  if (fs.existsSync(rv)) {
    const r = JSON.parse(fs.readFileSync(rv, 'utf8'));
    log(`last review: ${r.at} — ${r.verdict} (high ${r.counts.high}, medium ${r.counts.medium}, low ${r.counts.low})`);
  }
  log('memory: ' + memRead().length + ' entries');
  const b = path.join(AGENT_DIR, 'backups');
  log('backups: ' + (fs.existsSync(b) ? fs.readdirSync(b).length : 0));
}

// --------------------------------------------------------------------- main
switch (cmd) {
  case 'init': ensureAgentDir(); log('created ' + path.relative(ROOT, AGENT_DIR)); break;
  case 'backup': cmdBackup(); break;
  case 'backups': cmdBackups(); break;
  case 'restore-check': cmdRestoreCheck(); break;
  case 'plan': cmdPlan(); break;
  case 'gate': cmdGate(); break;
  case 'profile': {
    const c = config();
    const name = rest()[0] || 'none';
    c.profile = name === 'none' ? null : name;
    saveConfig(c);
    log('profile: ' + (c.profile || 'none'));
    break;
  }
  case 'review': cmdReview(); break;
  case 'memory': cmdMemory(); break;
  case 'fixloop': cmdFixloop(); break;
  case 'status': cmdStatus(); break;
  default:
    log(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('*/')[0].replace(/^#!.*\n/, ''));
    process.exit(2);
}
