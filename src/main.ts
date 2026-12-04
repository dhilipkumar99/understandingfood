import '@fontsource/orbitron/500.css';
import '@fontsource/orbitron/700.css';
import '@fontsource/rajdhani/500.css';
import '@fontsource/rajdhani/600.css';
import '@fontsource/rajdhani/700.css';
import '@fontsource/jetbrains-mono/400.css';
import './styles.css';
import { App } from './app';
import { loadFoods } from './data/foods';
import { BodyScene } from './scene/BodyScene';

const base = import.meta.env.BASE_URL;
const bootMsg = document.getElementById('boot-msg')!;
const bootBar = document.getElementById('boot-bar')!;

function fail(msg: string, err?: unknown) {
  console.error(msg, err);
  bootMsg.textContent = msg;
  document.getElementById('boot')!.classList.add('err');
}

async function start() {
  let scene: BodyScene;
  try {
    scene = new BodyScene(document.getElementById('stage')!);
  } catch (err) {
    fail('WebGL is not available in this browser, so the hologram cannot be drawn.', err);
    return;
  }
  const app = new App(scene);
  if (import.meta.env.DEV) Object.assign(window, { __scene: scene, __app: app });
  app.setStatus('Loading hologram…', 'busy');

  const bodyP = scene.load(`${base}data/body.bin`).catch((err) => fail('Could not load the body model.', err));
  const foodsP = loadFoods(`${base}data/foods.json`, (p) => (bootBar.style.width = `${Math.round(p * 100)}%`));

  try {
    const db = await foodsP;
    await bodyP;
    bootMsg.textContent = 'Calibrating hologram';
    bootBar.style.width = '100%';
    app.setDb(db);
    document.getElementById('boot')!.classList.add('done');
    document.body.classList.add('ready');
  } catch (err) {
    fail('Could not load the USDA food database.', err);
  }
}

start();
