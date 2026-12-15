const MB = 1024 ** 2;
export const maxBody = 21 * MB;

async function jpeg(file, limit) {
	if (!(file instanceof File) || file.type !== 'image/jpeg' || file.size < 16 || file.size > limit) return false;
	const header = new Uint8Array(await file.slice(0, 3).arrayBuffer());
	const end = new Uint8Array(await file.slice(-2).arrayBuffer());
	return header[0] === 255 && header[1] === 216 && header[2] === 255 && end[0] === 255 && end[1] === 217;
}

export async function readPhotos(form) {
	const full = form.getAll('full');
	const thumbs = form.getAll('thumb');
	const captions = form.getAll('alt');
	if (full.length > 9 || full.length !== thumbs.length || full.length !== captions.length) return null;
	const photos = [];
	for (const [index, file] of full.entries()) {
		const alt = captions[index];
		if (typeof alt !== 'string' || alt.length > 160 || !await jpeg(file, 2 * MB) || !await jpeg(thumbs[index], 200 * 1024)) return null;
		photos.push({ full: file, thumb: thumbs[index], alt: alt.trim() });
	}
	return photos;
}
