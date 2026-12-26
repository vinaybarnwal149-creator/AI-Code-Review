import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';

const __dirname = dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: resolve(__dirname, '../.env') });

const url = process.env.SUPABASE_URL;
const publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY;
const secretKey = process.env.SUPABASE_SECRET_KEY;

if (!url || !publishableKey || !secretKey) {
  console.error(
    'Missing SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, or SUPABASE_SECRET_KEY in apps/api/.env',
  );
  process.exit(1);
}

const admin = createClient(url, secretKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

function anonClient() {
  return createClient(url!, publishableKey!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function userClient(token: string) {
  return createClient(url!, publishableKey!, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function main() {
  const tag = randomUUID().slice(0, 8);
  const emailA = `rls-a-${tag}@example.com`;
  const emailB = `rls-b-${tag}@example.com`;
  const password = `RlsTest!${tag}99`;

  let userAId: string | null = null;
  let userBId: string | null = null;
  let reviewBId: string | null = null;

  try {
    const { data: createdA, error: errA } = await admin.auth.admin.createUser({
      email: emailA,
      password,
      email_confirm: true,
      user_metadata: { name: 'RLS User A' },
    });
    if (errA || !createdA.user) throw errA ?? new Error('Failed to create User A');
    userAId = createdA.user.id;

    const { data: createdB, error: errB } = await admin.auth.admin.createUser({
      email: emailB,
      password,
      email_confirm: true,
      user_metadata: { name: 'RLS User B' },
    });
    if (errB || !createdB.user) throw errB ?? new Error('Failed to create User B');
    userBId = createdB.user.id;

    const { data: signInA, error: signInErrA } = await anonClient().auth.signInWithPassword({
      email: emailA,
      password,
    });
    if (signInErrA || !signInA.session) throw signInErrA ?? new Error('Failed to sign in User A');
    const clientA = userClient(signInA.session.access_token);

    // Seed User B's project, review, file, and finding using service_role
    const { data: projB, error: projErr } = await admin
      .from('projects')
      .insert({ user_id: userBId, project_name: `RLS Project ${tag}` })
      .select('id')
      .single();
    if (projErr || !projB) throw projErr ?? new Error('Failed to create User B project');

    const { data: revB, error: revErr } = await admin
      .from('reviews')
      .insert({
        project_id: projB.id,
        user_id: userBId,
        title: 'User B Private Review',
        review_type: 'paste',
        status: 'completed',
        languages: ['javascript'],
      })
      .select('id')
      .single();
    if (revErr || !revB) throw revErr ?? new Error('Failed to create User B review');
    reviewBId = revB.id;

    await admin.from('review_files').insert({
      review_id: reviewBId,
      file_name: 'secret.js',
      language: 'javascript',
      content: 'const x = 1;',
    });

    const { data: findingB, error: findErr } = await admin
      .from('review_findings')
      .insert({
        review_id: reviewBId,
        severity: 'low',
        category: 'style',
        source: 'static',
        issue: 'Test finding',
        explanation: 'Test explanation',
        file_name: 'secret.js',
        line_number: 1,
      })
      .select('id')
      .single();
    if (findErr || !findingB) throw findErr ?? new Error('Failed to create User B finding');

    // 1. User A cannot select User B's review, file, or finding
    const { data: selRev } = await clientA.from('reviews').select('id').eq('id', reviewBId);
    assert.equal(selRev?.length ?? 0, 0, 'User A must not see User B review');

    const { data: selFiles } = await clientA
      .from('review_files')
      .select('id')
      .eq('review_id', reviewBId);
    assert.equal(selFiles?.length ?? 0, 0, 'User A must not see User B files');

    const { data: selFindings } = await clientA
      .from('review_findings')
      .select('id')
      .eq('review_id', reviewBId);
    assert.equal(selFindings?.length ?? 0, 0, 'User A must not see User B findings');

    // 2. User A cannot delete User B's review
    const { data: delRev } = await clientA
      .from('reviews')
      .delete()
      .eq('id', reviewBId)
      .select('id');
    assert.equal(delRev?.length ?? 0, 0, 'User A must not delete User B review');

    // 3. Normal user token cannot insert or update reviews directly
    const { error: insRevErr } = await clientA.from('reviews').insert({
      project_id: projB.id,
      user_id: userAId,
      title: 'Forged Review',
      review_type: 'paste',
      languages: ['javascript'],
    });
    assert.ok(insRevErr, 'Normal user must not be able to insert into reviews directly');

    const { error: updRevErr } = await clientA
      .from('reviews')
      .update({ title: 'Tampered' })
      .eq('id', reviewBId);
    assert.ok(updRevErr, 'Normal user must not be able to update reviews directly');

    // 4. Normal user token cannot insert or update review_findings directly
    const { error: insFindErr } = await clientA.from('review_findings').insert({
      review_id: reviewBId,
      severity: 'low',
      category: 'style',
      source: 'static',
      issue: 'Forged',
      explanation: 'Forged',
      file_name: 'secret.js',
    });
    assert.ok(insFindErr, 'Normal user must not be able to insert into review_findings directly');

    const { error: updFindErr } = await clientA
      .from('review_findings')
      .update({ issue: 'Tampered' })
      .eq('id', findingB.id);
    assert.ok(updFindErr, 'Normal user must not be able to update review_findings directly');

    console.log('PASS: All Supabase RLS two-user isolation and write-restriction checks passed.');
  } finally {
    if (reviewBId) {
      await admin.from('reviews').delete().eq('id', reviewBId);
    }
    if (userBId) {
      await admin.from('projects').delete().eq('user_id', userBId);
      await admin.auth.admin.deleteUser(userBId);
    }
    if (userAId) {
      await admin.from('projects').delete().eq('user_id', userAId);
      await admin.auth.admin.deleteUser(userAId);
    }
  }
}

main().catch((err) => {
  console.error('FAIL:', err instanceof Error ? err.message : 'RLS verification failed');
  process.exit(1);
});
