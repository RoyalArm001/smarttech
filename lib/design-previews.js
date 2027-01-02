'use strict';

const svg = (p, v = 24) =>
  '<svg aria-hidden="true" viewBox="0 0 ' +
  v +
  ' ' +
  v +
  '" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.65">' +
  p +
  '</svg>';
const arrow = svg('<path d="M3 12h17m-7-7 7 7-7 7"/>'),
  up = svg('<path d="M5 19 19 5M6 5h13v13"/>'),
  phone = svg(
    '<path d="m5 3 3-.6 2.4 5.1-2 2.6c1.2 2.7 3 4.5 5.7 5.6l2.5-2 5 2.3-.4 3.2c-.3 1.9-2.5 2.5-4 2.2C10 20.3 3.7 14 2.6 6.8Q2.2 3.7 5 3Z"/>',
  );
const globe = svg(
  '<circle cx="12" cy="12" r="9.5"/><ellipse cx="12" cy="12" rx="4.3" ry="9.5"/><path d="M3 12h18"/>',
);
const pin = svg(
  '<path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="2.8"/>',
);
const mark =
  '<svg class="mark" viewBox="0 0 46 44" fill="none" aria-hidden="true"><path d="M3 37V17l11-6v26m5-13V9l10-6v34m5-20 8 4v16" stroke="currentColor" stroke-width="3.5" stroke-linejoin="round"/><path d="M18.9 32v6" stroke="currentColor" stroke-width="3.5"/><circle cx="19" cy="30" r="3" fill="currentColor"/></svg>';
const icon = [
  svg('<path d="m2 5 4-3 15 5-3 8-16-5V5Zm3-2L2 10m8 3-2 5H4m-1-3v6m16-10 3 1-1 3-3-1"/>'),
  svg(
    '<path d="M12 2c3 4-1 5 3 9 2-2 2-3 2-4 8 10 1 15-5 15S.5 16 6 9c0 3 1 3 2 4C6 6 12 6 12 2Z"/><path d="M13 21c4-3-1-6-1-8 0 2-5 5-2 8"/>',
  ),
  svg(
    '<rect x="9" y="2" width="6" height="5" rx="1"/><rect x="2" y="16" width="6" height="5" rx="1"/><rect x="16" y="16" width="6" height="5" rx="1"/><path d="M12 7v4m-7 5v-5h14v5"/>',
  ),
  svg('<path d="m2 11 10-8 10 8M5 9v12h14V9"/><path d="M9 13q3-3 6 0m-4.5 2.5q1.5-1.5 3 0M12 18h.01"/>'),
];

const { validId } = require('./project-seo');
const labels = {
  hy: {
    name: 'Հայերեն',
    short: 'ՀՅ',
    menu: 'Մենյու',
    projects: 'Նախագծեր',
    services: 'Ծառայություններ',
    about: 'Մեր մասին',
    contact: 'Կապ',
    category: 'Ինժեներական համակարգեր',
    dark: ['Խելացի շենքեր։', 'Ապահով միջավայր։'],
    light: ['Խելացի լուծումներ', 'ձեր շենքի համար'],
    offer: 'Ստանալ առաջարկ',
    work: 'Մեր նախագծերը',
    done: 'Ավարտված նախագծեր',
    allProjects: 'Բոլոր նախագծերը',
    prev: 'Նախորդ նախագիծ',
    next: 'Հաջորդ նախագիծ',
    country: 'Հայաստան',
    model: 'Շենքի ինժեներական համակարգերը',
    guide: 'Ընտրեք շենքի վրա նշված համակարգը և տեսեք՝ ինչպես կարող ենք այն ներդնել ձեր տարածքում։',
    request: 'Պատվիրել չափագրում',
    solutions: 'Լուծումներ',
    ourServices: 'Մեր ծառայությունները',
    allServices: 'Բոլոր ծառայությունները',
    more: 'Մանրամասն',
    other: 'Տեսնել մյուս տարբերակը',
    unavailable: 'Տվյալները ժամանակավորապես հասանելի չեն։',
  },
  en: {
    name: 'English',
    short: 'EN',
    menu: 'Menu',
    projects: 'Projects',
    services: 'Services',
    about: 'About',
    contact: 'Contact',
    category: 'Engineering systems',
    dark: ['Smart buildings.', 'Safer spaces.'],
    light: ['Smart solutions', 'for your building'],
    offer: 'Get a quote',
    work: 'Our projects',
    done: 'Completed projects',
    allProjects: 'All projects',
    prev: 'Previous project',
    next: 'Next project',
    country: 'Armenia',
    model: 'Building systems',
    guide: 'Select a system on the building to learn how we can install it in your space.',
    request: 'Book a site visit',
    solutions: 'Solutions',
    ourServices: 'Our services',
    allServices: 'All services',
    more: 'Learn more',
    other: 'View the other design',
    unavailable: 'Content is temporarily unavailable.',
  },
  ru: {
    name: 'Русский',
    short: 'РУ',
    menu: 'Меню',
    projects: 'Проекты',
    services: 'Услуги',
    about: 'О нас',
    contact: 'Контакты',
    category: 'Инженерные системы',
    dark: ['Умные здания.', 'Безопасная среда.'],
    light: ['Умные решения', 'для вашего здания'],
    offer: 'Получить предложение',
    work: 'Наши проекты',
    done: 'Завершённые проекты',
    allProjects: 'Все проекты',
    prev: 'Предыдущий проект',
    next: 'Следующий проект',
    country: 'Армения',
    model: 'Инженерные системы здания',
    guide: 'Выберите систему на схеме здания, чтобы узнать, как мы можем установить её у вас.',
    request: 'Заказать замер',
    solutions: 'Решения',
    ourServices: 'Наши услуги',
    allServices: 'Все услуги',
    more: 'Подробнее',
    other: 'Другой вариант дизайна',
    unavailable: 'Данные временно недоступны.',
  },
};

const escape = (value) =>
  String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
const list = (value) => (Array.isArray(value) ? value : []);
const photo = (value) =>
  typeof value === 'string' &&
  /^\/(?:media|img|src\/assets)\/(?!.*\.\.)[^\\?#"<>%\x00-\x1f]+\.(?:webp|png|jpe?g|avif|svg)$/i.test(value);
const button = (href, text, style = 'cta') =>
  `<a class="${style}" href="${escape(href)}">${escape(text)}${arrow}</a>`;

// Keep the art direction tied to project IDs even when the editor changes the order.
function prioritize(items, keys, field = 'id') {
  const ordered = keys.map((key) => items.find((item) => item[field] === key)).filter(Boolean);
  return [...new Set([...ordered, ...items])];
}

function projectView({ data, lang, t, locale, header, url, title }) {
  const projects = list(data.projects).filter((p) => validId(p?.id) && p.title && list(p.images).some(photo));
  const featured = data.projectSettings?.featuredProjectId;
  const current = projects.filter((p) => p.id === featured || p.status === 'current');
  const slides = prioritize(current, [featured, 'dalan', 'only-one']).slice(0, 3);
  const completed = prioritize(
    projects.filter((p) => p.status === 'completed' && !slides.includes(p)),
    ['uls-data-center', 'acba-sebastia', 'moselle-armenia'],
  ).slice(0, 3);
  const translation = (p) => (lang === 'hy' ? p : (p.translations?.[lang] ?? locale.projects?.[p.id] ?? p));
  const name = (p) => escape(translation(p).title || p.title);
  const link = (p) => url('/project/' + p.id);
  const images = slides
    .map((p, i) => {
      const index = p.id === 'dalan' ? 1 : p.id === 'only-one' ? 2 : 0;
      const photos = p.images.filter(photo);
      return `<img class="hero-image${i ? '' : ' on'}" src="${escape(photos[index] || photos[0])}" alt=""
      fetchpriority="${i ? 'low' : 'high'}" data-title="${name(p)}" data-link="${link(p)}">`;
    })
    .join('');
  const controls =
    slides.length > 1
      ? `<button id="prev" aria-label="${t.prev}">${arrow}</button>
    <button id="next" aria-label="${t.next}">${arrow}</button>`
      : '';
  const bar = slides.length
    ? `<div class="wrap slidebar">
    <div class="count"><b>01</b><span><i></i></span>0${slides.length}</div>
    <div class="location">${pin}<a href="${link(slides[0])}" aria-live="polite">${name(slides[0])}</a></div>${controls}</div>`
    : '';
  const facts = list(data.company?.stats)
    .slice(0, 3)
    .map((stat, i) => {
      const label = lang === 'hy' ? stat.label : locale.stats?.[i]?.label || stat.label;
      return `<div><strong>${escape(stat.value).replace(/\+$/, '<em>+</em>')}</strong><span>${escape(label)}</span></div>`;
    })
    .join('');
  const cards = completed
    .map(
      (p) => `<a class="project" href="${link(p)}">
    <div><img src="${escape(p.images.find(photo))}" alt="${name(p)}" loading="lazy"><i>${up}</i></div>
    <h3>${name(p)}</h3><p>${escape(list(translation(p).works || p.works).join(' · '))}</p></a>`,
    )
    .join('');
  return `<div class="stage">${images}${header}
    <main class="wrap lead"><div class="kicker">${t.category}</div>${title}<p>${escape(locale.hero?.lead)}</p>
    <div class="row">${button(cards ? '#work' : url('/projects'), t.work)}${button(url('/request'), t.offer, 'simple')}</div></main>${bar}</div>
    ${facts ? `<section class="facts"><div class="wrap">${facts}</div></section>` : ''}
    <section class="work wrap" id="work"><div class="sectionhead"><h2>${cards ? t.done : t.projects}</h2>
    ${button(url('/projects'), t.allProjects, 'simple')}</div><div class="projects">${cards}</div></section>`;
}

function servicesView({ data, lang, t, locale, header, url, title }) {
  const systems = ['video-surveillance', 'fire-security', 'networks', 'automation'];
  const services = list(data.services).filter((s) => validId(s?.id) && s.title);
  const items = systems.flatMap((id, i) => {
    const service = services.find((s) => s.id === id);
    if (!service) return [];
    const translated = lang === 'hy' ? service : locale.services?.[id] || service;
    return [
      {
        i,
        id,
        title: escape(translated.title || service.title),
        lead: escape(translated.lead || service.lead),
        tags: escape(list(translated.tags || service.tags).join(' · ')),
      },
    ];
  });
  const hotspots = items
    .map(
      ({ i, title }, j) => `<button class="hotspot h${i}${j ? '' : ' active'}"
    aria-pressed="${j === 0}" aria-label="${title}" aria-controls="system-detail" data-card="service${i}">
    <span>${icon[i]}${title}</span><b aria-hidden="true">+</b></button>`,
    )
    .join('');
  const cards = items
    .map(
      ({
        id,
        i,
        title,
        lead,
        tags,
      }) => `<a id="service${i}" class="service" data-lead="${lead}" href="${escape(url('/service?id=' + id))}">
    <div><i>${icon[i]}</i>${up}</div><h3>${title}</h3><p>${tags || lead}</p></a>`,
    )
    .join('');
  const partners = prioritize(
    list(data.technologyPartners).filter((p) => p?.name && photo(p.logo)),
    ['Siemens', 'ABB', 'Hikvision', 'Bosch', 'Cisco', 'Honeywell'],
    'name',
  )
    .slice(0, 6)
    .map((p) => `<img src="${escape(p.logo)}" loading="lazy" alt="${escape(p.name)}">`)
    .join('');
  return `${header}<main class="sky"><div class="wrap split"><div class="lead">
    <div class="kicker">${escape(data.company?.name)} &nbsp; / &nbsp; ${t.country}</div>${title}
    <p id="system-detail" data-more="${t.more}" aria-live="polite">${cards ? t.guide : escape(locale.hero?.lead)}</p>
    <div class="row">${button(url('/request'), t.request)}${button(cards ? '#services' : url('/services'), t.solutions, 'simple')}</div></div>
    <div class="model"><img src="/src/previews/building.webp" width="1500" height="1000" alt="${t.model}">${hotspots}</div></div></main>
    <section class="solutions wrap" id="services"><div class="sectionhead"><h2>${t.ourServices}</h2>
    ${button(url('/services'), t.allServices, 'simple')}</div><div class="services">${cards}</div>
    </section>
    ${partners ? `<section class="partnerband"><div class="wrap">${partners}</div></section>` : ''}`;
}

function render(data, lang, dark, site) {
  const t = labels[lang],
    locale = data.locales?.[lang] || {};
  const design = dark ? 'new1' : 'new2';
  const url = (path) => site + path + (path.includes('?') ? '&' : '?') + 'lang=' + lang;
  const switcher = Object.entries(labels)
    .filter(([code]) => code !== lang)
    .map(([code, label]) => `<a href="/${design}?lang=${code}" lang="${code}">${label.name}</a>`)
    .join('');
  const company = data.company?.name || 'Smart Tech';
  const brand = `<a class="word" href="#top">${mark}<span>${company === 'Smart Tech' ? 'Smart<span>Tech</span>' : escape(company)}</span></a>`;
  const number = String(data.contacts?.phones?.[0]?.number || '').replace(/[^\d+]/g, '');
  const formatted = number.replace(/^\+374(\d{2})(\d{3})(\d{3})$/, '+374 $1 $2 $3');
  const email = escape(data.contacts?.email);
  const nav = locale.nav || {};
  const header = `<header id="top"><div class="wrap bar">${brand}
    <nav id="nav"><a href="${dark ? '#work' : '#services'}">${escape(dark ? nav.projects || t.projects : nav.services || t.services)}</a>
      <a href="${url(dark ? '/services' : '/projects')}">${escape(dark ? nav.services || t.services : nav.projects || t.projects)}</a>
      <a href="${url('/about')}">${escape(nav.about || t.about)}</a><a href="${url('/contact')}">${escape(nav.contact || t.contact)}</a></nav>
    <div class="actions"><details><summary>${globe} ${t.short} <span>⌄</span></summary><div>${switcher}</div></details>
    ${number ? `<a class="headcall" href="tel:${number}" aria-label="${formatted}">${phone}<b>${formatted.replace(/^\+374 /, '0')}</b></a>` : ''}
    <button class="burger" aria-controls="nav" aria-expanded="false" aria-label="${t.menu}">${svg('<path d="M2 6h20M2 12h20M2 18h20"/>')}</button>
    </div></div></header>`;
  const footer = `<footer><div class="wrap">${brand}
    ${number ? `<a href="tel:${number}">${formatted}</a>` : ''}
    ${email ? `<a href="mailto:${email}">${email}</a>` : ''}
    <a class="compare" href="/${dark ? 'new2' : 'new1'}?lang=${lang}">${t.other} ${arrow}</a></div></footer>`;
  const theme = dark ? 'dark' : 'light';
  const heading = t[theme];
  const title = `<h1>${heading[0]}<br><em>${heading[1]}</em></h1>`;
  const page = dark ? projectView : servicesView;
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <meta name="robots" content="noindex,nofollow">
    <link rel="icon" href="/img/icons/smarttech-favicon-32.png">
    <title>${escape(company)} · ${dark ? t.projects : t.services}</title>
    <link rel="stylesheet" href="/src/previews/style.css">
    <script defer src="/src/previews/controls.js"></script></head>
    <body class="${theme}">${page({ data, lang, t, locale, header, url, title })}${footer}</body></html>`;
}

module.exports = function registerPreviews(app, read, { site = '', limiter } = {}) {
  app.get(['/new1', '/new2'], ...(limiter ? [limiter] : []), async (req, res) => {
    const lang = ['en', 'ru'].includes(req.query.lang) ? req.query.lang : 'hy';
    res.set({
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex, nofollow',
      'Content-Language': lang,
      'Content-Security-Policy':
        "default-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'; object-src 'none'",
    });
    try {
      const payload = await read();
      if (payload?.source !== 'mysql' || !payload.collections) throw Error('Unavailable');
      res.type('html').send(render(payload.collections, lang, /^\/new1\/?$/i.test(req.path), site));
    } catch {
      res.status(503).set('Retry-After', '30').type('text').send(labels[lang].unavailable);
    }
  });
};
