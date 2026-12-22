import '@fontsource/archivo/latin-500.css';
import '@fontsource/archivo/latin-600.css';
import '@fontsource/archivo/latin-800.css';
import '@fontsource/reenie-beanie/latin-400.css';
import './styles.css';
import { createGame } from './game.js';
import { createUI } from './ui.js';
import { makeMusic } from './music.js';
import { WHO_AM_I } from './content.js';

const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
const ROOMS = ['whoami', 'experience', 'projects', 'education'];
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
  const visited = new Set(); // every place she has been; each puts something in the cart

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
    ui.showBill(true);
    ui.check('contact');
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
    const i = game.itemAt(e.clientX, e.clientY);
    if (i !== null) ui.onOpen(i);
  });
  canvas.addEventListener('pointermove', (e) => {
    const i = busy ? null : game.itemAt(e.clientX, e.clientY);
    canvas.style.cursor = i !== null && i !== opened ? 'pointer' : '';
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

  const VISITS = { whoami: whoAmI, experience, projects: browse('projects'), education: browse('education'), contact };
  ui.onPick = async (item) => {
    if (busy) return;
    if (!item.ready) return ui.note(`"${item.label}" isn't on the shelf yet. Check back soon!`);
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
    ui.openList();
  }

  // Checked out: leave by the front doors, and start over with a clean list and an empty cart.
  async function leave() {
    tidy();
    visited.clear();
    await walk('leave');
    ui.freshList();
    await game.play('title');
    arrive();
  }

  // step back into the store, just outside the room, with the list out again
  ui.onExit = async () => {
    if (busy) return;
    busy = true;
    if (game.scene === 'contact') return leave();
    const outside = { whoami: 'byCooler', experience: 'byStaff', projects: 'byFreezer', education: 'byLibrary' }[game.scene];
    await descend();
    await stepBack();
    tidy();
    await walk(outside);
    busy = false;
    ui.openList();
  };

  arrive();
}

start();
