import { STORE, LIST_ITEMS, JOBS, PROJECTS, EDUCATION, CONTACT } from './content.js';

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
  const title = el('div', 'title', `<h1 class="sr-only">${STORE.replace('&', '&amp;')}, the portfolio of Suguna, software developer</h1><button class="btn enter">Enter the store</button>`);
  title.hidden = true; // until the store has loaded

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

  // ---- things to open: the details of one, and a button for each
  const LINKS = (links = []) => links.map(([text, url]) => `<a class="link" href="${url}" target="_blank" rel="noopener">${text}<span class="sr-only"> (opens in a new tab)</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5h11v11M19 5L5 19"/></svg></a>`).join('');
  function makeShelf(id, heading, items) {
    const root = el('div', `lift shelf ${id}`);
    root.hidden = true;
    const about = el('section', 'job about');
    about.tabIndex = -1;
    about.hidden = true;
    const doors = el('div', 'doors', `<h2 id="${id}-title">${heading}</h2>`);
    doors.style.setProperty('--n', items.length);
    doors.setAttribute('role', 'group');
    doors.setAttribute('aria-labelledby', `${id}-title`);
    const btns = items.map((p, i) => {
      const b = el('button', 'door', `<span class="door-num">${i + 1}</span><span class="door-name">${p.short}</span>`);
      b.style.setProperty('--tint', p.color);
      b.title = p.short;
      b.addEventListener('click', () => api.onOpen?.(i));
      doors.append(b);
      return b;
    });
    const light = (i) => btns.forEach((b, n) => (n === i ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')));
    root.append(about, doors);
    return {
      root,
      show(on) {
        root.hidden = !on;
        root.classList.remove('open', 'walking');
        about.hidden = true;
        light(null);
      },
      // on her way: light the number and clear the last one away
      approach(i) {
        about.hidden = true;
        root.classList.add('open', 'walking');
        light(i);
      },
      tell(i) {
        const p = items[i];
        const links = LINKS(p.links);
        root.classList.remove('walking');
        about.style.setProperty('--tint', p.color);
        about.innerHTML = `<h2>${p.title}</h2><p class="place">${p.hook ?? p.place}</p>${p.dates ? `<p class="dates">${p.dates}</p>` : ''}${bullets(p.points)}${p.tools ? `<p class="tools"><span>Built with</span> ${p.tools}</p>` : ''}${links && `<p class="links">${links}</p>`}`;
        about.hidden = false;
        about.scrollTop = 0;
        if (listWrap.hidden) about.focus({ preventScroll: true });
      },
    };
  }
  const shelves = {
    projects: makeShelf('projects', 'Open a freezer', PROJECTS),
    education: makeShelf('education', 'Open a book', EDUCATION),
  };

  // ---- checkout: the bill, with the ways to get in touch
  const bill = el('div', 'lift bill-wrap');
  bill.hidden = true;
  const slip = el('section', 'bill', `
    <h2>${STORE.replace('&', '&amp;')}</h2>
    <p class="cashier">Cashier: ${CONTACT.cashier}</p>
    <table><tbody>${CONTACT.lines.map(([n, what, how]) => `<tr><td>${n} × ${what}</td><td>${how}</td></tr>`).join('')}</tbody>
    <tfoot><tr><th scope="row">Total</th><td>${CONTACT.total}</td></tr></tfoot></table>
    <h3>Get in touch</h3>
    <p class="mail"><a href="mailto:${CONTACT.email}">${CONTACT.email}</a><button class="copy" type="button">Copy</button></p>
    <p class="links">${LINKS(CONTACT.links)}</p>
    <div class="bars" aria-hidden="true"></div>
    <p class="foot">${CONTACT.footer}</p>`);
  slip.tabIndex = -1;
  slip.setAttribute('aria-label', 'Your bill');
  bill.append(slip);
  const copyBtn = slip.querySelector('.copy');
  copyBtn.addEventListener('click', async () => {
    let ok = true;
    await navigator.clipboard.writeText(CONTACT.email).catch(() => (ok = false));
    // no clipboard access: select the address instead, ready to copy by hand
    if (!ok) getSelection().selectAllChildren(slip.querySelector('.mail a'));
    copyBtn.textContent = ok ? 'Copied' : 'Selected';
    live.textContent = ok ? 'Email address copied' : 'Email address selected';
    setTimeout(() => (copyBtn.textContent = 'Copy'), 1800);
  });

  // ---- corner buttons
  const openBtn = el('button', 'btn open-list', `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 2h12v20l-3-2-3 2-3-2-3 2z"/><path d="M9 7h6M9 11h6M9 15h4"/></svg>Shopping List`);
  openBtn.hidden = true;
  const way = '<path d="M10 3H4v18h6M9 12h12M16 7l5 5-5 5"/>';
  const exitBtn = el('button', 'btn exit', `<svg viewBox="0 0 24 24" aria-hidden="true">${way}</svg>Exit`); // out of a room
  exitBtn.hidden = true;
  const storeBtn = el('button', 'btn exit-store', `<svg viewBox="0 0 24 24" aria-hidden="true">${way}</svg>Exit the store`);
  storeBtn.hidden = true;
  const deskBtn = el('button', 'btn desk', `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 9h20M5 9v12M19 9v12M12 21v-8M9 16l3-3 3 3"/></svg><span>Raise desk</span>`);
  deskBtn.hidden = true;
  const setDesk = (up) => {
    deskBtn.classList.toggle('up', up);
    deskBtn.lastElementChild.textContent = up ? 'Lower desk' : 'Raise desk';
  };
  let atDesk = false;
  let inRoom = false;
  let indoors = false;
  let settled = false; // standing somewhere, rather than on the way
  const corner = (on = settled) => {
    settled = on;
    exitBtn.hidden = !(on && inRoom && listWrap.hidden);
    deskBtn.hidden = !(on && atDesk && listWrap.hidden);
  };
  // speaker, with waves when the music is on and a cross when it is off
  const soundBtn = el('button', 'btn sound', `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path class="waves" d="M15.5 9.2a4 4 0 010 5.6M18.3 6.8a7.6 7.6 0 010 10.4"/><path class="cross" d="M16 9.5l5 5M21 9.5l-5 5"/></svg>`);
  soundBtn.setAttribute('aria-label', 'Music');
  soundBtn.hidden = true;
  const skipBtn = el('button', 'btn skip', 'Skip walk');
  skipBtn.hidden = true;

  root.append(title, talk, lift, ...Object.values(shelves).map((x) => x.root), bill, deskBtn, exitBtn, skipBtn, listWrap, storeBtn, openBtn, soundBtn, live);

  let typing = null;
  const finishTyping = () => typing?.finish();
  card.addEventListener('click', finishTyping);

  const api = {
    onPick: null,
    onSkip: null,
    onExit: null,
    onLeave: null,
    onSound: null,
    showSound(on) {
      soundBtn.hidden = false;
      soundBtn.setAttribute('aria-pressed', on);
      soundBtn.title = on ? 'Turn music off' : 'Turn music on';
    },
    onDesk: null,
    onFloor: null,
    onOpen: null,
    shelves,
    // the way out of the store, and the list, show whenever she is in the store and not walking
    inside(on) {
      indoors = on;
      storeBtn.hidden = openBtn.hidden = !on;
    },
    // the way out of a room only shows inside one
    inRoom(on) {
      inRoom = on;
      root.classList.toggle('in-room', on);
    },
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
    showBill(on) {
      bill.hidden = !on;
      slip.scrollTop = 0;
      if (on && listWrap.hidden) slip.focus({ preventScroll: true });
    },
    // lines that depend on what the visitor did
    billExtras(lines) {
      bill.querySelectorAll('.extra').forEach((r) => r.remove());
      bill.querySelector('tbody').insertAdjacentHTML('beforeend', lines.map(([n, what, price]) => `<tr class="extra"><td>${n} × ${what}</td><td>${price}</td></tr>`).join(''));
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
    get listOpen() {
      return !listWrap.hidden;
    },
    openList() {
      note.textContent = 'Pick an item to go find it.';
      note.classList.remove('nudge');
      listWrap.hidden = false;
      corner();
      paper.focus({ preventScroll: true });
    },
    closeList() {
      listWrap.hidden = true;
      corner();
      if (!openBtn.hidden) openBtn.focus({ preventScroll: true });
    },
    note(text) {
      note.textContent = text;
      note.classList.remove('nudge');
      void note.offsetWidth;
      note.classList.add('nudge');
    },
    check: (id) => rows[id].classList.add('done'),
    freshList: () => Object.values(rows).forEach((r) => r.classList.remove('done')),
    showCorner: corner,
    // the only button during a walk
    showSkip(on) {
      skipBtn.hidden = !on;
      storeBtn.hidden = openBtn.hidden = on || !indoors;
    },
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

  openBtn.addEventListener('click', () => (listWrap.hidden ? api.openList() : api.closeList()));
  deskBtn.addEventListener('click', () => {
    const up = !deskBtn.classList.contains('up');
    setDesk(up);
    api.onDesk?.(up);
  });
  exitBtn.addEventListener('click', () => api.onExit?.());
  storeBtn.addEventListener('click', () => api.onLeave?.());
  soundBtn.addEventListener('click', () => api.onSound?.());
  closeBtn.addEventListener('click', () => api.closeList());
  listWrap.addEventListener('click', (e) => e.target === listWrap && api.closeList());
  skipBtn.addEventListener('click', () => api.onSkip?.());
  window.addEventListener('keydown', (e) => {
    if (listWrap.hidden) return;
    if (e.key === 'Escape') api.closeList();
    if (e.key === 'Tab') {
      const f = [...paper.querySelectorAll('button'), storeBtn, openBtn];
      const i = f.indexOf(document.activeElement);
      e.preventDefault();
      f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
    }
    const n = Number(e.key);
    if (n >= 1 && n <= LIST_ITEMS.length && !e.metaKey && !e.ctrlKey && !e.altKey) api.onPick?.(LIST_ITEMS[n - 1]);
  });
  return api;
}
