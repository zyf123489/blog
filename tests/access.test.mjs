import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPair, SignJWT } from 'jose';
import { isOwner, studio } from '../worker/access.mjs';

const env = { ACCESS_TEAM: 'test', ACCESS_AUD: 'blog', OWNER_EMAIL: 'owner@example.org' };
const origin = 'https://blog.example.org';
const { privateKey, publicKey } = await generateKeyPair('RS256');
const claims = { email: env.OWNER_EMAIL, iss: 'https://test.cloudflareaccess.com', aud: 'blog', exp: Math.floor(Date.now() / 1000) + 300 };
const sign = (overrides, key = privateKey) => new SignJWT({ ...claims, ...overrides }).setProtectedHeader({ alg: 'RS256' }).sign(key);
const authorize = (request, config) => isOwner(request, config, () => publicKey);
function visit(token, write, source = origin, config = env) {
	const headers = token ? { 'Cf-Access-Jwt-Assertion': token } : {};
	if (write && source) headers.Origin = source;
	const request = new Request(origin + (write ? '/studio/updates' : '/studio/'), { method: write ? 'POST' : 'GET', headers });
	return studio(request, config, 'editor', () => new Response('published'), authorize);
}

test('only the designated owner can load the editor and submit same-origin writes', async () => {
	const token = await sign({});
	assert.equal(await (await visit(token, false)).text(), 'editor');
	assert.equal(await (await visit(token, true)).text(), 'published');
	for (const source of [null, 'https://other.example.org']) assert.equal((await visit(token, true, source)).status, 403);
	for (const write of [false, true]) {
		assert.equal((await visit(token, write, origin, {})).status, 403);
		for (const invalid of [null, await sign({ email: 'other@example.org' }), await sign({ exp: 1 }),
			await sign({ exp: undefined }), await sign({ iss: 'https://other.example.org' }), await sign({ aud: 'elsewhere' }),
			await sign({}, (await generateKeyPair('RS256')).privateKey)]) {
			assert.equal((await visit(invalid, write)).status, 403);
		}
	}
});
