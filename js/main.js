/* bising: all behaviour. gsap + ScrollTrigger + SplitText + Lenis, everything else is here. */
(() => {
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const B = window.BISING, T = B.t, DESK = '(min-width:768px) and (min-height:500px) and (orientation:landscape)';
const desk = matchMedia(DESK), clamp = (v, a, b) => Math.min(Math.max(v, a), b), wait = ms => new Promise(r => setTimeout(r, ms));
gsap.registerPlugin(ScrollTrigger, SplitText);
ScrollTrigger.config({ ignoreMobileResize: true });
history.scrollRestoration = 'manual';

/* ---------- picture sequences ---------- */
class Seq {
  constructor(name, n) { this.name = name; this.n = n; this.img = []; this.ok = []; this.count = 0; }
  load(par = 12, tick) {
    if (this.p) return this.p;
    let i = 0;
    const one = () => i >= this.n ? null : new Promise(res => {
      const k = i++, im = new Image(); im.decoding = 'async';
      const end = good => { this.ok[k] = good; this.count++; tick && tick(); this.on && this.on(k); res(); };
      im.onload = () => end(true); let tries = 0; im.onerror = () => { if (tries++ < 2) setTimeout(() => { im.src = im.src.split('?')[0] + '?r=' + tries; }, 400 * tries); else end(false); };
      im.src = `assets/frames/${this.name}/${String(k).padStart(3, '0')}.webp`; this.img[k] = im;
    }).then(one);
    return this.p = Promise.all(Array.from({ length: par }, one));
  }
  near(i) { for (let d = 0; d < this.n; d++) { if (this.ok[i - d]) return i - d; if (this.ok[i + d]) return i + d; } return -1; }
}
class Reel {           // one canvas showing one sequence
  constructor(cv) { this.cv = cv; this.c = cv.getContext('2d'); this.p = 0; this.last = ''; }
  use(seq) { this.seq = seq; seq.on = null; const again = () => this.draw(); seq.subs = seq.subs || new Set(); seq.subs.add(this); seq.on = () => seq.subs.forEach(r => r.seq === seq && r.stale && r.draw()); this.draw(true); return this; }
  set(p) { this.p = p; this.draw(); }
  draw(force) {
    if (!this.seq) return;
    const i = clamp(Math.round(this.p * (this.seq.n - 1)), 0, this.seq.n - 1), k = this.seq.near(i); this.stale = k !== i;
    if (k < 0) { if (force) this.c.clearRect(0, 0, this.cv.width, this.cv.height); return; }
    const key = this.seq.name + k; if (key === this.last && !force) return; this.last = key;
    this.c.clearRect(0, 0, this.cv.width, this.cv.height); this.c.drawImage(this.seq.img[k], 0, 0, this.cv.width, this.cv.height);
  }
}
const seqs = { explode: new Seq('explode', 171), cup: new Seq('cup', 86), teh: new Seq('turn-teh', 259), bandung: new Seq('turn-bandung', 259), kicap: new Seq('turn-kicap', 259) };

/* ---------- letters ---------- */
const GLYPH = 'abcdefghijklmnopqrstuvwxyz0123456789#%&+/', rnd = () => GLYPH[Math.random() * GLYPH.length | 0];
function letters(el) {
  if (el._l) return el._l;
  const s = el.textContent; el.setAttribute('aria-label', s); if (el.tagName !== 'A' && el.tagName !== 'BUTTON') el.setAttribute('role', 'text');
  el.textContent = ''; return el._l = [...s].map(c => { const i = document.createElement('i'); i.textContent = c; i.dataset.c = c; i.setAttribute('aria-hidden', 'true'); el.append(i); return i; });
}
function relabel(el, s) { el.textContent = s; el._l = null; if (el.dataset.hov !== undefined) { letters(el); } }
function scramble(el, delay = .25) {      // letters come in one by one, still changing, then settle
  const l = letters(el); el._run && el._run.kill(); gsap.set(el, { autoAlpha: 1 }); l.forEach(i => { i.style.opacity = 0; });
  const st = { t: 0 }, dur = 1.25; let last = -1;
  return el._run = gsap.to(st, { t: dur, duration: dur, delay, ease: 'none', onUpdate() {
    const f = st.t / .045 | 0; if (f === last && st.t < dur) return; last = f;
    l.forEach((i, k) => { const on = st.t - k * .03; if (on < 0) return; i.style.opacity = 1; const fix = on > .3 || st.t > dur - .02; i.textContent = fix || i.dataset.c === ' ' ? i.dataset.c : rnd(); });
  }, onComplete() { l.forEach(i => { i.textContent = i.dataset.c; i.style.opacity = ''; }); } });
}
function hoverLetters(el) {               // the letter under the mouse clears, its neighbours shuffle
  const l = letters(el), hit = el.closest('button,a') || el;
  l.forEach((i, k) => {
    i.addEventListener('pointerenter', ev => {
      if (ev.pointerType !== 'mouse' || !desk.matches || (el._run && el._run.isActive())) return;
      gsap.to(i, { opacity: 0, duration: .2, overwrite: true });
      [l[k - 1], l[k + 1]].forEach(n => { if (n && n.dataset.c !== ' ') { n.textContent = rnd(); gsap.to(n, { opacity: .5, duration: .2, overwrite: true }); } });
    });
    i.addEventListener('pointerleave', () => [l[k - 1], i, l[k + 1]].forEach(n => { if (n) { gsap.to(n, { opacity: 1, duration: .4, overwrite: true, onComplete() { n.style.opacity = ''; } }); setTimeout(() => n.textContent = n.dataset.c, 160); } }));
  });
  hit.addEventListener('pointerleave', () => l.forEach(n => { n.textContent = n.dataset.c; }));
}
$$('[data-hov]').forEach(hoverLetters);
const seen = (el, th, fn) => { const o = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { o.disconnect(); fn(); } }), { threshold: th }); o.observe(el); return o; };
function titleIn(h) {                     // lines rise out of a mask
  const sp = SplitText.create(h, { type: 'lines', mask: 'lines', linesClass: 'line' });
  return gsap.from(sp.lines, { yPercent: 100, autoAlpha: 0, duration: 1, stagger: .1, delay: .25, ease: 'power2.out', paused: true, onComplete: () => sp.revert() });
}

/* ---------- smooth scrolling ---------- */
const lenis = new Lenis({ lerp: .08, wheelMultiplier: 1.2, touchMultiplier: 1.2, syncTouch: true, prevent: n => n.closest && !!n.closest('[data-lenis-prevent]') });
lenis.on('scroll', ScrollTrigger.update); gsap.ticker.add(t => lenis.raf(t * 1000)); gsap.ticker.lagSmoothing(0); lenis.stop();
const expo = t => t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
function goTo(id) {
  const el = id === '#top' ? 0 : $(id); if (el === null) return;
  let y = el === 0 ? 0 : el.getBoundingClientRect().top + scrollY;
  if (id === '#story') y += innerHeight * .5; if (id === '#get') y -= parseFloat(getComputedStyle($('.shop__h')).marginTop); // the real overlap: 100vh is taller than the screen on iPhones
  lenis.scrollTo(y, { duration: 1.5, easing: expo, force: true });
}
let locks = 0; const lock = on => { locks = Math.max(0, locks + (on ? 1 : -1)); locks ? lenis.stop() : lenis.start(); };

/* ---------- pictures drift as they pass ---------- */
const drift = $$('[data-par]').map(n => ({ n, m: $('img,video', n) }));
function par() { for (const { n, m } of drift) { const r = n.getBoundingClientRect(); if (!r.height || r.bottom < -200 || r.top > innerHeight + 200) continue; const p = clamp(1 - (r.top + r.height) / (innerHeight + r.height), 0, 1) - .5; m.style.transform = `translate3d(0,${(p * 20).toFixed(3)}%,0) scale(1.15)`; } }
$$('.pan__c').forEach(c => c.addEventListener('scroll', par, { passive: true }));

/* ---------- header, progress line, main button ---------- */
const head = $('.head'), list = $('.head__list'), links = $$('.head__list .lnk'), mBtn = $('.head__menu button'), mLab = $('.head__menu .scr'), cta = $('.cta .btn'), hint = $('.cta p');
let menuTl, menuOn = false, ctaState = 'light', hintOn = true;
function buildMenu() {
  menuTl && menuTl.revert(); menuTl = null; menuOn = false; head.classList.remove('open'); mBtn.setAttribute('aria-expanded', 'false'); $('.head__menu .sign').classList.remove('on');
  if (desk.matches) return;
  menuTl = gsap.timeline({ paused: true, onReverseComplete: () => head.classList.remove('open') })
    .to('.veil', { autoAlpha: 1, duration: .5, ease: 'power2.out' }, 0)
    .fromTo(list, { autoAlpha: 0, clipPath: 'inset(0% 0% 100% 0%)' }, { autoAlpha: 1, clipPath: 'inset(0% 0% 0% 0%)', duration: .75, ease: 'power2.out' }, 0)
    .fromTo(links, { yPercent: 100, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, stagger: .1, duration: .75, ease: 'power2.out' }, '-=.35');
}
function menu(on) {
  if (on === menuOn || !menuTl) return; menuOn = on; lock(on); mBtn.setAttribute('aria-expanded', on); $('.head__menu .sign').classList.toggle('on', on);
  relabel(mLab, on ? T.close : T.menu); scramble(mLab, 0);
  if (on) { head.classList.add('open'); menuTl.timeScale(1).play(); } else menuTl.timeScale(1.5).reverse();
}
mBtn.onclick = () => menu(!menuOn); $('.veil').onclick = () => menu(false);
$$('a[href^="#"]').forEach(a => { if (a.dataset.jump === undefined) a.addEventListener('click', e => { e.preventDefault(); menu(false); goTo(a.getAttribute('href')); }); });
const marks = links.map(l => $(l.getAttribute('href')));
function chrome() {
  const y = scrollY, H = innerHeight, max = document.documentElement.scrollHeight - H; $('.bar i').style.width = clamp(y / max, 0, 1) * 100 + '%';
  const show = y <= H / 5; if (show !== hintOn) { hintOn = show; gsap.to(hint, { autoAlpha: show ? 1 : 0, duration: .5, ease: 'power2.out' }); }
  marks.forEach((m, i) => { const r = m.getBoundingClientRect(); links[i].classList.toggle('now', r.top <= H / 2 && r.bottom > H / 2 && (i !== 2 || $('.gal').getBoundingClientRect().bottom < H / 2)); });
  // which kind of page is behind the button right now?
  const p = H - cta.offsetHeight / 2 - (desk.matches ? 24 : 12), under = s => { const r = $(s).getBoundingClientRect(); return r.height && r.top <= p && r.bottom > p; };
  let s = 'light'; if ($('.foot__h').getBoundingClientRect().top + $('.foot__w').offsetHeight <= p) s = 'off'; else if (under('.faq') || under('.say__w') || under('.gal')) s = 'dark'; else if (under('.shop')) s = 'off';
  if (s !== ctaState) { const was = ctaState; ctaState = s; if (s !== 'off') cta.classList.toggle('dark', s === 'dark'); if ((s === 'off') !== (was === 'off')) gsap.to(cta, { autoAlpha: s === 'off' ? 0 : 1, duration: .25, ease: 'power2.out' }); }
}

/* ---------- cursor labels (computers only) ---------- */
const cur = $('.cur'), curTo = { x: gsap.quickTo(cur, 'x', { duration: .25, ease: 'power2.out' }), y: gsap.quickTo(cur, 'y', { duration: .25, ease: 'power2.out' }) };
addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { curTo.x(e.clientX); curTo.y(e.clientY); } }, { passive: true });
function curOn(el, kind, ok = () => true) {
  const set = v => { $('.cur__p').classList.toggle('on', kind === 'p'); $('.cur__d').classList.toggle('on', kind === 'd'); cur.classList.toggle('top', !!el.closest('.pan')); cur.classList.toggle('on', v); };
  el.addEventListener('pointermove', e => e.pointerType === 'mouse' && set(ok())); el.addEventListener('pointerleave', () => cur.classList.remove('on'));
}

/* ---------- hero ---------- */
const hv = $('.hero video'), film = $('.film'), fv = $('.film video'); let heroTl, ready = false;
hv.addEventListener('playing', () => gsap.to(hv, { opacity: 1, duration: .75, ease: 'power2.out' }), { once: true });
curOn($('.hero__in'), 'p');
function openFilm() { lock(true); cur.classList.remove('on'); hv.pause(); gsap.to(film, { autoAlpha: 1, duration: .5, ease: 'power2.out' }); fv.currentTime = 0; fv.play().catch(() => {}); $('[data-film-close]').focus({ preventScroll: true }); }
function closeFilm() { if (film.style.visibility !== 'inherit' && getComputedStyle(film).visibility === 'hidden') return; lock(false); fv.pause(); hv.play().catch(() => {}); gsap.to(film, { autoAlpha: 0, duration: .5, ease: 'power2.out' }); }
$('.hero__in').onclick = openFilm; $('[data-film-close]').onclick = closeFilm; film.onclick = e => e.target === film && closeFilm();
function heroIn() {
  const t = $$('.hero__t>*');
  heroTl = gsap.timeline().fromTo(t, { y: 80, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 1.25, stagger: .15, ease: 'power2.out', delay: .5 }).to([...t].reverse(), { y: 60, autoAlpha: 0, duration: .75, stagger: .1, ease: 'power2.in' }, '+=3.5');
}

/* ---------- pins and their card ---------- */
const pins = $$('.pin'), spec = $$('.spec__item'), card = $('.spec__card'); let pinOn = false, open = null, busy = false;
function showPins(v) { if (v === pinOn) return; pinOn = v; pins.forEach(p => { p.classList.toggle('on', v); if (v && desk.matches) scramble($('.lab', p)); }); if (!v) openPin(null); }
function openPin(i) {
  if (i === open || busy) return; const old = open; open = i;
  pins.forEach((p, k) => { p.classList.toggle('off', i !== null && k !== i); p.classList.toggle('is-open', k === i); $('.sign', p).classList.toggle('on', k === i); });
  $('.spec__veil').style.visibility = i === null ? 'hidden' : 'visible';
  spec.forEach((s, k) => s.setAttribute('aria-hidden', k !== i));
  if (i !== null && old === null) gsap.to(card, { autoAlpha: 1, duration: .5, ease: 'power2.out', overwrite: true });
  if (i === null) { gsap.to(card, { autoAlpha: 0, duration: .4, ease: 'power2.out', overwrite: true }); }
  const inn = () => { if (i !== null) { spec[i].scrollTop = 0; gsap.fromTo(spec[i], { y: 10, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: .5, ease: 'power2.out', overwrite: true, onComplete() { busy = false; } }); } else busy = false; };
  if (old !== null) { busy = i !== null; gsap.to(spec[old], { autoAlpha: 0, duration: .25, ease: 'power2.out', overwrite: true, onComplete: inn }); } else inn();
}
pins.forEach((p, i) => $('button', p).onclick = () => openPin(open === i ? null : i));
$('.spec__veil').onclick = $('[data-unpin]').onclick = () => openPin(null);
$$('[data-step]').forEach(b => b.onclick = () => openPin((open + +b.dataset.step + spec.length) % spec.length));

/* ---------- everything tied to scrolling ---------- */
const boom = new Reel($('.boom canvas')).use(seqs.explode), cup = new Reel($('.lay canvas')).use(seqs.cup);
function footH() { const h = $('.foot__w').offsetHeight; document.documentElement.style.setProperty('--fh', h + 'px'); }
let ctx;
function scenes() {
  ctx && ctx.revert(); footH(); buildMenu();
  ctx = gsap.context(() => {
    const D = desk.matches, box = $('.boom__box'), S = o => ({ scrub: true, ...o });
    // film stays while the next part slides over it
    gsap.timeline({ scrollTrigger: S({ trigger: '.hero', start: 'top top', end: '+=125%', pin: true, pinSpacing: false }) }).to('.hero__in', { yPercent: -20, ease: 'none' }, 0).to('.hero .shade', { opacity: 1, ease: 'none' }, 0);
    // turning and coming apart
    let p1 = 0; const seenOut = { v: false };
    ScrollTrigger.create(S({ trigger: '.boom__pin', start: 'top top', end: '+=2600', pin: true, anticipatePin: D ? 1 : 0, onUpdate(s) { p1 = s.progress; boom.set(clamp(p1 / .8, 0, 1)); showPins(p1 > .65 && !seenOut.v); } }));
    gsap.fromTo(box, { yPercent: 75, scale: 1.15, autoAlpha: .5, filter: 'blur(8rem)' }, { yPercent: 0, scale: 1, autoAlpha: 1, filter: 'blur(0rem)', ease: 'expo.out', scrollTrigger: S({ trigger: '.boom', start: '5% 80%', end: 'top top' }) });
    gsap.fromTo('.boom__box canvas', { yPercent: 0 }, { yPercent: -20, ease: 'power2.in', scrollTrigger: S({ trigger: '.boom', start: '85% bottom', end: 'bottom top', onUpdate(s) { seenOut.v = s.progress > .75; showPins(p1 > .65 && !seenOut.v); } }) });
    // four layers wiping over each other
    const lt = $$('.lay__t li'), lp = $$('.lay__p li'), len = D ? 6 : 4;
    ScrollTrigger.create({ trigger: '.lay__pin', start: 'top top', end: () => '+=' + innerHeight * (D ? 8 : 6), pin: true, pinSpacing: false });
    const tl = gsap.timeline({ defaults: { ease: 'power2.inOut', duration: 1 }, scrollTrigger: S({ trigger: '.lay__pin', start: 'top top', end: () => '+=' + innerHeight * len }) });
    const wipe = 'inset(0% 0% 0% 0%)';
    [1, 2, 3].forEach(i => { tl.fromTo(lt[i], { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: wipe }, i - 1); if (lp[i]) { tl.fromTo(lp[i - 1], { clipPath: i > 1 ? wipe : 'inset(0% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 100% 0%)', immediateRender: false }, i - 1).fromTo(lp[i], { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: wipe }, i - 1); } });
    const r = { f: 0 }; tl.to(r, { f: 129, duration: 1.1, ease: 'none', onUpdate: () => cup.set((Math.round(r.f) % 86) / 85) }, 1.9);
    // photo grows into place
    gsap.timeline({ scrollTrigger: S({ trigger: '.say', start: 'top-=300 bottom', end: 'top top' }) }).fromTo('.say__pic', { scale: .5, y: () => -innerHeight * .5 }, { scale: 1, y: 0, duration: 1, ease: 'power1.out' }, 0).fromTo('.say>.shade', { opacity: 0 }, { opacity: 1, duration: .75, ease: 'none' }, .25);
    gsap.fromTo('.shop>.shade', { autoAlpha: 1 }, { autoAlpha: 0, ease: 'power1.in', scrollTrigger: S({ trigger: '.shop', start: 'top bottom', end: 'top top' }) });
    gsap.fromTo('.foot>.shade', { autoAlpha: 1 }, { autoAlpha: 0, ease: 'power1.in', scrollTrigger: S({ trigger: '.foot', start: () => 'top+=' + $('.foot__w').offsetHeight + ' bottom', end: 'bottom bottom' }) });
  });
  ScrollTrigger.refresh(); chrome(); par();
}
function reveals() {
  // set the starting states now, play them when they come into view
  const h = $('.boom h2'), bp = $('.boom__t p'), a = titleIn(h), b = gsap.from(bp, { autoAlpha: 0, yPercent: 100, duration: .5, ease: 'power2.out', paused: true });
  seen($('.boom__t'), .5, () => { a.play(); gsap.delayedCall(.6, () => b.play()); });
  const s = $('.say h2'), sa = titleIn(s), sb = gsap.from('.say__l .btn', { autoAlpha: 0, y: 20, duration: 1, ease: 'power2.out', paused: true }), ws = $$('.word'), wi = $$('.word [data-in]'), wp = gsap.from($$('.word p'), { autoAlpha: 0, duration: 1, stagger: .05, ease: 'power2.out', paused: true });
  gsap.set(wi, { autoAlpha: 0 }); seen($('.say__w'), .25, () => { sa.play(); gsap.delayedCall(.4, () => sb.play()); wi.forEach(x => scramble(x)); gsap.delayedCall(.4, () => wp.play()); });
  const g = $$('.gal .pic'), ga = gsap.from($$('.gal .pic>div'), { yPercent: 100, duration: 1.25, stagger: .015, ease: 'power2.out', paused: true, clearProps: 'transform' }); seen($('.gal'), .2, () => ga.play());
  const fh = titleIn($('.faq h2')), fc = $$('.cat__t [data-in]'); gsap.set(fc, { autoAlpha: 0 }); const fo = new IntersectionObserver(es => { if (es[0].isIntersecting) { fo.disconnect(); fh.play(); fc.forEach((x, i) => scramble(x, .25 + i * .06)); } }, { rootMargin: '0px 0px -50% 0px' }); fo.observe($('.faq'));
}

/* ---------- product slider ---------- */
const slides = $$('.sl__s'), sl = $('.sl'), wrap = $('.shop__w'), dock = $('.dock'), spinEl = $('.spin'), spin = new Reel($('.spin canvas')); let at = 0, night = false, spinning = false, slBusy = false, col = 'teh';
const rel = i => { let j = i - at; const n = slides.length, h = Math.floor(n / 2); if (j > h) j -= n; if (j < -h) j += n; return j; };
function place(d = 1.2) {
  slides.forEach((s, i) => { const j = rel(i), on = j === 0; s.style.cursor = Math.abs(j) === 1 ? 'pointer' : '';
    gsap.set($$('.sl__i>*', s), { xPercent: -50, yPercent: -50, x: 0, y: 0 });
    gsap.to(s, { xPercent: -50 + j * 100, yPercent: -50, scale: on ? 1 : .7, autoAlpha: Math.abs(j) <= 1 ? 1 : 0, zIndex: on ? 10 : 1, duration: d, ease: 'power2.out', overwrite: 'auto' });
    gsap.to($('.sl__d', s), { autoAlpha: on ? 0 : .24, duration: d, overwrite: 'auto' }); gsap.to($('.sl__f', s), { autoAlpha: on ? 1 : 0, duration: d, overwrite: 'auto' }); });
  setCol(slides[at].dataset.c);
}
const slide = d => { if (!spinning && !slBusy) { at = (at + d + slides.length) % slides.length; place(); } };
$$('[data-go]').forEach(b => b.onclick = () => slide(+b.dataset.go));
let dr = null, moved = false;
sl.addEventListener('pointerdown', e => { dr = e.clientX; moved = false; }); addEventListener('pointerup', e => { if (dr === null) return; const x = e.clientX - dr; dr = null; if (Math.abs(x) > 50) { moved = true; slide(x < 0 ? 1 : -1); setTimeout(() => moved = false, 0); } }); addEventListener('pointercancel', () => dr = null);
slides.forEach((s, i) => s.addEventListener('click', () => { const j = rel(i); if (!moved && Math.abs(j) === 1) slide(j); }));
$('[data-night]').onclick = e => { night = !night; wrap.classList.toggle('night', night); sl.classList.toggle('night', night); $('em', e.currentTarget).textContent = night ? T.day : T.night; e.currentTarget.setAttribute('aria-pressed', night); };

/* one colour for the whole page */
function setCol(c) {
  $$('.shop .tone').forEach(t => t.dataset.c = c); if (c === col && setCol.done) return; setCol.done = true; const was = col; col = c;
  $('#colName').textContent = $('#colDrop').textContent = B.col[c]; $('#colImg').src = `assets/img/swatch-${c}.webp`; $('#doneImg').src = `assets/img/${c}.webp`;
  $$('.dots button').forEach(b => { b.classList.toggle('on', b.dataset.col === c); b.setAttribute('aria-pressed', b.dataset.col === c); });
  $('.eng__p').dataset.c = c; $('.eng__p .tone').dataset.c = c; $('.eng__p img').src = `assets/img/engrave-${c}.webp`; cartPic(c, was !== c);
}

/* dragging turns the headphones: 80% of the screen width is one full turn */
function turner(el, reel, ok = () => true) {
  let on = false, x = 0;
  el.addEventListener('pointerdown', e => { if (!ok()) return; on = true; x = e.clientX; el.setPointerCapture(e.pointerId); el.classList.add('grab'); el.style.cursor = 'grabbing'; });
  el.addEventListener('pointermove', e => { if (!on) return; const k = (e.clientX - x) / (innerWidth * .8); x = e.clientX; reel.set(((reel.p + k) % 1 + 1) % 1); });
  const up = () => { on = false; el.classList.remove('grab'); el.style.cursor = ''; }; el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
}
turner(spinEl, spin, () => spinning && !slBusy); curOn(spinEl, 'd', () => spinning);
const dA = $('.dock__a'), dB = $('.dock__b'), swap = async (out, inn, on) => { await gsap.to(out, { autoAlpha: 0, stagger: .15, duration: .75, ease: 'power2.out' }); dock.classList.toggle('spin-on', on); await gsap.fromTo(inn, { autoAlpha: 0 }, { autoAlpha: 1, stagger: .15, duration: 1.25, ease: 'power2.out' }); };
const aKids = () => [...$('.dock__g').children, dA.lastElementChild], bKids = () => [...dB.children];
async function spinIn() {
  if (spinning || slBusy) return; slBusy = true; spinning = true; const s = slides[at], full = $('.sl__f', s); seqs[col].load(8); spin.use(seqs[col]).set(0); swap(aKids(), bKids(), true);
  const a = full.getBoundingClientRect(), b = $('.spin__b').getBoundingClientRect(), k = (b.height * .7597) / (a.height * .843);
  gsap.to('.sl__n', { autoAlpha: 0, duration: 1, ease: 'power2.out' }); gsap.to($$('.sl__cup', s), { autoAlpha: 0, duration: night ? .4 : 0 });
  gsap.to(slides.filter(x => x !== s), { autoAlpha: 0, duration: .4, ease: 'power2.out', overwrite: 'auto' });
  if (night) { wrap.classList.remove('night'); sl.classList.remove('night'); }
  await gsap.to(full, { x: (b.x + b.width / 2) - (a.x + a.width / 2), y: (b.y + b.height / 2) - (a.y + a.height / 2), scale: k, duration: .8, ease: 'power2.inOut' });
  gsap.set(spinEl, { autoAlpha: 1 }); gsap.set(full, { autoAlpha: 0 }); slBusy = false;
}
async function spinOut() {
  if (!spinning || slBusy) return; slBusy = true; cur.classList.remove('on'); swap(bKids(), aKids(), false); const s = slides[at], full = $('.sl__f', s);
  const o = { p: spin.p }, to = o.p > .5 ? 1 : 0; await gsap.to(o, { p: to, duration: .4, ease: 'power2.out', onUpdate: () => spin.set(o.p % 1) }); spin.set(0);
  gsap.set(full, { autoAlpha: 1 }); gsap.set(spinEl, { autoAlpha: 0 }); if (night) { wrap.classList.add('night'); sl.classList.add('night'); }
  gsap.to('.sl__n', { autoAlpha: 1, duration: 1, ease: 'power2.out' }); await gsap.to(full, { x: 0, y: 0, scale: 1, duration: .8, ease: 'power2.inOut' });
  gsap.to($('.sl__cup', s), { autoAlpha: 1, duration: .4 }); slBusy = false; spinning = false; place();
}
$('[data-spin]').onclick = spinIn; $('[data-unspin]').onclick = spinOut;

/* ---------- accordions ---------- */
function fold(box, btn, on, d = .5) { box.setAttribute && btn.setAttribute('aria-expanded', on); gsap.to(box, { height: on ? 'auto' : 0, autoAlpha: on ? 1 : 0, duration: d, delay: on ? .1 : 0, ease: 'power1.inOut', overwrite: true, onComplete: () => ScrollTrigger.refresh() }); }
const cats = $$('.cat'); function openCat(i, d) { cats.forEach((c, k) => { const on = k === i && !c.classList.contains('is-open'), was = c.classList.contains('is-open'); if (k === i ? true : was) { c.classList.toggle('is-open', on); $('.cat__t .sign', c).classList.toggle('on', on); fold($('.cat__p', c), $('.cat__t', c), on, d); if (!on) $$('.qa.is-open', c).forEach(q => qa(q)); } }); }
function qa(q) { const on = !q.classList.contains('is-open'); if (on) $$('.qa.is-open').forEach(o => o !== q && qa(o)); q.classList.toggle('is-open', on); $('.sign', q).classList.toggle('on', on); fold($('.qa__p', q), $('.qa__t', q), on); }
cats.forEach((c, i) => $('.cat__t', c).onclick = () => openCat(i)); $$('.qa').forEach(q => $('.qa__t', q).onclick = () => qa(q));

/* ---------- side panels ---------- */
const stack = []; const see = $('.see'), seeReel = new Reel($('.see canvas')); turner(see, seeReel); curOn(see, 'd');
async function cartPic(c, move) { const p = $('.see__p'); if (move && stack.includes($('#cart'))) await gsap.to(p, { xPercent: -100, autoAlpha: 0, duration: .5, ease: 'power1.in', overwrite: true }); $('.see .tone').dataset.c = col; seqs[col].load(8); seeReel.use(seqs[col]).set(0); gsap.fromTo(p, { xPercent: move ? 100 : 0, autoAlpha: move ? 0 : 1 }, { xPercent: 0, autoAlpha: 1, duration: move ? 1 : 0, ease: 'power2.out', overwrite: true }); }
let back;
function openPan(id) {
  const p = $('#' + id); if (stack.includes(p)) return; if (!stack.length) back = document.activeElement; stack.push(p); lock(true); cur.classList.remove('on'); p.style.zIndex = 90 + stack.length;
  p._tl && p._tl.kill(); const w = $('.pan__w', p), c = $('.pan__c', p); c.scrollTop = 0; gsap.set(p, { autoAlpha: 1 });
  p._tl = gsap.timeline().fromTo($('.pan__v', p), { opacity: 0 }, { opacity: .72, duration: 1, ease: 'power2.out' }, 0).fromTo(w, { xPercent: 100 }, { xPercent: 0, duration: 1, ease: 'power2.out' }, 0);
  if (id === 'cart') { p._tl.fromTo(see, { xPercent: 100 }, { xPercent: 0, duration: 1.25, ease: 'power2.out' }, 0); resetCart(); }
  if (id === 'engrave') { $('#engIn').value = name; carve(); }
  const secs = $$('.sec', p); if (secs.length) { gsap.set(secs, { opacity: 0 }); p._io && p._io.disconnect(); p._io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { p._io.unobserve(e.target); gsap.to(e.target, { opacity: 1, duration: 1, delay: .25, ease: 'power2.out' }); } }), { root: c, threshold: .025 }); secs.forEach(s => p._io.observe(s)); }
  setTimeout(() => { par(); w.focus({ preventScroll: true }); }, 60);
}
function closePan(p = stack[stack.length - 1]) {
  if (!p || !stack.includes(p)) return; stack.splice(stack.indexOf(p), 1); lock(false); cur.classList.remove('on'); p._tl && p._tl.kill();
  p._tl = gsap.timeline({ onComplete: () => gsap.set(p, { autoAlpha: 0 }) }).to($('.pan__w', p), { xPercent: 100, duration: .6, ease: 'power2.in' }, 0).to($('.pan__v', p), { opacity: 0, duration: .6, ease: 'power2.in' }, 0); if (p.id === 'cart') p._tl.to(see, { xPercent: 170, duration: .6, ease: 'power2.in' }, 0);
  if (!stack.length && back) back.focus({ preventScroll: true });
}
document.addEventListener('click', e => { const o = e.target.closest('[data-open]'), c = e.target.closest('[data-close]'); if (o) { if (o.dataset.first !== undefined && !spinning) { setCol('teh'); } openPan(o.dataset.open); } else if (c) closePan(c.closest('.pan')); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') { if (getComputedStyle(film).visibility !== 'hidden') closeFilm(); else if (stack.length) closePan(); else if (menuOn) menu(false); else openPin(null); }
  if (e.key === 'Tab' && stack.length) { const f = $$('a[href],button,input,[tabindex="0"]', stack[stack.length - 1]).filter(x => x.offsetParent); if (!f.length) return; const a = f[0], z = f[f.length - 1]; if (e.shiftKey && (document.activeElement === a || document.activeElement.classList.contains('pan__w'))) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } } });
$$('[data-jump]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); const c = a.closest('.pan__c'), t = document.getElementById(a.getAttribute('href').slice(1)); c.scrollTo({ top: c.scrollTop + t.getBoundingClientRect().top - c.getBoundingClientRect().top - 24, behavior: 'smooth' }); }));

/* ---------- order panel ---------- */
const drops = [['#payDrop', '#payPick'], ['#colDrop', '#colPick']].map(([a, b]) => ({ a: $(a), b: $(b), on: false }));
function drop(i, on = !drops[i].on) { drops.forEach((d, k) => { const v = k === i && on; if (d.on !== v) { d.on = v; d.a.setAttribute('aria-expanded', v); gsap.to(d.b, { height: v ? 'auto' : 0, autoAlpha: v ? 1 : 0, duration: .5, ease: 'power2.out', overwrite: true }); } }); }
drops.forEach((d, i) => d.a.onclick = () => drop(i));
$$('[data-pay]').forEach(b => b.onclick = () => { const [s, n, a, c] = B.pay[b.dataset.pay]; $('#payDrop').textContent = s; $('#payName').textContent = n; $('#payAmt').textContent = a; $('#payCur').textContent = c; $('#payGlyph').innerHTML = `<span class="glyph">${B.glyph[b.dataset.pay]}</span>`; drop(0, false); });
$('#paySearch').oninput = e => { const q = e.target.value.trim().toLowerCase(); let n = 0; $$('[data-pay]').forEach(b => { const v = b.textContent.toLowerCase().includes(q); b.style.display = v ? '' : 'none'; n += v; }); $('#payNone').hidden = n > 0; };
$$('[data-col]').forEach(b => b.onclick = () => { const c = b.dataset.col; setCol(c); if (!spinning) { const i = slides.findIndex((s, k) => s.dataset.c === c && Math.abs(rel(k)) <= 2); if (i >= 0) { at = i; place(0); } } drop(1, false); });
const form = $('.form'), fe = $('.form__e'), mail = $('.form input'), done = $('.done'), cA = $('.cart__a');
function resetCart() { gsap.set(cA, { display: 'flex', autoAlpha: 1 }); gsap.set(done, { display: 'none', autoAlpha: 0 }); fe.textContent = ''; mail.classList.remove('bad'); drop(0, false); }
mail.oninput = () => { fe.textContent = ''; mail.classList.remove('bad'); };
form.onsubmit = async e => {              // demo: nothing is sent anywhere
  e.preventDefault(); const v = mail.value.trim(); if (!v || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) { fe.textContent = v ? T.bad : T.missing; mail.classList.add('bad'); mail.focus(); return; }
  const o = $('#cart .pan__o'); await gsap.to(o, { autoAlpha: .72, duration: .3 }); await wait(700); gsap.to(o, { autoAlpha: 0, duration: .3 });
  await gsap.to(cA, { autoAlpha: 0, duration: .5, ease: 'power2.out' }); gsap.set(cA, { display: 'none' }); gsap.set(done, { display: 'flex' }); gsap.to(done, { autoAlpha: 1, duration: .75, ease: 'power2.out' }); mail.value = '';
};
$('[data-share]').onclick = () => window.open('https://x.com/intent/post?text=' + encodeURIComponent(T.sharetext), '_blank', 'noopener');
let name = ''; const engIn = $('#engIn'), carve = () => { $('.eng__n').textContent = engIn.value; };
engIn.oninput = () => { engIn.value = engIn.value.replace(/[^a-zA-Z0-9_\- ]/g, '').slice(0, 12); carve(); };
$('.eng').onsubmit = e => { e.preventDefault(); name = engIn.value.trim(); $('#engName').textContent = name; $('#engEdit').textContent = name ? T.edit : T.add; const p = $('#engrave'), had = stack.includes($('#cart')); if (had) closePan(p); else { openPan('cart'); $('#cart').style.zIndex = 93; setTimeout(() => closePan(p), 0); } };

/* ---------- small notice ---------- */
const ck = $('.ck'), KEY = 'bising-notice', store = { get() { try { return localStorage.getItem(KEY); } catch { return null; } }, set(v) { try { localStorage.setItem(KEY, v); } catch {} } };
const notice = v => { ck.classList.toggle('on', v); ck.classList.toggle('bye', !v); if (!v) setTimeout(() => ck.classList.remove('bye'), 1200); };
$$('[data-ck]').forEach(b => b.onclick = () => { store.set(b.dataset.ck); notice(false); }); $('[data-cookies]').onclick = () => notice(true);

/* ---------- loader, then start ---------- */
(async function start() {
  const l = $('.load'), pic = $('.load__pic'), words = $$('.load p');
  letters(mLab); place(0); cartPic('teh', false); reveals(); scenes();
  gsap.set(words, { autoAlpha: 0 });
  const tl = gsap.timeline().to('.load__logo', { autoAlpha: 1, duration: 1, ease: 'power2.out' }, 0).fromTo(pic, { autoAlpha: 0, scale: .96 }, { autoAlpha: 1, scale: 1, duration: 1.5, ease: 'power2.out' }, .25);
  if (!desk.matches) gsap.set(pic, { xPercent: -50, yPercent: -50 });
  scramble(words[0], .25); scramble(words[1], .75); scramble(words[2], 1);
  const first = Promise.all([seqs.explode.load(16), seqs.cup.load(8)]).then(() => { boom.draw(true); cup.draw(true); });
  await Promise.all([Promise.race([first, wait(15000)]), wait(3750), document.fonts.ready]);
  await gsap.to(l, { autoAlpha: 0, duration: 1, ease: 'power2.inOut' }); l.remove(); ready = true;
  lenis.start(); scenes(); hv.play().catch(() => {}); seen($('.hero'), .5, heroIn); $$('.head__list .l').forEach(x => desk.matches && scramble(x)); openCat(0, 0); if (!store.get()) setTimeout(() => notice(true), 600);
  const film1 = new Promise(r => hv.currentTime > 0 ? r() : hv.addEventListener('playing', r, { once: true }));
  Promise.all([first, Promise.race([film1, wait(8000)])]).then(() => seqs.teh.load(3)).then(() => seqs.bandung.load(3)).then(() => seqs.kicap.load(3)); // the 360 views stream in behind, after the film has started
})();
lenis.on('scroll', () => { chrome(); par(); }); addEventListener('scroll', () => { chrome(); par(); }, { passive: true });
let rw = innerWidth, rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { footH(); if (innerWidth !== rw) { rw = innerWidth; if (spinning) { spinning = false; slBusy = false; dock.classList.remove('spin-on'); gsap.set([spinEl], { autoAlpha: 0 }); gsap.set($$('.sl__f'), { x: 0, y: 0, scale: 1 }); gsap.set([...aKids(), '.sl__n', ...$$('.sl__cup')], { autoAlpha: 1 }); place(0); } scenes(); } else { ScrollTrigger.refresh(); par(); } }, 200); });
window.__bising = { lenis, seqs, get ready() { return ready; } };
})();
