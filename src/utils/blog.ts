import { getCollection, type CollectionEntry } from 'astro:content';

export async function getBlogPosts() {
	return (await getCollection('blog', ({ data }) => !data.draft))
		.sort((a, b) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf());
}

export function getProjects() {
	return getCollection('projects', ({ data }) => data.lang === 'zh');
}

function contentUrl(section: 'blog' | 'projects', id: string) {
	return `/${section}/${id.split('/').map(encodeURIComponent).join('/')}/`;
}

export function blogPostUrl(post: CollectionEntry<'blog'>) {
	return contentUrl('blog', post.id);
}

export function projectUrl(project: CollectionEntry<'projects'>) {
	return contentUrl('projects', project.id);
}

export function toDateString(date: Date) {
	return date.toISOString().slice(0, 10);
}
