import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../server/app';

// A throwaway built client: index.html plus one hashed asset.
let dir = '';
beforeAll(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'careeros-static-'));
  mkdirSync(path.join(dir, 'assets'));
  writeFileSync(path.join(dir, 'index.html'), '<!doctype html><title>CareerOS</title>');
  writeFileSync(path.join(dir, 'assets', 'app-abc123.js'), 'console.log(1)');
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe('serving the built client', () => {
  const app = () => createApp({ generate: null, staticDir: dir, production: true });

  it('serves hashed assets as immutable for a year', async () => {
    const res = await request(app()).get('/assets/app-abc123.js');
    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toContain('immutable');
    expect(res.headers['cache-control']).toContain('max-age=31536000');
  });

  it('404s a missing asset instead of returning the app shell', async () => {
    const res = await request(app()).get('/assets/gone.js');
    expect(res.status).toBe(404);
    expect(res.text).not.toContain('<title>CareerOS</title>');
    expect(res.text).not.toMatch(/at .*\.js:\d+/); // no stack trace
  });

  it('answers any app route with the shell, never cached', async () => {
    const res = await request(app()).get('/home/deep/link');
    expect(res.status).toBe(200);
    expect(res.text).toContain('<title>CareerOS</title>');
    expect(res.headers['cache-control']).toBe('no-cache');
  });

  it('does not serve the shell for non-GET requests', async () => {
    const res = await request(app()).post('/home').send({});
    expect(res.status).toBe(404);
  });

  it('upgrades insecure requests in production only', async () => {
    const prod = await request(app()).get('/');
    expect(prod.headers['content-security-policy']).toContain('upgrade-insecure-requests');
    const dev = await request(createApp({ generate: null })).get('/api/health');
    expect(dev.headers['content-security-policy']).not.toContain('upgrade-insecure-requests');
  });

  it('skips static serving when the folder does not exist', async () => {
    const res = await request(createApp({ generate: null, staticDir: path.join(dir, 'nope') })).get('/home');
    expect(res.status).toBe(404);
  });
});

describe('error handler', () => {
  it('turns malformed JSON into a generic 400', async () => {
    const res = await request(createApp({ generate: null }))
      .post('/api/explain')
      .set('Content-Type', 'application/json')
      .send('{bad');
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'Invalid request' });
  });
});
