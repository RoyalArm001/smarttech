const landings = require("./seo-landings");
const articles = require("./seo-articles");

const siteUrl = "https://smarttechllc.am";
const siteName = "Smart Tech";
const defaultImage = siteUrl + "/img/smart-tech.png";
const defaultOgImage = siteUrl + "/img/smart-tech-og.png";
const imageAlt = "Smart Tech security systems, CCTV, fire alarms, access control and smart building solutions in Armenia";
const lastmod = "2026-12-03";
const googleAnalyticsMeasurementId = "G-1SC80R2NZE";
const yandexVerificationCode = "f75d8ae54fe216ec";
const supportedLanguages = ["hy", "ru", "en"];

function yandexMetrikaId() {
  var raw = String(process.env.YANDEX_METRIKA_ID || process.env.SMARTTECH_YANDEX_METRIKA_ID || "").trim();
  return /^\d{5,12}$/.test(raw) ? raw : "";
}

function metaPixelId() {
  var raw = String(process.env.META_PIXEL_ID || process.env.FACEBOOK_PIXEL_ID || "").trim();
  return /^\d{8,20}$/.test(raw) ? raw : "";
}

function facebookDomainVerification() {
  var raw = String(process.env.FACEBOOK_DOMAIN_VERIFICATION || "").trim();
  return /^[A-Za-z0-9_-]{10,80}$/.test(raw) ? raw : "";
}

const organization = {
  "@type": ["Organization", "LocalBusiness"],
  "@id": siteUrl + "/#organization",
  name: siteName,
  legalName: "Smart Tech LLC",
  alternateName: ["SmartTech LLC", "Smart Tech Armenia", "Սմարթ Տեք"],
  url: siteUrl + "/",
  description: "Smart Tech LLC provides electrical installation, CCTV, fire alarm, access control, network infrastructure and building automation services in Yerevan and across Armenia.",
  logo: defaultImage,
  image: defaultImage,
  email: "info@smarttechllc.am",
  telephone: ["+37477424643", "+37496424643"],
  foundingDate: "2012",
  numberOfEmployees: {
    "@type": "QuantitativeValue",
    minValue: 88,
    unitText: "employees"
  },
  address: {
    "@type": "PostalAddress",
    streetAddress: "10 Vazgen Sargsyan St",
    addressLocality: "Yerevan",
    addressRegion: "Kentron",
    postalCode: "0010",
    addressCountry: "AM"
  },
  geo: {
    "@type": "GeoCoordinates",
    latitude: 40.1763311,
    longitude: 44.5111915
  },
  priceRange: "$$",
  openingHoursSpecification: [
    {
      "@type": "OpeningHoursSpecification",
      dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"],
      opens: "09:00",
      closes: "18:00"
    },
    {
      "@type": "OpeningHoursSpecification",
      dayOfWeek: ["Saturday"],
      opens: "10:00",
      closes: "15:00"
    }
  ],
  areaServed: [
    { "@type": "Country", name: "Armenia" },
    { "@type": "City", name: "Yerevan" }
  ],
  knowsAbout: [
    "CCTV installation",
    "Fire alarm systems",
    "Access control",
    "Structured cabling",
    "Electrical installation",
    "Smart building automation",
    "Security systems",
    "Video surveillance",
    "BMS",
    "Network installation"
  ],
  hasOfferCatalog: {
    "@type": "OfferCatalog",
    name: "Smart Tech engineering services",
    itemListElement: [
      "CCTV and video surveillance",
      "Fire alarm and security systems",
      "Access control and intercom",
      "Structured cabling and Wi-Fi",
      "Electrical installation",
      "Smart building and BMS"
    ].map(function (name, index) {
      return {
        "@type": "Offer",
        position: index + 1,
        itemOffered: {
          "@type": "Service",
          name: name,
          provider: { "@id": siteUrl + "/#organization" },
          areaServed: "Armenia"
        }
      };
    })
  },
  sameAs: [
    "https://www.facebook.com/share/1CYQCeM7jd",
    "https://www.instagram.com/smart_tech_armenia",
    "https://www.tiktok.com/@best_systems",
    "https://t.me/smarttechllc"
  ]
};

const services = [
  "Տեսահսկման համակարգեր",
  "Հրդեհային ազդարարման համակարգեր",
  "Մուտքի վերահսկում և անվտանգություն",
  "Ցանցերի տեղադրում և Wi-Fi ծածկույթ",
  "Էլեկտրամոնտաժային աշխատանքներ",
  "Շենքերի ավտոմատացում և BMS",
  "Համակարգերի մոնիթորինգ և տեխնիկական սպասարկում"
];

const faqItems = [
  {
    question: "Արդյո՞ք կատարում եք չափագրում",
    answer: "Այո, նախնական քննարկումից հետո կարող ենք կազմակերպել մասնագետի այց և տեխնիկական առաջարկ։"
  },
  {
    question: "Ինչքա՞ն է տևում տեղադրումը",
    answer: "Փոքր աշխատանքները սովորաբար տևում են մի քանի օր, իսկ մեծ նախագծերը գնահատվում են ըստ ծավալի։"
  },
  {
    question: "Կատարո՞ւմ եք սպասարկում",
    answer: "Այո, սպասարկում ենք տեղադրված համակարգերը և օգնում ենք կարգաբերման կամ վերանորոգման հարցերում։"
  },
  {
    question: "Որ քաղաքներում եք աշխատում",
    answer: "Գրասենյակը Երևանում է։ Ծառայություններ ենք մատուցում Երևանում և Հայաստանի մարզերում՝ ըստ նախագծի պահանջների։"
  },
  {
    question: "Ի՞նչ ծառայություններ է առաջարկում Smart Tech",
    answer: "Տեսահսկում, հրդեհային ազդանշան, մուտքի վերահսկում, ցանցեր, էլեկտրամոնտաժ, ավտոմատացում, BMS, աուդիո համակարգեր և սպասարկում։"
  }
];

const routeSeo = {
  index: {
    path: "/",
    canonicalPath: "/",
    title: "Smart Tech | Անվտանգության համակարգեր և էլեկտրամոնտաժ Հայաստանում",
    description: "Տեսահսկում, հրդեհային ազդարարում, մուտքի վերահսկում, ցանցեր, էլեկտրամոնտաժ և շենքերի ավտոմատացում Երևանում ու Հայաստանում։ Smart Tech՝ նախագծումից մինչև սպասարկում։",
    pageName: "Անվտանգության և խելացի համակարգերի լուծումներ",
    robots: "index, follow",
    schemaType: "WebPage",
    includeInSitemap: true
  },
  home: {
    path: "/home",
    canonicalPath: "/",
    title: "Smart Tech | Security Systems & Automation in Armenia",
    description: "Professional CCTV, fire alarm, access control, cabling, electrical works and BMS solutions for residential, commercial and industrial projects in Armenia.",
    pageName: "Գլխավոր",
    robots: "index, follow",
    schemaType: "WebPage",
    includeInSitemap: false
  },
  services: {
    path: "/services",
    canonicalPath: "/services",
    title: "Security & Engineering Services in Armenia | Smart Tech",
    description: "CCTV systems, fire alarms, access control, structured cabling, Wi-Fi, electrical installation, smart automation and 24/7 monitoring by Smart Tech in Yerevan, Armenia.",
    pageName: "Ծառայություններ",
    robots: "index, follow",
    schemaType: "CollectionPage",
    includeInSitemap: true
  },
  projects: {
    path: "/projects",
    canonicalPath: "/projects",
    title: "Նախագծեր | Smart Tech",
    description: "Դիտեք Smart Tech-ի իրականացրած նախագծերը՝ բիզնես կենտրոններ, հյուրանոցներ, բնակելի համալիրներ և արդյունաբերական օբյեկտներ անվտանգային ու էլեկտրական համակարգերով։",
    pageName: "Նախագծեր",
    robots: "index, follow",
    schemaType: "CollectionPage",
    includeInSitemap: true
  },
  album: {
    path: "/album",
    canonicalPath: "/album",
    title: "Աշխատանքների ալբոմ | Smart Tech",
    description: "Smart Tech-ի աշխատանքների լուսանկարների ալբոմ՝ ընթացիկ նախագծերով և ավարտված աշխատանքներով երկու հստակ բաժիններում։",
    pageName: "Աշխատանքների ալբոմ",
    robots: "index, follow",
    schemaType: "CollectionPage",
    includeInSitemap: true
  },
  admin: {
    path: "/admin",
    canonicalPath: "/admin",
    title: "Smart Tech Admin",
    description: "Protected Smart Tech administration panel.",
    pageName: "Admin",
    robots: "noindex, nofollow",
    schemaType: "WebPage",
    includeInSitemap: false
  },
  chat: {
    path: "/chat",
    canonicalPath: "/chat",
    title: "AI օգնական | Smart Tech",
    description: "Smart Tech-ի AI օգնականի առանձին էջ՝ ծառայությունների, նախագծերի, գների և կապի հարցերի արագ պատասխանների համար։",
    pageName: "AI օգնական",
    robots: "index, follow",
    schemaType: "WebPage",
    includeInSitemap: true
  },
  "our-jobs": {
    path: "/our-jobs",
    canonicalPath: "/projects",
    title: "Նախագծեր | Smart Tech",
    description: "Smart Tech-ի նախագծերի էջը ցույց է տալիս իրականացված անվտանգային, էլեկտրամոնտաժային և խելացի համակարգերի աշխատանքները։",
    pageName: "Նախագծեր",
    robots: "index, follow",
    schemaType: "CollectionPage",
    includeInSitemap: false
  },
  request: {
    path: "/request",
    canonicalPath: "/request",
    title: "Պատվիրել համակարգերի հաշվարկ | Smart Tech",
    description: "Հավաքեք անվտանգության, տեսահսկման, մուտքի վերահսկման, ցանցերի կամ սպասարկման հայտ և ուղարկեք Smart Tech-ին արագ հաշվարկի համար։",
    pageName: "Պատվիրել",
    robots: "index, follow",
    schemaType: "WebPage",
    includeInSitemap: true
  },
  partners: {
    path: "/partners",
    canonicalPath: "/partners",
    title: "Գործընկերներ | Smart Tech",
    description: "Smart Tech-ի գործընկերները և հաճախորդները ընտրում են անվտանգային, էլեկտրամոնտաժային և ինժեներական լուծումների վստահելի սպասարկում։",
    pageName: "Գործընկերներ",
    robots: "index, follow",
    schemaType: "CollectionPage",
    includeInSitemap: true
  },
  team: {
    path: "/team",
    canonicalPath: "/team",
    title: "Մեր թիմը | Smart Tech",
    description: "Smart Tech-ի թիմում ընդգրկված են նախագծման, ծրագրավորման, տեղադրման և սպասարկման մասնագետներ՝ բիզնեսի համար հուսալի համակարգեր ապահովելու համար։",
    pageName: "Մեր թիմը",
    robots: "index, follow",
    schemaType: "AboutPage",
    includeInSitemap: true
  },
  about: {
    path: "/about",
    canonicalPath: "/about",
    title: "About Smart Tech | Security Company in Armenia",
    description: "Smart Tech is a leading Armenian security systems company specializing in CCTV, fire alarm, access control, BMS, electrical works and engineering solutions since 2012.",
    pageName: "Մեր մասին",
    robots: "index, follow",
    schemaType: "AboutPage",
    includeInSitemap: true
  },
  licenses: {
    path: "/licenses",
    canonicalPath: "/about",
    title: "Certifications & Quality Standards | Smart Tech",
    description: "Learn about Smart Tech quality standards, engineering expertise and technical compliance for security systems, installation and maintenance in Armenia.",
    pageName: "Լիցենզիաներ և որակ",
    robots: "index, follow",
    schemaType: "AboutPage",
    includeInSitemap: false
  },
  contact: {
    path: "/contact",
    canonicalPath: "/contact",
    title: "Contact Smart Tech | Security System Experts in Armenia",
    description: "Request a quote for CCTV, fire alarm, network, access control, electrical works or smart building automation in Yerevan and across Armenia.",
    pageName: "Կապ",
    robots: "index, follow",
    schemaType: "ContactPage",
    includeInSitemap: true
  },
  help: {
    path: "/help",
    canonicalPath: "/help",
    title: "Օգնություն | Smart Tech",
    description: "Իմացեք ինչպես արագ գտնել Smart Tech-ի ծառայությունները, նախագծերը, հայտի ձևը և կապի տվյալները։",
    pageName: "Օգնություն",
    robots: "index, follow",
    schemaType: "WebPage",
    includeInSitemap: false
  },
  faq: {
    path: "/faq",
    canonicalPath: "/faq",
    title: "Հաճախ տրվող հարցեր | Smart Tech",
    description: "Պատասխաններ Smart Tech-ի չափագրման, տեղադրման ժամկետների և սպասարկման մասին հաճախ տրվող հարցերին։",
    pageName: "Հաճախ տրվող հարցեր",
    robots: "index, follow",
    schemaType: "FAQPage",
    includeInSitemap: true
  },
  terms: {
    path: "/terms",
    canonicalPath: "/terms",
    title: "Օգտագործման պայմաններ | Smart Tech",
    description: "Smart Tech կայքի տեղեկատվության օգտագործման հիմնական պայմանները, գների և ժամկետների հաստատման կարգը։",
    pageName: "Օգտագործման պայմաններ",
    robots: "index, follow",
    schemaType: "WebPage",
    includeInSitemap: false
  },
  privacy: {
    path: "/privacy",
    canonicalPath: "/privacy",
    title: "Գաղտնիության քաղաքականություն | Smart Tech",
    description: "Smart Tech-ը օգտագործում է միայն անհրաժեշտ կոնտակտային տվյալները՝ հարցումներին պատասխանելու և կապ հաստատելու համար։",
    pageName: "Գաղտնիության քաղաքականություն",
    robots: "index, follow",
    schemaType: "WebPage",
    includeInSitemap: false
  },
  disclaimer: {
    path: "/disclaimer",
    canonicalPath: "/disclaimer",
    title: "Պատասխանատվության սահմանափակում | Smart Tech",
    description: "Կայքի նյութերի, նկարների և տեխնիկական լուծումների տեղեկատվական բնույթի վերաբերյալ Smart Tech-ի պատասխանատվության սահմանափակումը։",
    pageName: "Պատասխանատվության սահմանափակում",
    robots: "index, follow",
    schemaType: "WebPage",
    includeInSitemap: false
  },
  service: {
    path: "/service",
    canonicalPath: "/service",
    title: "Ծառայության մանրամասներ | Smart Tech",
    description: "Smart Tech-ի ծառայության մանրամասների տեխնիկական էջ։ Հիմնական ծառայությունները տեսեք ծառայությունների էջում։",
    pageName: "Ծառայության մանրամասներ",
    robots: "noindex, follow",
    schemaType: "WebPage",
    includeInSitemap: false
  },
  project: {
    path: "/project",
    canonicalPath: "/project",
    title: "Նախագծի մանրամասներ | Smart Tech",
    description: "Smart Tech-ի նախագծի մանրամասների տեխնիկական էջ։ Իրականացված նախագծերի ամբողջական ցանկը տեսեք նախագծերի էջում։",
    pageName: "Նախագծի մանրամասներ",
    robots: "noindex, follow",
    schemaType: "WebPage",
    includeInSitemap: false
  },
  member: {
    path: "/member",
    canonicalPath: "/member",
    title: "Մասնագետի պրոֆիլ | Smart Tech",
    description: "Smart Tech-ի մասնագետի պրոֆիլի տեխնիկական էջ։ Թիմի ընդհանուր տեղեկատվությունը հասանելի է թիմի էջում։",
    pageName: "Մասնագետի պրոֆիլ",
    robots: "noindex, follow",
    schemaType: "ProfilePage",
    includeInSitemap: false
  },
  landing: {
    path: "/landing",
    canonicalPath: "/landing",
    title: "Ծառայություններ Երևանում | Smart Tech",
    description: "Smart Tech LLC ծառայություններ Երևանում և Հայաստանում։",
    pageName: "Ծառայություններ",
    robots: "noindex, follow",
    schemaType: "WebPage",
    includeInSitemap: false
  },
  blog: {
    path: "/blog",
    canonicalPath: "/blog",
    title: "SEO Բլոգ | Smart Tech",
    description: "Տեսահսկում, անվտանգություն, էլեկտրամոնտաժ և խելացի համակարգեր — մասնագիտական հոդվածներ Smart Tech LLC-ից։",
    pageName: "Բլոգ",
    robots: "index, follow",
    schemaType: "CollectionPage",
    includeInSitemap: true,
    ogImage: defaultImage
  },
  article: {
    path: "/blog/article",
    canonicalPath: "/blog/article",
    title: "Հոդված | Smart Tech",
    description: "Smart Tech LLC մասնագիտական հոդված։",
    pageName: "Հոդված",
    robots: "noindex, follow",
    schemaType: "Article",
    includeInSitemap: false
  },
  calculator: {
    path: "/calculator",
    canonicalPath: "/calculator",
    title: "Տեսահսկման արժեքի հաշվիչ | Smart Tech",
    description: "Հաշվեք տեսահսկման (CCTV) համակարգի մոտավոր արժեքը Հայաստանում՝ ըստ օբյեկտի տիպի, մակերեսի, տեսախցիկների քանակի և արխիվի օրերի։",
    pageName: "Տեսահսկման հաշվիչ",
    robots: "index, follow",
    schemaType: "WebPage",
    includeInSitemap: true
  },
  maintenance: {
    path: "/maintenance",
    canonicalPath: "/maintenance",
    title: "Տեխնիկական սպասարկման փաթեթներ | Smart Tech",
    description: "Տեսահսկման, հրդեհային ազդանշանի և մուտքի վերահսկման ամսական տեխնիկական սպասարկման SLA փաթեթներ բիզնեսի համար Երևանում և Հայաստանում։",
    pageName: "Տեխնիկական սպասարկում",
    robots: "index, follow",
    schemaType: "WebPage",
    includeInSitemap: true
  },
  developers: {
    path: "/developers",
    canonicalPath: "/developers",
    title: "Կառուցապատողների, բանկերի և հյուրանոցների համար | Smart Tech",
    description: "Ինժեներական, էլեկտրական և թույլ հոսանքի համակարգեր կառուցապատողների, բանկերի և հյուրանոցների համար՝ փուլային աշխատանք, երաշխիք և տենդերային փաթեթ։",
    pageName: "Կառուցապատողների համար",
    robots: "index, follow",
    schemaType: "WebPage",
    includeInSitemap: true
  }
};

Object.assign(routeSeo, landings.landingRouteMap());
Object.assign(routeSeo, articles.articleRouteMap());

const localizedRouteMeta = {
  index: {
    ru: {
      title: "Smart Tech | Видеонаблюдение и электромонтаж в Армении",
      description: "Электрика и слаботочные системы под ключ в Ереване и Армении: видеонаблюдение (CCTV), пожарная сигнализация, СКУД, сети, электромонтаж и BMS от Smart Tech.",
      pageName: "Главная"
    },
    en: {
      title: "Smart Tech | Security Systems & Electrical in Armenia",
      description: "Turnkey electrical and low-current systems in Yerevan and Armenia: CCTV, fire alarms, access control, structured cabling, electrical works and BMS by Smart Tech.",
      pageName: "Home"
    }
  },
  services: {
    ru: {
      title: "Инженерные системы и системы безопасности в Армении | Smart Tech",
      description: "Проектирование, монтаж и обслуживание: видеонаблюдение, пожарная сигнализация, СКУД, ЛВС/Wi-Fi, электромонтаж, BMS и мониторинг 24/7 в Ереване.",
      pageName: "Услуги"
    },
    en: {
      title: "Security & Engineering Services in Armenia | Smart Tech",
      description: "Design, supply, installation and maintenance of CCTV, fire alarms, access control, structured cabling, Wi-Fi, electrical installation and BMS in Armenia.",
      pageName: "Services"
    }
  },
  projects: {
    ru: {
      title: "Реализованные проекты | Smart Tech Армения",
      description: "Проекты Smart Tech в Армении: дата-центр ULS, ACBA Bank, Evocabank, Mövenpick, Wyndham Grand, Wildberries, Pallada и другие коммерческие объекты.",
      pageName: "Проекты"
    },
    en: {
      title: "Completed & Active Projects | Smart Tech Armenia",
      description: "Smart Tech engineering projects in Armenia: ULS Data Center, ACBA Bank, Evocabank, Mövenpick, Wyndham Grand, Wildberries, Pallada and more.",
      pageName: "Projects"
    }
  },
  album: {
    ru: {
      title: "Альбом работ | Smart Tech",
      description: "Фотографии выполненных и текущих монтажных работ Smart Tech LLC на объектах в Ереване и регионах Армении.",
      pageName: "Альбом работ"
    },
    en: {
      title: "Work Album | Smart Tech",
      description: "Photo gallery of active and completed electrical, security and engineering installations by Smart Tech LLC in Armenia.",
      pageName: "Work Album"
    }
  },
  chat: {
    ru: {
      title: "AI-ассистент | Smart Tech",
      description: "Онлайн AI-консультант Smart Tech для быстрого подбора систем безопасности, видеонаблюдения, пожарной сигнализации и электромонтажа.",
      pageName: "AI-ассистент"
    },
    en: {
      title: "AI Assistant | Smart Tech",
      description: "Smart Tech online AI consultant for quick guidance on CCTV, fire alarm, access control, networking and electrical systems.",
      pageName: "AI Assistant"
    }
  },
  request: {
    ru: {
      title: "Заказать расчёт систем | Smart Tech",
      description: "Оставьте заявку на выезд инженера и расчёт сметы по видеонаблюдению, пожарной сигнализации, СКУД, сетям и электромонтажу. Ответим в течение 1 часа.",
      pageName: "Заказать расчёт"
    },
    en: {
      title: "Request Project Quote | Smart Tech",
      description: "Request an engineer site survey and commercial estimate for CCTV, fire alarm, access control, networks or electrical works. We reply within 1 hour.",
      pageName: "Request Quote"
    }
  },
  partners: {
    ru: {
      title: "Клиенты и технологические партнёры | Smart Tech",
      description: "Крупные клиенты и мировые бренды оборудования Smart Tech: Hikvision, Dahua, Axis, Bosch, Siemens, Schneider Electric, ABB, Cisco, Honeywell.",
      pageName: "Партнёры"
    },
    en: {
      title: "Clients & Technology Partners | Smart Tech",
      description: "Key clients and global equipment brands delivered by Smart Tech: Hikvision, Dahua, Axis, Bosch, Siemens, Schneider Electric, ABB, Cisco, Honeywell.",
      pageName: "Partners"
    }
  },
  team: {
    ru: {
      title: "Команда инженеров | Smart Tech",
      description: "88 инженеров, проектировщиков, программистов и монтажных специалистов Smart Tech LLC в Ереване.",
      pageName: "Команда"
    },
    en: {
      title: "Engineering Team | Smart Tech",
      description: "Meet Smart Tech LLC specialists in engineering design, project management, security systems, BMS and electrical installation.",
      pageName: "Team"
    }
  },
  about: {
    ru: {
      title: "О компании Smart Tech | Инженерные системы с 2012 года",
      description: "Smart Tech LLC работает с 2012 года: более 100 реализованных объектов, лицензии на проектирование и монтаж, гарантия на работы и оборудование.",
      pageName: "О компании"
    },
    en: {
      title: "About Smart Tech | Security & Engineering Company in Armenia",
      description: "Operating since 2012 with 100+ delivered sites, licensed engineering design and installation, and full warranty support across Armenia.",
      pageName: "About"
    }
  },
  contact: {
    ru: {
      title: "Контакты Smart Tech | Ереван, ул. Вазгена Саргсяна 10",
      description: "Свяжитесь со Smart Tech LLC: +374 77 424 643, +374 96 424 643, info@smarttechllc.am, WhatsApp, Viber. Ереван, ул. Вазгена Саргсяна 10.",
      pageName: "Контакты"
    },
    en: {
      title: "Contact Smart Tech | Yerevan, 10 Vazgen Sargsyan St",
      description: "Contact Smart Tech LLC in Yerevan: +374 77 424 643, +374 96 424 643, info@smarttechllc.am, WhatsApp and Viber. 10 Vazgen Sargsyan St.",
      pageName: "Contact"
    }
  },
  faq: {
    ru: {
      title: "Частые вопросы (FAQ) | Smart Tech",
      description: "Ответы на частые вопросы о замере объекта, сроках монтажа, гарантии и техническом обслуживании систем безопасности Smart Tech.",
      pageName: "FAQ"
    },
    en: {
      title: "Frequently Asked Questions (FAQ) | Smart Tech",
      description: "Answers to common questions about site surveys, installation timelines, warranty and system maintenance by Smart Tech LLC.",
      pageName: "FAQ"
    }
  },
  blog: {
    ru: {
      title: "Блог об инженерных системах и безопасности | Smart Tech",
      description: "Статьи и практические руководства по видеонаблюдению, пожарной сигнализации, СКУД, электромонтажу и умным зданиям в Армении.",
      pageName: "Блог"
    },
    en: {
      title: "Engineering & Security Blog | Smart Tech",
      description: "Technical guides and articles on CCTV, fire safety, access control, electrical installation and smart building automation in Armenia.",
      pageName: "Blog"
    }
  },
  calculator: {
    ru: {
      title: "Калькулятор стоимости видеонаблюдения (CCTV) | Smart Tech",
      description: "Рассчитайте ориентировочную стоимость установки видеонаблюдения в Армении: тип объекта, площадь, число камер, архив и удалённый доступ.",
      pageName: "Калькулятор CCTV"
    },
    en: {
      title: "CCTV Cost Calculator in Armenia | Smart Tech",
      description: "Estimate video surveillance installation cost in AMD based on site type, area, camera count, archive retention days and remote access.",
      pageName: "CCTV Calculator"
    }
  },
  maintenance: {
    ru: {
      title: "Пакеты сервисного обслуживания систем безопасности | Smart Tech",
      description: "Абонентское техническое обслуживание видеонаблюдения, пожарной сигнализации и СКУД в Ереване: регламентные выезды, SLA реагирование и фиксированная цена.",
      pageName: "Сервисное обслуживание"
    },
    en: {
      title: "Security Systems Maintenance SLA Packages | Smart Tech",
      description: "Monthly preventive maintenance plans for CCTV, fire alarm and access control systems in Armenia with guaranteed SLA response times.",
      pageName: "Maintenance"
    }
  },
  developers: {
    ru: {
      title: "Для застройщиков, банков и отелей | Smart Tech",
      description: "Инженерные и слаботочные системы под ключ для девелоперов, банков, отелей и дата-центров: работа по проекту, этапы, гарантия и тендерный пакет.",
      pageName: "Для застройщиков"
    },
    en: {
      title: "For Developers, Banks & Hotels | Smart Tech",
      description: "Turnkey electrical, security and BMS engineering for real estate developers, banks, hotels and data centers — stages, guarantees and tender documentation.",
      pageName: "For Developers"
    }
  }
};

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function normalizePath(pathname) {
  if (!pathname || pathname === "/") return "/";
  var parts = String(pathname).split("?");
  var clean = "/" + parts[0].replace(/^\/+|\/+$/g, "");
  if (clean === "/") {
    return parts.length > 1 && parts[1] ? "/?" + parts.slice(1).join("?") : "/";
  }
  return parts.length > 1 && parts[1] ? clean + "?" + parts.slice(1).join("?") : clean;
}

function absoluteUrl(pathname) {
  var cleanPath = normalizePath(pathname);
  return cleanPath === "/" ? siteUrl + "/" : siteUrl + cleanPath;
}

function normalizeLanguage(lang) {
  var code = String(lang || "hy").trim().toLowerCase();
  return supportedLanguages.indexOf(code) >= 0 ? code : "hy";
}

function localizedUrl(basePath, lang) {
  var code = normalizeLanguage(lang);
  var cleanBase = String(basePath || "/").split("?")[0];
  var base = absoluteUrl(cleanBase);
  if (code === "hy") return base;
  return base + "?lang=" + code;
}

function buildAlternates(basePath) {
  var list = supportedLanguages.map(function (code) {
    return { language: code, url: localizedUrl(basePath, code) };
  });
  list.push({ language: "x-default", url: localizedUrl(basePath, "hy") });
  return list;
}

function getRouteSeo(route, lang) {
  if (route && typeof route === "object") {
    var obj = Object.assign({}, route);
    obj.language = normalizeLanguage(lang || obj.language);
    if (!obj.alternates && !/noindex/i.test(obj.robots || "")) {
      obj.alternates = buildAlternates(obj.canonicalPath || obj.path || "/");
    }
    return obj;
  }
  var key = routeSeo[route] ? route : "index";
  var base = routeSeo[key];
  var code = normalizeLanguage(lang);
  var copy = Object.assign({}, base, { routeKey: key, language: code });
  var baseCanonical = base.canonicalPath || base.path || "/";

  if (code !== "hy") {
    var loc = localizedRouteMeta[key] && localizedRouteMeta[key][code];
    if (loc) {
      copy.title = loc.title;
      copy.description = loc.description;
      copy.pageName = loc.pageName;
    } else if (base.landingSlug) {
      var localizedLanding = landings.getLandingBySlug(base.landingSlug, code);
      if (localizedLanding) {
        var landingSeo = landings.buildLandingRouteSeo(localizedLanding);
        copy.title = landingSeo.title || copy.title;
        copy.description = landingSeo.description || copy.description;
        copy.pageName = landingSeo.pageName || copy.pageName;
      }
    } else if (base.articleSlug) {
      var localizedArticle = articles.getArticleBySlug(base.articleSlug, code);
      if (localizedArticle) {
        var articleSeo = articles.buildArticleRouteSeo(localizedArticle);
        copy.title = articleSeo.title || copy.title;
        copy.description = articleSeo.description || copy.description;
        copy.pageName = articleSeo.pageName || copy.pageName;
      }
    }
    if (!/noindex/i.test(copy.robots || "")) {
      copy.canonicalPath = (baseCanonical === "/" ? "/" : baseCanonical) + "?lang=" + code;
    }
  }

  if (!/noindex/i.test(copy.robots || "")) {
    copy.alternates = buildAlternates(baseCanonical);
  }
  return copy;
}

function serviceItemList(url) {
  return {
    "@type": "ItemList",
    "@id": url + "#services",
    name: "Smart Tech ծառայությունների ուղղություններ",
    itemListElement: services.map(function (name, index) {
      return {
        "@type": "ListItem",
        position: index + 1,
        item: {
          "@type": "Service",
          name: name,
          provider: { "@id": organization["@id"] },
          areaServed: "Armenia"
        }
      };
    })
  };
}

function faqPage(url, items) {
  var list = items || faqItems;
  return {
    "@type": "FAQPage",
    "@id": url + "#faq",
    mainEntity: list.map(function (item) {
      return {
        "@type": "Question",
        name: item.question,
        acceptedAnswer: {
          "@type": "Answer",
          text: item.answer
        }
      };
    })
  };
}

function landingServiceSchema(url, landing) {
  if (!landing) return null;
  return {
    "@type": "Service",
    "@id": url + "#service",
    name: landing.headline,
    description: landing.lead,
    provider: { "@id": organization["@id"] },
    areaServed: [
      { "@type": "City", name: "Yerevan" },
      { "@type": "Country", name: "Armenia" }
    ],
    serviceType: landing.pageName,
    offers: {
      "@type": "Offer",
      url: siteUrl + "/request",
      availability: "https://schema.org/InStock",
      priceCurrency: "AMD",
      seller: { "@id": organization["@id"] }
    }
  };
}

function articleSchema(url, meta, article) {
  if (!article) return null;
  return {
    "@type": "Article",
    "@id": url + "#article",
    headline: article.title || meta.title || article.titleHy,
    description: article.description || meta.description || article.descriptionHy,
    datePublished: article.published,
    dateModified: article.published,
    author: { "@id": organization["@id"] },
    publisher: { "@id": organization["@id"] },
    mainEntityOfPage: { "@id": url + "#webpage" },
    image: article.ogImage || defaultImage,
    inLanguage: meta.language || "hy",
    articleSection: "Engineering systems",
    keywords: article.titleEn
  };
}

function breadcrumbSchema(canonical, crumbs) {
  return {
    "@type": "BreadcrumbList",
    "@id": canonical + "#breadcrumb",
    itemListElement: crumbs.map(function (crumb, index) {
      return {
        "@type": "ListItem",
        position: index + 1,
        name: crumb.name,
        item: crumb.item
      };
    })
  };
}

function structuredData(route, lang) {
  var meta = getRouteSeo(route, lang);
  var canonical = absoluteUrl(meta.canonicalPath || meta.path);
  var pageImage = meta.ogImage || defaultImage;
  var landing = meta.landingSlug ? landings.getLandingBySlug(meta.landingSlug, meta.language) : null;
  var article = meta.articleSlug ? articles.getArticleBySlug(meta.articleSlug, meta.language) : null;
  var routeKey = typeof route === "string" ? route : (meta.routeKey || "");
  var graph = [
    organization,
    {
      "@type": "WebSite",
      "@id": siteUrl + "/#website",
      url: siteUrl + "/",
      name: siteName,
      inLanguage: ["hy", "en", "ru"],
      publisher: { "@id": organization["@id"] },
      potentialAction: {
        "@type": "SearchAction",
        target: siteUrl + "/services?q={search_term_string}",
        "query-input": "required name=search_term_string"
      }
    },
    {
      "@type": meta.schemaType === "Article" ? "WebPage" : (meta.schemaType || "WebPage"),
      "@id": canonical + "#webpage",
      url: canonical,
      name: meta.pageName || meta.title,
      headline: meta.title,
      description: meta.description,
      inLanguage: meta.language || "hy",
      isPartOf: { "@id": siteUrl + "/#website" },
      about: landing ? { "@id": canonical + "#service" } : undefined,
      publisher: { "@id": organization["@id"] },
      primaryImageOfPage: {
        "@type": "ImageObject",
        url: pageImage,
        caption: meta.imageAlt || imageAlt
      },
      dateModified: meta.project ? meta.modified : lastmod
    }
  ];

  if (meta.path !== "/") {
    var crumbLabels = {
      hy: { home: "Գլխավոր", projects: "Նախագծեր", services: "Ծառայություններ", blog: "Բլոգ" },
      en: { home: "Home", projects: "Projects", services: "Services", blog: "Blog" },
      ru: { home: "Главная", projects: "Проекты", services: "Услуги", blog: "Блог" }
    }[meta.language || "hy"];
    var crumbs = [{ name: crumbLabels.home, item: siteUrl + "/" }];
    if (meta.project) {
      crumbs.push({ name: crumbLabels.projects, item: siteUrl + "/projects" });
      crumbs.push({ name: meta.pageName, item: canonical });
    } else if (landing) {
      crumbs.push({ name: crumbLabels.services, item: siteUrl + "/services" });
      crumbs.push({ name: meta.pageName || meta.title, item: canonical });
    } else if (article) {
      crumbs.push({ name: crumbLabels.blog, item: siteUrl + "/blog" });
      crumbs.push({ name: meta.pageName || meta.title, item: canonical });
    } else {
      crumbs.push({ name: meta.pageName || meta.title, item: canonical });
    }
    graph.push(breadcrumbSchema(canonical, crumbs));
  }

  if (routeKey === "services") {
    graph.push(serviceItemList(canonical));
  }

  if (routeKey === "faq" || meta.path === "/faq") {
    graph.push(faqPage(canonical));
  }

  if (landing) {
    var serviceNode = landingServiceSchema(canonical, landing);
    if (serviceNode) graph.push(serviceNode);
    if (landing.faq && landing.faq.length) {
      graph.push(faqPage(canonical, landing.faq));
    }
  }

  if (article) {
    var articleNode = articleSchema(canonical, meta, article);
    if (articleNode) graph.push(articleNode);
    if (article.faq && article.faq.length) {
      graph.push(faqPage(canonical, article.faq));
    }
  }

  if (meta.extraGraph) graph.push(...meta.extraGraph);
  return JSON.stringify({
    "@context": "https://schema.org",
    "@graph": graph.filter(function (node) { return node; })
  }, null, 2).replace(/</g, "\\u003c");
}

function seoHead(route, lang) {
  var meta = getRouteSeo(route, lang);
  var canonical = absoluteUrl(meta.canonicalPath || meta.path);
  var currentUrl = canonical;
  var title = meta.title;
  var description = meta.description;
  var social = meta.socialShare || {};
  var ogDescription = (meta.language === "hy" && social.facebook) ? social.facebook : description;
  var twitterDescription = (meta.language === "hy" && (social.linkedin || social.facebook)) ? (social.linkedin || social.facebook) : description;
  var ogImage = meta.ogImage || defaultOgImage;
  if (ogImage === defaultImage) ogImage = defaultOgImage;
  var ogImageType = /\.jpe?g(\?|$)/i.test(ogImage) ? "image/jpeg" : (/\.webp(\?|$)/i.test(ogImage) ? "image/webp" : "image/png");
  var isDefaultOg = ogImage === defaultOgImage;
  var ogLocaleMap = { hy: "hy_AM", en: "en_US", ru: "ru_RU" };
  var activeOgLocale = ogLocaleMap[meta.language] || "hy_AM";
  var altOgLocales = Object.values(ogLocaleMap).filter(function (loc) { return loc !== activeOgLocale; });
  var fbVerify = facebookDomainVerification();
  var robots = meta.robots || "index, follow";
  if (!/noindex/i.test(robots)) robots += ", max-image-preview:large, max-snippet:-1, max-video-preview:-1";
  var ogType = meta.schemaType === "Article" ? "article" : "website";
  var lines = [
    "  <head>",
    "    <meta charset=\"utf-8\">",
    "    <meta name=\"viewport\" content=\"width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content\">",
    "    <meta name=\"theme-color\" content=\"#101417\">",
    "    <meta name=\"mobile-web-app-capable\" content=\"yes\">",
    "    <meta name=\"apple-mobile-web-app-capable\" content=\"yes\">",
    "    <meta name=\"apple-mobile-web-app-status-bar-style\" content=\"black-translucent\">",
    "    <meta name=\"robots\" content=\"" + escapeHtml(robots) + "\">",
    "    <meta name=\"yandex-verification\" content=\"" + yandexVerificationCode + "\">"
  ];
  if (fbVerify) {
    lines.push("    <meta name=\"facebook-domain-verification\" content=\"" + escapeHtml(fbVerify) + "\">");
  }
  lines.push(
    "    <meta name=\"description\" content=\"" + escapeHtml(description) + "\">",
    "    <link rel=\"canonical\" href=\"" + escapeHtml(canonical) + "\">",
    "    <link rel=\"sitemap\" type=\"application/xml\" href=\"" + siteUrl + "/sitemap.xml\">",
    "    <link rel=\"preconnect\" href=\"https://www.googletagmanager.com\" crossorigin>"
  );
  if (meta.routeKey === "index") {
    lines.push("    <link rel=\"preload\" as=\"image\" href=\"/img/services/cabling_installation.jpg\" fetchpriority=\"high\">");
  }
  lines.push(
    "    <meta property=\"og:type\" content=\"" + ogType + "\">",
    "    <meta property=\"og:locale\" content=\"" + activeOgLocale + "\">"
  );
  altOgLocales.forEach(function (loc) {
    lines.push("    <meta property=\"og:locale:alternate\" content=\"" + loc + "\">");
  });
  lines.push(
    "    <meta property=\"og:site_name\" content=\"" + siteName + "\">",
    "    <meta property=\"og:title\" content=\"" + escapeHtml(title) + "\">",
    "    <meta property=\"og:description\" content=\"" + escapeHtml(ogDescription) + "\">",
    "    <meta property=\"og:url\" content=\"" + escapeHtml(currentUrl) + "\">",
    "    <meta property=\"og:image\" content=\"" + escapeHtml(ogImage) + "\">",
    "    <meta property=\"og:image:secure_url\" content=\"" + escapeHtml(ogImage) + "\">",
    "    <meta property=\"og:image:type\" content=\"" + ogImageType + "\">"
  );
  if (isDefaultOg) {
    lines.push(
      "    <meta property=\"og:image:width\" content=\"1200\">",
      "    <meta property=\"og:image:height\" content=\"630\">"
    );
  }
  lines.push(
    "    <meta property=\"og:image:alt\" content=\"" + escapeHtml(meta.imageAlt || imageAlt) + "\">",
    "    <meta name=\"twitter:card\" content=\"summary_large_image\">",
    "    <meta name=\"twitter:title\" content=\"" + escapeHtml(title) + "\">",
    "    <meta name=\"twitter:description\" content=\"" + escapeHtml(twitterDescription) + "\">",
    "    <meta name=\"twitter:image\" content=\"" + escapeHtml(ogImage) + "\">",
    "    <meta name=\"twitter:image:alt\" content=\"" + escapeHtml(meta.imageAlt || imageAlt) + "\">"
  );
  (meta.alternates || []).forEach(function (item) {
    lines.push('    <link rel="alternate" hreflang="' + escapeHtml(item.language) + '" href="' + escapeHtml(item.url) + '">');
  });

  if (social.instagram) {
    lines.push("    <meta name=\"instagram:title\" content=\"" + escapeHtml(title) + "\">");
    lines.push("    <meta name=\"instagram:description\" content=\"" + escapeHtml(social.instagram) + "\">");
  }
  if (social.linkedin) {
    lines.push("    <meta name=\"linkedin:title\" content=\"" + escapeHtml(title) + "\">");
    lines.push("    <meta name=\"linkedin:description\" content=\"" + escapeHtml(social.linkedin) + "\">");
  }
  if (meta.keywords && meta.keywords.length) {
    lines.push("    <meta name=\"keywords\" content=\"" + escapeHtml(meta.keywords.join(", ")) + "\">");
  }

  lines.push(
    "    <title>" + escapeHtml(title) + "</title>",
    "    <!-- Google tag (gtag.js) -->",
    "    <script async src=\"https://www.googletagmanager.com/gtag/js?id=" + googleAnalyticsMeasurementId + "\"></script>",
    "    <script>",
    "      window.dataLayer = window.dataLayer || [];",
    "      function gtag(){dataLayer.push(arguments);}",
    "      gtag('js', new Date());",
    "      gtag('config', '" + googleAnalyticsMeasurementId + "');",
    "    </script>"
  );

  var ymId = yandexMetrikaId();
  if (ymId) {
    lines.push(
      "    <!-- Yandex.Metrika counter -->",
      "    <script>",
      "      window.SMARTTECH_YM_ID = " + ymId + ";",
      "      (function(m,e,t,r,i,k,a){m[i]=m[i]||function(){(m[i].a=m[i].a||[]).push(arguments)};",
      "      m[i].l=1*new Date();for(var j=0;j<document.scripts.length;j++){if(document.scripts[j].src===r){return;}}",
      "      k=e.createElement(t),a=e.getElementsByTagName(t)[0],k.async=1,k.src=r,a.parentNode.insertBefore(k,a)})",
      "      (window,document,'script','https://mc.yandex.ru/metrika/tag.js','ym');",
      "      ym(" + ymId + ",'init',{clickmap:true,trackLinks:true,accurateTrackBounce:true,webvisor:true});",
      "    </script>"
    );
  }

  var fbPixel = metaPixelId();
  if (fbPixel) {
    lines.push(
      "    <!-- Meta Pixel Code -->",
      "    <script>",
      "      !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?",
      "      n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;",
      "      n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;",
      "      t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script',",
      "      'https://connect.facebook.net/en_US/fbevents.js');",
      "      fbq('init', '" + fbPixel + "');",
      "      fbq('track', 'PageView');",
      "    </script>"
    );
  }

  lines.push(
    "    <script type=\"application/ld+json\">",
    structuredData(meta, meta.language),
    "    </script>",
    "    <style>.floating-messengers{position:fixed;right:20px;bottom:142px;z-index:120;display:flex;flex-direction:column;gap:10px}.floating-msg-btn{display:inline-flex;align-items:center;justify-content:center;width:44px;height:44px;border-radius:50%;color:#fff}.floating-msg-wa{background:#1fa855}.floating-msg-viber{background:#7360f2}.floating-msg-phone{display:none}.floating-msg-btn svg{width:20px;height:20px;flex:0 0 auto}.header-phone-link svg{width:15px;height:15px;flex:0 0 auto}</style>"
  );

  return lines.join("\n") + "\n";
}

var assetVersion = "20261227header";

function applyAssetVersion(html) {
  return String(html || "")
    .replace(
      /(<link\s+rel="stylesheet"\s+href=")((?:\.\.\/|\/)src\/[^"?#]+\.css)(?:\?v=[^"]*)?(")/g,
      "$1$2?v=" + assetVersion + "$3"
    )
    .replace(
      /(<script(?:\s+defer)?\s+src=")((?:\.\.\/|\/)src\/(?!core\/runtime-config\.js)[^"?#]+\.js)(?:\?v=[^"]*)?(")/g,
      "$1$2?v=" + assetVersion + "$3"
    );
}

function applySeo(html, route, lang) {
  var meta = getRouteSeo(route, lang);
  var headStart = html.indexOf("  <head>");
  var resourcesStart = html.indexOf("    <link rel=\"icon\"");
  if (headStart < 0 || resourcesStart < 0 || resourcesStart <= headStart) {
    throw new Error("Could not locate SEO head block for route " + route);
  }
  var result = html.slice(0, headStart) + seoHead(meta, meta.language) + html.slice(resourcesStart);
  result = result.replace(/<html\s+lang="[^"]*">/i, '<html lang="' + escapeHtml(meta.language || "hy") + '">');
  return applyAssetVersion(result);
}

function sitemapXml(additional = [], projects) {
  var urls = Object.keys(routeSeo)
    .map(function (route) {
      return routeSeo[route];
    }).concat(additional)
    .filter(function (meta) {
      return meta.includeInSitemap && !/noindex/i.test(meta.robots || "");
    })
    .map(function (meta) {
      var basePath = meta.canonicalPath || meta.path;
      var alternates = buildAlternates(basePath)
        .map(function (item) {
          return '    <xhtml:link rel="alternate" hreflang="' + escapeHtml(item.language) + '" href="' + escapeHtml(item.url) + '"/>';
        })
        .join("\n");
      return supportedLanguages.map(function (code) {
        return [
          "  <url>",
          "    <loc>" + escapeHtml(localizedUrl(basePath, code)) + "</loc>",
          "    <lastmod>" + lastmod + "</lastmod>",
          alternates,
          "  </url>"
        ].join("\n");
      }).join("\n");
    })
    .join("\n");

  return [
    "<?xml version=\"1.0\" encoding=\"UTF-8\"?>",
    "<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\" xmlns:xhtml=\"http://www.w3.org/1999/xhtml\" xmlns:image=\"http://www.google.com/schemas/sitemap-image/1.1\">",
    urls,
    require('./project-seo').sitemapEntries(projects),
    "</urlset>",
    ""
  ].join("\n");
}

function robotsTxt() {
  return [
    "# Smart Tech LLC robots.txt",
    "# " + siteUrl + "/",
    "# AI Discovery: " + siteUrl + "/llms.txt | " + siteUrl + "/llms-full.txt",
    "",
    "User-agent: *",
    "Allow: /",
    "Disallow: /admin",
    "Disallow: /api/",
    "",
    "User-agent: Yandex",
    "Allow: /",
    "Disallow: /admin",
    "Disallow: /api/",
    "",
    "User-agent: OAI-SearchBot",
    "Allow: /",
    "",
    "User-agent: GPTBot",
    "Allow: /",
    "",
    "User-agent: PerplexityBot",
    "Allow: /",
    "",
    "User-agent: ClaudeBot",
    "Allow: /",
    "",
    "User-agent: Google-Extended",
    "Allow: /",
    "",
    "User-agent: facebookexternalhit",
    "Allow: /",
    "",
    "# Preferred mirror for Yandex Webmaster",
    "Host: smarttechllc.am",
    "",
    "Sitemap: " + siteUrl + "/sitemap.xml",
    "Sitemap: " + siteUrl + "/sitemap-projects.xml",
    ""
  ].join("\n");
}

module.exports = {
  siteUrl,
  routeSeo,
  supportedLanguages,
  assetVersion,
  applyAssetVersion,
  getRouteSeo,
  localizedUrl,
  buildAlternates,
  applySeo,
  sitemapXml,
  robotsTxt
};
