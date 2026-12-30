// Khởi động game và vòng lặp chính.
import { THREE, uni, loadTextures } from './util.js';
import * as B from './build.js';
import { loadAnimals, modelNames, Herd } from './animals.js';
import { model } from './models.js';
import { View, Q } from './render.js';
import { World } from './world.js';
import { People } from './people.js';
import { Traffic } from './traffic.js';
import { Input } from './input.js';
import { UI, $ } from './ui.js';
import { Game } from './game.js';
import { ITEMS, SPECIES } from './data.js';
import { wake, ambience, play } from './audio.js';
import { VERSION } from './version.js';

const SAVE = 'zoo-farm', OPT = 'zoo-farm-caidat', read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, write = (k, v) => { try { localStorage.setItem(k, v); return true; } catch { return false; } };
const plays = [...document.querySelectorAll('[data-play]')], label = t => plays.forEach(b => b.querySelector('span').textContent = t), GO = 'zoo-farm-vao'; // GO: vào thẳng game sau khi nạp mã hoặc chơi lại
const fail = t => { document.body.classList.add('home'); $('home').hidden = false; $('home').style.opacity = 1; $('home').scrollTop = 0; $('msg').textContent = t; $('bar').hidden = true; plays.forEach(b => b.hidden = true); }, rest = () => new Promise(r => setTimeout(r, 20));
if (matchMedia('(prefers-reduced-motion: reduce)').matches) uni.wind.value = 0;

document.querySelectorAll('[data-ver]').forEach(e => e.textContent = 'v' + VERSION); $('ui').inert = true;
$('kinds').append(...Object.entries(SPECIES).map(([k, S]) => { const li = document.createElement('li'), im = document.createElement('img'); im.dataset.k = k; im.alt = ''; im.hidden = true; const box = document.createElement('i'); box.append(im); li.append(box, S.name); return li; }));
let ready = null, wanted = false; try { wanted = !!sessionStorage.getItem(GO); sessionStorage.removeItem(GO); } catch { } if (wanted) label('Đang mở cổng…');
plays.forEach(b => b.onclick = () => { wake(); play('quest'); wanted = true; if (ready) ready(); else { label('Đang mở cổng…'); $('home').scrollTo({ top: 0, behavior: 'smooth' }); } });

async function start() {
  let view; try { view = new View($('view')); } catch (e) { console.error(e); return fail('Trình duyệt này chưa bật WebGL nên không mở được game 3D. Bạn thử Chrome, Edge hoặc Safari bản mới nhé.'); }
  const names = ['grass', 'soil', 'soil_n', 'bark', 'bark_n', 'planks', 'planks_n', 'moss', 'stone', 'stone_n'], total = names.length + modelNames.length + 4; let n = 0; const step = () => $('bar').value = ++n / total;
  try { await Promise.all([loadTextures(names, step), loadAnimals(step), Promise.race([document.fonts.load('700 40px "Baloo 2"', 'Nông Trại'), new Promise(r => setTimeout(r, 2500))]).catch(() => 0)]); } catch (e) { console.error(e); return fail(location.protocol === 'file:' ? 'Game cần chạy qua máy chủ nhỏ. Bạn mở file chay-game.bat nhé.' : 'Không tải được một phần của game. Bạn kiểm tra mạng rồi mở lại trang nhé.'); }
  $('msg').textContent = 'Đang dựng nông trại…'; await rest(); B.setup(); view.setTime(9, true);

  let saved = read(SAVE), game; try { game = new Game(saved); } catch (e) { console.error(e); write(SAVE + '-hong', JSON.stringify(saved)); game = new Game(null); }
  const world = new World(view.scene, game); step(); await rest(); world.refresh(); const herd = new Herd(view.scene, game), people = new People(view.scene), traffic = new Traffic(view.scene, game, world.arm); step(); await rest();
  const pics = {}, group = id => { const g = new THREE.Group(); model(id).parts.forEach(p => g.add(new THREE.Mesh(p.geo, p.mat))); return g; }; const ids = [...Object.keys(ITEMS), ...Object.keys(SPECIES)]; for (let i = 0; i < ids.length; i += 6) { Object.assign(pics, view.thumbs(ids.slice(i, i + 6).map(id => [id, () => SPECIES[id] ? herd.build(id).holder : group(id)]))); await rest(); } step();

  const coarse = matchMedia('(pointer: coarse)').matches, opt = { sound: true, q: coarse ? 1 : 2, auto: true, ...read(OPT) }, setQ = q => { view.quality(q); world.density(Q[q].g); };
  const input = new Input(view, game, herd, people, view.r.domElement); let quit = false, inside = false; const save = () => quit || !inside || write(SAVE, game.save());
  const ui = new UI({ g: game, view, input, herd, world, pics, opt, setQ, save, saveOpt: () => write(OPT, JSON.stringify(opt)), restart: s => { quit = true; try { s ? localStorage.setItem(SAVE, JSON.stringify(s)) : localStorage.removeItem(SAVE); sessionStorage.setItem(GO, 1); } catch { } location.reload(); } });
  const dirty = new Set(); game.listen('map', () => dirty.add('refresh')); game.listen('fill', () => dirty.add('fills')); game.listen('crop', () => dirty.add('crops')); game.listen('dirt', () => dirty.add('dirt')); 
  setQ(Q[opt.q] ? opt.q : 2); addEventListener('resize', () => view.size()); addEventListener('pointerdown', wake, true); addEventListener('keydown', wake, true); addEventListener('pagehide', save); document.addEventListener('visibilitychange', () => document.hidden && save());

  const sellers = [-6, 6].map((x, i) => ({ id: 've' + i, x, z: 28.85, h: 0, step: 0, look: { staff: 1, hat: 1, kid: 0, seed: 21 + i } })); // người bán vé
  let slow = 0, keep = 0;
  function tick(raw) { // raw: giây thật
    const cine = !!view.cine, sp = cine ? 1 : ui.speed, dt = raw * sp, h = game.s.time, night = h > 20.5 || h < 5; if (dt && !cine) for (let i = 0, k = Math.ceil(dt / .1); i < k; i++) game.tick(dt / k); uni.time.value += raw * (sp ? 1 : .4); if (!cine) input.update(raw); traffic.update(dt, view.lamp); world.update(raw * Math.max(1, sp), cine && view.cine.t > 1.2); herd.update(Math.min(dt, .2), view.cam, night);
    if (dirty.has('refresh')) world.refresh(); else for (const k of dirty) world[k](); dirty.clear();
    for (const g of game.guests) if (g.wait > 0 && g.face) { const w = Math.atan2(g.face[0] - g.x, g.face[1] - g.z) - g.h; g.h += Math.atan2(Math.sin(w), Math.cos(w)) * Math.min(1, raw * 5); }
    people.update([...game.guests, ...game.staff, ...sellers]); view.setTime(game.s.time); world.glowMat.opacity = Math.max(0, Math.min(1, (view.lamp - 1.2) / 2.5)) * .5; view.camera(raw); ui.tags(raw); ambience(raw, game.s.time); if ((slow += raw) > .3) { slow = 0; ui.slow(); } if ((keep += raw) > 8) { keep = 0; save(); }
  }
  let last = performance.now(), fN = 0, fT = 0, warm = 0; const loop = now => { const raw = Math.min((now - last) / 1000, 1); last = now; tick(Math.min(raw, view.cine ? .35 : .1)); view.draw(); if (raw < 1) { fN++; fT += raw; } if (fT > 1.5) { api.fps = fN / fT; if (opt.auto && !view.cine && ++warm > 2 && api.fps < 28 && view.q > 0) { setQ(view.q - 1); warm = 0; } fN = fT = 0; } };
  const api = window.game = { game, view, world, herd, people, traffic, input, ui, tick, setQ, fps: 0, stop: () => view.r.setAnimationLoop(null) }; // để thử nghiệm trong console
  view.camera(0); tick(.016); view.draw(); step();
  document.querySelectorAll('#kinds img').forEach(i => { i.src = pics[i.dataset.k]; i.hidden = false; }); $('bar').hidden = true; label(saved ? 'Chơi tiếp' : 'Chơi');
  $('msg').textContent = saved ? `${game.s.name} đang ở ngày ${game.s.day}, cấp ${game.level}` : 'Chơi ngay trên trình duyệt, không cần cài đặt';
  ready = () => {
    if (inside) return; inside = true; $('ui').inert = false; document.body.classList.remove('home'); $('home').style.opacity = 0; $('home').inert = true; setTimeout(() => $('home').hidden = true, 500); $('view').focus({ preventScroll: true }); last = performance.now(); const hi = () => { if (!saved) ui.toast(`Chào mừng tới ${game.s.name}! Làm theo nhiệm vụ bên trái để bắt đầu`, 'good'); };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) hi(); else { // đoạn phim mở đầu, bấm hoặc nhấn phím bất kỳ để bỏ qua
      const el = $('cine'), body = document.body.classList, skip = e => { if (e.ctrlKey || e.metaKey || e.altKey) return; e.preventDefault(); view.cut(); }; $('cine-name').textContent = game.s.name; el.hidden = false; body.add('cine'); $('ui').inert = true; world.swing(0); const arm = setTimeout(() => { el.addEventListener('pointerdown', skip); addEventListener('keydown', skip); }, 400);
      view.film(() => { clearTimeout(arm); el.removeEventListener('pointerdown', skip); removeEventListener('keydown', skip); $('ui').inert = false; body.remove('cine'); el.classList.add('end'); setTimeout(() => el.hidden = true, 700); hi(); });
    }
    view.r.setAnimationLoop(loop);
  };
  if (wanted) ready();
}
start().catch(e => { console.error(e); fail('Game gặp lỗi khi mở. Bạn tải lại trang giúp mình nhé.'); });
