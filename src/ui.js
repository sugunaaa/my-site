import { LIST_ITEMS } from './content.js';

const el = (tag, cls, html) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (html != null) n.innerHTML = html;
  return n;
};
const calm = window.matchMedia('(prefers-reduced-motion: reduce)');

export function createUI(root) {
  // ---- title
  const title = el('div', 'title', `<h1 class="sr-only">Supermarket, the portfolio of Suguna, software developer</h1><button class="btn enter">Enter the store</button>`);

  // ---- shopping list
  const listWrap = el('div', 'list-wrap');
  listWrap.hidden = true;
  const paper = el('div', 'paper');
  paper.setAttribute('role', 'dialog');
  paper.setAttribute('aria-modal', 'true');
  paper.tabIndex = -1;
  paper.setAttribute('aria-labelledby', 'list-title');
  paper.append(el('h2', '', '<span id="list-title">Shopping List</span>'));
  const closeBtn = el('button', 'paper-close', '&times;');
  closeBtn.setAttribute('aria-label', 'Close the list');
  paper.append(closeBtn);
  const ol = el('ol');
  const rows = {};
  LIST_ITEMS.forEach((item, i) => {
    const li = el('li');
    const b = el('button', 'item', `<span class="tick" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M4 13l5 6L21 3"/></svg></span><span class="num">${i + 1}.</span><span class="label">${item.label}</span>`);
    b.addEventListener('click', () => api.onPick?.(item));
    li.append(b);
    ol.append(li);
    rows[item.id] = b;
  });
  const note = el('p', 'note', 'Pick an item to go find it.');
  note.setAttribute('role', 'status');
  paper.append(ol, note);
  listWrap.append(paper);

  // ---- dialogue
  const talk = el('div', 'talk');
  talk.hidden = true;
  const choice = el('button', 'btn choice');
  choice.hidden = true;
  const card = el('div', 'card', '<div class="name"></div><p class="line"><span class="said"></span><span class="unsaid" aria-hidden="true"></span></p>');
  const live = el('div', 'sr-only');
  live.setAttribute('aria-live', 'polite');
  talk.append(card, choice);
  const said = card.querySelector('.said');
  const unsaid = card.querySelector('.unsaid');

  // ---- corner buttons
  const openBtn = el('button', 'btn open-list', `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 2h12v20l-3-2-3 2-3-2-3 2z"/><path d="M9 7h6M9 11h6M9 15h4"/></svg>Shopping List`);
  openBtn.hidden = true;
  const homeBtn = el('button', 'btn home', `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 5l-7 7 7 7M3 12h18"/></svg>Back to entrance`);
  homeBtn.hidden = true;
  const deskBtn = el('button', 'btn desk', `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 9h20M5 9v12M19 9v12M12 21v-8M9 16l3-3 3 3"/></svg><span>Raise desk</span>`);
  deskBtn.hidden = true;
  const setDesk = (up) => {
    deskBtn.classList.toggle('up', up);
    deskBtn.lastElementChild.textContent = up ? 'Lower desk' : 'Raise desk';
  };
  let atDesk = false;
  const corner = (on) => {
    openBtn.hidden = homeBtn.hidden = !on;
    deskBtn.hidden = !(on && atDesk);
  };
  const skipBtn = el('button', 'btn skip', 'Skip walk');
  skipBtn.hidden = true;

  root.append(title, talk, deskBtn, homeBtn, openBtn, skipBtn, listWrap, live);

  let typing = null;
  const finishTyping = () => typing?.finish();
  card.addEventListener('click', finishTyping);

  const api = {
    onPick: null,
    onSkip: null,
    onHome: null,
    onDesk: null,
    // the desk control only shows in Suguna's room
    atDesk(on) {
      atDesk = on;
      setDesk(false);
    },
    // shows the front door; resolves when the visitor goes in
    enter: () =>
      new Promise((resolve) => {
        title.hidden = false;
        title.classList.remove('gone');
        const b = title.querySelector('.enter');
        b.focus({ preventScroll: true });
        b.addEventListener('click', () => {
          title.classList.add('gone');
          setTimeout(() => (title.hidden = true), 400);
          resolve();
        }, { once: true });
      }),
    openList() {
      note.textContent = 'Pick an item to go find it.';
      note.classList.remove('nudge');
      listWrap.hidden = false;
      corner(false);
      paper.focus({ preventScroll: true });
    },
    closeList({ showButton = true } = {}) {
      listWrap.hidden = true;
      corner(showButton);
      if (showButton) openBtn.focus({ preventScroll: true });
    },
    note(text) {
      note.textContent = text;
      note.classList.remove('nudge');
      void note.offsetWidth;
      note.classList.add('nudge');
    },
    check: (id) => rows[id].classList.add('done'),
    showCorner: corner,
    showSkip: (on) => (skipBtn.hidden = !on),
    // Types a line out; resolves when it is all visible. Click the box to finish early.
    say({ name, text }) {
      typing?.cancel();
      talk.hidden = false;
      choice.hidden = true;
      card.scrollTop = 0;
      card.querySelector('.name').textContent = name;
      live.textContent = `${name}: ${text}`;
      return new Promise((resolve) => {
        let n = 0;
        let id = 0;
        const show = () => {
          said.textContent = text.slice(0, n);
          unsaid.textContent = text.slice(n);
        };
        const end = (ok) => {
          clearInterval(id);
          typing = null;
          card.classList.remove('typing');
          resolve(ok);
        };
        typing = {
          finish() {
            n = text.length;
            show();
            end(true);
          },
          cancel: () => end(false),
        };
        if (calm.matches) return typing.finish();
        card.classList.add('typing');
        show();
        id = setInterval(() => {
          n += 1;
          show();
          if (n >= text.length) end(true);
        }, 24);
      });
    },
    ask(text) {
      choice.textContent = text;
      choice.hidden = false;
      if (listWrap.hidden) choice.focus({ preventScroll: true });
      return new Promise((resolve) => (choice.onclick = () => ((choice.hidden = true), resolve())));
    },
    hideTalk() {
      typing?.cancel();
      talk.hidden = true;
      choice.hidden = true;
      choice.onclick = null;
    },
  };

  openBtn.addEventListener('click', api.openList);
  deskBtn.addEventListener('click', () => {
    const up = !deskBtn.classList.contains('up');
    setDesk(up);
    api.onDesk?.(up);
  });
  homeBtn.addEventListener('click', () => api.onHome?.());
  closeBtn.addEventListener('click', () => api.closeList());
  listWrap.addEventListener('click', (e) => e.target === listWrap && api.closeList());
  skipBtn.addEventListener('click', () => api.onSkip?.());
  window.addEventListener('keydown', (e) => {
    if (listWrap.hidden) return;
    if (e.key === 'Escape') api.closeList();
    if (e.key === 'Tab') {
      const f = [...paper.querySelectorAll('button')];
      const i = f.indexOf(document.activeElement);
      e.preventDefault();
      f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
    }
    const n = Number(e.key);
    if (n >= 1 && n <= LIST_ITEMS.length && !e.metaKey && !e.ctrlKey && !e.altKey) api.onPick?.(LIST_ITEMS[n - 1]);
  });
  return api;
}
