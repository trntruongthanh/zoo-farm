// Toàn bộ giao diện: thanh trên, nhiệm vụ, bản đồ, thanh xây dựng, các bảng thông tin.
import { N, T, SPECIES, ITEMS, CROPS, LEVELS, LAND, LOT, PATH_PRICE, FENCE_PRICE, WAGE } from './data.js';
import { cx, key, fmt } from './game.js';
import { play, sound } from './audio.js';
import { VERSION, UPDATED } from './version.js';
export const $ = id => document.getElementById(id);
const NS = 'http://www.w3.org/2000/svg';
export const icon = id => { const s = document.createElementNS(NS, 'svg'), u = document.createElementNS(NS, 'use'); u.setAttribute('href', '#' + id); s.append(u); return s; };
export function el(tag, cls, ...kids) { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids.filter(k => k != null && k !== false)); return e; }
const btn = (text, fn, cls = '') => { const b = el('button', cls, ...[].concat(text)); b.type = 'button'; b.onclick = e => { play('click'); fn(e, b); }; return b; };
// nút cần bấm hai lần để tránh lỡ tay
const twice = (text, ask, fn, cls = 'danger') => btn(text, (e, b) => { if (b.dataset.sure) return fn(); b.dataset.sure = 1; b.textContent = ask; b.classList.add('sure'); setTimeout(() => { delete b.dataset.sure; b.textContent = text; b.classList.remove('sure'); }, 3000); }, cls);
const coin = n => el('span', 'coin', icon('i-coin'), fmt(n));
const GOODS = { 'Trứng gà': 'g-egg', 'Trứng vịt': 'g-egg', 'Sữa tươi': 'g-milk', 'Nấm rừng': 'g-shroom', 'Len trắng': 'g-wool', 'Len đen': 'g-wool', 'Len cao cấp': 'g-wool' };
const TABS = [['path', 'Đường', 'i-road'], ['pen', 'Chuồng', 'i-pen'], ['animal', 'Động vật', 'i-paw'], ['b', 'Công trình', 'i-barn'], ['d', 'Cây cảnh', 'i-tree'], ['remove', 'Phá dỡ', 'i-hammer'], ['move', 'Di chuyển', 'i-move']];

export class UI {
  constructor(o) {
    Object.assign(this, o, { tab: null, sel: null, floats: [], speed: 1 }); const G = this.g, I = this.input;
    TABS.forEach(([k, name, ic], i) => { const b = btn([icon(ic), name], () => this.openTab(this.tab === k ? null : k)); b.title = `${name} (phím ${i + 1})`; b.dataset.k = k; $('tabs').append(b); }); this.undoB = btn([icon('i-undo'), 'Hoàn tác'], () => G.undo()); this.undoB.title = 'Hoàn tác (Ctrl + Z)'; $('tabs').append(this.undoB);
    document.querySelectorAll('[data-sp]').forEach(b => b.onclick = () => { play('click'); this.setSpeed(+b.dataset.sp); }); $('gate').onclick = () => { G.s.open = !G.s.open; play('click'); this.top(); }; $('farm').onclick = () => { play('click'); this.select({ farm: 1 }); };
    $('b-book').onclick = () => this.book(); $('b-photo').onclick = () => this.photo(true); $('b-sound').onclick = () => { this.opt.sound = !this.opt.sound; this.applySound(); this.saveOpt(); }; $('b-set').onclick = () => this.settings(); this.applySound();
    $('modal').addEventListener('pointerdown', e => { if (e.target === $('modal')) this.closeModal(); });
    $('map').addEventListener('pointerdown', e => { const r = $('map').getBoundingClientRect(); this.view.want.x = ((e.clientX - r.left) / r.width - .5) * N * T; this.view.want.z = ((e.clientY - r.top) / r.height - .5) * N * T; });
    I.pick = o => this.pick(o); I.hint = h => this.cursor(h); I.change = t => this.toolBar(t); I.built = p => { if (!matchMedia('(max-width:900px)').matches) this.select({ pen: p }); };
    G.listen('toast', (t, k) => this.toast(t, k)); G.listen('sound', play); G.listen('money', (n, at) => { this.top(); if (n > 0 && at) this.float('+' + fmt(n), at.x, at.z); }); G.listen('quest', () => this.quest()); G.listen('undo', () => this.undoB.disabled = !G.undoStack.length);
    G.listen('level', l => { this.toast(`Lên cấp ${l}! ${this.unlocks(l)}`, 'good'); if (this.tab) this.cards(); }); G.listen('day', (t, born) => this.day(t, born)); G.listen('farm', () => this.panel()); G.listen('animal-', a => { if (this.sel?.animal === a) this.select(null); }); G.listen('map', () => { const s = this.sel, i = s?.item || s?.pen; if (i && G.byId.get(i.id) !== i) this.select(null); });
    addEventListener('keydown', e => this.keyDown(e)); $('photo').parentNode.addEventListener('pointerdown', () => { if (document.body.classList.contains('shot')) this.photo(false); }, true);
    addEventListener('resize', () => this.under()); this.undoB.disabled = !G.undoStack.length; this.top(); this.quest(); this.under(); this.setSpeed(1);
  }
  under() { document.documentElement.style.setProperty('--under', $('top').getBoundingClientRect().bottom + 8 + 'px'); }
  unlocks(l) { const a = [...Object.values(SPECIES), ...Object.values(ITEMS), ...Object.values(CROPS)].filter(d => d.level === l).map(d => d.name); return a.length ? 'Mở khóa ' + a.join(', ') : ''; }
  applySound() { $('u-sound').setAttribute('href', this.opt.sound ? '#i-sound' : '#i-mute'); sound(this.opt.sound); }
  setSpeed(s) { if (s) this.last = s; this.speed = s; document.querySelectorAll('[data-sp]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.sp === s)); }
  keyDown(e) {
    if (document.body.classList.contains('home') || document.body.classList.contains('cine')) return; if (/INPUT|TEXTAREA/.test(e.target.tagName)) return; if (document.body.classList.contains('shot')) { this.photo(false); return; } const c = e.code, n = +c.match(/^Digit([1-7])$/)?.[1];
    if ((e.ctrlKey || e.metaKey) && c === 'KeyZ') { e.preventDefault(); this.g.undo(); return; } if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (c === 'Escape') { if (!$('modal').hidden) this.closeModal(); else if (this.input.held) { this.input.held = null; this.input.show(); } else if (this.input.tool || this.tab) this.openTab(null); else this.select(null); return; } if (!$('modal').hidden) return;
    if (n) this.openTab(this.tab === TABS[n - 1][0] ? null : TABS[n - 1][0]); else if (c === 'KeyR') this.input.rotate(); else if (c === 'KeyH') this.photo(true); else if (c === 'Space' && e.target.tagName !== 'BUTTON') { e.preventDefault(); this.setSpeed(this.speed ? 0 : this.last || 1); } else { if (c.startsWith('Arrow') && e.target.closest('#cards,#tabs,#panel')) return; this.input.keys.add(c); }
  }
  photo(on) { document.body.classList.toggle('shot', on); $('photo').hidden = !on; $('photo').style.opacity = 1; if (on) { this.openTab(null); this.select(null); setTimeout(() => $('photo').style.opacity = 0, 2500); } }

  // ---------- thanh xây dựng ----------
  openTab(k) {
    this.tab = k; for (const b of $('tabs').children) if (b.dataset.k) b.setAttribute('aria-pressed', b.dataset.k === k); if (k) this.select(null);
    if (k === 'path') this.input.set({ k: 'path' }); else if (k === 'pen') this.input.set({ k: 'pen', floor: 'dirt' }); else if (k === 'remove' || k === 'move') this.input.set({ k }); else this.input.set(null); this.cards(); $('cards').scrollLeft = 0;
  }
  cards() {
    const box = $('cards'), k = this.tab, t = this.input.tool, G = this.g; box.replaceChildren(); box.hidden = !['pen', 'animal', 'b', 'd'].includes(k); if (box.hidden) return;
    const card = (id, d, price, pic, on, fn) => { const lock = G.locked(d), p = pic || el('span', 'pic'), b = btn([p, el('span', '', d.name), typeof price === 'string' ? el('small', '', price) : coin(price)], () => lock ? G.toast(`${d.name} mở khóa ở cấp ${d.level}`) : fn(), lock ? 'lock' : ''); if (lock) b.append(el('span', 'need', icon('i-lock'), `Cấp ${d.level}`)); b.title = d.info || d.name; b.setAttribute('aria-pressed', !!on); box.append(b); };
    const img = id => { const i = el('img', 'pic'); i.src = this.pics[id]; i.alt = ''; return i; }, flat = f => { const s = el('span', 'pic'); s.style.backgroundImage = (f === 'grass' ? 'linear-gradient(#8fc25299,#6aa03c99),' : '') + `url(./assets/tex/${f}.jpg)`; return s; };
    if (k === 'pen') { for (const [f, name, tx] of [['dirt', 'Nền đất', 'soil'], ['grass', 'Nền cỏ', 'grass']]) card(f, { name }, `${FENCE_PRICE} xu / ô rào`, flat(tx), t?.floor === f, () => { this.input.set({ k: 'pen', floor: f }); this.cards(); }); }
    else if (k === 'animal') for (const s in SPECIES) card(s, SPECIES[s], SPECIES[s].price, img(s), t?.t === s, () => { this.input.set({ k: 'animal', t: s }); this.cards(); });
    else for (const s in ITEMS) if (ITEMS[s].cat === k) card(s, ITEMS[s], ITEMS[s].price, img(s), t?.t === s, () => { this.input.set({ k: 'item', t: s, r: this.input.r }); this.cards(); });
    box.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  toolBar(t) {
    const h = $('hint'); h.hidden = !t; h.replaceChildren(); if (!t) { if (!['animal', 'b', 'd'].includes(this.tab) && this.tab) { this.tab = null; for (const b of $('tabs').children) if (b.dataset.k) b.setAttribute('aria-pressed', false); this.cards(); } return; }
    const d = t.k === 'item' ? ITEMS[t.t] : t.k === 'animal' ? SPECIES[t.t] : null, text = { path: `Kéo để lát đường, ${PATH_PRICE} xu mỗi ô`, pen: 'Bấm để rào chuồng 5 x 5, hoặc kéo để chọn cỡ khác', remove: 'Bấm vào thứ muốn phá, được trả lại nửa giá', move: 'Bấm vào công trình hoặc con thú, rồi bấm chỗ mới' }[t.k] || `${d.name}. ${d.info || 'Bấm vào chỗ muốn đặt.'}`;
    h.append(el('span', '', text)); if (t.k === 'item' || t.k === 'move') h.append(btn([icon('i-turn'), ' Xoay (R)'], () => this.input.rotate())); h.append(btn('Xong', () => this.openTab(null), 'main'));
  }
  cursor(h) { const c = $('cursor'); if (!h || (!h.text && !h.cost && !h.why)) { c.hidden = true; return; } c.hidden = false; c.className = h.why || h.poor ? 'bad' : ''; c.textContent = h.why || (h.poor ? `Thiếu ${fmt(h.cost - this.g.s.money)} xu` : [h.text, h.cost ? fmt(h.cost) + ' xu' : ''].filter(Boolean).join(', ')); c.style.transform = `translate(${Math.max(8, Math.min(innerWidth - c.offsetWidth - 8, h.x + 18))}px,${Math.max(8, h.y - 42)}px)`; }

  // ---------- thanh trên và nhiệm vụ ----------
  top() {
    const G = this.g, s = G.s, l = G.level, a = LEVELS[l - 1], b = LEVELS[l] ?? a + 1, set = (id, t) => { if ($(id).textContent !== t) $(id).textContent = t; }; set('fname', s.name); set('lv', 'Cấp ' + l); $('xp').style.width = Math.min(100, (s.xp - a) / (b - a) * 100) + '%'; set('money', fmt(s.money));
    const m = Math.floor(s.time * 6) * 10; set('clock', `Ngày ${s.day}, ${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`); const now = s.time >= 7 && s.time < 18; set('gate', !s.open ? 'Đang đóng cửa' : now ? 'Đang mở cửa' : 'Mở lại lúc 7:00'); $('gate').className = 'pill' + (s.open ? ' on' : ''); $('gate').title = s.open ? 'Bấm để đóng cửa' : 'Bấm để mở cửa'; set('nguest', String(G.guests.length)); set('nanimal', String(s.animals.length));
    const st = G.stars; if (this.st !== st) { this.st = st; $('stars').replaceChildren(...[1, 2, 3, 4, 5].map(i => { const x = icon('i-star'); if (st < i - .5) x.classList.add('off'); else if (st < i) x.style.opacity = .55; return x; })); $('stars').title = st + ' sao'; }
  }
  quest() { const q = this.g.questNow(), box = $('quest'), sig = q ? q.i + ':' + q.have : 'end'; if (sig === this.qs) return; this.qs = sig; box.replaceChildren(); if (!q) { box.append(el('h2', '', 'Đã xong mọi nhiệm vụ'), el('small', '', 'Nông trại giờ là của bạn, cứ xây theo ý mình.')); return; } const f = el('i'); f.style.width = q.have / q.n * 100 + '%'; box.append(el('small', '', `Nhiệm vụ ${q.i + 1}`), el('h2', '', q.t), el('span', 'lv', el('i', 'bar', f), `${q.have} / ${q.n}`), el('div', 'row', el('span', 'coin', icon('i-coin'), '+' + fmt(q.coin)), q.go && btn('Làm ngay', () => q.go === 'farm' ? this.select({ farm: 1 }) : this.openTab(q.go), 'main'))); }

  // ---------- bảng bên phải ----------
  pick(o) { const G = this.g; if (!o) return this.select(null); if (o.animal && G.ready(o.animal)) { G.collect(o.animal); return; } if (o.item?.crop && o.item.g >= 1) return G.reap(o.item); play('click'); this.select(o); }
  select(o) { this.sel = o; $('panel').scrollTop = 0; if (o && this.tab) this.openTab(null); this.sel = o; this.panel(); }
  head(title, sub, pic) { const h = el('div', 'head'); if (pic) { const i = el('img'); i.src = this.pics[pic]; i.alt = ''; h.append(i); } const x = btn(icon('i-x'), () => this.select(null), 'close'); x.title = 'Đóng'; h.append(el('div', '', el('h2', '', title), sub && el('p', '', sub)), x); return h; }
  meter(name, v, note) { const f = el('i'); f.style.width = 0; if (v != null) { f.style.width = Math.round(v) + '%'; f.style.background = v < 30 ? 'var(--bad)' : v < 60 ? '#e79a1c' : 'var(--good)'; } return el('div', 'meter', el('span', '', name), el('i', 'bar', f), el('span', '', note ?? (v == null ? 'chưa có' : Math.round(v) + '%'))); }
  panel() {
    const p = $('panel'), s = this.sel, G = this.g; p.hidden = !s; $('map').hidden = !!s && innerWidth <= 900; if (!s) return p.replaceChildren(); const out = [], acts = (...b) => out.push(el('div', 'acts', ...b));
    if (s.pen) {
      const e = s.pen, st = G.penStatus(e), r = G.room(e), need = st.food == null ? 'máng ăn' : st.water == null ? 'máng nước' : ''; out.push(this.head(e.name, `Đã dùng ${r.used} trong ${r.all} chỗ`)); if (need) out.push(el('p', '', `Chuồng chưa có ${need}, đặt thêm ở mục Công trình.`)); if (!e.view.length) out.push(el('p', '', 'Khách chưa tới được đây. Lát đường từ cổng tới cạnh chuồng nhé.'));
      out.push(this.meter('Thức ăn', st.food), this.meter('Nước uống', st.water), this.meter('Sạch sẽ', st.clean)); if (st.mood != null) out.push(this.meter('Vui vẻ', st.mood)); const rdy = st.animals.filter(a => G.ready(a));
      if (st.animals.length) out.push(el('h3', '', `Thú trong chuồng (${st.animals.length})`), el('div', 'chips', ...st.animals.map(a => btn(`${a.name}${a.grow < 1 ? ' (con)' : ''}`, () => this.select({ animal: a }), G.ready(a) ? 'new' : ''))));
      acts(btn('Châm máng và dọn chuồng', () => { G.carePen(e); this.panel(); }, 'main'), rdy.length > 0 && btn(`Thu hoạch (${rdy.length})`, () => { rdy.forEach(a => G.collect(a)); this.panel(); }), btn('Thả thêm thú', () => this.openTab('animal')), twice('Phá chuồng', 'Bấm lần nữa để phá', () => { if (G.removePen(e)) this.select(null); }));
    } else if (s.animal) {
      const a = s.animal, S = SPECIES[a.k]; out.push(this.head(a.name, `${S.name}, ${a.sex === 'm' ? 'đực' : 'cái'}${a.grow < 1 ? ', còn nhỏ' : ''}`, a.k), el('p', '', S.info), this.meter('No bụng', a.food), this.meter('Đã khát', a.water, a.water < 45 ? 'khát' : 'đủ'), this.meter('Vui vẻ', a.mood)); if (a.grow < 1) out.push(this.meter('Trưởng thành', a.grow * 100)); else if (S.prod) out.push(this.meter(S.prod[0], Math.min(100, a.prod / S.every * 100)));
      const cool = (a.petT || 0) > performance.now(); acts(G.ready(a) && btn(`Thu ${S.prod[0].toLowerCase()}`, () => { G.collect(a); this.panel(); }, 'main'), btn(cool ? 'Đang vui' : 'Vuốt ve', () => { if ((a.petT || 0) > performance.now()) return; a.petT = performance.now() + 25000; a.mood = Math.min(100, a.mood + 8); G.gainXp(1); play('leaf'); this.float(S.say, a.x, a.z, 'say'); this.panel(); }), btn('Đổi tên', () => this.rename(a)), btn('Chuyển chuồng', () => { this.select(null); this.input.set({ k: 'move', once: 1 }); this.input.held = { animal: a }; }), twice(`Bán ${fmt(G.animalValue(a))} xu`, 'Bấm lần nữa để bán', () => G.sellAnimal(a)));
    } else if (s.item) {
      const i = s.item, d = ITEMS[i.t]; out.push(this.head(d.name, d.info || 'Làm nông trại đẹp hơn, khách vui hơn.', i.t));
      if (i.t === 'bed') { if (i.crop) out.push(this.meter(CROPS[i.crop].name, i.g * 100)); else out.push(el('h3', '', 'Gieo hạt'), el('div', 'acts', ...Object.entries(CROPS).map(([c, C]) => { const b = btn([`${C.name}: ${C.seed} xu`, el('br'), el('small', '', `${C.hours} giờ, bán ${C.sell} xu`)], () => { G.sow(i, c); this.panel(); }); b.disabled = G.locked(C); if (b.disabled) b.title = `Mở khóa ở cấp ${C.level}`; b.style.minHeight = '52px'; return b; }))); }
      if (i.fill != null) out.push(this.meter(i.t === 'trough' ? 'Nước' : 'Cỏ và cám', i.fill)); acts(i.crop && i.g >= 1 && btn('Thu hoạch', () => { G.reap(i); this.panel(); }, 'main'), i.fill != null && btn('Châm đầy', () => { G.refill(i); this.panel(); }, 'main'), btn('Dời chỗ', () => { this.select(null); this.input.set({ k: 'move', once: 1 }); this.input.held = { item: i }; this.input.r = i.r; }), twice(`Bán ${fmt(d.price / 2)} xu`, 'Bấm lần nữa để bán', () => { G.removeItem(i); this.select(null); }));
    } else if (s.guest) { const g = s.guest; if (g.gone) return this.select(null); out.push(this.head(g.look.kid ? 'Khách nhí' : 'Khách tham quan', g.state === 'bye' ? 'Đang đi về' : `Đã xem ${g.seen.filter(x => typeof x === 'number').length} chuồng`), this.meter('Hài lòng', Math.max(0, Math.min(100, g.sat))), this.meter('Khát', null, g.thirst > 70 ? 'có' : 'không'), this.meter('Đói', null, g.hunger > 70 ? 'có' : 'không')); }
    else if (s.farm) this.farm(out, acts);
    // không vẽ lại khi người chơi đang bấm giữa chừng một nút cần xác nhận
    p.replaceChildren(...out.filter(Boolean));
  }
  farm(out, acts) {
    const G = this.g, s = G.s, fair = Math.round(G.fair), n = LAND[s.land + 1], t = s.today; out.push(this.head(s.name, `${String(G.stars).replace('.', ',')} sao, ${s.animals.length} con thú`)); const price = d => { s.ticket = Math.max(5, Math.min(300, s.ticket + d)); this.panel(); };
    out.push(el('h3', '', 'Giá vé vào cổng'), el('div', 'row', btn('Bớt 5', () => price(-5)), coin(s.ticket), btn('Thêm 5', () => price(5))), el('p', '', s.ticket > fair * 1.25 ? `Hơi mắc, khách thấy đáng khoảng ${fair} xu.` : s.ticket < fair * .75 ? `Đang rẻ, có thể lên tới khoảng ${fair} xu.` : 'Giá vừa phải với nông trại lúc này.'));
    out.push(el('h3', '', `Người làm (${s.workers})`), el('p', '', `Tự châm máng, dọn chuồng, thu sản phẩm. Lương ${WAGE} xu mỗi người một ngày.`)); acts(btn('Thuê thêm', () => { G.hire(1); this.panel(); }, 'main'), s.workers > 0 && btn('Cho nghỉ một người', () => { G.hire(-1); this.panel(); }));
    if (n) { out.push(el('h3', '', 'Mở rộng đất')); acts(btn(G.level < n.level ? `Cần cấp ${n.level}` : `Mua đất ${fmt(n.price)} xu`, () => { G.buyLand(); this.panel(); }, G.level < n.level ? '' : 'main')); }
    const row = (a, b) => el('tr', '', el('td', '', a), el('td', '', b)); out.push(el('h3', '', 'Sổ thu chi hôm nay'), el('table', 'ledger', el('tbody', '', row(`Vé vào cổng (${t.guests} khách)`, fmt(t.ticket)), row('Quầy hàng', fmt(t.shop)), row('Nông sản', fmt(t.produce)), row('Đã chi', fmt(-t.spend)), row('Còn lại', fmt(t.ticket + t.shop + t.produce - t.spend))))); acts(btn('Đổi tên nông trại', () => this.rename(null)));
  }

  // ---------- hộp thoại ----------
  modal(cls, title, ...kids) { const x = btn(icon('i-x'), () => this.closeModal(), 'close'); x.title = 'Đóng'; $('modal').replaceChildren(el('div', 'card ' + cls, el('div', 'row', el('h2', '', title), x), ...kids)); $('modal').hidden = false; $('modal').querySelector('div').setAttribute('role', 'dialog'); this.back = document.activeElement; x.focus({ preventScroll: true }); }
  closeModal() { $('modal').hidden = true; $('modal').replaceChildren(); this.back?.focus?.({ preventScroll: true }); }
  rename(a) { const i = el('input'); i.type = 'text'; i.maxLength = a ? 14 : 22; i.value = a ? a.name : this.g.s.name; i.setAttribute('aria-label', 'Tên mới'); const f = el('form', 'set', i, btn('Lưu tên', () => ok(), 'main')); const ok = () => { const v = i.value.trim(); if (v) { if (a) a.name = v; else { this.g.s.name = v; this.world.sign(); } } this.closeModal(); this.top(); this.panel(); }; f.onsubmit = e => { e.preventDefault(); ok(); }; this.modal('small', a ? 'Đặt tên cho thú' : 'Đặt tên nông trại', f); i.focus(); i.select(); }
  book() {
    play('click'); const G = this.g, list = el('div', 'book'); for (const k in SPECIES) { const S = SPECIES[k], n = G.s.animals.filter(a => a.k === k).length, im = el('img'); im.src = this.pics[k]; im.alt = ''; list.append(el('article', G.s.seen[k] ? '' : 'no', im, el('div', '', el('h3', '', S.name), el('p', '', G.s.seen[k] ? S.info : `Chưa nuôi. Mở ở cấp ${S.level}, giá ${fmt(S.price)} xu.`), el('p', '', S.prod ? `${S.prod[0]}: ${S.prod[1]} xu mỗi ${S.every} giờ` : 'Không có sản phẩm'), el('p', '', `Cần ${S.space} chỗ mỗi con${n ? `, đang có ${n}` : ''}`)))); }
    this.modal('', `Sổ tay động vật (${Object.keys(G.s.seen).length}/${Object.keys(SPECIES).length})`, list);
  }
  settings() {
    play('click'); const ctl = (...k) => el('div', 'ctl', ...k), row = (name, note, ...c) => el('div', 'line', el('div', '', el('b', '', name), note && el('small', '', note)), ctl(...c)), group = (title, ...k) => el('section', '', el('h3', '', title), el('div', 'box', ...k));
    const seg = el('div', 'seg'); ['Thấp', 'Vừa', 'Cao'].forEach((t, i) => { const b = btn(t, () => { this.opt.q = i; this.opt.auto = false; this.setQ(i); this.saveOpt(); [...seg.children].forEach((c, j) => c.setAttribute('aria-pressed', i === j)); }); b.setAttribute('aria-pressed', this.view.q === i); seg.append(b); });
    const snd = btn('', () => { this.opt.sound = !this.opt.sound; this.applySound(); this.saveOpt(); snd.setAttribute('aria-checked', this.opt.sound); }, 'switch'); snd.setAttribute('role', 'switch'); snd.setAttribute('aria-label', 'Âm thanh'); snd.setAttribute('aria-checked', this.opt.sound);
    const k = (...a) => a.flatMap(t => t === '/' ? ' hoặc ' : [el('kbd', '', t), ' ']), keys = el('table', 'keys', el('thead', '', el('tr', '', ...['Việc', 'Máy tính', 'Cảm ứng'].map(t => el('th', '', t)))), el('tbody', '', ...[
      ['Di chuyển', ['Kéo chuột trái', '/', ...'WASD'], 'Kéo một ngón'], ['Xoay góc nhìn', ['Kéo chuột phải', '/', 'Q', 'E'], 'Xoay hai ngón'], ['Phóng to, thu nhỏ', ['Cuộn chuột'], 'Chụm hai ngón'], ['Mở mục xây dựng', ['1', 'đến', '7'], 'Bấm thanh dưới'], ['Xoay công trình', ['R'], 'Nút Xoay'], ['Hoàn tác', ['Ctrl', '+', 'Z'], 'Nút Hoàn tác'], ['Tạm dừng', ['Phím cách'], 'Nút tạm dừng'], ['Ẩn giao diện', ['H'], 'Nút máy ảnh'],
    ].map(([a, b, c]) => el('tr', '', el('td', '', a), el('td', '', ...b.flatMap(t => /^(Kéo|Cuộn|đến|\+)/.test(t) ? [t, ' '] : k(t))), el('td', '', c)))));
    const ta = el('textarea'), note = el('p', 'note'), tell = (t, bad) => { note.textContent = t; note.classList.toggle('bad', !!bad); }; note.setAttribute('role', 'status'); ta.setAttribute('aria-label', 'Mã lưu'); ta.placeholder = 'Dán mã lưu vào đây'; const enc = () => btoa(String.fromCharCode(...new TextEncoder().encode(this.g.save())));
    const load = () => { try { const s = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(ta.value.trim()), c => c.charCodeAt(0)))); if (!s || s.v !== 1 || !Array.isArray(s.pens) || !Array.isArray(s.animals) || !Array.isArray(s.items) || !Array.isArray(s.paths) || !Number.isFinite(s.money)) throw 0; this.restart(s); } catch { tell('Mã này không đọc được. Kiểm tra xem đã dán đủ chưa nhé.', true); } };
    const go = btn('Nạp mã', load, 'main'), paste = el('div', 'paste', ta, go), show = own => { paste.hidden = false; go.hidden = own; tell(''); }; paste.hidden = true;
    const copy = async () => { const c = enc(); try { await navigator.clipboard.writeText(c); tell('Đã chép mã lưu. Sang máy kia mở Cài đặt, bấm Nhập mã rồi dán vào.'); } catch { show(true); ta.value = c; ta.focus(); ta.select(); tell('Nhấn Ctrl + C để chép mã này.'); } };
    this.modal('sheet', 'Cài đặt', el('div', 'groups',
      group('Hình ảnh và âm thanh', row('Đồ họa', 'Chọn Thấp nếu máy chạy chậm', seg), row('Âm thanh', '', snd)),
      group('Lưu game', row('Chuyển sang máy khác', 'Game tự lưu trên trình duyệt này', btn('Chép mã lưu', copy), btn('Nhập mã', () => { ta.value = ''; show(false); ta.focus(); })), paste, note, row('Chơi lại từ đầu', 'Xóa nông trại hiện tại', twice('Chơi lại', 'Mất hết, bấm lần nữa', () => this.restart(null)))),
      group('Điều khiển', keys)), el('p', 'about', `Phiên bản ${VERSION}, cập nhật ${UPDATED}`));
  }
  day(t, born) { const row = (a, b) => el('tr', '', el('td', '', a), el('td', '', b)), sum = t.ticket + t.shop + t.produce - t.spend - t.wage; this.toast(`Hết ngày ${t.day}: ${t.guests} khách, ${sum >= 0 ? 'lời' : 'lỗ'} ${fmt(Math.abs(sum))} xu`, sum >= 0 ? 'good' : ''); born.forEach(a => this.toast(`${SPECIES[a.k].name} con vừa ra đời, tên là ${a.name}`, 'good')); this.save(); }
  toast(t, k = '') { const box = $('toasts'); if ([...box.children].some(c => c.textContent === t)) return; const d = el('div', k, t); box.append(d); while (box.children.length > 3) box.firstChild.remove(); setTimeout(() => d.remove(), 3200 + t.length * 28); }
  float(t, x, z, cls = 'gain') { if (this.floats.length > 14) return; const d = el('div', cls, t); $('tags').append(d); this.floats.push({ d, x, z, t: 0 }); }

  // ---------- nhãn nổi trên cảnh, bản đồ nhỏ ----------
  tags(dt) {
    const v = this.view, G = this.g, place = (d, p, up = 0) => { d.hidden = !p; if (p) d.style.transform = `translate(${p[0].toFixed(1)}px,${(p[1] - up).toFixed(1)}px) translate(-50%,-100%)`; };
    for (const f of this.floats) { f.t += dt; place(f.d, v.screen(f.x, 1.5 + f.t * .9, f.z)); f.d.style.opacity = Math.min(1, (1.7 - f.t) * 2); if (f.t > 1.7) f.d.remove(); } this.floats = this.floats.filter(f => f.t <= 1.7);
    const want = []; if (v.dist < 75) { for (const h of this.herd.list.values()) { const a = h.a, y = h.h * (.5 + .5 * a.grow) + .25; if (G.ready(a)) want.push(['r' + a.id, GOODS[h.S.prod[0]] || 'g-ticket', a.x, y, a.z]); else if (a.food < 18 || a.water < 14) want.push(['n' + a.id, 'g-need', a.x, y, a.z]); } for (const i of G.s.items) if (i.crop && i.g >= 1) { const [x, z] = G.center(i); want.push(['c' + i.id, 'g-veg', x, .9, z]); } for (const g of G.guests) if (g.sayT > 0) want.push(['s' + g.id, null, g.x, 1.95, g.z, g.say]); }
    this.pool ||= new Map(); const live = new Set(); for (const [id, ic, x, y, z, text] of want) { live.add(id); let d = this.pool.get(id); if (!d) { d = ic ? el('div', 'ic', icon(ic)) : el('div', 'say'); $('tags').append(d); this.pool.set(id, d); } if (text && d.textContent !== text) d.textContent = text; place(d, v.screen(x, y, z)); } for (const [id, d] of this.pool) if (!live.has(id)) { d.remove(); this.pool.delete(id); }
  }
  slow() { this.top(); this.map(); if (this.sel && !$('panel').querySelector('[data-sure]') && !$('panel').matches(':active') && !$('panel').contains(document.activeElement)) this.panel(); else if (this.sel?.guest) this.panel(); }
  map() {
    const c = $('map'), g = c.getContext('2d'), G = this.g, k = 4; g.fillStyle = '#7f9f55'; g.fillRect(0, 0, 176, 176); const [a, b, x1, y1] = LAND[G.s.land].r; g.fillStyle = '#a3c06f'; g.fillRect(a * k, b * k, (x1 - a + 1) * k, (y1 - b + 1) * k); { const m = v => (v / T + N / 2) * k; g.fillStyle = '#77787a'; g.fillRect(m(LOT.x0), m(LOT.z0), m(LOT.x1) - m(LOT.x0), m(LOT.z1) - m(LOT.z0)); for (const e of [LOT.enter, LOT.exit]) g.fillRect(m(e - LOT.dw), m(LOT.z1), LOT.dw * k, 40); }
    for (const p of G.s.pens) { g.fillStyle = p.floor === 'grass' ? '#8fb35a' : '#d3b07c'; g.fillRect(p.x0 * k, p.y0 * k, (p.x1 - p.x0 + 1) * k, (p.y1 - p.y0 + 1) * k); g.strokeStyle = '#7a5231'; g.lineWidth = 1; g.strokeRect(p.x0 * k + .5, p.y0 * k + .5, (p.x1 - p.x0 + 1) * k - 1, (p.y1 - p.y0 + 1) * k - 1); }
    g.fillStyle = '#efe3cb'; for (let i = 0; i < N * N; i++) if (G.path[i]) g.fillRect(i % N * k, (i / N | 0) * k, k, k); for (const i of G.s.items) { const [w, d] = G.dims(i); g.fillStyle = ITEMS[i.t].cat === 'd' ? '#4f7d34' : '#b8492f'; g.fillRect(i.x * k + .5, i.y * k + .5, w * k - 1, d * k - 1); }
    const dot = (x, z, r) => { g.beginPath(); g.arc((x / T + N / 2) * k, (z / T + N / 2) * k, r, 0, 7); g.fill(); }; g.fillStyle = '#fff'; for (const q of G.s.animals) dot(q.x, q.z, 1.6); g.fillStyle = '#e4574c'; for (const q of G.guests) dot(q.x, q.z, 1.5);
    g.strokeStyle = '#fff'; g.lineWidth = 1.6; g.beginPath(); [[0, 0], [innerWidth, 0], [innerWidth, innerHeight], [0, innerHeight]].forEach(([x, y], i) => { const p = this.view.ground(x, y) || [0, 0]; g[i ? 'lineTo' : 'moveTo']((p[0] / T + N / 2) * k, (p[1] / T + N / 2) * k); }); g.closePath(); g.stroke();
  }
}
