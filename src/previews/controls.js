'use strict';

const nav = document.querySelector('#nav');
const burger = document.querySelector('.burger');
const languages = document.querySelector('details');

function toggleMenu(open) {
  nav.classList.toggle('open', open);
  burger.setAttribute('aria-expanded', String(open));
  if (open) languages.open = false;
}
burger.addEventListener('click', () => toggleMenu(!nav.classList.contains('open')));
document.addEventListener('click', (event) => {
  if (!event.target.closest('details')) languages.open = false;
  if (!event.target.closest('.burger')) toggleMenu(false);
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    languages.open = false;
    toggleMenu(false);
  }
});

const slides = document.querySelectorAll('.hero-image');
if (slides.length) {
  const place = document.querySelector('.location a');
  const progress = document.querySelector('.count i');
  progress.style.width = 100 / slides.length + '%';
  let index = 0;
  function move(direction) {
    slides[index].classList.remove('on');
    index = (index + direction + slides.length) % slides.length;
    const current = slides[index];
    current.classList.add('on');
    document.querySelector('.count b').textContent = String(index + 1).padStart(2, '0');
    progress.style.transform = 'translateX(' + index * 100 + '%)';
    place.href = current.dataset.link;
    place.textContent = current.dataset.title;
  }
  document.querySelector('#prev')?.addEventListener('click', () => move(-1));
  document.querySelector('#next')?.addEventListener('click', () => move(1));
}

const spots = document.querySelectorAll('.hotspot');
for (const spot of spots) {
  spot.addEventListener('click', () => {
    const card = document.getElementById(spot.dataset.card);
    for (const item of spots) {
      item.classList.toggle('active', item === spot);
      item.setAttribute('aria-pressed', String(item === spot));
      document.getElementById(item.dataset.card).classList.toggle('selected', item === spot);
    }
    const details = document.getElementById('system-detail');
    details.textContent = card.dataset.lead;
    const link = document.querySelector('.split a.simple');
    link.firstChild.textContent = details.dataset.more;
    link.href = card.href;
    link.classList.add('more');
  });
}
