// Shared by every page: marks the current nav link, loads analytics on the
// real domain only, and gives each WhatsApp link a message that names the page.
const WHATSAPP = '916374078085';

const clean = (p) => p.replace(/index\.html$/, '');
document.querySelectorAll('.nav-links a, .menu nav a').forEach((a) => {
  if (clean(new URL(a.href).pathname) === clean(location.pathname)) a.setAttribute('aria-current', 'page');
});

document.querySelectorAll('[data-wa]').forEach((a) => {
  const text = a.dataset.wa || 'Hi TN Solar Solution, I would like a free site visit.';
  a.href = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(text)}`;
  a.target = '_blank';
  a.rel = 'noopener';
});

// Background clips stay on their still poster for visitors who ask for less motion.
if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
  document.querySelectorAll('video[autoplay]').forEach((v) => { v.removeAttribute('autoplay'); v.pause(); });
}

// Before/after photos: drag the slider to reveal the second photo.
document.querySelectorAll('[data-compare]').forEach((fig) => {
  const input = fig.querySelector('input[type="range"]');
  const set = () => fig.style.setProperty('--pos', `${input.value}%`);
  input.addEventListener('input', set);
  set();
});

document.querySelectorAll('[data-year]').forEach((el) => { el.textContent = new Date().getFullYear(); });

// Google Tag Manager from the current site, only on the real domain so previews
// do not pollute the company's analytics.
if (/(^|\.)tnsolarsolution\.com$/.test(location.hostname)) {
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
  const s = document.createElement('script');
  s.async = true;
  s.src = 'https://www.googletagmanager.com/gtm.js?id=GTM-N76XXG37';
  document.head.append(s);
}
