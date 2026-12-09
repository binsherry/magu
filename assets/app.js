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
function card({group, photo}) {
  const button = Object.assign(document.createElement('button'), {className:'card', type:'button'});
  const frame = Object.assign(document.createElement('span'), {className:'frame'});
  frame.append(picture(photo));
  button.setAttribute('aria-label', group.name);
  button.append(frame);
  button.onclick = () => openGroup(group, photo);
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
  const slide = document.querySelector('.slide');
  const previous = document.querySelector('.previous');
  const next = document.querySelector('.next');
  const first = Number.isInteger(initial) && initial >= 0 && initial < group.photos.length ? initial : 0;
  const saved = history.state?.photoOrder;
  const valid = Array.isArray(saved) && saved.length === group.photos.length && saved[0] === first &&
    new Set(saved).size === saved.length && saved.every(i => Number.isInteger(i) && i >= 0 && i < saved.length);
  const order = valid ? saved : [first, ...shuffle(group.photos.map((_, i) => i).filter(i => i !== first))];
  if (!valid) history.replaceState({...history.state, photoOrder: order}, '');
  let index = 0;
  let start = null;
  let moving = false;
  function frame(position) {
    const img = picture(group.photos[order[position]], true);
    img.alt = group.name + ' · 第 ' + (position+1) + ' 张';
    img.draggable = false;
    return img;
  }
  const neighbors = new Map();
  function updatePosition() {
    for (const position of [index-1,index+1]) {
      if (position < 0 || position >= order.length || neighbors.has(position)) continue;
      const preload = new Image();
      preload.fetchPriority = 'low';
      preload.src = group.photos[order[position]].src;
      neighbors.set(position,preload);
    }
    previous.disabled = index === 0;
    next.disabled = index === group.photos.length-1;
    document.querySelector('#position').textContent = (index+1) + ' / ' + group.photos.length;
  }
  async function step(delta) {
    const target = index + delta;
    if (moving || target < 0 || target >= group.photos.length) return;
    moving = true;
    try {
      const current = slide.firstElementChild;
      const incoming = frame(target);
      await incoming.decode().catch(() => {});
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
        const distance = slide.clientWidth;
        const offset = pixels => 'translateX(' + pixels + 'px)';
        const timing = {duration: 420, easing: 'cubic-bezier(.25,.7,.25,1)', fill:'both'};
        slide.append(incoming);
        const leave = current.animate([{transform:offset(0)}, {transform:offset(-delta*distance)}], timing);
        const enter = incoming.animate([{transform:offset(delta*distance)}, {transform:offset(0)}], timing);
        await Promise.allSettled([leave.finished, enter.finished]);
        leave.cancel();
        enter.cancel();
      }
      slide.replaceChildren(incoming);
      index = target;
      updatePosition();
    } finally {
      moving = false;
    }
  }
  previous.onclick = () => step(-1);
  next.onclick = () => step(1);
  document.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      step(event.key === 'ArrowLeft' ? -1 : 1);
    }
  });
  slide.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    start = {id:event.pointerId, x:event.clientX, y:event.clientY};
    slide.setPointerCapture(event.pointerId);
  });
  slide.addEventListener('pointerup', event => {
    if (!start || start.id !== event.pointerId) return;
    const x = event.clientX-start.x;
    const y = event.clientY-start.y;
    start = null;
    if (Math.abs(x) >= 45 && Math.abs(x) > Math.abs(y)*1.3) step(x < 0 ? 1 : -1);
  });
  slide.addEventListener('pointercancel', () => { start = null; });
  slide.replaceChildren(frame(index));
  updatePosition();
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
