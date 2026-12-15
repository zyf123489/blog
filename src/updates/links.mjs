export function externalLink(href, title) {
	if (typeof href !== 'string' || typeof title !== 'string' || href.length > 2048 || title.length > 200) return null;
	const url = URL.parse(href);
	if (!url || !['http:', 'https:'].includes(url.protocol) || url.username || url.password) return null;
	return { href: url.href, label: title.trim() || url.hostname, internal: false };
}

export function articleLink(href, posts) {
	const post = posts.find(post => post.href === href);
	return post ? { ...post, internal: true } : null;
}
