// effects.js — floating damage numbers, turn banners, victory particles.
// Pure DOM/CSS animation; every effect cleans itself up.

export function floatText(anchorEl, text, className = 'dmg') {
  if (!anchorEl) return;
  const rect = anchorEl.getBoundingClientRect();
  const el = document.createElement('div');
  el.className = `floater ${className}`;
  el.textContent = text;
  el.style.left = `${rect.left + rect.width / 2}px`;
  el.style.top = `${rect.top + rect.height * 0.3}px`;
  document.body.appendChild(el);
  requestAnimationFrame(() => el.classList.add('rise'));
  setTimeout(() => el.remove(), 1250);
}

export function shakeElement(el) {
  if (!el) return;
  el.classList.remove('shake');
  void el.offsetWidth; // restart the animation
  el.classList.add('shake');
  setTimeout(() => el.classList.remove('shake'), 450);
}

export function lungeElement(el, toward = -1) {
  if (!el) return;
  el.style.setProperty('--lunge', `${toward * 26}px`);
  el.classList.remove('lunge');
  void el.offsetWidth;
  el.classList.add('lunge');
  setTimeout(() => el.classList.remove('lunge'), 420);
}

let bannerTimer = null;
export function showBanner(text, sub = '') {
  let banner = document.querySelector('.turn-banner');
  if (!banner) {
    banner = document.createElement('div');
    banner.className = 'turn-banner';
    document.body.appendChild(banner);
  }
  banner.innerHTML = `<div class="banner-main"></div><div class="banner-sub"></div>`;
  banner.querySelector('.banner-main').textContent = text;
  banner.querySelector('.banner-sub').textContent = sub;
  banner.classList.remove('show');
  void banner.offsetWidth;
  banner.classList.add('show');
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => banner.classList.remove('show'), 1500);
}

// Golden particle burst for the victory screen (CSS-animated spans).
export function spawnVictoryParticles(container, count = 90) {
  if (!container) return;
  for (let i = 0; i < count; i++) {
    const p = document.createElement('span');
    p.className = 'particle';
    const angle = Math.random() * Math.PI * 2;
    const dist = 120 + Math.random() * 420;
    p.style.setProperty('--dx', `${Math.cos(angle) * dist}px`);
    p.style.setProperty('--dy', `${Math.sin(angle) * dist * 0.62 - 60}px`);
    p.style.setProperty('--size', `${3 + Math.random() * 6}px`);
    p.style.setProperty('--delay', `${Math.random() * 0.9}s`);
    p.style.setProperty('--hue', `${38 + Math.random() * 22}`);
    container.appendChild(p);
  }
}

// Falling ember/ash motes that drift over the table for atmosphere.
export function spawnAmbientMotes(container, count = 26) {
  if (!container || container.dataset.motes) return;
  container.dataset.motes = '1';
  for (let i = 0; i < count; i++) {
    const m = document.createElement('span');
    m.className = 'mote';
    m.style.left = `${Math.random() * 100}%`;
    m.style.setProperty('--size', `${2 + Math.random() * 3}px`);
    m.style.setProperty('--dur', `${9 + Math.random() * 10}s`);
    m.style.setProperty('--delay', `${-Math.random() * 14}s`);
    container.appendChild(m);
  }
}
