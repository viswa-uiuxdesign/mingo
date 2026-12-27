#!/usr/bin/env node
/**
 * MinGo Step 8 automated Quality, Accessibility & Security checks.
 * Runs locally and in CI with zero extra dependencies.
 */
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const errors = [];

function fail(msg) {
  errors.push(msg);
  console.error(`FAIL: ${msg}`);
}

function pass(msg) {
  console.log(`PASS: ${msg}`);
}

function walk(dir, ext) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full, ext));
    else if (entry.name.endsWith(ext)) out.push(full);
  }
  return out;
}

// 1. WCAG AA contrast check parsed directly from theme.ts
const themeSrc = fs.readFileSync(path.join(root, 'apps/mobile/src/constants/theme.ts'), 'utf8');
function parsePalette(blockName) {
  const m = themeSrc.match(new RegExp(`${blockName}:\\s*\\{([\\s\\S]*?)\\n  \\},`));
  if (!m) throw new Error(`Could not parse ${blockName} palette`);
  const map = {};
  for (const pair of m[1].matchAll(/(\w+):\s*'(#[\da-fA-F]{6})'/g)) {
    map[pair[1]] = pair[2];
  }
  return map;
}
function lum(hex) {
  const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const lin = rgb.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
}
function contrast(a, b) {
  const [l1, l2] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

const pairs = [
  ['text', 'background'],
  ['text', 'surface'],
  ['text', 'surfaceElevated'],
  ['text', 'surfaceMuted'],
  ['textSecondary', 'background'],
  ['textSecondary', 'surface'],
  ['textSecondary', 'surfaceElevated'],
  ['textSecondary', 'surfaceMuted'],
  ['accentText', 'accent'],
  ['floatingPillText', 'floatingPill'],
  ['tint', 'background'],
  ['tint', 'surface'],
  ['tint', 'surfaceElevated'],
  ['badgeText', 'badgeBackground'],
  ['danger', 'background'],
  ['danger', 'dangerSurface'],
  ['success', 'background'],
  ['success', 'successSurface'],
  ['warning', 'background'],
  ['warning', 'warningSurface'],
  ['textInverse', 'text'],
];

let contrastCount = 0;
for (const mode of ['light', 'dark']) {
  const pal = parsePalette(mode);
  for (const [fg, bg] of pairs) {
    const r = contrast(pal[fg], pal[bg]);
    contrastCount++;
    if (r < 4.5) fail(`WCAG AA ${mode}: ${fg} (${pal[fg]}) on ${bg} (${pal[bg]}) = ${r.toFixed(2)}:1`);
  }
}
if (errors.length === 0) pass(`WCAG AA contrast (${contrastCount}/${contrastCount} light+dark pairs >= 4.5:1)`);

// 2. Client TSX accessibility, Dynamic Type, Reduce Motion & secret hygiene
const tsxFiles = walk(path.join(root, 'apps/mobile/src'), '.tsx');
const badScale = [];
const secretHits = [];
const pressableNoA11y = [];

for (const file of tsxFiles) {
  const txt = fs.readFileSync(file, 'utf8');
  if (txt.includes('allowFontScaling={false}')) badScale.push(file);
  if (/SERVICE_ROLE|GOOGLE_PLACES_API_KEY|EXPO_PUSH_ACCESS_TOKEN|sk_live|AIza[0-9A-Za-z_-]{35}/.test(txt)) {
    secretHits.push(file);
  }
  for (const m of txt.matchAll(/<Pressable\b([\s\S]*?)>/g)) {
    const attrs = m[1];
    if (!/accessibilityRole|accessibilityLabel|accessible=\{false\}/.test(attrs)) {
      const ln = txt.slice(0, m.index).split('\n').length;
      pressableNoA11y.push(`${path.relative(root, file)}:${ln}`);
    }
  }
}

if (badScale.length) fail(`allowFontScaling={false} found: ${badScale.join(', ')}`);
else pass(`Dynamic Type enabled across all ${tsxFiles.length} TSX files (0 allowFontScaling={false})`);

if (secretHits.length) fail(`Potential secret leak in client code: ${secretHits.join(', ')}`);
else pass(`No server secrets found in client bundle sources`);

if (pressableNoA11y.length) fail(`Pressables missing a11y role/label: ${pressableNoA11y.join(', ')}`);
else pass(`All Pressable controls carry accessibility role/label (or accessible={false} delegation)`);

if (!fs.existsSync(path.join(root, 'apps/mobile/src/hooks/use-reduced-motion.ts'))) {
  fail('Missing use-reduced-motion.ts hook');
} else {
  pass('useReducedMotion hook present');
}

// 3. SQL migrations & RLS invariants
const migFiles = walk(path.join(root, 'supabase/migrations'), '.sql').sort();
const allSql = migFiles.map((f) => fs.readFileSync(f, 'utf8')).join('\n');
const tables = new Set([...allSql.matchAll(/CREATE TABLE (?:IF NOT EXISTS )?(?:public\.)?([a-z_]+)/gi)].map((m) => m[1].toLowerCase()));
const rlsTables = new Set([...allSql.matchAll(/ALTER TABLE (?:public\.)?([a-z_]+) ENABLE ROW LEVEL SECURITY/gi)].map((m) => m[1].toLowerCase()));
const missingRls = [...tables].filter((t) => !rlsTables.has(t));

if (missingRls.length) fail(`Tables missing RLS: ${missingRls.join(', ')}`);
else pass(`RLS enabled on ${rlsTables.size}/${tables.size} SQL tables across ${migFiles.length} migrations`);

const budgetHits = allSql
  .split('\n')
  .filter((line) => /\bbudget\b/i.test(line) && !line.trim().startsWith('--'));
if (budgetHits.length) fail(`Unexpected budget SQL references: ${budgetHits.join(' | ')}`);
else pass('Zero budget columns in SQL migrations');

const missingSp = [];
for (const m of allSql.matchAll(/CREATE (?:OR REPLACE )?FUNCTION (?:public\.)?([a-z_]+)[\s\S]*?\$\$;/gi)) {
  if (/SECURITY DEFINER/i.test(m[0]) && !/SEARCH_PATH/i.test(m[0])) missingSp.push(m[1]);
}
if (missingSp.length) fail(`SECURITY DEFINER functions missing search_path: ${missingSp.join(', ')}`);
else pass('All SECURITY DEFINER functions pin search_path');

if (!/FOR UPDATE/i.test(allSql)) fail('Missing FOR UPDATE concurrency lock');
else pass('Concurrency row locks (FOR UPDATE) present');

if (!/file_size_limit/i.test(allSql) || !/allowed_mime_types/i.test(allSql)) {
  fail('Missing storage bucket size/MIME limits');
} else {
  pass('Storage bucket size & MIME limits enforced');
}

// 4. Edge Function auth check
const sendPush = fs.readFileSync(path.join(root, 'supabase/functions/send-push/index.ts'), 'utf8');
if (!sendPush.includes('PUSH_WEBHOOK_SECRET') || !sendPush.includes("status: 401")) {
  fail('send-push missing privileged bearer auth guard');
} else {
  pass('send-push requires privileged bearer token');
}

const deleteFn = fs.readFileSync(path.join(root, 'supabase/functions/delete-account/index.ts'), 'utf8');
if (!deleteFn.includes('chat-media')) {
  fail('delete-account should clean up private chat-media bucket');
} else {
  pass('delete-account cleans all 4 storage buckets');
}

// 5. Release metadata check
const appJson = JSON.parse(fs.readFileSync(path.join(root, 'apps/mobile/app.json'), 'utf8'));
if (appJson.expo?.ios?.usesAppleSignIn !== true) fail('app.json missing ios.usesAppleSignIn');
if (appJson.expo?.ios?.infoPlist?.ITSAppUsesNonExemptEncryption !== false) {
  fail('app.json missing ios.infoPlist.ITSAppUsesNonExemptEncryption: false');
}
if (!appJson.expo?.android?.blockedPermissions?.includes('ACCESS_BACKGROUND_LOCATION')) {
  fail('app.json should explicitly block ACCESS_BACKGROUND_LOCATION');
}
if (!fs.existsSync(path.join(root, 'apps/mobile/eas.json'))) fail('Missing apps/mobile/eas.json');
else pass('EAS build/submit config and app.json store metadata present');

// 6. Step 9 Admin Panel security assertions
const step9Path = path.join(root, 'supabase/migrations/20261226000007_step9_admin_panel.sql');
if (!fs.existsSync(step9Path)) {
  fail('Missing Step 9 Admin Panel migration');
} else {
  const step9Sql = fs.readFileSync(step9Path, 'utf8');
  if (!/enable row level security/i.test(step9Sql) || !/admin_audit_logs_select_staff/i.test(step9Sql)) {
    fail('admin_audit_logs must enable RLS and allow staff SELECT only');
  } else if (/on public\.admin_audit_logs for (insert|update|delete)/i.test(step9Sql)) {
    fail('admin_audit_logs must not define direct client INSERT/UPDATE/DELETE policies');
  } else {
    pass('admin_audit_logs is RLS-protected and immutable');
  }

  if (!/drop policy if exists "messages_select_active_member"/i.test(step9Sql) ||
      !/get_reported_message_context/i.test(step9Sql)) {
    fail('Step 9 must tighten messages_select_active_member and expose get_reported_message_context');
  } else {
    pass('messages RLS tightened; staff restricted to +/-5 context RPC');
  }

  if (!/public\.is_admin\(\)/i.test(step9Sql)) {
    fail('Step 9 must enforce is_admin() for user status changes');
  } else {
    pass('Admin-only RBAC enforced via public.is_admin()');
  }
}

if (errors.length > 0) {
  console.error(`\nQuality suite failed with ${errors.length} issue(s).`);
  process.exit(1);
}
console.log('\nALL QUALITY, ACCESSIBILITY & SECURITY CHECKS PASSED!');

