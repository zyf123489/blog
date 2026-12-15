export interface Update {
	id: string;
	date: string;
	text: string;
	photos: { src: string; thumb: string; alt: string }[];
	link: { href: string; label: string; internal: boolean } | null;
}

const dateFormat = new Intl.DateTimeFormat('zh-CN', { dateStyle: 'long', timeZone: 'UTC' });

export function renderUpdate(update: Update) {
	const template = document.querySelector<HTMLTemplateElement>('#update-template')!;
	const entry = template.content.firstElementChild!.cloneNode(true) as HTMLElement;
	entry.id = `update-${update.id}`;
	const time = entry.querySelector('time')!;
	time.dateTime = update.date;
	time.textContent = dateFormat.format(new Date(update.date));
	const copy = entry.querySelector<HTMLElement>('.blog-feed-copy')!;
	if (update.text) {
		const paragraph = document.createElement('p');
		paragraph.textContent = update.text;
		paragraph.style.whiteSpace = 'pre-wrap';
		copy.append(paragraph);
	}
	const gallery = document.createElement('ul');
	gallery.className = 'blog-feed-gallery';
	gallery.setAttribute('aria-label', '动态照片');
	for (const [index, photo] of update.photos.entries()) {
		const a = document.createElement('a');
		a.href = photo.src;
		a.dataset.photoLink = '';
		a.setAttribute('aria-haspopup', 'dialog');
		if (!photo.alt) a.setAttribute('aria-label', `查看第 ${index + 1} 张照片`);
		const image = new Image();
		image.alt = photo.alt;
		image.loading = 'lazy';
		image.src = photo.thumb;
		a.append(image);
		if (update.photos.length === 1) {
			a.className = 'blog-feed-photo';
			copy.append(a);
		} else {
			const li = document.createElement('li');
			li.append(a);
			gallery.append(li);
		}
	}
	if (gallery.childElementCount) copy.append(gallery);
	if (update.link) {
		const { href, label, internal } = update.link;
		const link = document.createElement('a');
		link.className = 'blog-feed-link';
		link.href = href;
		const title = document.createElement('span');
		title.textContent = label;
		if (internal) title.dataset.blogPostTitle = href;
		link.append(title, ' →');
		copy.append(link);
	}
	return entry;
}
