import '@fontsource/archivo/latin-500.css';
import '@fontsource/archivo/latin-600.css';
import '@fontsource/archivo/latin-800.css';
import '@fontsource/reenie-beanie/latin-400.css';
import './styles.css';
import { createGame } from './game.js';
import { createUI } from './ui.js';
import { WHO_AM_I } from './content.js';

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

  // Play a walking scene, or cut straight to its end for reduced motion.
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
    }
    ui.showCorner(true);
    if (!(await say(WHO_AM_I.greeting, id))) return;
    await ui.ask(WHO_AM_I.choice);
    if (id !== conversation) return;
    ui.check('whoami');
    await say(WHO_AM_I.intro, id); // this box stays open
  }

  ui.onPick = (item) => {
    if (busy) return;
    if (!item.ready) return ui.note(`"${item.label}" isn't on the shelf yet. Check back soon!`);
    ui.closeList();
    if (item.id === 'whoami') whoAmI();
  };

  async function arrive() {
    await ui.enter();
    await walk('enter');
    busy = false;
    ui.openList();
  }

  ui.onHome = async () => {
    if (busy) return;
    busy = true;
    conversation++; // drops any line still being spoken
    game.setTalking(false);
    ui.hideTalk();
    ui.atDesk(false);
    ui.showCorner(false);
    fade.classList.remove('clear');
    await new Promise((r) => setTimeout(r, calm.matches ? 0 : 600));
    game.show('title');
    fade.classList.add('clear');
    arrive();
  };

  arrive();
}

start();
