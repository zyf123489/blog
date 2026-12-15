import { articleLink, externalLink } from '../src/updates/links.mjs';
import { maxBody, readPhotos } from './photos.mjs';

const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const variants = ['full', 'thumb'];
const key = (batch, index, variant) => `${batch}/${index}/${variant}.jpg`;
const json = (value, status = 200) => Response.json(value, { status, headers: { 'Cache-Control': 'no-store' } });
const invalid = error => json({ error }, 400);

async function discard(env, batch, count) {
	const keys = Array.from({ length: count }, (_, i) => variants.map(size => key(batch, i, size))).flat();
	if (keys.length) await env.PHOTOS.delete(keys);
	await env.DB.prepare('DELETE FROM pending_uploads WHERE batch = ?').bind(batch).run();
}

// A disconnected client may interrupt the Worker between R2 writes and the D1 commit.
export async function cleanup(env) {
	const { results } = await env.DB.prepare('SELECT batch, count FROM pending_uploads WHERE started < unixepoch() - 86400 LIMIT 20').all();
	for (const { batch, count } of results) await discard(env, batch, count);
}

async function store(env, id, text, photos, link) {
	const { DB, PHOTOS } = env;
	const batch = crypto.randomUUID();
	const captions = JSON.stringify(photos.map(photo => photo.alt));
	const insert = DB.prepare(`INSERT INTO updates (id, published, body, photos, link, batch)
		VALUES (?, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'), ?, ?, ?, ?) ON CONFLICT(id) DO NOTHING`)
		.bind(id, text, captions, link ? JSON.stringify(link) : null, batch);
	if (!photos.length) return insert.run();

	// Each attempt owns a distinct key prefix, even on concurrent retries of one id.
	await DB.prepare('INSERT INTO pending_uploads (batch, count) VALUES (?, ?)').bind(batch, photos.length).run();
	try {
		for (const [index, photo] of photos.entries()) {
			for (const size of variants) await PHOTOS.put(key(batch, index, size), await photo[size].arrayBuffer());
		}
		const [result] = await DB.batch([insert, DB.prepare(`DELETE FROM pending_uploads WHERE batch = ?
			AND EXISTS (SELECT 1 FROM updates WHERE batch = ?)` ).bind(batch, batch)]);
		if (!result.meta.changes) await discard(env, batch, photos.length);
	} catch (error) {
		// A lost commit acknowledgement must not delete successfully published photos.
		if (await DB.prepare('SELECT batch FROM pending_uploads WHERE batch = ?').bind(batch).first()) {
			await discard(env, batch, photos.length);
		}
		throw error;
	}
}

export async function publish(request, env) {
	const length = Number(request.headers.get('Content-Length'));
	if (!length || length > maxBody || !request.headers.get('Content-Type')?.startsWith('multipart/form-data;')) {
		return invalid('请使用发布页提交，照片压缩后合计不能超过 21 MB。');
	}
	const form = await request.formData().catch(() => null);
	if (!form) return invalid('提交内容不完整，请重试。');
	const id = form.get('id');
	const raw = form.get('text') ?? '';
	if (typeof id !== 'string' || !uuid.test(id) || typeof raw !== 'string') return invalid('请检查动态内容。');
	const text = raw.replace(/\r\n?/g, '\n').trim();
	if (text.length > 4000) return invalid('请检查动态字数。');
	if (await env.DB.prepare('SELECT id FROM updates WHERE id = ?').bind(id).first()) return json({ id });
	let link = null;
	if (form.has('article')) {
		const response = await env.ASSETS.fetch(new URL('/published.json', request.url));
		link = articleLink(form.get('article'), await response.json());
		if (!link || form.has('url')) return invalid('请选择一篇已发布的站内文章。');
	} else if (form.has('url') || form.has('label')) {
		link = externalLink(form.get('url'), form.get('label') ?? '');
		if (!link) return invalid('请输入有效的 HTTP 或 HTTPS 网址。');
	}
	const photos = await readPhotos(form);
	if (!photos) return invalid('最多 9 张照片，请检查图片格式、大小及说明。');
	if (!text && !photos.length && !link) return invalid('请写点文字、添加照片或链接。');
	await store(env, id, text, photos, link);
	return json({ id }, 201);
}

export async function feed(env) {
	const { results } = await env.DB.prepare('SELECT id, published, body, photos, link FROM updates ORDER BY published DESC, id DESC').all();
	return json(results.map(({ id, published, body, photos, link }) => ({
		id, date: published, text: body, link: link && JSON.parse(link),
		photos: JSON.parse(photos).map((alt, i) => ({
			alt, src: `/api/photos/${key(id, i, 'full')}`, thumb: `/api/photos/${key(id, i, 'thumb')}`,
		})),
	})));
}

export async function image(env, path) {
	const match = /^\/api\/photos\/([^/]+)\/([0-8])\/(full|thumb)\.jpg$/.exec(path);
	const missing = () => new Response(null, { status: 404 });
	if (!match || !uuid.test(match[1])) return missing();
	const [, id, index, variant] = match;
	const row = await env.DB.prepare('SELECT batch FROM updates WHERE id = ? AND json_array_length(photos) > ?').bind(id, Number(index)).first();
	if (!row) return missing();
	const object = await env.PHOTOS.get(key(row.batch, index, variant));
	if (!object) return missing();
	return new Response(object.body, { headers: {
		'Content-Type': 'image/jpeg', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'public, max-age=31536000, immutable',
	} });
}
