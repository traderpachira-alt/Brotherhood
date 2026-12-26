import '@fontsource/jersey-15/latin-400.css';
import '@fontsource/jersey-15/latin-ext-400.css';
import '@fontsource/alegreya-sans/latin-500.css';
import '@fontsource/alegreya-sans/latin-ext-500.css';
import '@fontsource/alegreya-sans/latin-800.css';
import '@fontsource/alegreya-sans/latin-ext-800.css';
import './ui/style.css';
import * as Phaser from 'phaser';
import { newGame } from './core/game';
import { load, save } from './core/save';
import { BaseScene } from './scene/BaseScene';
import { App } from './ui/app';

const saved = load();
const state = saved ?? newGame(Date.now());
const app = new App(document.getElementById('ui')!, state, Date.now, save(state));

const dpr = Math.min(2, window.devicePixelRatio || 1);
const size = () => ({ w: Math.round(innerWidth * dpr), h: Math.round(innerHeight * dpr) });
const game = new Phaser.Game({
  type: Phaser.AUTO, parent: 'game', width: size().w, height: size().h, backgroundColor: '#47aba9', pixelArt: true, banner: false,
  scale: { mode: Phaser.Scale.NONE, zoom: 1 / dpr }, input: { activePointers: 3 }, audio: { noAudio: true },
});
game.registry.set('dpr', dpr);
addEventListener('resize', () => game.scale.resize(size().w, size().h));

const scene = new BaseScene();
app.scene = scene;
const hooks = {
  state: () => app.s, now: () => app.now(), tapBuilding: (id: number) => app.tapBuilding(id), tapBrother: (id: number) => app.tapBrother(id), tapRun: (id: number) => app.log(id), tapVisitor: (k: 'caravan' | 'raid') => app.tapVisitor(k),
  ghost: (ok: boolean) => app.ghost(ok), arrangePick: (k: 'b' | 'd', id: number) => app.arrangePick(k, id),
};
// Harita yazıları yanlış yazı tipiyle çizilmesin.
Promise.race([Promise.all([document.fonts.load('400 20px "Jersey 15"', 'ğşİ'), document.fonts.load('500 20px "Alegreya Sans"', 'ğşİ')]), new Promise((r) => setTimeout(r, 2500))])
  .finally(() => { game.scene.add('base', scene, true, { hooks }); app.start(); });
if (import.meta.env.DEV) Object.assign(window, { app, scene });
