#!/usr/bin/env node
//
// Sets up profile-picture storage: the `avatars` bucket plus the row-level
// security policies that scope each user to their own folder.
//
// The app can never do this itself — it only ever ships the anon key (see
// .env.example), and both operations need elevated credentials.
//
// Preferred, does everything in one command:
//
//   SUPABASE_ACCESS_TOKEN=sbp_... node scripts/setup-supabase-storage.mjs
//
//   Create that token at https://supabase.com/dashboard/account/tokens
//   ("personal access token"). It can run SQL, so it creates the bucket AND
//   the policies.
//
// Fallback, if you'd rather not make a token:
//
//   SUPABASE_SERVICE_ROLE_KEY=eyJ... node scripts/setup-supabase-storage.mjs
//
//   Project Settings -> API keys -> service_role. This creates the bucket,
//   but storage policies are Postgres RLS and can't be made over the REST
//   API, so it will tell you to run the policy SQL in the dashboard.
//
// Either credential is used for this one command and never written to disk.
// Safe to re-run: the bucket is upserted, policies dropped before recreating.

import { readFileSync } from 'node:fs';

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
const serviceKey = pick('SUPABASE_SERVICE_ROLE_KEY');

if (!url) {
  console.error('Missing EXPO_PUBLIC_SUPABASE_URL (checked the environment and .env).');
  process.exit(1);
}

const BUCKET = 'avatars';
const MIGRATION = new URL('../supabase/migrations/0002_avatars_storage.sql', import.meta.url);

const projectRef = new URL(url).hostname.split('.')[0];

function usageAndExit() {
  console.error(
    [
      'Missing credentials. Pick one:',
      '',
      '  Full setup (bucket + policies), needs a personal access token from',
      '  https://supabase.com/dashboard/account/tokens :',
      '',
      '    SUPABASE_ACCESS_TOKEN=sbp_... node scripts/setup-supabase-storage.mjs',
      '',
      '  Bucket only, needs the service_role key from',
      '  Project Settings -> API keys :',
      '',
      '    SUPABASE_SERVICE_ROLE_KEY=eyJ... node scripts/setup-supabase-storage.mjs',
      '',
      `Project: ${projectRef}`,
    ].join('\n')
  );
  process.exit(1);
}

// --- path 1: management API, runs the migration SQL wholesale -------------

async function runViaManagementApi() {
  const sql = readFileSync(MIGRATION, 'utf8');
  const res = await fetch(`https://api.supabase.com/v1/projects/${projectRef}/database/query`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ query: sql }),
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Management API returned ${res.status}: ${body}`);
  }
  console.log('Ran supabase/migrations/0002_avatars_storage.sql (bucket + policies).');
}

// --- path 2: storage REST API, bucket only -------------------------------

async function createBucketOnly() {
  const res = await fetch(`${url}/storage/v1/bucket`, {
    method: 'POST',
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      id: BUCKET,
      name: BUCKET,
      public: true,
      file_size_limit: 5242880,
      allowed_mime_types: ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'],
    }),
  });

  if (res.ok) {
    console.log(`Created bucket "${BUCKET}".`);
    return;
  }
  const body = await res.json().catch(() => ({}));
  if (res.status === 409 || /already exists/i.test(body.message ?? '')) {
    console.log(`Bucket "${BUCKET}" already exists.`);
    return;
  }
  throw new Error(`Bucket create failed (${res.status}): ${body.message ?? JSON.stringify(body)}`);
}

// --- verify ---------------------------------------------------------------

async function bucketReachable() {
  const res = await fetch(`${url}/storage/v1/object/public/${BUCKET}/__probe__`, {
    headers: { apikey: pick('EXPO_PUBLIC_SUPABASE_ANON_KEY') ?? serviceKey ?? '' },
  });
  const body = await res.json().catch(() => ({}));
  // "Object not found" is success: the bucket resolved and the probe object
  // legitimately isn't there. "Bucket not found" means it doesn't exist.
  return body.code !== 'NoSuchBucket';
}

if (accessToken) {
  await runViaManagementApi();
} else if (serviceKey) {
  await createBucketOnly();
} else {
  usageAndExit();
}

const ok = await bucketReachable();
console.log(`Bucket reachable: ${ok ? 'yes' : 'NO'}`);
if (!ok) {
  console.error('Bucket is not resolving — check the project URL and credential.');
  process.exit(1);
}

if (!accessToken) {
  console.log(
    [
      '',
      'One step left: storage policies are Postgres RLS and cannot be created',
      'over the REST API. Run the policy block in',
      'supabase/migrations/0002_avatars_storage.sql (dashboard -> SQL Editor),',
      'or re-run this script with SUPABASE_ACCESS_TOKEN to do it automatically.',
      '',
      'Without the policies, uploads fail with a row-level security error.',
    ].join('\n')
  );
} else {
  console.log('\nProfile picture uploads are ready to use.');
}
