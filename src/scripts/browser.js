import { archiveLimit, readCatalog } from './catalog.js';

const get = id => document.getElementById(id);
const file = get('archive');
const search = get('query');
const style = get('style');
const grid = get('icons');
const status = get('status');
const more = get('more');
const dialog = get('preview');
const preview = get('preview-image');
const download = get('download');
const copy = get('copy');
const feedback = get('feedback');
const pageSize = 48;
let catalog = [];
let visible = 0;
let matches = [];
let selected;
let previewUrl;

const makeUrl = icon => URL.createObjectURL(new Blob([icon.svg], { type: 'image/svg+xml' }));

function showPreview(icon) {
  selected = icon;
  get('icon-title').textContent = icon.label;
  get('icon-style').textContent = icon.style;
  feedback.textContent = '';
  previewUrl = makeUrl(icon);
  preview.src = previewUrl;
  download.href = previewUrl;
  download.download = icon.name + '-' + icon.style + '.svg';
  dialog.showModal();
}

function showMore() {
  const fragment = document.createDocumentFragment();
  for (const icon of matches.slice(visible, visible + pageSize)) {
    const item = document.createElement('button');
    item.type = 'button';
    item.className = 'tile';
    const image = document.createElement('img');
    image.alt = '';
    const url = makeUrl(icon);
    image.addEventListener('load', () => URL.revokeObjectURL(url), { once: true });
    image.addEventListener('error', () => URL.revokeObjectURL(url), { once: true });
    image.src = url;
    const title = document.createElement('strong');
    title.textContent = icon.label;
    const subtitle = document.createElement('span');
    subtitle.textContent = icon.style;
    item.append(image, title, subtitle);
    item.addEventListener('click', () => showPreview(icon));
    fragment.append(item);
  }
  grid.append(fragment);
  visible = Math.min(visible + pageSize, matches.length);
  more.hidden = visible >= matches.length;
}

function filter() {
  const words = search.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
  matches = catalog.filter(icon => (!style.value || style.value === icon.style) &&
    words.every(word => icon.terms.includes(word)));
  visible = 0;
  grid.replaceChildren();
  status.textContent = matches.length ? matches.length.toLocaleString() + ' icons' : 'No icons match your search.';
  showMore();
}

file.addEventListener('change', async () => {
  const archive = file.files[0];
  if (!archive) return;
  file.disabled = true;
  status.textContent = 'Reading your icon pack…';
  try {
    if (archive.size > archiveLimit) throw new Error('Choose a ZIP smaller than 64 MB.');
    catalog = readCatalog(new Uint8Array(await archive.arrayBuffer()));
    get('library').hidden = false;
    search.value = style.value = '';
    filter();
    search.focus();
  } catch (error) {
    status.textContent = 'Unable to open this pack. ' + error.message;
  } finally {
    file.disabled = false;
    file.value = '';
  }
});

search.addEventListener('input', filter);
style.addEventListener('change', filter);
more.addEventListener('click', showMore);
dialog.addEventListener('close', () => {
  preview.removeAttribute('src');
  download.removeAttribute('href');
  URL.revokeObjectURL(previewUrl);
});
copy.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(new TextDecoder().decode(selected.svg));
    feedback.textContent = 'SVG copied.';
  } catch {
    feedback.textContent = 'Clipboard unavailable. Use Download SVG instead.';
  }
});
