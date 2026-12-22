import '@fontsource/archivo/latin-500.css';
import '@fontsource/archivo/latin-600.css';
import '@fontsource/archivo/latin-800.css';
import '@fontsource/reenie-beanie/latin-400.css';
import './styles.css';
import { createGame } from './game.js';
import { createUI } from './ui.js';
import { makeMusic } from './music.js';
import { WHO_AM_I, MILK } from './content.js';

const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
const ROOMS = ['whoami', 'experience', 'projects', 'education', 'milk']; // each puts something in the cart
const fade = document.getElementById('fade');

async function start() {
  // signs in the 3D world are drawn with these fonts, so load them first
  await Promise.all(['500 20px Archivo', '600 20px Archivo', '800 20px Archivo', '400 20px "Reenie Beanie"'].map((f) => document.fonts.load(f))).catch(() => {});
  const ui = createUI(document.getElementById('ui'));

  let game;
  try {
    game = await createGame(document.getElementById('scene'));
  } catch (err) {
    // no WebGL: keep the words readable
    console.error(err);
    ui.say(WHO_AM_I.intro);
    fade.classList.add('clear');
    document.querySelector('.title').remove();
    return;
  }
  document.getElementById('loading').remove();
  if (import.meta.env.DEV) window.__game = game;
  fade.classList.add('clear');

  const music = makeMusic();
  ui.showSound(music.on);
  ui.onSound = () => ui.showSound(music.toggle());
  if (import.meta.env.DEV) window.__music = music;

  let busy = true;
  let conversation = 0;
  let floor = 0; // where the elevator is
  const visited = new Set(); // every place she has been
  const nextFrame = () => new Promise(requestAnimationFrame);
  const pause = (ms) => new Promise((r) => setTimeout(r, ms));

  // The visitor can change their mind mid-walk: jump to the end of whatever she is doing.
  // False if they have already changed it again.
  let wish = 0;
  async function settle() {
    const mine = ++wish;
    while (busy) {
      game.skip();
      await nextFrame();
    }
    return mine === wish;
  }

  // Walk somewhere from wherever she is, or cut straight to its end for reduced motion.
  async function walk(name) {
    ui.showCorner(false);
    const cart = ROOMS.filter((id) => visited.has(id));
    game.fillCart(cart.length || name !== 'contact' ? cart : ['mystery']);
    music.room(name);
    const finished = game.play(name);
    if (calm.matches) game.skip();
    else ui.showSkip(true);
    await finished;
    ui.showSkip(false);
    visited.add(name);
  }
  ui.onDesk = (up) => game.raiseDesk(up);
  ui.onSkip = () => game.skip();

  async function say(line, id) {
    game.setTalking(true);
    const ok = await ui.say(line);
    if (id === conversation) game.setTalking(false);
    return ok && id === conversation;
  }

  async function whoAmI() {
    const id = ++conversation;
    ui.hideTalk();
    if (game.scene !== 'whoami') {
      busy = true;
      await walk('whoami');
      busy = false;
      ui.atDesk(true);
      ui.inRoom(true);
    }
    ui.showCorner(true);
    if (!(await say(WHO_AM_I.greeting, id))) return;
    await ui.ask(WHO_AM_I.choice);
    if (id !== conversation) return;
    ui.check('whoami');
    await say(WHO_AM_I.intro, id); // this box stays open
  }

  async function experience() {
    if (game.scene === 'experience') return;
    busy = true;
    await walk('experience');
    busy = false;
    ui.inRoom(true);
    ui.showCorner(true);
    ui.showLift(true);
  }

  // Take the elevator down to the store; the walk out starts from there.
  async function descend() {
    if (!floor) return;
    floor = 0;
    ui.showCorner(false);
    ui.travel(0);
    ui.showSkip(!calm.matches);
    await game.ride(0);
    ui.showSkip(false);
  }

  ui.onFloor = async (job) => {
    if (busy || (floor && floor === job.floor)) return;
    busy = true;
    if (!job.floor) {
      // the ground floor is the store itself
      busy = false;
      return ui.onExit();
    }
    floor = job.floor;
    ui.showCorner(false);
    ui.travel(floor);
    await game.ride(floor);
    busy = false;
    ui.showCorner(true);
    ui.showJob(job);
    ui.check('experience');
  };

  // a place with things to open: freezers, or books
  const browse = (name) => async () => {
    if (game.scene === name) return;
    busy = true;
    await walk(name);
    busy = false;
    ui.inRoom(true);
    ui.showCorner(true);
    ui.shelves[name].show(true);
  };

  async function contact() {
    if (game.scene === 'contact') return;
    busy = true;
    await walk('contact');
    busy = false;
    ui.inRoom(true);
    ui.showCorner(true);
    ui.billExtras([...(visited.has('milk') ? [MILK.bill] : []), ...(returned ? [MILK.returned] : [])]);
    ui.showBill(true);
    ui.check('contact');
  }

  let cartons = 0;
  let notice = 0; // the conversation in which the carton is waiting to be turned
  async function milk() {
    if (game.scene === 'milk') return;
    const id = ++conversation;
    busy = true;
    await walk('milk');
    busy = false;
    ui.inRoom(true);
    ui.showCorner(true);
    ui.check('milk');
    music.moo();
    notice = id;
    if (!(await say(cartons++ ? MILK.again : MILK.served, id))) return;
    await ui.ask(MILK.choice);
    if (id === conversation) turnCarton();
  }

  // The carton turns round to show its notice, and then she drops it in the cart.
  async function turnCarton() {
    if (busy || notice !== conversation) return;
    const id = ++conversation;
    busy = true;
    game.setTalking(false);
    ui.hideTalk();
    await walk('flip');
    busy = false;
    ui.showCorner(true);
    if (!returned) game.hunt(true);
    if (!(await say(returned ? MILK.thanks : MILK.notice, id))) return;
    await pause(2600);
    // carry on, unless the visitor has found something else to do or is reading the list
    while (id === conversation && ui.listOpen) await pause(300);
    if (id === conversation && !busy) ui.onExit();
  }

  let returned = false;
  async function foundIt() {
    returned = true;
    game.foundSemicolon();
    await say(MILK.found, ++conversation);
  }

  let opened = null; // which one is open
  ui.onOpen = async (i) => {
    if (busy || opened === i) return;
    const name = game.scene;
    busy = true;
    opened = i;
    ui.showCorner(false);
    ui.shelves[name].approach(i);
    await game.browse(i);
    busy = false;
    ui.showCorner(true);
    ui.shelves[name].tell(i);
    ui.check(name);
  };
  // the things themselves can be clicked too
  const canvas = document.getElementById('scene');
  canvas.addEventListener('click', (e) => {
    if (!busy && game.semicolonAt(e.clientX, e.clientY)) return foundIt();
    if (!busy && game.cartonAt(e.clientX, e.clientY)) return turnCarton();
    const i = game.itemAt(e.clientX, e.clientY);
    if (i !== null) ui.onOpen(i);
  });
  canvas.addEventListener('pointermove', (e) => {
    const i = busy ? null : game.itemAt(e.clientX, e.clientY);
    canvas.style.cursor = (i !== null && i !== opened) || (!busy && (game.semicolonAt(e.clientX, e.clientY) || game.cartonAt(e.clientX, e.clientY))) ? 'pointer' : '';
  });

  // Close it and come back to the way in; the walk out starts from there.
  async function stepBack() {
    if (opened === null) return;
    opened = null;
    ui.showCorner(false);
    ui.shelves[game.scene].show(false);
    ui.showSkip(!calm.matches);
    await game.browse(null);
    ui.showSkip(false);
  }

  // put away whatever the last place left on screen
  function tidy() {
    conversation++; // drops any line still being spoken
    game.setTalking(false);
    ui.hideTalk();
    ui.showLift(false);
    for (const shelf of Object.values(ui.shelves)) shelf.show(false);
    ui.showBill(false);
    ui.atDesk(false);
    ui.inRoom(false);
    ui.showCorner(false);
  }

  const VISITS = { whoami: whoAmI, experience, projects: browse('projects'), education: browse('education'), milk, contact };
  ui.onPick = async (item) => {
    if (!item.ready) return ui.note(`"${item.label}" isn't on the shelf yet. Check back soon!`);
    ui.closeList();
    if (busy && game.scene === item.id) return; // already on her way there
    if (!(await settle())) return;
    ui.closeList();
    if (game.scene !== item.id) {
      busy = true;
      await descend();
      await stepBack();
      tidy();
    }
    VISITS[item.id]();
  };

  async function arrive() {
    await ui.enter();
    music.start();
    await walk('enter');
    busy = false;
    ui.inside(true);
    ui.openList();
  }

  // Leave by the front doors, from anywhere, and start over with a clean list and an empty cart.
  ui.onLeave = async () => {
    ui.closeList();
    if (!(await settle())) return;
    ui.closeList();
    busy = true;
    ui.inside(false);
    await descend();
    await stepBack();
    tidy();
    if (game.scene === 'contact') visited.clear(); // she takes her shopping with her
    await walk('leave');
    visited.clear();
    game.fillCart([]);
    ui.freshList();
    await game.play('title');
    arrive();
  };

  // step back into the store, just outside the room, with the list out again
  ui.onExit = async () => {
    if (busy) return;
    if (game.scene === 'contact') return ui.onLeave(); // checked out: the only way is home
    busy = true;
    const outside = { whoami: 'byCooler', experience: 'byStaff', projects: 'byFreezer', education: 'byLibrary', milk: 'byMilk', flip: 'byMilk' }[game.scene];
    await descend();
    await stepBack();
    tidy();
    await walk(outside);
    busy = false;
    ui.openList();
    if (game.hunting) ui.note(MILK.hint);
  };

  arrive();
}

start();
