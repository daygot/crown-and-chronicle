import { readFileSync, readdirSync } from 'node:fs';
import { Miniflare, Response, convertV4MiniflareOptions } from 'miniflare';
import { exportJWK, generateKeyPair, SignJWT } from 'jose';

export const origin = 'https://court.example.test';
const issuer = 'https://court-example.cloudflareaccess.com';
const audience = 'a'.repeat(64);
const config = JSON.parse(readFileSync('wrangler.json', 'utf8'));

export async function fixture(overrides = {}) {
  const { publicKey, privateKey } = await generateKeyPair('RS256');
  const key = { ...await exportJWK(publicKey), kid: 'test', alg: 'RS256' };
  const time = Math.floor(Date.now() / 1000);
  const sign = (sub, claims = {}, signingKey = privateKey) =>
    new SignJWT({ sub, type: 'app', email: sub + '@example.test', iss: issuer, aud: [audience],
      exp: time + 600, iat: time, ...claims }).setProtectedHeader({ alg: 'RS256', kid: 'test' }).sign(signingKey);

  const mf = new Miniflare(convertV4MiniflareOptions({
    modules: [
      { type: 'ESModule', path: 'dist/cloudflare/cloudflare.js' },
      ...readdirSync('dist/cloudflare').filter(n => n.endsWith('.html'))
        .map(n => ({ type: 'Text', path: 'dist/cloudflare/' + n }))
    ],
    name: 'court',
    compatibilityDate: config.compatibility_date,
    bindings: { GAME_ORIGIN: origin, ACCESS_ISSUER: issuer, ACCESS_AUD: audience, ...overrides },
    r2Buckets: [config.r2_buckets[0].binding], d1Databases: [config.d1_databases[0].binding],
    assets: {
      directory: config.assets.directory, binding: config.assets.binding,
      run_worker_first: config.assets.run_worker_first,
      routerConfig: { has_user_worker: true },
      assetConfig: { html_handling: config.assets.html_handling }
    },
    outboundService(request) {
      if (request.url !== issuer + '/cdn-cgi/access/certs') throw Error('Unexpected network request');
      return Response.json({ keys: [key] });
    }
  }));
  try {
    const db = await mf.getD1Database('DB');
    const dir = config.d1_databases[0].migrations_dir;
    for (const name of readdirSync(dir).filter(n => n.endsWith('.sql')).sort()) {
      await db.prepare(readFileSync(dir + '/' + name, 'utf8')).run();
    }
    const send = (path, jwt, options = {}) => mf.dispatchFetch(origin + path, {
      ...options, redirect: 'manual',
      headers: { ...(jwt ? { 'Cf-Access-Jwt-Assertion': jwt } : {}), ...options.headers }
    });
    return { mf, sign, send, db };
  } catch (error) {
    await mf.dispose();
    throw error;
  }
}
