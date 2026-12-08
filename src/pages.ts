import type { Landmark } from './types';

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!);

/**
 * Inline text: [label](https://…) becomes a link (opens in a new tab);
 * any other [square brackets] mark a placeholder still to be written.
 */
const prose = (s: string) =>
  esc(s)
    .replace(
      /\[([^\]]+)\]\(((?:https?:\/\/|mailto:)[^)\s]+)\)/g,
      (_m, label: string, href: string) =>
        `<a href="${href}"${href.startsWith('http') ? ' target="_blank" rel="noopener"' : ''}>${label}</a>`,
    )
    .replace(/\[([^\]]+)\](?!\()/g, '<span class="todo">[$1]</span>');

/** The body of a landmark's page; shared by the dialog and List view. */
export function landmarkBody(lm: Landmark): string {
  const sections = lm.sections
    .map((s) => {
      let h = '';
      if (s.heading) h += `<h3 class="pixel">${esc(s.heading)}</h3>`;
      if (s.text) h += `<p>${prose(s.text)}</p>`;
      if (s.items?.length) h += `<ul>${s.items.map((i) => `<li>${prose(i)}</li>`).join('')}</ul>`;
      return `<section>${h}</section>`;
    })
    .join('');
  const links = lm.links?.length
    ? `<p class="links">${lm.links
        .map((l) => {
          const external = /^https?:/.test(l.href);
          return `<a class="btn pixel" href="${esc(l.href)}"${external ? ' target="_blank" rel="noopener"' : ''}>${esc(l.label)}</a>`;
        })
        .join('')}</p>`
    : '';
  return sections + links;
}

/** A modal "page" for one building. Esc, the X button, or a backdrop click closes it. */
export function createPageDialog(onClose: () => void) {
  const dlg = document.createElement('dialog');
  dlg.className = 'page';
  dlg.setAttribute('aria-labelledby', 'page-title');
  dlg.innerHTML = `
    <div class="page-frame">
      <header class="page-head">
        <h2 class="pixel" id="page-title"></h2>
        <button class="close pixel" type="button" aria-label="Close">X</button>
      </header>
      <div class="page-body"></div>
      <p class="page-foot pixel" aria-hidden="true">Esc to leave ▾</p>
    </div>`;
  document.body.append(dlg);

  const title = dlg.querySelector<HTMLHeadingElement>('#page-title')!;
  const body = dlg.querySelector<HTMLDivElement>('.page-body')!;
  dlg.querySelector('.close')!.addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) dlg.close(); // backdrop
  });
  dlg.addEventListener('close', onClose);

  return {
    get isOpen() {
      return dlg.open;
    },
    open(lm: Landmark) {
      title.textContent = lm.title;
      body.innerHTML = landmarkBody(lm);
      body.scrollTop = 0;
      dlg.dataset.id = lm.id;
      if (!dlg.open) dlg.showModal();
    },
    close() {
      if (dlg.open) dlg.close();
    },
  };
}

/** Plain, readable page with all content. */
export function renderListView(el: HTMLElement, name: string, tagline: string, landmarks: Landmark[]) {
  el.innerHTML = `
    <div class="list-inner">
      <h2 class="pixel">${esc(name)}</h2>
      <p class="list-tagline">${esc(tagline)}</p>
      <nav aria-label="Sections"><ul class="toc">${landmarks
        .map((lm) => `<li><a href="#list-${esc(lm.id)}">${esc(lm.label)}</a></li>`)
        .join('')}</ul></nav>
      ${landmarks
        .map(
          (lm) => `
        <article id="list-${esc(lm.id)}" class="list-card">
          <h2 class="pixel">${esc(lm.title)}</h2>
          ${landmarkBody(lm)}
        </article>`,
        )
        .join('')}
    </div>`;
}
