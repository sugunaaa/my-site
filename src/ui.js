import { LIST_ITEMS, JOBS, PROJECTS } from './content.js';

const el = (tag, cls, html) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (html != null) n.innerHTML = html;
  return n;
};
const bold = (s) => s.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
const bullets = (points) => `<ul>${points.map((p) => `<li>${bold(p)}</li>`).join('')}</ul>`;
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

  // ---- elevator: job details, and the buttons for each floor
  const lift = el('div', 'lift');
  lift.hidden = true;
  const job = el('section', 'job');
  job.tabIndex = -1;
  job.hidden = true;
  const floors = el('div', 'floors', '<h2 id="floors-title">Which floor?</h2>');
  floors.setAttribute('role', 'group');
  floors.setAttribute('aria-labelledby', 'floors-title');
  const floorBtns = [{ floor: 0, short: 'Ground floor' }, ...JOBS].map((j) => {
    const b = el('button', 'floor', `<span class="floor-num">${j.floor || 'G'}</span><span>${j.short}</span>`);
    b.addEventListener('click', () => api.onFloor?.(j));
    floors.append(b);
    return [j.floor, b];
  });
  const lightFloor = (floor) => floorBtns.forEach(([n, b]) => (n === floor ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')));
  lift.append(job, floors);

  // ---- freezer: project details, and a button for each door
  const fridge = el('div', 'lift fridge');
  fridge.hidden = true;
  const project = el('section', 'job project');
  project.tabIndex = -1;
  project.hidden = true;
  const doors = el('div', 'doors', '<h2 id="doors-title">Open a freezer</h2>');
  doors.setAttribute('role', 'group');
  doors.setAttribute('aria-labelledby', 'doors-title');
  const doorBtns = PROJECTS.map((p, i) => {
    const b = el('button', 'door', `<span class="door-num">${i + 1}</span><span class="door-name">${p.short}</span>`);
    b.style.setProperty('--tint', p.color);
    b.title = p.short;
    b.addEventListener('click', () => api.onDoor?.(i));
    doors.append(b);
    return b;
  });
  fridge.append(project, doors);

  // ---- corner buttons
  const openBtn = el('button', 'btn open-list', `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 2h12v20l-3-2-3 2-3-2-3 2z"/><path d="M9 7h6M9 11h6M9 15h4"/></svg>Shopping List`);
  openBtn.hidden = true;
  const exitBtn = el('button', 'btn exit', `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 3H4v18h6M9 12h12M16 7l5 5-5 5"/></svg>Exit`);
  exitBtn.hidden = true;
  const deskBtn = el('button', 'btn desk', `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 9h20M5 9v12M19 9v12M12 21v-8M9 16l3-3 3 3"/></svg><span>Raise desk</span>`);
  deskBtn.hidden = true;
  const setDesk = (up) => {
    deskBtn.classList.toggle('up', up);
    deskBtn.lastElementChild.textContent = up ? 'Lower desk' : 'Raise desk';
  };
  let atDesk = false;
  let inRoom = false;
  const corner = (on) => {
    openBtn.hidden = !on;
    exitBtn.hidden = !(on && inRoom);
    deskBtn.hidden = !(on && atDesk);
  };
  const skipBtn = el('button', 'btn skip', 'Skip walk');
  skipBtn.hidden = true;

  root.append(title, talk, lift, fridge, deskBtn, exitBtn, openBtn, skipBtn, listWrap, live);

  let typing = null;
  const finishTyping = () => typing?.finish();
  card.addEventListener('click', finishTyping);

  const api = {
    onPick: null,
    onSkip: null,
    onExit: null,
    onDesk: null,
    onFloor: null,
    onDoor: null,
    // the way out only shows inside a room
    inRoom: (on) => (inRoom = on),
    // the desk control only shows in Suguna's room
    atDesk(on) {
      atDesk = on;
      setDesk(false);
    },
    showLift(on) {
      lift.hidden = !on;
      job.hidden = true;
      floors.classList.remove('riding');
      lightFloor(0);
    },
    // while travelling: light the button and clear the last job away
    travel(floor) {
      job.hidden = true;
      floors.classList.add('riding');
      lightFloor(floor);
    },
    showJob(j) {
      floors.classList.remove('riding');
      job.innerHTML = `<h2>${j.role}</h2><p class="place">${j.place}</p><p class="dates">${j.dates}</p>${bullets(j.points)}`;
      job.hidden = false;
      job.scrollTop = 0;
      if (listWrap.hidden) job.focus({ preventScroll: true });
    },
    showFridge(on) {
      fridge.hidden = !on;
      fridge.classList.remove('open', 'walking');
      project.hidden = true;
      doorBtns.forEach((b) => b.removeAttribute('aria-current'));
    },
    // on her way to a door: light its number and clear the last project away
    approach(i) {
      project.hidden = true;
      fridge.classList.add('open', 'walking');
      doorBtns.forEach((b, n) => (n === i ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')));
    },
    showProject(p) {
      fridge.classList.remove('walking');
      project.style.setProperty('--tint', p.color);
      const links = p.links.map(([text, url]) => `<a class="link" href="${url}" target="_blank" rel="noopener">${text}<span class="sr-only"> (opens in a new tab)</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5h11v11M19 5L5 19"/></svg></a>`).join('');
      project.innerHTML = `<h2>${p.title}</h2><p class="place">${p.hook}</p>${bullets(p.points)}<p class="tools"><span>Built with</span> ${p.tools}</p>${links && `<p class="links">${links}</p>`}`;
      project.hidden = false;
      project.scrollTop = 0;
      if (listWrap.hidden) project.focus({ preventScroll: true });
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
  exitBtn.addEventListener('click', () => api.onExit?.());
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
