// Local files resolve correctly both in the portfolio and in its sibling editor.
const portfolioFolder = document.currentScript?.src ? new URL('.', document.currentScript.src).href : document.baseURI;
if (document.currentScript?.src) {
  const css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = new URL('assets/publications.css', portfolioFolder).href;
  document.head.append(css);
}

/* Site interactions. The offline editor reuses the publication viewer below. */
if (document.querySelector('.masthead')) setupPortfolio();

function setupPortfolio() {
const publicationSection = document.getElementById('publications');
const publicationLink = document.querySelector('nav a[href="#publications"]');
const showPublications = renderPublications(document.getElementById('publication-browser'), window.portfolioPublications);
publicationSection.hidden = publicationLink.hidden = !showPublications;

const header = document.querySelector('.masthead');
const toggle = document.querySelector('.toggle');
const nav = document.querySelector('#navigation');
const links = [...nav.querySelectorAll('a:not([hidden])')];
const sections = links.map(link => document.querySelector(link.hash));

function setMenu(open) {
  toggle.setAttribute('aria-expanded', String(open));
  toggle.querySelector('use').setAttribute('href', open ? '#close' : '#menu');
  nav.classList.toggle('is-open', open);
}
toggle.addEventListener('click', () => setMenu(!nav.classList.contains('is-open')));
document.addEventListener('click', event => {
  if (!toggle.contains(event.target) && (event.target.closest('a') || !header.contains(event.target))) setMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && nav.classList.contains('is-open')) {
    setMenu(false);
    toggle.focus();
  }
});
header.addEventListener('focusout', event => {
  if (event.relatedTarget && !header.contains(event.relatedTarget)) setMenu(false);
});
window.matchMedia('(min-width: 1041px)').addEventListener('change', () => setMenu(false));

/* Mark the section currently in view. */
function markSection() {
  const edge = header.offsetHeight + Math.min(window.innerHeight * 0.22, 160);
  const atBottom = Math.ceil(window.scrollY + window.innerHeight) >= document.documentElement.scrollHeight - 2;
  let index = 0;
  sections.forEach((section, i) => { if (section.getBoundingClientRect().top <= edge) index = i; });
  if (atBottom) index = sections.length - 1;
  if (links[index].hasAttribute('aria-current')) return;
  links.forEach(link => link.removeAttribute('aria-current'));
  links[index].setAttribute('aria-current', 'location');
}
window.addEventListener('scroll', markSection, {passive: true});
window.addEventListener('resize', markSection);
window.addEventListener('load', markSection);
markSection();

/* Landscape photographs change only when requested. */
const photos = [...document.querySelectorAll('.landscapes img')];
const place = document.getElementById('place');
let current = 0;
function showPhoto(step) {
  photos[current].classList.remove('active');
  current = (current + step + photos.length) % photos.length;
  photos[current].classList.add('active');
  place.textContent = photos[current].dataset.place;
}
document.querySelector('.previous').addEventListener('click', () => showPhoto(-1));
document.querySelector('.next').addEventListener('click', () => showPhoto(1));
document.querySelector('.photo-controls').addEventListener('keydown', event => {
  if (event.key === 'ArrowLeft') showPhoto(-1);
  if (event.key === 'ArrowRight') showPhoto(1);
});
place.textContent = photos[0].dataset.place;

/* One native dialog, with keyboard focus and Escape handled by the browser. */
const viewer = document.getElementById('viewer');
const content = viewer.querySelector('.viewer-content');
document.querySelectorAll('.story').forEach(button => {
  const article = button.closest('article');
  const label = button.querySelector('.story-title').textContent;
  button.setAttribute('aria-label', 'View details for ' + label);
  button.addEventListener('click', () => {
    const title = document.createElement('h2');
    title.id = 'viewer-title';
    title.textContent = label;
    const figure = button.querySelector('img').cloneNode();
    figure.loading = 'eager';
    content.replaceChildren(
      button.querySelector('.tag').cloneNode(true), title, article.querySelector('p').cloneNode(true),
      figure, article.querySelector('template').content.cloneNode(true)
    );
    viewer.showModal();
    viewer.scrollTop = 0;
  });
});
viewer.querySelector('.dismiss').addEventListener('click', () => viewer.close());
viewer.addEventListener('click', event => { if (event.target === viewer) viewer.close(); });
document.getElementById('print-cv').addEventListener('click', () => window.print());
document.getElementById('year').textContent = new Date().getFullYear();
}

/* The page, editor and single-file preview share the same citation renderer. */
function renderPublications(root, data, preferred, localFiles = {}) {
  const categories = [
    ['articles', 'Articles', 'Articles, technical reports & manuscripts', 'No articles listed yet.'],
    ['posters', 'Posters', 'Conference posters', 'No posters listed yet.'],
    ['thesis', 'Thesis', 'Academic theses', 'No theses listed yet.'],
    ['awards', 'Awards', 'Awards & recognition', 'No awards listed yet.']
  ].filter(([key]) => data?.[key]?.visible);
  root.replaceChildren();
  if (!data?.enabled || !categories.length) return false;

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }
  function filePath(value) {
    const path = value?.trim().replace(/^\.\//, '') || '';
    if (/^https?:\/\//i.test(path)) return path;
    if (!/^assets\//.test(path) || path.includes('..') || path.includes('\\')) return '';
    if (Object.hasOwn(localFiles, path)) return localFiles[path];
    if (window.embeddedMedia && Object.hasOwn(window.embeddedMedia, path)) {
      let resource = window.embeddedMedia[path];
      if (resource.startsWith('data:application/pdf;base64,')) {
        const binary = atob(resource.split(',')[1]);
        const bytes = Uint8Array.from(binary, c => c.charCodeAt(0));
        resource = window.embeddedMedia[path] = URL.createObjectURL(new Blob([bytes], {type:'application/pdf'}));
      }
      return resource;
    }
    return new URL(path, portfolioFolder).href;
  }
  function linkTo(href, label, cls = 'text-link') {
    const a = element('a', cls, label);
    a.href = href;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    return a;
  }
  function addAuthors(container, authors) {
    const parts = authors.split(/(\b(?:A\.\s*Ahmed|Akib Ahmed)\b)/gi);
    parts.forEach((s, i) => container.append(i % 2 ? element('strong', '', s) : s));
  }
  function work(entry, id, key) {
    const poster = key === 'posters';
    const row = element('article', 'work work-' + key);
    const main = element('div', 'work-main');
    const info = element('span', 'work-info');
    info.append(element('span', 'work-title', entry.title));
    const meta = element('span', 'work-meta');
    if (entry.authors) {
      addAuthors(meta, entry.authors);
      if (entry.venue || entry.citation) meta.append(/[.!?]$/.test(entry.authors.trim()) ? ' ' : '. ');
    }
    if (entry.venue) meta.append(element('em', '', entry.venue));
    if (entry.citation) meta.append((entry.venue ? ', ' : '') + entry.citation);
    if (meta.textContent) info.append(meta);
    const text = entry.abstract?.trim();
    const url = filePath(entry.url);
    const image = filePath(entry.image);
    const pdf = filePath(entry.pdf);
    const expandable = Boolean(text);
    const trigger = element(expandable ? 'button' : 'div', 'work-top');
    trigger.append(element('span', 'work-year', entry.year), info);
    main.append(trigger);
    row.append(main);

    if (image) {
      row.classList.add('with-media');
      const figure = element('figure', 'work-figure');
      const photo = element('img');
      photo.src = image;
      photo.loading = 'lazy';
      photo.alt = entry.alt || entry.title;
      const enlarge = element('button', 'work-enlarge');
      enlarge.type = 'button';
      enlarge.setAttribute('aria-label', (poster ? 'Enlarge poster' : 'Enlarge photograph') + ' — ' + entry.title);
      enlarge.append(photo);
      enlarge.addEventListener('click', () => {
        const box = element('dialog', 'media-view');
        box.setAttribute('aria-label', entry.title);
        const close = element('button', 'btn outline', 'Close');
        close.type = 'button';
        close.addEventListener('click', () => box.close());
        const tools = element('div', 'media-tools');
        if (pdf) tools.append(linkTo(pdf, 'View PDF'));
        tools.append(close);
        const full = photo.cloneNode();
        full.loading = 'eager';
        box.append(tools, full);
        if (entry.credit) box.append(element('p', 'media-credit', entry.credit));
        box.addEventListener('click', e => { if (e.target === box) box.close(); });
        box.addEventListener('close', () => box.remove(), {once:true});
        document.body.append(box);
        box.showModal();
        close.focus({preventScroll:true});
      });
      figure.append(enlarge);
      if (entry.credit) figure.append(element('figcaption', '', entry.credit));
      row.append(figure);
    }
    const actions = element('div', 'work-actions');
    if (entry.kind) actions.append(element('span', 'work-kind', entry.kind));
    if (url) actions.append(linkTo(url, entry.linkLabel?.trim() || 'View publication'));
    if (pdf) {
      actions.append(linkTo(pdf, poster ? 'View poster' : 'View PDF'));
      const save = element('a', 'btn outline', poster ? 'Download poster (PDF)' : 'Download PDF');
      save.href = pdf;
      save.download = entry.pdf.split('/').pop().split(/[?#]/)[0] || 'document.pdf';
      actions.append(save);
    }
    if (actions.childElementCount) main.append(actions);
    if (!expandable) return row;

    const hint = element('span', 'work-hint');
    const mark = element('span', 'work-mark');
    mark.setAttribute('aria-hidden', 'true');
    hint.append(element('span', '', entry.heading || 'Abstract'), mark);
    trigger.append(hint);
    trigger.type = 'button';
    trigger.setAttribute('aria-controls', id);
    trigger.setAttribute('aria-expanded', 'false');
    const details = element('div', 'work-body');
    details.id = id;
    details.hidden = true;
    details.append(element('p', 'work-abstract', text));
    main.append(details);
    let pinned = false;
    let hovering = false;
    let keyboard = false;
    function open(value) {
      trigger.setAttribute('aria-expanded', String(value));
      details.hidden = !value;
      row.classList.toggle('expanded', value);
    }
    row.addEventListener('pointerenter', event => {
      if (event.pointerType !== 'mouse') return;
      hovering = true;
      open(true);
    });
    row.addEventListener('pointerleave', event => {
      if (event.pointerType !== 'mouse') return;
      hovering = false;
      if (!pinned && !keyboard && !row.querySelector('a:focus-visible, .work-enlarge:focus-visible')) open(false);
    });
    trigger.addEventListener('focus', () => {
      keyboard = trigger.matches(':focus-visible');
      if (keyboard) open(true);
    });
    row.addEventListener('focusout', event => {
      if (row.contains(event.relatedTarget)) return;
      keyboard = false;
      if (!pinned && !hovering) open(false);
    });
    trigger.addEventListener('click', () => {
      pinned = !pinned;
      open(pinned);
    });
    row.addEventListener('keydown', event => {
      if (event.key !== 'Escape') return;
      pinned = false;
      trigger.focus({preventScroll: true});
      open(false);
    });
    return row;
  }

  const tabs = element('div', 'pub-tabs');
  tabs.setAttribute('role', 'tablist');
  tabs.setAttribute('aria-label', 'Publication categories');
  const subtitle = element('p', 'pub-heading');
  root.append(subtitle, tabs);
  const buttons = [];
  const panels = [];
  function select(index, focus) {
    subtitle.textContent = categories[index][2];
    buttons.forEach((button, i) => {
      button.setAttribute('aria-selected', String(i === index));
      button.tabIndex = i === index ? 0 : -1;
      panels[i].hidden = i !== index;
    });
    if (focus) buttons[index].focus();
  }
  categories.forEach(([key, title, , emptyText], index) => {
    const tab = element('button', 'pub-tab', title);
    tab.id = 'tab-' + key;
    tab.type = 'button';
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', 'panel-' + key);
    const panel = element('div', 'pub-panel');
    panel.id = 'panel-' + key;
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', tab.id);
    const entries = data[key].entries.filter(entry => entry.title.trim());
    entries.forEach((entry, i) => panel.append(work(entry, key + '-abstract-' + i, key)));
    if (!entries.length) panel.append(element('p', 'pub-empty', emptyText));
    if (!panel.querySelector('button')) panel.tabIndex = 0;
    tab.addEventListener('click', () => select(index, false));
    tab.addEventListener('keydown', event => {
      const n = categories.length;
      const to = { ArrowLeft: (index+n-1)%n, ArrowRight: (index+1)%n, Home: 0, End: n-1 };
      if (!Object.hasOwn(to, event.key)) return;
      event.preventDefault();
      select(to[event.key], true);
    });
    buttons.push(tab);
    panels.push(panel);
    tabs.append(tab);
    root.append(panel);
  });
  const chosen = categories.findIndex(([key]) => key === preferred);
  const firstPopulated = categories.findIndex(([key]) => data[key].entries.some(entry => entry.title.trim()));
  select(chosen >= 0 ? chosen : Math.max(0, firstPopulated), false);
  return true;
}
