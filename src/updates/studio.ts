import { renderUpdate, type Update } from './render';
import { attachPhotos, clearPhotos, photoDraft, setupPhotos } from './photos';
import { externalLink } from './links.mjs';

const form = document.querySelector<HTMLFormElement>('#composer')!;
const fields = form.querySelector('fieldset')!;
const message = form.querySelector('textarea')!;
const editor = form.querySelector<HTMLElement>('#editor')!;
const sample = form.querySelector<HTMLElement>('#sample')!;
const publish = form.querySelector<HTMLButtonElement>('#publish')!;
const preview = form.querySelector<HTMLButtonElement>('#preview')!;
const notice = form.querySelector<HTMLElement>('#notice')!;
const view = form.querySelector<HTMLAnchorElement>('#view-update')!;
const faces = form.querySelector<HTMLElement>('#faces')!;
const emoji = form.querySelector<HTMLButtonElement>('#emoji')!;
const linkFields = form.querySelector<HTMLElement>('#link-fields')!;
const linkToggle = form.querySelector<HTMLButtonElement>('#link-toggle')!;
const article = form.querySelector<HTMLSelectElement>('#article')!;
const url = form.querySelector<HTMLInputElement>('#url')!;
const label = form.querySelector<HTMLInputElement>('#label')!;

function linkDraft() {
	if (article.value) return { href: article.value, label: article.selectedOptions[0].text, internal: true };
	return externalLink(url.value, label.value);
}
function toggleLink() {
	linkFields.hidden = !linkFields.hidden;
	linkToggle.setAttribute('aria-expanded', String(!linkFields.hidden));
}
linkToggle.onclick = () => {
	if (linkFields.hidden) toggleLink();
	article.focus();
};
form.querySelector<HTMLButtonElement>('#remove-link')!.onclick = () => {
	article.value = url.value = label.value = '';
	toggleLink();
	changed();
	linkToggle.focus();
};
let requestId: string | undefined;

function draft(): Update {
	return { id: 'preview', date: new Date().toISOString(), text: message.value.trim(), photos: photoDraft(), link: linkDraft() };
}

function changed() {
	requestId = undefined;
	view.hidden = true;
	notice.textContent = '';
	publish.textContent = '发布';
	form.querySelector('#counter')!.textContent = `${message.value.length} / ${message.maxLength}`;
	form.querySelector<HTMLElement>('#external')!.hidden = url.disabled = label.disabled = !!article.value;
	const invalid = !article.value && (url.value || label.value.trim()) && !linkDraft();
	url.setCustomValidity(invalid ? '请输入有效的 HTTP 或 HTTPS 网址。' : '');
	preview.disabled = publish.disabled = !message.value.trim() && !photoDraft().length && !article.value && !url.value;
}
setupPhotos(changed, notice);
form.addEventListener('input', event => {
	if (event.target !== form.querySelector('#files')) changed();
});
changed();

emoji.onclick = () => {
	faces.hidden = !faces.hidden;
	emoji.setAttribute('aria-expanded', String(!faces.hidden));
};
faces.onclick = event => {
	if (!(event.target instanceof HTMLButtonElement)) return;
	const face = event.target.textContent!;
	if (message.value.length - message.selectionEnd + message.selectionStart + face.length > message.maxLength) {
		notice.textContent = '字数已达上限，请删减后再插入表情。';
		return;
	}
	message.setRangeText(face, message.selectionStart, message.selectionEnd, 'end');
	message.focus();
	changed();
};

function showEditor() {
	sample.replaceChildren();
	sample.hidden = true;
	editor.hidden = false;
	preview.textContent = '预览';
}
preview.onclick = () => {
	if (!sample.hidden) return showEditor();
	if (!form.reportValidity()) return;
	sample.replaceChildren(renderUpdate(draft()));
	editor.hidden = true;
	sample.hidden = false;
	preview.textContent = '继续编辑';
};

form.onsubmit = async event => {
	event.preventDefault();
	if (fields.disabled || publish.disabled) return;
	const update = draft();
	fields.disabled = true;
	requestId ??= crypto.randomUUID();
	publish.textContent = '发布中…';
	notice.textContent = '';
	try {
		const body = new FormData();
		body.set('id', requestId);
		body.set('text', update.text);
		if (update.link?.internal) body.set('article', update.link.href);
		else if (update.link) {
			body.set('url', url.value);
			body.set('label', label.value);
		}
		try {
			await attachPhotos(body, notice);
		} catch {
			notice.textContent = '无法处理照片，请移除损坏或过大的图片后重试。';
			return;
		}
		notice.textContent = '正在发布…';
		const response = await fetch(form.action, { method: 'POST', body, redirect: 'manual' });
		if (response.status === 403 || response.type === 'opaqueredirect') {
			notice.textContent = '请在新标签页重新验证站主身份，再回来重试。';
			return;
		}
		const result = await response.json();
		if (!response.ok || result.id !== requestId) {
			notice.textContent = result.error || '发布失败，请重试。';
			return;
		}
		view.href = `/#update-${requestId}`;
		form.reset();
		clearPhotos();
		if (!linkFields.hidden) toggleLink();
		if (!faces.hidden) { faces.hidden = true; emoji.setAttribute('aria-expanded', 'false'); }
		showEditor();
		changed();
		notice.textContent = '已发布。';
		view.hidden = false;
	} catch {
		notice.textContent = '未能确认发布结果，请检查网络后重试。';
	} finally {
		fields.disabled = false;
		if (requestId) publish.textContent = '重试';
	}
};
