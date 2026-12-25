import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { loadEnv } from '../src/config/env.js';
import { createApp } from '../src/app.js';
import type { AiProvider } from '../src/ai/types.js';
import { MockAiProvider } from '../src/ai/mockProvider.js';

function makeTestApp(aiProvider?: AiProvider) {
  const env = loadEnv({
    NODE_ENV: 'test',
    STORAGE_MODE: 'memory',
    AI_MODE: 'mock',
    REVIEWS_PER_HOUR: '50',
    REVIEWS_PER_DAY_GLOBAL: '500',
  });
  return createApp({ env, aiProvider });
}

async function waitForReviewDone(app: ReturnType<typeof makeTestApp>['app'], token: string, id: string) {
  for (let i = 0; i < 40; i++) {
    const res = await request(app)
      .get(`/api/reviews/${id}/status`)
      .set('Authorization', `Bearer ${token}`);
    if (['completed', 'partial', 'failed'].includes(res.body.status)) {
      return res.body.status as string;
    }
    await new Promise((r) => setTimeout(r, 50));
  }
  throw new Error('Review did not finish in time');
}

describe('API integration and user isolation', () => {
  it('returns health status', async () => {
    const { app } = makeTestApp();
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
  });

  it('rejects unauthenticated requests with 401', async () => {
    const { app } = makeTestApp();
    const res = await request(app).get('/api/reviews');
    expect(res.status).toBe(401);
  });

  it('runs full paste and upload lifecycle, filters, stats, and enforces two-user isolation', async () => {
    const { app } = makeTestApp();

    const signupA = await request(app).post('/api/auth/signup').send({
      name: 'Alice',
      email: 'alice@example.com',
      password: 'password123',
    });
    expect(signupA.status).toBe(201);
    const tokenA = signupA.body.token as string;

    const signupB = await request(app).post('/api/auth/signup').send({
      name: 'Bob',
      email: 'bob@example.com',
      password: 'password123',
    });
    const tokenB = signupB.body.token as string;

    // Profile update
    const patchMe = await request(app)
      .patch('/api/me')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ name: 'Alice Updated' });
    expect(patchMe.status).toBe(200);
    expect(patchMe.body.name).toBe('Alice Updated');

    // Reject empty paste
    const emptyPaste = await request(app)
      .post('/api/reviews')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ language: 'javascript', code: '   ' });
    expect(emptyPaste.status).toBe(400);

    // Valid paste
    const pasteRes = await request(app)
      .post('/api/reviews')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        title: 'My Snippet',
        projectName: 'Homework 1',
        language: 'javascript',
        code: 'const x = 1;\nconsole.log(x);\n',
      });
    expect(pasteRes.status).toBe(202);
    const reviewId = pasteRes.body.id as string;
    const status = await waitForReviewDone(app, tokenA, reviewId);
    expect(status).toBe('completed');

    // Upload valid file
    const uploadRes = await request(app)
      .post('/api/reviews')
      .set('Authorization', `Bearer ${tokenA}`)
      .field('projectName', 'Python Lab')
      .attach('files', Buffer.from('def add(a, b):\n    return a + b\n'), 'math.py');
    expect(uploadRes.status).toBe(202);
    await waitForReviewDone(app, tokenA, uploadRes.body.id);

    // Reject unsupported extension
    const badExt = await request(app)
      .post('/api/reviews')
      .set('Authorization', `Bearer ${tokenA}`)
      .attach('files', Buffer.from('hello'), 'notes.txt');
    expect(badExt.status).toBe(415);

    // Reject binary file
    const binRes = await request(app)
      .post('/api/reviews')
      .set('Authorization', `Bearer ${tokenA}`)
      .attach('files', Buffer.from([0, 1, 2, 3, 0]), 'bin.js');
    expect(binRes.status).toBe(400);

    // User A can list & search
    const listA = await request(app)
      .get('/api/reviews?q=Homework')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(listA.status).toBe(200);
    expect(listA.body.total).toBe(1);

    // Stats & projects
    const statsA = await request(app).get('/api/stats').set('Authorization', `Bearer ${tokenA}`);
    expect(statsA.status).toBe(200);
    expect(statsA.body.totalReviews).toBe(2);

    const projectsA = await request(app)
      .get('/api/projects')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(projectsA.body.items).toHaveLength(2);

    // User B isolation
    const listB = await request(app).get('/api/reviews').set('Authorization', `Bearer ${tokenB}`);
    expect(listB.body.total).toBe(0);

    const getB = await request(app)
      .get(`/api/reviews/${reviewId}`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(getB.status).toBe(404);

    const delB = await request(app)
      .delete(`/api/reviews/${reviewId}`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(delB.status).toBe(404);

    // User A deletes review
    const delA = await request(app)
      .delete(`/api/reviews/${reviewId}`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(delA.status).toBe(204);
  });

  it('saves static results on AI failure (partial) and allows retry-ai', async () => {
    let shouldFail = true;
    const mock = new MockAiProvider();
    const flakyAi: AiProvider = {
      modelName: 'flaky-mock',
      async review(input) {
        if (shouldFail) throw new Error('429 rate limited');
        return mock.review(input);
      },
    };
    const { app } = makeTestApp(flakyAi);
    const signup = await request(app).post('/api/auth/signup').send({
      name: 'Tester',
      email: 'tester@example.com',
      password: 'password123',
    });
    const token = signup.body.token as string;

    const create = await request(app)
      .post('/api/reviews')
      .set('Authorization', `Bearer ${token}`)
      .send({ language: 'javascript', code: 'eval("1+1");' });
    const id = create.body.id as string;

    expect(await waitForReviewDone(app, token, id)).toBe('partial');

    const partialReport = await request(app)
      .get(`/api/reviews/${id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(partialReport.body.findings.length).toBeGreaterThan(0);

    shouldFail = false;
    const retry = await request(app)
      .post(`/api/reviews/${id}/retry-ai`)
      .set('Authorization', `Bearer ${token}`);
    expect(retry.status).toBe(202);
    expect(await waitForReviewDone(app, token, id)).toBe('completed');
  });
});
