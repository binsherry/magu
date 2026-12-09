const gallerySection = document.querySelector('#gallery');
const gallery = document.querySelector('#gallery-grid');
const compact = matchMedia('(max-width:760px)');
const eye = document.querySelector('.eye');
const more = document.querySelector('#more');
let deck = [], shown = [], columns = [];

function shuffle(items) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}
function newDeck() {
  const pools = groups.map(group => shuffle(group.photos.map(photo => ({group, photo}))));
  const result = [];
  while (pools.some(pool => pool.length)) {
    for (const pool of shuffle(pools.filter(pool => pool.length))) result.push(pool.pop());
  }
  return result;
}
const nearby = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    entry.target.src = entry.target.dataset.nearSrc;
    nearby.unobserve(entry.target);
  }
}, {rootMargin:'180px'});

function picture(photo, eager = false) {
  const img = new Image(photo.w, photo.h);
  img.className = 'photo';
  img.alt = '';
  img.loading = eager ? 'eager' : 'lazy';
  img.decoding = 'async';
  if (eager) {
    img.src = photo.src;
  } else {
    img.dataset.nearSrc = photo.thumb;
    img.loading = 'eager';
    nearby.observe(img);
  }
  return img;
}
function openGroup(group, cover) {
  const url = new URL(location.href);
  url.search = new URLSearchParams({theme: group.name, photo: String(group.photos.indexOf(cover))});
  location.assign(url.href);
}
const reveal = new IntersectionObserver(entries => {
  for (const {target, isIntersecting} of entries) {
    if (!isIntersecting) continue;
    const image = target.querySelector('img');
    if (image.complete && image.naturalWidth) target.classList.add('is-revealed');
    else {
      image.addEventListener('load', () => target.classList.add('is-revealed'), {once:true});
      image.addEventListener('error', () => target.classList.add('is-revealed'), {once:true});
    }
    reveal.unobserve(target);
  }
}, {threshold:.12});

function card({group, photo}) {
  const button = Object.assign(document.createElement('button'), {className:'card', type:'button'});
  const frame = Object.assign(document.createElement('span'), {className:'frame'});
  frame.append(picture(photo));
  button.setAttribute('aria-label', group.name);
  button.append(frame);
  button.onclick = () => openGroup(group, photo);
  reveal.observe(button);
  return button;
}
function append(items) {
  const widths = columns.map(column => column.getBoundingClientRect().width);
  const heights = columns.map(column => column.getBoundingClientRect().height);
  const gap = parseFloat(getComputedStyle(gallery).columnGap);
  items.forEach(item => {
    const col = heights.indexOf(Math.min(...heights));
    columns[col].append(card(item));
    heights[col] += widths[col] * item.photo.h / item.photo.w + gap;
  });
}
function layout() {
  const fractions = compact.matches ? [1.55, 1] : [1.65, 1, 1.65];
  columns = fractions.map(fraction => {
    const column = Object.assign(document.createElement('div'), {className:'column'});
    column.style.flexGrow = fraction;
    return column;
  });
  gallery.querySelectorAll(".card").forEach(card => { reveal.unobserve(card); nearby.unobserve(card.querySelector("img")); });
  gallery.replaceChildren(...columns);
  append(shown);
}
function loadMore() {
  const next = deck.slice(shown.length, shown.length+18);
  if (next.length) {
    append(next);
    shown.push(...next);
  }
  more.hidden = shown.length === deck.length;
}
function reset() {
  deck = newDeck();
  shown = deck.slice(0, groups.length);
  more.hidden = false;
  layout();
}
const reducedCursorMotion = matchMedia('(prefers-reduced-motion: reduce)');
const root = document.documentElement;
let cursorX = 0, cursorY = 0, targetX = 0, targetY = 0;
let cursorFrame = 0, lastFrame = 0;
function drawEye() {
  eye.style.transform = 'translate3d(' + (cursorX-20) + 'px,' + (cursorY-4) + 'px,0)';
}
function animateEye(time) {
  cursorFrame = 0;
  const elapsed = lastFrame ? time-lastFrame : 16;
  const blend = 1-Math.exp(-elapsed/22);
  lastFrame = time;
  cursorX += (targetX-cursorX)*blend;
  cursorY += (targetY-cursorY)*blend;
  if (Math.hypot(targetX-cursorX, targetY-cursorY) < .2) {
    cursorX = targetX;
    cursorY = targetY;
    lastFrame = 0;
  } else {
    cursorFrame = requestAnimationFrame(animateEye);
  }
  drawEye();
}
function hideEye() {
  eye.setAttribute('hidden', '');
  root.classList.remove('tracking');
  cancelAnimationFrame(cursorFrame);
  cursorFrame = lastFrame = 0;
}
window.addEventListener('pointermove', event => {
  if (event.pointerType !== 'mouse') {
    hideEye();
    return;
  }
  targetX = event.clientX;
  targetY = event.clientY;
  if (eye.hasAttribute('hidden') || reducedCursorMotion.matches) {
    cancelAnimationFrame(cursorFrame);
    cursorFrame = lastFrame = 0;
    cursorX = targetX;
    cursorY = targetY;
    drawEye();
    if (!eye.hasAttribute('src')) eye.src = 'assets/eye.svg';
    eye.removeAttribute('hidden');
    root.classList.add('tracking');
  } else if (!cursorFrame) {
    cursorFrame = requestAnimationFrame(animateEye);
  }
});
root.addEventListener('pointerleave', hideEye);
window.addEventListener('blur', hideEye);
window.addEventListener('pagehide', hideEye);
compact.addEventListener('change', () => { if (shown.length) layout(); });
more.onclick = loadMore;
const themeTitles = {
  '公园与游乐场': 'Playgrounds',
  '海边与水岸': 'Tides',
  '建筑与空间': 'Structures',
  '街道与交通': 'Streets',
  '静物与细节': 'Still Lifes',
  '人物与日常': 'Quiet Days',
  '商店与展陈': 'Displays',
  '天空与天象': 'Skies',
  '自然与植物': 'Wilds',
};
function showTheme(group, initial) {
  document.querySelector('#gallery-page').hidden = true;
  document.querySelector('#theme').hidden = false;
  const english = themeTitles[group.name];
  document.querySelector('#theme-title').textContent = english ?? '';
  document.title = (english ?? 'Gallery') + ' · Mushroom';
  const back = document.querySelector('.back');
  back.onclick = event => {
    if (document.referrer.split('?')[0] === location.href.split('?')[0] && history.length > 1) {
      event.preventDefault();
      history.back();
    }
  };
  const first = Number.isInteger(initial) && initial >= 0 && initial < group.photos.length ? initial : 0;
  const saved = history.state?.photoOrder;
  const valid = Array.isArray(saved) && saved.length === group.photos.length && saved[0] === first &&
    new Set(saved).size === saved.length && saved.every(i => Number.isInteger(i) && i >= 0 && i < saved.length);
  const order = valid ? saved : [first, ...shuffle(group.photos.map((_, i) => i).filter(i => i !== first))];
  if (!valid) history.replaceState({...history.state, photoOrder: order}, '');
  const stack = document.querySelector('.theme-stack');
  stack.id = 'theme-first';
  const toTop = document.querySelector('.back-to-top');
  toTop.setAttribute('href','#theme-first');
  toTop.setAttribute('aria-label','回到本主题第一张');
  toTop.title = '回到本主题第一张';
  toTop.onclick = event => {
    event.preventDefault();
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({top:0,behavior:reduce ? 'instant' : 'smooth'});
  };
  document.documentElement.classList.add('theme-snap');
  const themeHeader = document.querySelector('#theme>header');
  const siteBar = document.querySelector('.site-bar');
  function measurePin() {
    const pin = Math.ceil(siteBar.getBoundingClientRect().height + themeHeader.getBoundingClientRect().height) + 24;
    document.documentElement.style.setProperty('--theme-pin', pin + 'px');
  }
  measurePin();
  const position = document.querySelector('#position');
  const cards = order.map((id, index) => {
    const marker = Object.assign(document.createElement('div'), {className:'stack-marker'});
    const card = Object.assign(document.createElement('figure'), {className:'stack-card'});
    card.style.zIndex = index+1;
    const photo = group.photos[id];
    const img = new Image(photo.w, photo.h);
    img.className = 'photo';
    img.alt = group.name + ' · 第 ' + (index+1) + ' 张';
    img.loading = index < 2 ? 'eager' : 'lazy';
    img.decoding = 'async';
    img.fetchPriority = index === 0 ? 'high' : 'auto';
    img.src = photo.src;
    card.append(img);
    return {marker, card};
  });
  stack.replaceChildren(...cards.flatMap(({marker,card}) => [marker,card]));
  let pending = false;
  let active = -1;
  function updateStack() {
    pending = false;
    const pin = parseFloat(getComputedStyle(cards[0].card).top) || 0;
    const travel = Math.min(cards[0].card.offsetHeight * .8, innerHeight - pin);
    const markerTops = cards.map(({marker}) => marker.getBoundingClientRect().top);
    const progress = 1 + markerTops.slice(1).reduce((sum, top) =>
      sum + Math.max(0, Math.min(1, (pin + travel - top) / Math.max(1, travel))), 0);
    cards.forEach(({card}, index) => {
      const depth = Math.max(0, progress - index - 1);
      const shownDepth = Math.min(3, depth);
      card.style.setProperty('--depth-scale', 1 - .06 * shownDepth);
      card.style.setProperty('--brightness', 1 - .15 * shownDepth);
      card.style.setProperty('--rise', (-9 * shownDepth) + 'px');
      card.toggleAttribute('data-deep', depth > 3);
    });
    const current = markerTops.filter(top => top <= pin + 2).length;
    const next = Math.max(0, current - 1);
    if (next !== active) {
      active = next;
      position.textContent = (active+1) + ' / ' + cards.length;
    }
  }
  function scheduleStack() {
    if (pending) return;
    pending = true;
    requestAnimationFrame(updateStack);
  }
  addEventListener('scroll', scheduleStack, {passive:true});
  const sizing = new ResizeObserver(() => {
    measurePin();
    scheduleStack();
  });
  sizing.observe(themeHeader);
  sizing.observe(siteBar);
  addEventListener('resize', scheduleStack);
  updateStack();
}
const query = new URLSearchParams(location.search);
const theme = groups.find(group => group.name === query.get('theme'));
const homeReload = !theme && performance.getEntriesByType('navigation')[0]?.type === 'reload';
if (homeReload) {
  history.scrollRestoration = 'manual';
  if (location.hash) history.replaceState(history.state, '', location.href.split('#')[0]);
  const scrollHome = () => window.scrollTo({top:0, left:0, behavior:'instant'});
  scrollHome();
  window.addEventListener('pageshow', () => {
    scrollHome();
    history.scrollRestoration = 'auto';
  }, {once:true});
}
if (!theme) {
  document.querySelector('.site-gallery').setAttribute('href','#gallery');
  document.querySelector('.back-to-top').setAttribute('href','#gallery-page');
  document.querySelector('.site-about').setAttribute('href','#about');
}
if (theme) {
  showTheme(theme, Number(query.get('photo')));
} else {
  document.querySelectorAll('#about [data-near-src]').forEach(image => nearby.observe(image));
  const identity = document.querySelector('.about-identity');
  const aboutItems = [identity.querySelector('#about-title'), identity.querySelector('.about-portrait'),
    ...identity.querySelectorAll('.about-line'), identity.querySelector(':scope > img')];
  aboutItems.forEach((item, index) => {
    item.setAttribute('data-reveal-step','');
    item.style.setProperty('--reveal-step', index);
  });
  identity.classList.add('about-sequence');
  const revealAbout = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    identity.classList.add('is-revealed');
    revealAbout.disconnect();
  }, {threshold:.25});
  revealAbout.observe(identity);
  reset();
  if (location.hash === '#gallery') gallerySection.scrollIntoView({behavior:'instant'});
  if (location.hash === '#about') document.querySelector('#about').scrollIntoView({behavior:'instant'});
  const observer = new IntersectionObserver(entries => {
    if (entries.some(entry => entry.isIntersecting) && !more.hidden) {
      observer.unobserve(more);
      loadMore();
      if (!more.hidden) observer.observe(more);
    }
  }, {rootMargin:'0px 0px 360px'});
  observer.observe(more);
}
