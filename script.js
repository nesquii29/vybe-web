// Refresh starts at the portrait. A newly opened shared link keeps its target.
const reloading = performance.getEntriesByType('navigation')[0]?.type === 'reload';
if (reloading) {
  history.scrollRestoration = 'manual';
  if (location.hash) history.replaceState(history.state, '', location.href.split('#')[0]);
  window.addEventListener('pageshow', () => {
    // Let WebKit finish restoring the previous viewport on its first paint.
    requestAnimationFrame(() => requestAnimationFrame(() => {
      window.scrollTo({ top: 0, behavior: 'instant' });
      history.scrollRestoration = 'auto';
    }));
  }, { once: true });
}

const menu = document.querySelector('.navigation');
const menuToggle = document.querySelector('.menu-toggle');

function showMenu(open) {
  menu.classList.toggle('visible', open);
  menuToggle.setAttribute('aria-expanded', String(open));
  menuToggle.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
  if (open) menu.querySelector('a').focus();
}

menuToggle.addEventListener('click', () => showMenu(!menu.classList.contains('visible')));
document.addEventListener('click', event => {
  if (!menuToggle.contains(event.target)) showMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu.classList.contains('visible')) {
    showMenu(false);
    menuToggle.focus();
  }
});
document.addEventListener('focusin', event => {
  if (!menu.contains(event.target) && event.target !== menuToggle) showMenu(false);
});

const features = [...document.querySelectorAll('.features button')];
const showcase = document.querySelector('#showcase');
const captions = showcase.querySelectorAll('article');
const screenImage = showcase.querySelector('.screen');
const detail = showcase.querySelector('.detail');
const zoom = document.querySelector('#zoom');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
let selected = 0;

const hero = document.querySelector('.hero');
const backdrop = hero.querySelector('.backdrop');
const portrait = backdrop.querySelector('img');

// Keep the entrance from finishing before a slow image is ready to paint.
if (!portrait.complete) {
  backdrop.classList.add('waiting');
  const revealPortrait = () => backdrop.classList.remove('waiting');
  portrait.decode().then(revealPortrait, revealPortrait);
}

const hover = matchMedia('(any-hover: hover) and (any-pointer: fine)');
let lastPointer;

function lightPortrait(event) {
  if (motion.matches || !hover.matches || event.pointerType === 'touch') return;
  // Scrolling can dispatch pointer moves even when the mouse hasn't moved.
  if (lastPointer?.x === event.clientX && lastPointer.y === event.clientY) return;
  lastPointer = { x: event.clientX, y: event.clientY };
  const bounds = backdrop.getBoundingClientRect();
  backdrop.style.setProperty('--x', (event.clientX - bounds.left) + 'px');
  backdrop.style.setProperty('--y', (event.clientY - bounds.top) + 'px');
  if (backdrop.classList.contains('lit')) backdrop.classList.add('tracking');
  backdrop.classList.add('lit');
}

function dimPortrait() {
  backdrop.classList.remove('lit', 'tracking');
}

hero.addEventListener('pointermove', lightPortrait);
hero.addEventListener('pointerleave', dimPortrait);
hero.addEventListener('pointercancel', dimPortrait);
window.addEventListener('blur', dimPortrait);
motion.addEventListener('change', dimPortrait);

// Let the browser handle the gesture and inertia. Only finish a nearly complete
// approach to a section, never pull a small scroll back to its starting point.
const sections = document.querySelectorAll('main > section, footer');
let lastScrollY = window.scrollY;
let gestureStart = null;
let settleTimer;
let touching = false;

function cancelAlignment() {
  clearTimeout(settleTimer);
  gestureStart = null;
  touching = false;
}

function alignNearbySection() {
  const from = gestureStart;
  cancelAlignment();
  if (from === null || motion.matches || document.querySelector('dialog[open]')) return;
  const y = window.scrollY;
  const maxY = document.documentElement.scrollHeight - window.innerHeight;
  if (y <= 0 || y >= maxY) return;
  const radius = Math.min(96, window.innerHeight * .1);
  for (const section of sections) {
    const target = Math.min(section.offsetTop, maxY);
    const distance = Math.abs(target - y);
    if (distance > radius || Math.abs(target - from) <= radius) continue;
    if (distance > 1 && distance <= Math.abs(y - from)) {
      window.scrollTo({ top: target, behavior: 'smooth' });
    }
    break;
  }
}

function scheduleAlignment() {
  if (gestureStart === null || touching) return;
  clearTimeout(settleTimer);
  settleTimer = setTimeout(alignNearbySection, 150);
}

window.addEventListener('wheel', event => {
  if (event.ctrlKey || !event.deltaY || motion.matches) return;
  // A passive wheel callback may already see the first frame's new position.
  gestureStart ??= lastScrollY;
  scheduleAlignment();
}, { passive: true });
window.addEventListener('touchstart', event => {
  cancelAlignment();
  touching = true;
  if (!motion.matches && event.touches.length === 1) gestureStart = window.scrollY;
}, { passive: true });
window.addEventListener('touchend', () => {
  touching = false;
  scheduleAlignment();
}, { passive: true });
window.addEventListener('scroll', () => {
  lastScrollY = window.scrollY;
  dimPortrait();
  scheduleAlignment();
}, { passive: true });
for (const event of ['pointerdown', 'keydown', 'click', 'hashchange', 'touchcancel']) {
  window.addEventListener(event, cancelAlignment, { passive: true });
}
motion.addEventListener('change', cancelAlignment);

function showFeature(index) {
  selected = (index + features.length) % features.length;
  const view = features[selected].id;
  showcase.dataset.view = view;
  features.forEach((button, i) => {
    button.setAttribute('aria-pressed', String(i === selected));
    captions[i].hidden = i !== selected;
  });
  const image = view === 'queue' ? 'assets/vybe-queue.webp' : 'assets/vybe-room.webp';
  screenImage.src = image;
  screenImage.alt = captions[selected].querySelector('h3').textContent + ' в VYBE';
  detail.querySelector('img').src = image;
  showcase.querySelector('.counter span').textContent = String(selected + 1).padStart(2, '0');
  if (!motion.matches) {
    detail.classList.add('switching');
    for (const animation of detail.getAnimations()) animation.currentTime = 0;
  }
}

function selectFeature(index) {
  showFeature(index);
  history.replaceState(null, '', '#' + features[selected].id);
}

features.forEach((button, index) => {
  button.addEventListener('click', () => selectFeature(index));
});
showcase.querySelector('.previous').addEventListener('click', () => selectFeature(selected - 1));
showcase.querySelector('.next').addEventListener('click', () => selectFeature(selected + 1));

function revealFeature(hash) {
  const index = features.findIndex(button => '#' + button.id === hash);
  if (index < 0) return false;
  showFeature(index);
  features[index].focus({ preventScroll: true });
  const about = document.querySelector('#about');
  const header = about.querySelector('.gallery-head');
  const contentHeight = showcase.getBoundingClientRect().bottom - header.getBoundingClientRect().top;
  const target = contentHeight <= window.innerHeight - 80 ? header : about.querySelector('.features');
  if (about.offsetHeight <= window.innerHeight) about.scrollIntoView({ block: 'center' });
  else target.scrollIntoView({ block: 'start' });
  return true;
}

document.querySelectorAll('a[href^="#"]').forEach(link => {
  link.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (!revealFeature(link.hash)) return;
    event.preventDefault();
    if (location.hash !== link.hash) history.pushState(null, '', link.hash);
  });
});
window.addEventListener('hashchange', () => revealFeature(location.hash));
if (location.hash) window.addEventListener('load', () => revealFeature(location.hash));

document.querySelectorAll('[data-launch]').forEach(button => {
  button.addEventListener('click', () => document.querySelector('#unavailable').showModal());
});
const enlargedImage = zoom.querySelector('img');
showcase.querySelector('.preview').addEventListener('click', () => {
  enlargedImage.src = screenImage.src;
  enlargedImage.alt = screenImage.alt;
  zoom.classList.remove('enlarged');
  zoom.showModal();
});
enlargedImage.addEventListener('click', () => zoom.classList.toggle('enlarged'));
document.querySelectorAll('dialog').forEach(dialog => {
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  });
});

// Reuse the VYBE silhouette at successive depths to give the fold a polished edge.
const stage = document.querySelector('.logo-stage');
const mark = stage.querySelector('.sculpture');
const glint = mark.querySelector('.glint');
const sheen = mark.querySelector('.sheen');
const svgNS = 'http://www.w3.org/2000/svg';
for (let depth = 1; depth <= 34; depth++) {
  const rim = document.createElement('div');
  rim.className = 'rim';
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('viewBox', '0 0 485 402');
  const layer = document.createElementNS(svgNS, 'use');
  layer.setAttribute('href', '#silhouette');
  const shine = 34 + 62 * Math.pow(Math.cos(depth / 10.5), 4);
  layer.setAttribute('fill', 'color-mix(in srgb, var(--pink) ' + shine + '%, black)');
  svg.append(layer);
  rim.append(svg);
  rim.style.setProperty('--depth', depth + 'px');
  mark.prepend(rim);
}

function resetMark() {
  stage.classList.remove('is-tilted');
  mark.style.removeProperty('--pitch');
  mark.style.removeProperty('--yaw');
}
stage.addEventListener('pointermove', event => {
  if (motion.matches || event.pointerType === 'touch') return;
  const box = stage.getBoundingClientRect();
  const x = 2 * (event.clientX - box.left) / box.width - 1;
  const y = 2 * (event.clientY - box.top) / box.height - 1;
  stage.classList.add('is-tilted');
  mark.style.setProperty('--pitch', (-8 - y * 16) + 'deg');
  mark.style.setProperty('--yaw', (-11 + x * 25) + 'deg');
  glint.setAttribute('cx', 242 + x * 210);
  glint.setAttribute('cy', 201 + y * 175);
});
stage.addEventListener('pointerenter', () => {
  if (!motion.matches) for (const animation of sheen.getAnimations()) animation.currentTime = 0;
});
stage.addEventListener('pointerleave', resetMark);
stage.addEventListener('pointercancel', resetMark);

if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      if (target === stage) stage.classList.toggle('in-view', isIntersecting);
      if (!isIntersecting) continue;
      target.classList.remove('pending');
      target.classList.add('entered');
      if (target !== stage) observer.unobserve(target);
    }
  }, { rootMargin: '0px 0px -4% 0px' });
  document.querySelectorAll('[data-reveal]').forEach(element => {
    if (!motion.matches) element.classList.add('pending');
    observer.observe(element);
  });
}
motion.addEventListener('change', resetMark);
