import '@fontsource/archivo/latin-500.css';
import '@fontsource/archivo/latin-600.css';
import '@fontsource/archivo/latin-800.css';
import '@fontsource/reenie-beanie/latin-400.css';
import './styles.css';
import { createGame } from './game.js';
import { createUI } from './ui.js';
import { WHO_AM_I, PROJECTS } from './content.js';

const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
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

  let busy = true;
  let conversation = 0;
  let floor = 0; // where the elevator is

  // Walk somewhere from wherever she is, or cut straight to its end for reduced motion.
  async function walk(name) {
    ui.showCorner(false);
    const finished = game.play(name);
    if (calm.matches) game.skip();
    else ui.showSkip(true);
    await finished;
    ui.showSkip(false);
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

  async function projects() {
    if (game.scene === 'projects') return;
    busy = true;
    await walk('projects');
    busy = false;
    ui.inRoom(true);
    ui.showCorner(true);
    ui.showFridge(true);
  }

  let door = null; // the freezer that is open
  ui.onDoor = async (i) => {
    if (busy || door === i) return;
    busy = true;
    door = i;
    ui.showCorner(false);
    ui.approach(i);
    await game.browse(i);
    busy = false;
    ui.showCorner(true);
    ui.showProject(PROJECTS[i]);
    ui.check('projects');
  };
  // the freezers themselves can be clicked too
  const canvas = document.getElementById('scene');
  canvas.addEventListener('click', (e) => {
    const i = game.freezerAt(e.clientX, e.clientY);
    if (i !== null) ui.onDoor(i);
  });
  canvas.addEventListener('pointermove', (e) => {
    const i = busy ? null : game.freezerAt(e.clientX, e.clientY);
    canvas.style.cursor = i !== null && i !== door ? 'pointer' : '';
  });

  // Close the freezer and come back to the curtain; the walk out starts from there.
  async function stepBack() {
    if (door === null) return;
    door = null;
    ui.showCorner(false);
    ui.showFridge(false);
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
    ui.showFridge(false);
    ui.atDesk(false);
    ui.inRoom(false);
    ui.showCorner(false);
  }

  const VISITS = { whoami: whoAmI, experience, projects };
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
    await walk('enter');
    busy = false;
    ui.openList();
  }

  // step back into the store, just outside the room, with the list out again
  ui.onExit = async () => {
    if (busy) return;
    busy = true;
    const outside = { whoami: 'byCooler', experience: 'byStaff', projects: 'byFreezer' }[game.scene];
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
