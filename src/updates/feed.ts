import { renderUpdate, type Update } from './render';

const feed = document.querySelector<HTMLElement>('.blog-feed')!;
const failure = document.querySelector<HTMLElement>('#feed-error')!;
const retry = failure.querySelector('button')!;

async function load() {
	retry.disabled = true;
	try {
		const response = await fetch('/api/updates', { cache: 'no-store' });
		// Plain Astro previews have only the static archive.
		if (response.status === 404 && ['127.0.0.1', 'localhost'].includes(location.hostname)) return;
		if (!response.ok) throw new Error('Feed unavailable');
		const updates: Update[] = await response.json();
		const archive = Array.from(feed.querySelectorAll<HTMLElement>('article'));
		const live = updates.map(renderUpdate);
		for (const entry of live) {
			const date = entry.querySelector('time')!.dateTime;
			const older = archive.find(item => item.querySelector('time')!.dateTime <= date);
			feed.insertBefore(entry, older ?? null);
		}
		if (live.length) feed.querySelector('.blog-feed-empty')?.remove();
		failure.hidden = true;
		if (location.hash.startsWith('#update-')) document.getElementById(location.hash.slice(1))?.scrollIntoView();
	} catch {
		failure.hidden = false;
	} finally {
		retry.disabled = false;
	}
}
retry.onclick = load;
void load();
