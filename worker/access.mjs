import { createRemoteJWKSet, jwtVerify } from 'jose';

let issuer;
let keys;
function accessKeys(url) {
	if (issuer !== url) {
		keys = createRemoteJWKSet(new URL('/cdn-cgi/access/certs', url));
		issuer = url;
	}
	return keys;
}

export async function isOwner(request, env, resolveKeys = accessKeys) {
	const token = request.headers.get('Cf-Access-Jwt-Assertion');
	const { ACCESS_TEAM, ACCESS_AUD, OWNER_EMAIL } = env;
	if (!token || !ACCESS_TEAM || !/^[a-z0-9-]+$/.test(ACCESS_TEAM) || !ACCESS_AUD || !OWNER_EMAIL) return false;
	const issuer = `https://${ACCESS_TEAM}.cloudflareaccess.com`;
	try {
		const { payload } = await jwtVerify(token, resolveKeys(issuer), {
			issuer, audience: ACCESS_AUD, algorithms: ['RS256'], requiredClaims: ['exp', 'email'],
		});
		return typeof payload.email === 'string' && payload.email.toLowerCase() === OWNER_EMAIL.toLowerCase();
	} catch {
		return false;
	}
}

export async function studio(request, env, html, publish, authorize = isOwner) {
	const { origin, pathname } = new URL(request.url);
	const headers = {
		'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow',
		'Referrer-Policy': 'same-origin', 'Content-Security-Policy': "frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
	};
	if ((request.method !== 'GET' && request.headers.get('Origin') !== origin) || !await authorize(request, env)) {
		return new Response(null, { status: 403, headers });
	}
	if (request.method === 'GET' && (pathname === '/studio/' || pathname === '/studio')) {
		return new Response(html, { headers: { ...headers, 'Content-Type': 'text/html; charset=utf-8' } });
	}
	if (request.method === 'POST' && pathname === '/studio/updates') return publish(request, env);
	return new Response(null, { status: 404, headers });
}
