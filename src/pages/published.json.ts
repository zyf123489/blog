import { blogPostUrl, getBlogPosts } from '../utils/blog';
import { getEntryTitle } from '../utils/content';

export async function GET() {
	return Response.json((await getBlogPosts()).map(post => ({ href: blogPostUrl(post), label: getEntryTitle(post) })));
}
