"use strict";

const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const seo = require("./seo-config");
const landings = require("./seo-landings");
const articles = require("./seo-articles");

const rootDir = path.resolve(__dirname, "..");

const SSR_SCRIPT_FILES = [
  "src/core/namespace.js",
  "src/core/utils.js",
  "src/content/company/index.js",
  "src/content/navigation/index.js",
  "src/content/services/index.js",
  "src/content/projects/index.js",
  "src/content/partners/index.js",
  "src/content/team/index.js",
  "src/content/contacts/index.js",
  "src/content/locales/index.js",
  "src/core/i18n.js",
  "src/core/cms-merge.js",
  "src/sections/header/index.js",
  "src/sections/hero/index.js",
  "src/sections/pageHero/index.js",
  "src/sections/home/index.js",
  "src/sections/trustBar/index.js",
  "src/sections/services/index.js",
  "src/sections/projects/index.js",
  "src/sections/album/index.js",
  "src/sections/partners/index.js",
  "src/sections/team/index.js",
  "src/sections/detail/index.js",
  "src/sections/about/index.js",
  "src/sections/contact/index.js",
  "src/sections/chatpage/index.js",
  "src/sections/request/index.js",
  "src/sections/landing/index.js",
  "src/sections/blog/index.js",
  "src/sections/footer/index.js",
  "src/sections/conversion/index.js"
];

let compiledScripts = null;
const templateCache = new Map();
const renderCache = new Map();
const RENDER_CACHE_TTL_MS = 60 * 1000;
const RENDER_CACHE_MAX = 250;

const INFO_PAGES = {
  hy: {
    help: {
      eyebrow: "Օգնություն",
      title: "Ինչպես օգտվել կայքից",
      text: "Արագ գտեք ծառայությունները, նախագծերը և կապի տվյալները։",
      items: [
        { title: "Ծառայություններ", text: "Ծառայությունների էջում կարող եք տեսնել հիմնական ուղղությունները և յուրաքանչյուր համակարգի նկարագրությունը։" },
        { title: "Հայտ", text: "Հայտի էջը և արագ ձևը թույլ են տալիս պատվիրել չափագրում ու նախահաշիվ 1 րոպեում։" },
        { title: "Կապ", text: "Արագ պատասխանի համար զանգահարեք +374 77 424 643 կամ գրեք WhatsApp / Viber-ով։" }
      ]
    },
    faq: {
      eyebrow: "FAQ · Հաճախ տրվող հարցեր",
      title: "Հաճախ տրվող հարցեր Smart Tech-ի մասին",
      text: "Պատասխաններ չափագրման, տեղադրման ժամկետների, երաշխիքի և սպասարկման վերաբերյալ։",
      items: [
        { title: "Արդյո՞ք կատարում եք չափագրում", text: "Այո, նախնական քննարկումից հետո կազմակերպում ենք ինժեների այց և տրամադրում տեխնիկական առաջարկ ու նախահաշիվ։" },
        { title: "Ինչքա՞ն է տևում տեղադրումը", text: "Փոքր աշխատանքները սովորաբար տևում են 2–5 օր, իսկ խոշոր օբյեկտները՝ ըստ շինարարական գրաֆիկի։" },
        { title: "Կատարո՞ւմ եք սպասարկում", text: "Այո, մատուցում ենք ամսական SLA տեխնիկական սպասարկում (Ստարտ, Բիզնես, Կորպորատիվ 24/7)։" },
        { title: "Ո՞ր քաղաքներում եք աշխատում", text: "Գրասենյակը Երևանում է (Վազգեն Սարգսյան 10)։ Աշխատում ենք Երևանում և Հայաստանի ամբողջ տարածքում։" },
        { title: "Ի՞նչ ծառայություններ է առաջարկում Smart Tech", text: "Տեսահսկում (CCTV), հրդեհային ազդանշան, մուտքի վերահսկում (ACS), ցանցեր, էլեկտրամոնտաժ, ավտոմատացում, BMS և աուդիո համակարգեր։" }
      ]
    },
    terms: {
      eyebrow: "Պայմաններ",
      title: "Օգտագործման պայմաններ",
      text: "Smart Tech LLC կայքի տեղեկատվության և գնային հաշվարկների կիրառման պայմանները։",
      items: [
        { title: "Տեղեկատվության բնույթ", text: "Կայքում ներկայացված տվյալները և առցանց հաշվիչի արժեքները նախնական են և հստակեցվում են չափագրումից հետո։" },
        { title: "Պայմանագրային հաստատում", text: "Վերջնական ժամկետները, արժեքը և երաշխիքները ամրագրվում են երկկողմ պայմանագրով։" }
      ]
    },
    privacy: {
      eyebrow: "Գաղտնիություն",
      title: "Գաղտնիության քաղաքականություն",
      text: "Smart Tech LLC-ն պաշտպանում է ձեր կոնտակտային տվյալները և օգտագործում դրանք միայն հայտերին պատասխանելու համար։",
      items: [
        { title: "Տվյալների օգտագործում", text: "Անունը, հեռախոսահամարը և էլ․ հասցեն օգտագործվում են բացառապես տեխնիկական խորհրդատվության և կոմերցիոն առաջարկի համար։" },
        { title: "Անվտանգություն", text: "Մենք չենք փոխանցում հաճախորդների տվյալները երրորդ անձանց։" }
      ]
    },
    disclaimer: {
      eyebrow: "Նշում",
      title: "Պատասխանատվության սահմանափակում",
      text: "Կայքի նյութերը, լուսանկարները և տեխնիկական լուծումները կրում են տեղեկատվական բնույթ։",
      items: [
        { title: "Տեխնիկական փոփոխություններ", text: "Սարքավորումների մոդելները և կոնֆիգուրացիաները ընտրվում են ըստ օբյեկտի տեխնիկական պահանջների։" }
      ]
    }
  },
  ru: {
    help: {
      eyebrow: "Помощь",
      title: "Как пользоваться сайтом Smart Tech",
      text: "Быстрая навигация по услугам, проектам, калькулятору и контактам.",
      items: [
        { title: "Услуги и калькулятор", text: "Изучите направления работ или рассчитайте ориентировочную смету видеонаблюдения на странице /calculator." },
        { title: "Заявка за 1 минуту", text: "Оставьте имя, телефон и тип объекта — инженер свяжется с вами в течение 1 часа в рабочее время." },
        { title: "Контакты", text: "Телефон: +374 77 424 643, +374 96 424 643 · WhatsApp / Viber · Ереван, ул. Вазгена Саргсяна 10." }
      ]
    },
    faq: {
      eyebrow: "FAQ · Частые вопросы",
      title: "Часто задаваемые вопросы о Smart Tech",
      text: "Ответы на вопросы о замере, сроках монтажа, гарантии и обслуживании.",
      items: [
        { title: "Выезжаете ли вы на замер?", text: "Да, после первичного обсуждения инженер выезжает на объект и готовит техническое предложение и смету." },
        { title: "Сколько длится монтаж?", text: "Небольшие объекты занимают 2–5 дней, крупные жилые комплексы и отели выполняются по графику строительства." },
        { title: "Есть ли сервисное обслуживание?", text: "Да, доступны ежемесячные пакеты SLA-обслуживания (Базовый, Бизнес, Корпоративный 24/7)." },
        { title: "В каких городах вы работаете?", text: "Офис находится в Ереване (ул. Вазгена Саргсяна 10). Работаем по Еревану и всей Армении." },
        { title: "Какие системы вы устанавливаете?", text: "Видеонаблюдение (CCTV), пожарная сигнализация, СКУД, ЛВС/Wi-Fi, электромонтаж, автоматизация BMS и аудиосистемы." }
      ]
    },
    terms: {
      eyebrow: "Условия",
      title: "Условия использования сайта",
      text: "Основные правила использования материалов и предварительных расчётов на smarttechllc.am.",
      items: [
        { title: "Предварительные расчёты", text: "Онлайн-калькулятор показывает ориентировочную вилку. Точная смета фиксируется после осмотра объекта." },
        { title: "Договорные обязательства", text: "Сроки, спецификация и гарантия закрепляются в официальном договоре." }
      ]
    },
    privacy: {
      eyebrow: "Конфиденциальность",
      title: "Политика конфиденциальности",
      text: "Smart Tech LLC использует контактные данные исключительно для обработки заявок и связи с клиентами.",
      items: [
        { title: "Обработка заявок", text: "Имя, телефон и параметры объекта нужны только для подготовки коммерческого предложения." },
        { title: "Защита данных", text: "Мы не передаём персональные данные третьим лицам." }
      ]
    },
    disclaimer: {
      eyebrow: "Примечание",
      title: "Ограничение ответственности",
      text: "Материалы сайта носят информационный характер и не являются публичной офертой.",
      items: [
        { title: "Конфигурация систем", text: "Финальный состав оборудования определяется проектом и техническим заданием." }
      ]
    }
  },
  en: {
    help: {
      eyebrow: "Help",
      title: "How to Use Smart Tech Website",
      text: "Quick access to engineering services, projects, CCTV calculator and contacts.",
      items: [
        { title: "Services & Calculator", text: "Explore our engineering solutions or estimate CCTV pricing instantly on /calculator." },
        { title: "Fast Request", text: "Leave your name, phone and object type — our engineer will reply within 1 hour during business hours." },
        { title: "Direct Contact", text: "Call +374 77 424 643 / +374 96 424 643 or message us on WhatsApp / Viber. 10 Vazgen Sargsyan St, Yerevan." }
      ]
    },
    faq: {
      eyebrow: "FAQ · Questions & Answers",
      title: "Frequently Asked Questions",
      text: "Answers regarding site surveys, installation timelines, warranty and maintenance.",
      items: [
        { title: "Do you provide on-site surveys?", text: "Yes, after an initial consultation our engineer visits the site and prepares a detailed technical proposal and quote." },
        { title: "How long does installation take?", text: "Small sites typically take 2–5 days; large commercial, hotel and residential projects follow the construction schedule." },
        { title: "Do you offer maintenance contracts?", text: "Yes, we offer structured monthly SLA maintenance plans (Basic, Business, Enterprise 24/7)." },
        { title: "Which regions do you cover?", text: "Our office is in Yerevan (10 Vazgen Sargsyan St) and we deliver projects across Yerevan and all of Armenia." },
        { title: "What systems does Smart Tech deliver?", text: "CCTV, fire alarm, access control, structured cabling/Wi-Fi, electrical installation, BMS automation and audio systems." }
      ]
    },
    terms: {
      eyebrow: "Terms",
      title: "Terms of Use",
      text: "Key terms governing website information and online cost estimates at smarttechllc.am.",
      items: [
        { title: "Indicative Estimates", text: "Online calculator figures are indicative ranges; exact quotes are confirmed after an engineer survey." },
        { title: "Contract Terms", text: "Final pricing, scope and warranty are formalized in a written contract." }
      ]
    },
    privacy: {
      eyebrow: "Privacy",
      title: "Privacy Policy",
      text: "Smart Tech LLC collects only the contact details required to answer inquiries and prepare proposals.",
      items: [
        { title: "Purpose of Data", text: "Name, phone, email and project details are used solely to respond to your engineering request." },
        { title: "No Third-Party Sharing", text: "We never sell or share customer contact data with third parties." }
      ]
    },
    disclaimer: {
      eyebrow: "Disclaimer",
      title: "Disclaimer",
      text: "Technical descriptions and visuals on this site are provided for informational purposes.",
      items: [
        { title: "Project Specifications", text: "Final equipment models and layouts depend on the specific site requirements and approved design." }
      ]
    }
  }
};

function getCompiledScripts() {
  if (compiledScripts) return compiledScripts;
  compiledScripts = SSR_SCRIPT_FILES.map((relPath) => {
    const fullPath = path.join(rootDir, relPath);
    const code = fs.readFileSync(fullPath, "utf8");
    return new vm.Script(code, { filename: relPath });
  });
  return compiledScripts;
}

function getTemplateHtml(templateName) {
  if (templateCache.has(templateName)) {
    return templateCache.get(templateName);
  }
  const primary = path.join(rootDir, "pages", templateName);
  const fallback = path.join(rootDir, "lib", "page-templates", templateName);
  const target = fs.existsSync(primary) ? primary : fallback;
  const html = fs.readFileSync(target, "utf8");
  templateCache.set(templateName, html);
  return html;
}

function resolveRoute(pathname, searchParams, posts, landingsList) {
  const clean = String(pathname || "/").replace(/\/+$/, "") || "/";
  const id = searchParams ? (searchParams.get("id") || "") : "";

  if (clean === "/" || clean === "/home" || clean === "/index") {
    return { page: "home", seoKey: "index", template: "index.html", id: "" };
  }

  const directRoutes = {
    "/services": { page: "services", seoKey: "services", template: "services.html" },
    "/service": { page: "service", seoKey: "service", template: "service.html" },
    "/projects": { page: "projects", seoKey: "projects", template: "projects.html" },
    "/album": { page: "album", seoKey: "album", template: "album.html" },
    "/chat": { page: "chat", seoKey: "chat", template: "chat.html" },
    "/request": { page: "request", seoKey: "request", template: "request.html" },
    "/partners": { page: "partners", seoKey: "partners", template: "partners.html" },
    "/team": { page: "team", seoKey: "team", template: "team.html" },
    "/member": { page: "member", seoKey: "member", template: "member.html" },
    "/about": { page: "about", seoKey: "about", template: "about.html" },
    "/contact": { page: "contact", seoKey: "contact", template: "contact.html" },
    "/licenses": { page: "licenses", seoKey: "licenses", template: "about.html" },
    "/help": { page: "help", seoKey: "help", template: "about.html" },
    "/faq": { page: "faq", seoKey: "faq", template: "about.html" },
    "/terms": { page: "terms", seoKey: "terms", template: "about.html" },
    "/privacy": { page: "privacy", seoKey: "privacy", template: "about.html" },
    "/disclaimer": { page: "disclaimer", seoKey: "disclaimer", template: "about.html" },
    "/blog": { page: "blog", seoKey: "blog", template: "blog.html" },
    "/calculator": { page: "calculator", seoKey: "calculator", template: "services.html" },
    "/maintenance": { page: "maintenance", seoKey: "maintenance", template: "services.html" },
    "/developers": { page: "developers", seoKey: "developers", template: "about.html" }
  };

  if (directRoutes[clean]) {
    return Object.assign({ id }, directRoutes[clean]);
  }

  const landingSlug = clean.slice(1);
  if ((Array.isArray(landingsList) && landingsList.some(l => l && l.slug === landingSlug)) || landings.getLandingBySlug(landingSlug)) {
    return { page: "landing", seoKey: landingSlug, template: "landing.html", id: landingSlug };
  }

  if (clean.startsWith("/blog/")) {
    const slug = clean.slice("/blog/".length);
    if (articles.getArticleBySlug(slug, undefined, posts)) {
      return { page: "article", seoKey: "blog-" + slug, template: "article.html", id: slug };
    }
  }

  return null;
}

function renderInfoPage(site, page, lang) {
  const e = site.utils.escapeHtml;
  const dict = INFO_PAGES[lang] || INFO_PAGES.hy;
  const content = dict[page] || INFO_PAGES.hy[page] || INFO_PAGES.hy.faq;
  const items = content.items.map((item) => {
    return '<li><strong>' + e(item.title) + '</strong><span>' + e(item.text) + '</span></li>';
  }).join("");
  const quickForm = typeof site.sections.quickLeadForm === "function"
    ? site.sections.quickLeadForm({ id: "quick-lead-" + page, source: "info-" + page })
    : "";

  return [
    site.sections.pageHero({
      eyebrow: content.eyebrow,
      title: content.title,
      text: content.text,
      image: (site.content.company?.heroImages && site.content.company.heroImages[1]) || "/img/smart-tech.png",
      tone: "about"
    }),
    '<section class="section info-page-section">',
      '<div class="container">',
        '<div class="info-page-panel">',
          '<ul class="info-page-list">' + items + '</ul>',
        '</div>',
        quickForm,
      '</div>',
    '</section>'
  ].join("");
}

function renderMainContent(site, routeInfo, lang) {
  const page = routeInfo.page;
  if (page === "home") return site.sections.hero() + site.sections.home();
  if (page === "services") return site.sections.services();
  if (page === "service") return site.sections.serviceDetail(routeInfo.id);
  if (page === "projects") return site.sections.projects();
  if (page === "album") return site.sections.album();
  if (page === "chat") return site.sections.chatPage();
  if (page === "request") return site.sections.request();
  if (page === "partners") return site.sections.partners();
  if (page === "team") return site.sections.team();
  if (page === "member") return site.sections.memberDetail(routeInfo.id);
  if (page === "about" || page === "licenses") return site.sections.about();
  if (page === "contact") return site.sections.contact();
  if (page === "blog") return site.sections.blogIndex();
  if (page === "article") return site.sections.articlePage(routeInfo.id);
  if (page === "landing") return site.sections.landingPage(routeInfo.id);
  if (page === "calculator") return site.sections.calculatorPage();
  if (page === "maintenance") return site.sections.maintenancePage();
  if (page === "developers") return site.sections.developersPage();
  if (["help", "faq", "terms", "privacy", "disclaimer"].includes(page)) {
    return renderInfoPage(site, page, lang);
  }
  return site.sections.hero();
}

function makeRevealsVisible(markup) {
  return String(markup || "").replace(/class="([^"]*)"/g, (_, names) => {
    return 'class="' + names.replace(/\breveal\b/g, "reveal is-visible") + '"';
  });
}

function renderPageHtml(requestUrl, options) {
  options = options || {};
  const urlObj = typeof requestUrl === "string"
    ? new URL(requestUrl, seo.siteUrl)
    : requestUrl;
  const posts = options.supabaseData?.collections?.seoArticles;
  const landingsList = options.supabaseData?.collections?.seoLandings;
  const routeInfo = resolveRoute(urlObj.pathname, urlObj.searchParams, posts, landingsList);
  if (!routeInfo) return null;

  const rawLang = (urlObj.searchParams && urlObj.searchParams.get("lang")) || options.lang || "hy";
  const lang = seo.supportedLanguages.includes(String(rawLang).toLowerCase()) ? String(rawLang).toLowerCase() : "hy";
  const dataVersion = (options.supabaseData && options.supabaseData.updatedAt) || "bundled";
  const cacheKey = [routeInfo.page, routeInfo.seoKey, routeInfo.id, lang, dataVersion].join("|");

  if (!options.bypassCache) {
    const cached = renderCache.get(cacheKey);
    if (cached && Date.now() - cached.savedAt < RENDER_CACHE_TTL_MS) {
      return cached.html;
    }
  }

  const search = urlObj.search || (lang !== "hy" ? "?lang=" + lang : "");
  const fakeWindow = {
    location: {
      protocol: "https:",
      hostname: "smarttechllc.am",
      origin: seo.siteUrl,
      pathname: urlObj.pathname || "/",
      search: search,
      hash: ""
    },
    localStorage: {
      getItem: () => lang,
      setItem: () => {}
    },
    SmartTechSeoLandings: landingsList || landings.landingPages,
    SmartTechSeoArticles: posts || articles.articles,
    SmartTechSeoDistricts: landings.yerevanDistricts
  };
  fakeWindow.window = fakeWindow;

  const context = vm.createContext({
    window: fakeWindow,
    URL,
    URLSearchParams,
    console: { log() {}, warn() {}, error() {} }
  });

  const scripts = getCompiledScripts();
  for (const script of scripts) {
    script.runInContext(context);
  }

  const site = fakeWindow.SmartTech;
  if (site.i18n && typeof site.i18n.setLanguage === "function") {
    site.i18n.setLanguage(lang);
  }
  if (options.supabaseData && site.cms && typeof site.cms.apply === "function") {
    try {
      site.cms.apply(options.supabaseData);
    } catch (e) {
      // Fallback to bundled content cleanly if live CMS merge throws
    }
  }

  const headerHtml = site.sections.header ? site.sections.header() : "";
  const mainHtml = makeRevealsVisible(renderMainContent(site, routeInfo, lang));
  const footerHtml = site.sections.footer ? site.sections.footer() : "";
  const messengersHtml = site.sections.floatingMessengers ? site.sections.floatingMessengers() : "";

  const baseTemplate = getTemplateHtml(routeInfo.template);
  const overrides = options.supabaseData?.collections?.seo?.[lang]?.[routeInfo.seoKey];
  const meta = posts && routeInfo.page === 'article'
    ? articles.buildArticleRouteSeo(articles.getArticleBySlug(routeInfo.id, lang, posts))
    : seo.getRouteSeo(routeInfo.seoKey, lang);
  if (overrides) {
    meta.title = overrides.title;
    meta.description = overrides.description;
  }
  let html = seo.applySeo(baseTemplate, meta, lang);
  html = html.replace(/(href|src)=(["'])\.\.\//g, "$1=$2/");
  html = html.replace(
    /<header id="site-header" class="site-header"><\/header>/,
    '<header id="site-header" class="site-header">' + headerHtml + "</header>"
  );
  html = html.replace(
    /<main id="site-main">[\s\S]*?<\/main>/,
    '<main id="site-main">' + mainHtml + "</main>"
  );
  html = html.replace(
    /<footer id="site-footer"><\/footer>/,
    '<footer id="site-footer">' + footerHtml + "</footer>" + messengersHtml
  );
  if (options.supabaseData && options.supabaseData.collections) {
    const ssrJson = JSON.stringify({
      source: options.supabaseData.source || "mysql",
      updatedAt: options.supabaseData.updatedAt || null,
      collections: options.supabaseData.collections
    }).replace(/</g, "\\u003c");
    html = html.replace(
      "</head>",
      '<script type="application/json" id="cms-ssr-data">' + ssrJson + "</script>\n</head>"
    );
  }

  if (renderCache.size >= RENDER_CACHE_MAX) {
    const firstKey = renderCache.keys().next().value;
    if (firstKey) renderCache.delete(firstKey);
  }
  renderCache.set(cacheKey, { html, savedAt: Date.now() });
  return html;
}

function clearCache() {
  renderCache.clear();
}

module.exports = {
  resolveRoute,
  renderPageHtml,
  clearCache
};
