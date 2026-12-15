import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { cleanup, feed, image, publish } from '../worker/updates.mjs';

const article = { href: '/blog/%E6%B5%8B%E8%AF%95/', label: '测试' };
const jpeg = new Blob([readFileSync(new URL('../src/assets/blog/avatar.jpg', import.meta.url))], { type: 'image/jpeg' });
function fixture() {
	const db = new DatabaseSync(':memory:');
	db.exec(readFileSync(new URL('../migrations/0001_updates.sql', import.meta.url), 'utf8'));
	const files = new Map();
	const env = {
		DB: {
			prepare(sql) {
				const stmt = db.prepare(sql);
				return {
					bind(...args) { return { first: () => stmt.get(...args), run: () => ({ meta: stmt.run(...args) }) }; },
					all: () => ({ results: stmt.all() }),
				};
			},
			batch: statements => statements.map(s => s.run()),
		},
		PHOTOS: {
			put: (k, body) => files.set(k, { body }), get: k => files.get(k), delete: keys => keys.forEach(k => files.delete(k)),
		},
		ASSETS: { fetch: () => Response.json([article]) },
	};
	async function post(fields = {}, count = 0, file = jpeg) {
		const body = new FormData();
		for (const [k, v] of Object.entries({ id: crypto.randomUUID(), ...fields })) body.set(k, v);
		for (let i = 0; i < count; i++) {
			body.append('alt', `说明 ${i}`);
			body.append('full', file);
			body.append('thumb', file);
		}
		const request = new Request('https://example.org/studio/updates', { method: 'POST', body });
		request.headers.set('Content-Length', (await request.clone().arrayBuffer()).byteLength);
		return publish(request, env);
	}
	return { db, env, files, post, list: async () => (await feed(env)).json() };
}

test('empty, invalid URLs, missing articles, bad and excess photos stay private', async () => {
	const { post, list, files } = fixture();
	for (const fields of [{ text: '  \n' }, { url: 'javascript:alert(1)' }, { article: '/blog/missing/' }, { text: 'x'.repeat(4001) }]) {
		assert.equal((await post(fields)).status, 400);
	}
	assert.equal((await post({}, 10)).status, 400);
	assert.equal((await post({}, 1, new Blob(['invalid'], { type: 'image/jpeg' }))).status, 400);
	assert.equal((await post({}, 1, new Blob([new Uint8Array(2100000)], { type: 'image/jpeg' }))).status, 400);
	assert.deepEqual(await list(), []);
	assert.equal(files.size, 0);
});

test('standalone emoji, line breaks, article and external links survive refresh', async () => {
	const { post, list, env } = fixture();
	const bodies = [{ text: '😊' }, { text: 'a\n<b>' }, { article: article.href }, { url: 'https://example.org/path' }, { url: 'http://example.org', label: '原文' }];
	for (const body of bodies) assert.equal((await post(body)).status, 201);
	const updates = await list();
	assert.equal((await feed(env)).headers.get('Cache-Control'), 'no-store');
	assert.equal(updates.length, 5);
	assert.ok(updates.some(u => u.text === '😊'));
	assert.ok(updates.some(u => u.text === 'a\n<b>'));
	assert.deepEqual(updates.find(u => u.link?.internal).link, { ...article, internal: true });
	assert.ok(updates.some(u => u.link?.label === 'example.org'));
	assert.ok(updates.some(u => u.link?.label === '原文'));
	assert.deepEqual(updates, await list());
});

test('interrupted uploads, simultaneous retries, nine ordered captions and private media', async () => {
	const { env, files, post, list, db } = fixture();
	const id = crypto.randomUUID();
	const put = env.PHOTOS.put;
	env.PHOTOS.put = (key, data) => { if (files.size) throw new Error('offline'); put(key, data); };
	await assert.rejects(post({ id }, 1), /offline/);
	assert.equal(files.size, 0);
	assert.equal((await image(env, `/api/photos/${id}/0/full.jpg`)).status, 404);
	assert.deepEqual(await list(), []);
	env.PHOTOS.put = put;
	await Promise.all([post({ id }, 9), post({ id }, 9)]);
	assert.equal((await post({ id }, 9)).status, 200);
	const entries = await list();
	assert.equal(entries.length, 1);
	assert.equal(files.size, 18);
	assert.deepEqual(entries[0].photos.map(p => p.alt), Array.from({ length: 9 }, (_, i) => `说明 ${i}`));
	assert.equal((await image(env, entries[0].photos[8].src)).status, 200);
	assert.equal((await image(env, entries[0].photos[0].thumb)).status, 200);
	assert.equal((await post({}, 1)).status, 201);
	db.exec("INSERT INTO pending_uploads VALUES ('orphan', 1, 0)");
	files.set('orphan/0/full.jpg', {});
	await cleanup(env);
	assert.equal(files.size, 20);
	assert.equal(db.prepare('SELECT count(*) AS n FROM pending_uploads').get().n, 0);
});
