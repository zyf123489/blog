const picker = document.querySelector<HTMLInputElement>('#files')!;
const add = document.querySelector<HTMLButtonElement>('#add-photo')!;
const list = document.querySelector<HTMLElement>('#photos')!;
const row = document.querySelector<HTMLTemplateElement>('#photo-fields')!;
const selected: { file: File; url: string; caption: HTMLInputElement }[] = [];

export function photoDraft() {
	return selected.map(({ url, caption }) => ({ src: url, thumb: url, alt: caption.value.trim() }));
}

export function clearPhotos() {
	for (const item of selected) URL.revokeObjectURL(item.url);
	selected.length = 0;
	list.replaceChildren();
	add.disabled = false;
}

export function setupPhotos(changed: () => void, notice: HTMLElement) {
	function redraw() {
		list.replaceChildren(...selected.map((item, index) => {
			const li = row.content.firstElementChild!.cloneNode(true) as HTMLElement;
			li.querySelector('img')!.src = item.url;
			item.caption.setAttribute('aria-label', `第 ${index + 1} 张照片说明`);
			li.querySelector('div')!.prepend(item.caption);
			for (const button of li.querySelectorAll('button')) {
				const offset = Number(button.value);
				button.disabled = !selected[index + offset];
				button.onclick = () => {
					selected.splice(index, 1);
					if (offset) selected.splice(index + offset, 0, item);
					else URL.revokeObjectURL(item.url);
					redraw();
					(selected[index + offset] ?? selected.at(-1))?.caption.focus();
					if (!selected.length) add.focus();
				};
			}
			return li;
		}));
		add.disabled = selected.length === 9;
		changed();
	}
	add.onclick = () => picker.click();
	picker.onchange = () => {
		const files = Array.from(picker.files ?? []);
		picker.value = '';
		if (files.length + selected.length > 9) {
			notice.textContent = `最多 9 张照片，还能添加 ${9 - selected.length} 张。`;
			return;
		}
		if (files.some(file => !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 25 * 1024 ** 2)) {
			notice.textContent = '请选择每张不超过 25 MB 的 JPG、PNG 或 WebP 照片。';
			return;
		}
		for (const file of files) {
			const caption = document.createElement('input');
			caption.maxLength = 160;
			caption.placeholder = '照片说明（选填）';
			selected.push({ file, url: URL.createObjectURL(file), caption });
		}
		redraw();
	};
}

// Redrawing decoded pixels respects EXIF orientation and drops the original metadata.
async function jpeg(image: ImageBitmap, edge: number, quality: number) {
	const canvas = document.createElement('canvas');
	const scale = Math.min(1, edge / Math.max(image.width, image.height));
	canvas.width = Math.max(1, Math.round(image.width * scale));
	canvas.height = Math.max(1, Math.round(image.height * scale));
	const ctx = canvas.getContext('2d')!;
	ctx.fillStyle = 'white';
	ctx.fillRect(0, 0, canvas.width, canvas.height);
	ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
	try {
		const { promise, resolve, reject } = Promise.withResolvers<Blob>();
		canvas.toBlob(blob => blob ? resolve(blob) : reject(), 'image/jpeg', quality);
		return await promise;
	} finally {
		canvas.width = canvas.height = 0;
	}
}

export async function attachPhotos(body: FormData, notice: HTMLElement) {
	for (const [index, { file, caption }] of selected.entries()) {
		notice.textContent = `正在处理照片 ${index + 1} / ${selected.length}…`;
		const image = await createImageBitmap(file, { imageOrientation: 'from-image' });
		try {
			let full = await jpeg(image, 1920, .85);
			if (full.size > 2 * 1024 ** 2) full = await jpeg(image, 1440, .75);
			body.append('full', full, 'full.jpg');
			body.append('thumb', await jpeg(image, 360, .8), 'thumb.jpg');
			body.append('alt', caption.value.trim());
		} finally {
			image.close();
		}
	}
}
