import html from '../.astro/studio.html';
import { studio } from './access.mjs';
import { cleanup, feed, image, publish } from './updates.mjs';

export function createWorker(authorize) {
	return {
		async fetch(request, env) {
			const { pathname } = new URL(request.url);
			try {
				if (pathname === '/studio' || pathname.startsWith('/studio/')) return await studio(request, env, html, publish, authorize);
				if (request.method !== 'GET' && request.method !== 'HEAD') return new Response(null, { status: 405 });
				if (pathname === '/api/updates') return await feed(env);
				if (pathname.startsWith('/api/photos/')) return await image(env, pathname);
				return await env.ASSETS.fetch(request);
			} catch (error) {
				console.error('Update request failed', error.name);
				return Response.json({ error: '暂时无法访问动态，请稍后重试。' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
			}
		},
		scheduled(_event, env) { return cleanup(env); },
	};
}

export default createWorker();
