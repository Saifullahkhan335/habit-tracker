#!/usr/bin/env node
//
// Applies supabase/migrations/*.sql to the project in EXPO_PUBLIC_SUPABASE_URL.
//
// The app ships only the anon key (see .env.example), which can't run DDL —
// schema changes need a personal access token:
//
//   SUPABASE_ACCESS_TOKEN=sbp_... node scripts/apply-migrations.mjs
//
//   Create one at https://supabase.com/dashboard/account/tokens.
//   The token is used for this one command and never written to disk.
//
// Runs every migration in filename order by default, or just the ones named:
//
//   node scripts/apply-migrations.mjs 0003_habit_deletions.sql
//
// Safe to re-run — the migrations are written to be idempotent.

import { readFileSync, readdirSync } from 'node:fs';

function loadEnvFile(path) {
  const out = {};
  try {
    for (const line of readFileSync(path, 'utf8').split('\n')) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
      if (m) out[m[1]] = m[2].replace(/^["']|["']$/g, '');
    }
  } catch {
    /* no .env, fall back to the environment */
  }
  return out;
}

const fileEnv = loadEnvFile(new URL('../.env', import.meta.url));
const pick = (k) => process.env[k] ?? fileEnv[k];

const url = pick('EXPO_PUBLIC_SUPABASE_URL');
const accessToken = pick('SUPABASE_ACCESS_TOKEN');

if (!url) {
  console.error('Missing EXPO_PUBLIC_SUPABASE_URL (checked the environment and .env).');
  process.exit(1);
}

const projectRef = new URL(url).hostname.split('.')[0];

if (!accessToken) {
  console.error(
    [
      'Missing SUPABASE_ACCESS_TOKEN. Create a personal access token at',
      'https://supabase.com/dashboard/account/tokens, then:',
      '',
      '  SUPABASE_ACCESS_TOKEN=sbp_... node scripts/apply-migrations.mjs',
      '',
      `Project: ${projectRef}`,
    ].join('\n')
  );
  process.exit(1);
}

const dir = new URL('../supabase/migrations/', import.meta.url);
const requested = process.argv.slice(2);
const files = (
  requested.length > 0 ? requested : readdirSync(dir).filter((f) => f.endsWith('.sql')).sort()
);

async function runSql(name) {
  const sql = readFileSync(new URL(name, dir), 'utf8');
  const res = await fetch(`https://api.supabase.com/v1/projects/${projectRef}/database/query`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ query: sql }),
  });
  if (!res.ok) {
    throw new Error(`${name} failed (${res.status}): ${await res.text()}`);
  }
  console.log(`Applied ${name}`);
}

try {
  for (const name of files) await runSql(name);
  console.log(`\nDone — ${projectRef} is up to date.`);
} catch (err) {
  console.error(`\n${err.message}`);
  process.exit(1);
}
