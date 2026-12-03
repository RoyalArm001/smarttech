(function (site) {
  var WHATSAPP_PHONE = "37477424643";
  var VIBER_PHONE = "+37477424643";
  var PRIMARY_PHONE_DISPLAY = "+374 77 424 643";
  var PRIMARY_PHONE_TEL = "+37477424643";

  function lang() {
    return (site.i18n && site.i18n.language) || "hy";
  }

  function pick(dict) {
    var code = lang();
    return dict[code] || dict.hy || dict.en;
  }

  function trackGoal(goalName, params) {
    try {
      if (typeof window !== "undefined" && typeof window.gtag === "function") {
        window.gtag("event", goalName, params || {});
      }
    } catch (e) {}
    try {
      if (typeof window !== "undefined" && typeof window.ym === "function" && window.SMARTTECH_YM_ID) {
        window.ym(window.SMARTTECH_YM_ID, "reachGoal", goalName, params || {});
      }
    } catch (e) {}
    try {
      if (typeof window !== "undefined" && typeof window.fbq === "function") {
        if (goalName === "form_submit") window.fbq("track", "Lead", params || {});
        else if (goalName === "phone_click" || goalName === "whatsapp_click" || goalName === "viber_click") window.fbq("track", "Contact", params || {});
        else window.fbq("trackCustom", goalName, params || {});
      }
    } catch (e) {}
  }

  site.trackGoal = trackGoal;

  function whatsappUrl(message) {
    var base = "https://wa.me/" + WHATSAPP_PHONE;
    return message ? base + "?text=" + encodeURIComponent(message) : base;
  }

  function viberUrl() {
    return "viber://chat?number=" + encodeURIComponent(VIBER_PHONE);
  }

  site.sections.floatingMessengers = function floatingMessengers() {
    var copy = pick({
      hy: { aria: "Արագ կապ WhatsApp և Viber", wa: "Գրել WhatsApp-ով", vb: "Գրել Viber-ով", call: "Զանգել Smart Tech" },
      ru: { aria: "Быстрая связь WhatsApp и Viber", wa: "Написать в WhatsApp", vb: "Написать в Viber", call: "Позвонить в Smart Tech" },
      en: { aria: "Quick contact WhatsApp and Viber", wa: "Chat on WhatsApp", vb: "Chat on Viber", call: "Call Smart Tech" }
    });
    var e = site.utils.escapeHtml;
    return '' +
      '<div class="floating-messengers" role="region" aria-label="' + e(copy.aria) + '">' +
        '<a class="floating-msg-btn floating-msg-wa" href="' + e(whatsappUrl()) + '" target="_blank" rel="noopener noreferrer" data-track-goal="whatsapp_click" aria-label="' + e(copy.wa) + '" title="' + e(copy.wa) + '">' +
          '<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2Zm5.76 14.08c-.24.68-1.41 1.3-1.95 1.38-.5.07-1.14.1-1.84-.12-.43-.14-.98-.32-1.69-.63-2.97-1.28-4.91-4.27-5.06-4.47-.15-.2-1.21-1.61-1.21-3.07 0-1.46.77-2.18 1.04-2.48.27-.3.59-.37.79-.37h.57c.18 0 .43-.07.67.51.25.6.84 2.06.92 2.21.07.15.12.32.02.52-.1.2-.15.32-.3.5-.15.17-.31.39-.45.52-.15.15-.3.31-.13.61.17.3.77 1.27 1.65 2.06 1.13 1.01 2.09 1.32 2.39 1.47.3.15.47.12.64-.07.18-.2.74-.87.94-1.16.2-.3.4-.25.67-.15.27.1 1.73.82 2.03.97.3.15.5.22.57.35.07.12.07.72-.17 1.4Z"/></svg>' +
          '<span class="visually-hidden">WhatsApp</span>' +
        '</a>' +
        '<a class="floating-msg-btn floating-msg-viber" href="' + e(viberUrl()) + '" target="_blank" rel="noopener noreferrer" data-track-goal="viber_click" aria-label="' + e(copy.vb) + '" title="' + e(copy.vb) + '">' +
          '<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12.2 2C6.8 2 3 5.5 3 10.6c0 2.7 1.1 5 3.1 6.5V21l3.6-2c.8.2 1.6.3 2.5.3 5.4 0 9.2-3.5 9.2-8.7C21.4 5.5 17.6 2 12.2 2Zm4.7 12.1c-.2.6-1.2 1.2-1.7 1.2-.4.1-1 .1-1.8-.2-2.6-1-4.8-3.1-5.8-5.7-.3-.8-.3-1.4-.2-1.8.1-.5.7-1.4 1.2-1.6.3-.1.6 0 .8.2l1.2 1.6c.2.3.1.6-.1.9l-.5.6c-.1.2-.1.4 0 .6.6 1.1 1.6 2.1 2.7 2.7.2.1.4.1.6 0l.6-.5c.3-.2.6-.3.9-.1l1.6 1.2c.3.2.4.6.2.9Z"/></svg>' +
          '<span class="visually-hidden">Viber</span>' +
        '</a>' +
        '<a class="floating-msg-btn floating-msg-phone" href="tel:' + e(PRIMARY_PHONE_TEL) + '" data-track-goal="phone_click" aria-label="' + e(copy.call) + '" title="' + e(PRIMARY_PHONE_DISPLAY) + '">' +
          '<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M6.62 10.79a15.05 15.05 0 0 0 6.59 6.59l2.2-2.2a1 1 0 0 1 1.01-.24c1.12.37 2.33.57 3.58.57a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1C10.61 21 3 13.39 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1.02l-2.2 2.2Z"/></svg>' +
        '</a>' +
      '</div>';
  };

  site.sections.quickLeadForm = function quickLeadForm(options) {
    options = options || {};
    var e = site.utils.escapeHtml;
    var copy = pick({
      hy: {
        title: options.title || "Պատվիրել ինժեների այց կամ արագ հաշվարկ",
        promise: "Կպատասխանենք 1 ժամվա ընթացքում աշխատանքային ժամերին",
        nameLabel: "Ձեր անունը",
        namePh: "Օրինակ՝ Արամ",
        phoneLabel: "Հեռախոսահամար",
        phonePh: "+374 XX XXX XXX",
        typeLabel: "Օբյեկտի տիպը",
        submit: options.submitLabel || "Ուղարկել հայտը",
        wa: "Գրել WhatsApp-ով",
        types: [
          "Գրասենյակ / Բանկ",
          "Հյուրանոց / Ռեստորան",
          "Բնակելի համալիր / Կառուցապատող",
          "Պահեստ / Արտադրամաս",
          "Առևտրային տարածք / Խանութ",
          "Առանձնատուն / Բնակարան"
        ]
      },
      ru: {
        title: options.title || "Заказать выезд инженера и расчёт сметы",
        promise: "Ответим в течение 1 часа в рабочее время",
        nameLabel: "Ваше имя",
        namePh: "Например: Армен",
        phoneLabel: "Телефон",
        phonePh: "+374 XX XXX XXX",
        typeLabel: "Тип объекта",
        submit: options.submitLabel || "Отправить заявку",
        wa: "Написать в WhatsApp",
        types: [
          "Офис / Банк",
          "Отель / Ресторан",
          "Жилой комплекс / Застройщик",
          "Склад / Производство",
          "Торговый объект / Магазин",
          "Частный дом / Квартира"
        ]
      },
      en: {
        title: options.title || "Request Engineer Visit & Estimate",
        promise: "We will reply within 1 hour during business hours",
        nameLabel: "Your name",
        namePh: "e.g., Aram",
        phoneLabel: "Phone number",
        phonePh: "+374 XX XXX XXX",
        typeLabel: "Object type",
        submit: options.submitLabel || "Send request",
        wa: "Chat on WhatsApp",
        types: [
          "Office / Bank",
          "Hotel / Hospitality",
          "Residential Complex / Developer",
          "Warehouse / Industrial",
          "Retail / Commercial",
          "House / Apartment"
        ]
      }
    });

    var source = options.source || "quick-lead";
    var formId = options.id || ("quick-lead-" + source);
    var typeOptions = copy.types.map(function (item) {
      return '<option value="' + e(item) + '">' + e(item) + "</option>";
    }).join("");

    return '' +
      '<div class="quick-lead-card reveal" data-quick-lead-wrap>' +
        '<div class="quick-lead-head">' +
          '<h3>' + e(copy.title) + '</h3>' +
          '<p class="quick-lead-promise">' + e(copy.promise) + '</p>' +
        '</div>' +
        '<form class="quick-lead-form" id="' + e(formId) + '" data-quick-lead-form data-lead-source="' + e(source) + '" novalidate>' +
          '<input type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true" hidden>' +
          '<input type="hidden" name="details" value="' + e(options.prefillDetails || "") + '" data-quick-lead-details>' +
          '<div class="quick-lead-fields">' +
            '<label>' +
              '<span>' + e(copy.nameLabel) + '</span>' +
              '<input type="text" name="name" autocomplete="name" placeholder="' + e(copy.namePh) + '" minlength="2" maxlength="120" required>' +
            '</label>' +
            '<label>' +
              '<span>' + e(copy.phoneLabel) + '</span>' +
              '<input type="tel" name="phone" autocomplete="tel" placeholder="' + e(copy.phonePh) + '" maxlength="40" required>' +
            '</label>' +
            '<label>' +
              '<span>' + e(copy.typeLabel) + '</span>' +
              '<select name="objectType">' + typeOptions + '</select>' +
            '</label>' +
          '</div>' +
          '<div class="quick-lead-actions">' +
            '<button type="submit" class="button button-primary">' + e(copy.submit) + '</button>' +
            '<a class="button button-whatsapp" href="' + e(whatsappUrl()) + '" target="_blank" rel="noopener noreferrer" data-track-goal="whatsapp_click">' + e(copy.wa) + '</a>' +
          '</div>' +
          '<p class="quick-lead-status" role="status" aria-live="polite" data-quick-lead-status></p>' +
        '</form>' +
      '</div>';
  };

  site.sections.majorClientsStrip = function majorClientsStrip() {
    var e = site.utils.escapeHtml;
    var copy = pick({
      hy: {
        eyebrow: "Մեզ վստահում են առաջատարները",
        title: "Խոշոր պատվիրատուներ և թվեր",
        stats: [
          { value: "14+", label: "տարի շուկայում (2012-ից)" },
          { value: "100+", label: "հանձնված խոշոր օբյեկտ" },
          { value: "88", label: "ինժեներ և տեխնիկական մասնագետ" },
          { value: "24/7", label: "տեխնիկական սպասարկում և SLA" }
        ],
        links: [
          { href: "/developers", label: "Կառուցապատողների համար" },
          { href: "/calculator", label: "Տեսահսկման հաշվիչ" },
          { href: "/maintenance", label: "Սպասարկման փաթեթներ" }
        ]
      },
      ru: {
        eyebrow: "Нам доверяют лидеры рынка",
        title: "Ключевые заказчики и цифры Smart Tech",
        stats: [
          { value: "14+", label: "лет на рынке (с 2012 года)" },
          { value: "100+", label: "сданных объектов в Армении" },
          { value: "88", label: "инженеров и прорабов в штате" },
          { value: "24/7", label: "сервисная поддержка и SLA" }
        ],
        links: [
          { href: "/developers", label: "Для застройщиков и банков" },
          { href: "/calculator", label: "Калькулятор CCTV" },
          { href: "/maintenance", label: "Сервисное обслуживание" }
        ]
      },
      en: {
        eyebrow: "Trusted by industry leaders",
        title: "Major Clients & Key Numbers",
        stats: [
          { value: "14+", label: "years on market (since 2012)" },
          { value: "100+", label: "delivered engineering sites" },
          { value: "88", label: "in-house engineers & technicians" },
          { value: "24/7", label: "monitoring & SLA support" }
        ],
        links: [
          { href: "/developers", label: "For Developers & Banks" },
          { href: "/calculator", label: "CCTV Calculator" },
          { href: "/maintenance", label: "Maintenance Plans" }
        ]
      }
    });

    var clients = [
      { name: "ULS Data Center", sector: "Data Center", href: "/project/uls-data-center" },
      { name: "ACBA Bank", sector: "Banking", href: "/project/acba-sebastia" },
      { name: "Evocabank", sector: "Banking", href: "/project/evocabank" },
      { name: "Mövenpick Hotel", sector: "Hospitality", href: "/project/movenpick-hotel" },
      { name: "Wyndham Grand", sector: "Hospitality", href: "/project/wyndham" },
      { name: "Wildberries", sector: "Logistics", href: "/project/wildberries" },
      { name: "Pallada Tsaghkadzor", sector: "Development", href: "/project/pallada-tsaghkadzor" },
      { name: "Dalan Technopark", sector: "Business Center", href: "/project/dalan" }
    ];

    var clientCards = clients.map(function (c) {
      return '' +
        '<a class="major-client-pill" href="' + e(c.href) + '">' +
          '<strong>' + e(c.name) + '</strong>' +
          '<span>' + e(c.sector) + '</span>' +
        '</a>';
    }).join("");

    var statCards = copy.stats.map(function (s) {
      return '' +
        '<div class="major-stat-card">' +
          '<strong>' + e(s.value) + '</strong>' +
          '<span>' + e(s.label) + '</span>' +
        '</div>';
    }).join("");

    var toolLinks = copy.links.map(function (l) {
      return '<a class="button button-secondary" href="' + e(l.href) + '">' + e(l.label) + '</a>';
    }).join("");

    return '' +
      '<section class="section major-clients-section" aria-label="' + e(copy.title) + '">' +
        '<div class="container">' +
          '<div class="major-clients-head">' +
            '<div>' +
              '<span class="eyebrow">' + e(copy.eyebrow) + '</span>' +
              '<h2 class="section-title">' + e(copy.title) + '</h2>' +
            '</div>' +
            '<div class="major-clients-tools">' + toolLinks + '</div>' +
          '</div>' +
          '<div class="major-clients-grid">' + clientCards + '</div>' +
          '<div class="major-stats-grid">' + statCards + '</div>' +
        '</div>' +
      '</section>';
  };

  site.sections.calculatorPage = function calculatorPage() {
    var e = site.utils.escapeHtml;
    var copy = pick({
      hy: {
        eyebrow: "Առցանց հաշվիչ · CCTV",
        title: "Տեսահսկման համակարգի արժեքի հաշվիչ",
        text: "Ստացեք տեսահսկման սարքավորումների և մոնտաժի նախնական գնային միջակայքը դրամով՝ 1 րոպեում։",
        objectLabel: "Օբյեկտի տիպը",
        areaLabel: "Օբյեկտի մակերեսը (մ²)",
        camerasLabel: "Տեսախցիկների քանակը",
        archiveLabel: "Արխիվի պահպանման տևողությունը (օր)",
        tierLabel: "Տեսախցիկների դասը",
        remoteLabel: "Հեռահար դիտում հեռախոսով և ցանցային կարգավորում",
        remoteYes: "Այո, անհրաժեշտ է",
        remoteNo: "Միայն տեղային դիտում",
        tierStandard: "Ստանդարտ IP 2–4MP (գրասենյակ, խանութ)",
        tierPro: "Պրոֆեսիոնալ 4–8MP ColorVu / AcuSense (գիշերային գունավոր, վերլուծություն)",
        resultTitle: "Նախնական գնահատված արժեքը",
        currency: "դրամ",
        from: "սկսած",
        to: "մինչև",
        breakdownEquip: "Սարքավորումներ (տեսախցիկներ, NVR, HDD, PoE)",
        breakdownWork: "Մալուխավորում, մոնտաժ և կարգաբերում",
        disclaimer: "Հաշվարկը կողմնորոշիչ է։ Ճշգրիտ նախահաշիվը տրամադրվում է ինժեների չափագրումից հետո։",
        ctaBtn: "Ստանալ ճշգրիտ նախահաշիվ",
        formTitle: "Ստանալ ճշգրիտ նախահաշիվ այս պարամետրերով",
        objects: [
          { value: "office", label: "Գրասենյակ / Բանկ", mult: 1.0 },
          { value: "retail", label: "Խանութ / Առևտրային տարածք", mult: 1.0 },
          { value: "hotel", label: "Հյուրանոց / Ռեստորան", mult: 1.15 },
          { value: "warehouse", label: "Պահեստ / Արտադրամաս", mult: 1.25 },
          { value: "residential", label: "Բնակելի համալիր / Առանձնատուն", mult: 1.1 }
        ]
      },
      ru: {
        eyebrow: "Онлайн-калькулятор · CCTV",
        title: "Калькулятор стоимости видеонаблюдения",
        text: "Рассчитайте ориентировочную вилку стоимости оборудования и монтажа видеонаблюдения в драмах за 1 минуту.",
        objectLabel: "Тип объекта",
        areaLabel: "Площадь объекта (м²)",
        camerasLabel: "Количество камер",
        archiveLabel: "Хранение архива (дней)",
        tierLabel: "Класс оборудования",
        remoteLabel: "Удалённый доступ с телефона / интернета",
        remoteYes: "Да, нужен удалённый доступ",
        remoteNo: "Только локальный просмотр",
        tierStandard: "Стандарт IP 2–4MP (офис, магазин)",
        tierPro: "Профессионал 4–8MP ColorVu / AcuSense (ночной цвет, аналитика)",
        resultTitle: "Ориентировочная стоимость под ключ",
        currency: "драм",
        from: "от",
        to: "до",
        breakdownEquip: "Оборудование (камеры, NVR, HDD, PoE)",
        breakdownWork: "Кабель, монтаж и пусконаладка",
        disclaimer: "Расчёт ориентировочный. Точная смета фиксируется после выезда инженера на объект.",
        ctaBtn: "Получить точную смету",
        formTitle: "Получить точную смету по вашим параметрам",
        objects: [
          { value: "office", label: "Офис / Банк", mult: 1.0 },
          { value: "retail", label: "Магазин / Торговый объект", mult: 1.0 },
          { value: "hotel", label: "Отель / Ресторан", mult: 1.15 },
          { value: "warehouse", label: "Склад / Производство", mult: 1.25 },
          { value: "residential", label: "Жилой комплекс / Дом", mult: 1.1 }
        ]
      },
      en: {
        eyebrow: "Online Estimator · CCTV",
        title: "CCTV Video Surveillance Cost Calculator",
        text: "Get an instant estimated price range in AMD for IP cameras, NVR archive storage and turnkey installation.",
        objectLabel: "Object type",
        areaLabel: "Area (m²)",
        camerasLabel: "Number of cameras",
        archiveLabel: "Archive retention (days)",
        tierLabel: "Camera class",
        remoteLabel: "Remote mobile viewing & network setup",
        remoteYes: "Yes, remote viewing needed",
        remoteNo: "Local viewing only",
        tierStandard: "Standard IP 2–4MP (office, retail)",
        tierPro: "Pro 4–8MP ColorVu / AcuSense (night color, AI analytics)",
        resultTitle: "Estimated turnkey price range",
        currency: "AMD",
        from: "from",
        to: "to",
        breakdownEquip: "Equipment (cameras, NVR, HDD, PoE)",
        breakdownWork: "Cabling, installation & commissioning",
        disclaimer: "This is an indicative estimate. Final pricing is confirmed after an engineer site survey.",
        ctaBtn: "Get exact quote",
        formTitle: "Get an exact quote with these parameters",
        objects: [
          { value: "office", label: "Office / Bank", mult: 1.0 },
          { value: "retail", label: "Retail / Shop", mult: 1.0 },
          { value: "hotel", label: "Hotel / Hospitality", mult: 1.15 },
          { value: "warehouse", label: "Warehouse / Industrial", mult: 1.25 },
          { value: "residential", label: "Residential Complex / House", mult: 1.1 }
        ]
      }
    });

    var objOpts = copy.objects.map(function (o) {
      return '<option value="' + e(o.value) + '" data-mult="' + o.mult + '">' + e(o.label) + "</option>";
    }).join("");

    return '' +
      site.sections.pageHero({
        eyebrow: copy.eyebrow,
        title: copy.title,
        text: copy.text,
        image: "/img/services/installation_surveillance_systems.jpg",
        tone: "services"
      }) +
      '<section class="section calc-section">' +
        '<div class="container calc-layout">' +
          '<div class="calc-panel" data-cctv-calculator>' +
            '<div class="calc-controls">' +
              '<label><span>' + e(copy.objectLabel) + '</span><select data-calc="object">' + objOpts + '</select></label>' +
              '<label><span>' + e(copy.areaLabel) + ': <strong data-calc-val="area">200 m²</strong></span><input type="range" min="30" max="5000" step="10" value="200" data-calc="area"></label>' +
              '<label><span>' + e(copy.camerasLabel) + ': <strong data-calc-val="cameras">8</strong></span><input type="range" min="2" max="64" step="1" value="8" data-calc="cameras"></label>' +
              '<label><span>' + e(copy.archiveLabel) + '</span><select data-calc="archive"><option value="7">7</option><option value="14">14</option><option value="30" selected>30</option><option value="60">60</option></select></label>' +
              '<label><span>' + e(copy.tierLabel) + '</span><select data-calc="tier"><option value="standard">' + e(copy.tierStandard) + '</option><option value="pro">' + e(copy.tierPro) + '</option></select></label>' +
              '<label><span>' + e(copy.remoteLabel) + '</span><select data-calc="remote"><option value="yes" selected>' + e(copy.remoteYes) + '</option><option value="no">' + e(copy.remoteNo) + '</option></select></label>' +
            '</div>' +
            '<div class="calc-summary">' +
              '<span class="eyebrow">' + e(copy.resultTitle) + '</span>' +
              '<div class="calc-price-range" data-calc-output="range">' + e(copy.from) + ' <strong>540,000</strong> ' + e(copy.to) + ' <strong>710,000</strong> ' + e(copy.currency) + '</div>' +
              '<ul class="calc-breakdown">' +
                '<li><span>' + e(copy.breakdownEquip) + '</span><strong data-calc-output="equip">360,000 – 470,000 ' + e(copy.currency) + '</strong></li>' +
                '<li><span>' + e(copy.breakdownWork) + '</span><strong data-calc-output="work">180,000 – 240,000 ' + e(copy.currency) + '</strong></li>' +
              '</ul>' +
              '<p class="calc-disclaimer">' + e(copy.disclaimer) + '</p>' +
              '<a class="button button-primary" href="#calc-lead-form" data-calc-apply>' + e(copy.ctaBtn) + '</a>' +
            '</div>' +
          '</div>' +
          '<div id="calc-lead-form" class="calc-lead-wrap">' +
            site.sections.quickLeadForm({
              id: "quick-lead-calculator",
              source: "cctv-calculator",
              title: copy.formTitle,
              submitLabel: copy.ctaBtn,
              prefillDetails: "CCTV Calculator: 8 cameras, 200 m2, 30 days archive"
            }) +
          '</div>' +
        '</div>' +
      '</section>';
  };

  site.sections.maintenancePage = function maintenancePage() {
    var e = site.utils.escapeHtml;
    var copy = pick({
      hy: {
        eyebrow: "Տեխնիկական սպասարկում · SLA",
        title: "Անվտանգության համակարգերի աբոնենտային սպասարկում",
        text: "Տեսահսկման, հրդեհային ազդանշանի և մուտքի վերահսկման կանոնավոր տեխնիկական սպասարկում՝ երաշխավորված արձագանքման ժամկետով։",
        period: "/ ամիս",
        selectBtn: "Ընտրել փաթեթը",
        formTitle: "Ստանալ սպասարկման պայմանագրի առաջարկ",
        tiers: [
          {
            name: "Ստարտ",
            price: "45,000 դրամ",
            tag: "Փոքր գրասենյակներ և խանութներ",
            features: [
              "Մինչև 16 տեսախցիկ կամ 1 հրդեհային պանել",
              "Եռամսյակային պլանային ինժեներական այց",
              "Արխիվի և կոշտ սկավառակների ստուգում",
              "Արձագանքման ժամկետը՝ մինչև 24 ժամ",
              "Հեռահար տեխնիկական աջակցություն"
            ]
          },
          {
            name: "Բիզնես",
            price: "95,000 դրամ",
            featured: true,
            tag: "Բանկեր, հյուրանոցներ, բիզնես կենտրոններ",
            features: [
              "Տեսահսկում + Հրդեհային ազդանշան + ՍԿՈՒԴ (ACS)",
              "Ամսական 1 պլանային կանխարգելիչ այց",
              "Արտակարգ արձագանքում՝ մինչև 4 ժամ Երևանում",
              "Սենսորների մաքրում, ծրագրային թարմացումներ",
              "Ամսական տեխնիկական վիճակի հաշվետվություն"
            ]
          },
          {
            name: "Կորպորատիվ 24/7",
            price: "180,000 դրամ-ից",
            tag: "Դատա կենտրոններ, խոշոր համալիրներ",
            features: [
              "Բոլոր ինժեներական և թույլ հոսանքի համակարգեր",
              "Ամսական 2+ պլանային այց + անհատական ինժեներ",
              "24/7 ավտոմատ մոնիթորինգ (SMS / Telegram)",
              "Կրիտիկական արձագանքում՝ մինչև 2 ժամ",
              "Փոխարինող սարքավորումների պահեստային ֆոնդ"
            ]
          }
        ]
      },
      ru: {
        eyebrow: "Сервисное обслуживание · SLA",
        title: "Пакеты абонентского обслуживания систем безопасности",
        text: "Регламентное обслуживание видеонаблюдения, пожарной сигнализации и СКУД с гарантированным временем реагирования.",
        period: "/ месяц",
        selectBtn: "Запросить договор",
        formTitle: "Запросить коммерческое предложение на обслуживание",
        tiers: [
          {
            name: "Базовый",
            price: "от 45 000 драм",
            tag: "Небольшие офисы и магазины",
            features: [
              "До 16 камер или 1 пожарная панель",
              "1 регламентный выезд инженера в квартал",
              "Проверка архива, NVR и состояния HDD",
              "Время реагирования — до 24 часов",
              "Удалённая техническая поддержка"
            ]
          },
          {
            name: "Бизнес",
            price: "от 95 000 драм",
            featured: true,
            tag: "Банки, отели, бизнес-центры",
            features: [
              "Видеонаблюдение + Пожарная сигнализация + СКУД",
              "1 плановый профилактический выезд в месяц",
              "Приоритетный выезд при аварии — до 4 часов",
              "Чистка датчиков, оптики и обновление ПО",
              "Ежемесячный акт технического состояния"
            ]
          },
          {
            name: "Корпоративный 24/7",
            price: "от 180 000 драм",
            tag: "Дата-центры, ЖК и крупные объекты",
            features: [
              "Все слаботочные, охранные и BMS системы",
              "2+ регламентных выезда в месяц + личный инженер",
              "Автоматический мониторинг 24/7 (SMS / Telegram)",
              "Критическое время реагирования — до 2 часов",
              "Подменный фонд ключевого оборудования"
            ]
          }
        ]
      },
      en: {
        eyebrow: "Preventive Maintenance · SLA",
        title: "Security & Engineering Maintenance Packages",
        text: "Monthly SLA maintenance plans for CCTV, fire alarm and access control systems with guaranteed response times.",
        period: "/ month",
        selectBtn: "Request SLA plan",
        formTitle: "Request a tailored maintenance SLA proposal",
        tiers: [
          {
            name: "Basic",
            price: "from 45,000 AMD",
            tag: "Small offices & retail shops",
            features: [
              "Up to 16 cameras or 1 fire alarm panel",
              "1 scheduled quarterly preventive visit",
              "Archive health & HDD diagnostics",
              "Response time within 24 hours",
              "Remote engineering support"
            ]
          },
          {
            name: "Business",
            price: "from 95,000 AMD",
            featured: true,
            tag: "Banks, hotels & business centers",
            features: [
              "CCTV + Fire Alarm + Access Control coverage",
              "1 scheduled preventive site visit per month",
              "Priority incident response within 4 hours",
              "Detector cleaning, lens calibration & firmware updates",
              "Monthly technical health report"
            ]
          },
          {
            name: "Enterprise 24/7",
            price: "from 180,000 AMD",
            tag: "Data centers, complexes & factories",
            features: [
              "All low-current, security & BMS subsystems",
              "2+ scheduled visits/month + dedicated engineer",
              "24/7 automated system health monitoring",
              "Critical SLA response within 2 hours",
              "Hot-swap replacement equipment reserve"
            ]
          }
        ]
      }
    });

    var cards = copy.tiers.map(function (tier) {
      var list = tier.features.map(function (f) { return "<li>" + e(f) + "</li>"; }).join("");
      return '' +
        '<article class="sla-card' + (tier.featured ? " sla-card-featured" : "") + ' reveal">' +
          '<span class="sla-tag">' + e(tier.tag) + '</span>' +
          '<h2>' + e(tier.name) + '</h2>' +
          '<div class="sla-price"><strong>' + e(tier.price) + '</strong><span>' + e(copy.period) + '</span></div>' +
          '<ul class="sla-features">' + list + '</ul>' +
          '<a class="button ' + (tier.featured ? "button-primary" : "button-secondary") + '" href="#sla-lead-form">' + e(copy.selectBtn) + '</a>' +
        '</article>';
    }).join("");

    return '' +
      site.sections.pageHero({
        eyebrow: copy.eyebrow,
        title: copy.title,
        text: copy.text,
        image: "/img/cctv/monitoring-room.jpg",
        tone: "services"
      }) +
      '<section class="section sla-section">' +
        '<div class="container">' +
          '<div class="sla-grid">' + cards + '</div>' +
          '<div id="sla-lead-form" class="sla-lead-wrap">' +
            site.sections.quickLeadForm({
              id: "quick-lead-maintenance",
              source: "maintenance-sla",
              title: copy.formTitle,
              submitLabel: copy.selectBtn
            }) +
          '</div>' +
        '</div>' +
      '</section>';
  };

  site.sections.developersPage = function developersPage() {
    var e = site.utils.escapeHtml;
    var copy = pick({
      hy: {
        eyebrow: "Կորպորատիվ և տենդերային բաժին",
        title: "Կառուցապատողների, բանկերի և հյուրանոցների համար",
        text: "Էլեկտրամոնտաժ և թույլ հոսանքի ինժեներական համակարգեր «բանալիով»՝ աշխատանք ըստ պատվիրատուի նախագծի, փուլային հանձնում և պաշտոնական երաշխիք։",
        printBtn: "Ներբեռնել / Տպել ընկերության պրեզենտացիան (PDF)",
        stagesTitle: "Ինչպես ենք աշխատում փուլերով",
        stages: [
          { n: "01", t: "Տեխնիկական աուդիտ և նախագծի ուսումնասիրություն", d: "Աշխատում ենք ինչպես պատրաստի նախագծով, այնպես էլ կազմում ենք մեր լիցենզավորված նախագիծը։" },
          { n: "02", t: "Սարքավորումների ընտրություն և ֆիքսված նախահաշիվ", d: "Թափանցիկ BOQ, պաշտոնական արտադրողներ (Hikvision, Bosch, Siemens, Schneider, ABB, Cisco)։" },
          { n: "03", t: "Մալուխավորում և մոնտաժ՝ շինարարական գրաֆիկով", d: "88 հաստիքային մասնագետ, պատասխանատու նախագծի ղեկավար (PM) և աշխատանքների ֆոտոհաշվետվություն։" },
          { n: "04", t: "Գործարկում, կատարողական փաստաթղթեր և երաշխիք", d: "Փորձարկում, կատարողական սխեմաների հանձնում, անձնակազմի ուսուցում և 1–3 տարի երաշխիք։" }
        ],
        tenderTitle: "Տենդերային փաստաթղթերի փաթեթ",
        tenderItems: [
          "Շինարարության և նախագծման պետական լիցենզիաներ (ՀՀ քաղաքաշինության կոմիտե)",
          "Ընկերության իրավաբանական ռեկվիզիտներ՝ «Սմարթ Տեք» ՍՊԸ (Smart Tech LLC, Երևան, Վ. Սարգսյան 10)",
          "100+ իրականացված օբյեկտների ռեֆերենս ցանկ (ULS Data Center, ACBA Bank, Evocabank, Mövenpick, Wyndham, Wildberries, Pallada)",
          "Սարքավորումների և մոնտաժային աշխատանքների երաշխիքային պարտավորություններ"
        ],
        formTitle: "Ուղարկել տենդերային հարցում կամ պատվիրել հանդիպում"
      },
      ru: {
        eyebrow: "Корпоративным клиентам и тендерам",
        title: "Для застройщиков, банков, отелей и дата-центров",
        text: "Электрика, слаботочные и инженерные системы под ключ — работа по проекту заказчика или с проектированием, поэтапная сдача, лицензии и официальная гарантия.",
        printBtn: "Скачать / распечатать PDF-презентацию компании",
        stagesTitle: "Как мы работаем по этапам",
        stages: [
          { n: "01", t: "Аудит ТЗ и работа по проекту заказчика", d: "Проверяем проектную документацию, оптимизируем спецификацию или разрабатываем лицензированный проект с нуля." },
          { n: "02", t: "Подбор оборудования и фиксированная смета", d: "Прозрачный BOQ, прямые поставки от ведущих брендов (Hikvision, Bosch, Siemens, Schneider Electric, ABB, Cisco)." },
          { n: "03", t: "Монтаж в графике генподрядчика", d: "88 штатных инженеров и прорабов, выделенный руководитель проекта и регулярные фотоотчёты со стройплощадки." },
          { n: "04", t: "Пусконаладка, исполнительная документация и гарантия", d: "Комплексные испытания, передача исполнительных схем, обучение службы эксплуатации и гарантия 1–3 года." }
        ],
        tenderTitle: "Пакет документов для тендера",
        tenderItems: [
          "Государственные лицензии на проектирование и строительство инженерных систем",
          "Реквизиты компании: ООО «Смарт Тек» (Smart Tech LLC, Ереван, ул. Вазгена Саргсяна 10)",
          "Референс-лист 100+ объектов: дата-центр ULS, ACBA Bank, Evocabank, Mövenpick, Wyndham Grand, Wildberries, Pallada, Dalan Technopark",
          "Гарантийные обязательства на оборудование и монтажные работы + SLA сопровождение"
        ],
        formTitle: "Пригласить в тендер или запросить КП"
      },
      en: {
        eyebrow: "Enterprise & Tender Desk",
        title: "For Developers, Banks, Hotels & Data Centers",
        text: "Turnkey electrical, low-current and BMS systems — blueprint execution, staged handover, state licenses and formal warranty.",
        printBtn: "Download / Print Company PDF Presentation",
        stagesTitle: "How we deliver in stages",
        stages: [
          { n: "01", t: "Blueprint Audit & Engineering Design", d: "We work directly from client blueprints or deliver fully licensed engineering design and calculations." },
          { n: "02", t: "Equipment Selection & Fixed BOQ", d: "Transparent BOQ and authorized supply from Hikvision, Bosch, Siemens, Schneider Electric, ABB, Cisco and Honeywell." },
          { n: "03", t: "Site Execution Aligned with Construction Schedule", d: "88 in-house engineers and foremen, dedicated project manager and regular site photo documentation." },
          { n: "04", t: "Commissioning, As-Built Docs & Warranty", d: "Full testing, as-built documentation handover, operator training and 1–3 years formal warranty." }
        ],
        tenderTitle: "Tender Documentation Package",
        tenderItems: [
          "State engineering design and construction licenses in Armenia",
          "Corporate requisites: Smart Tech LLC (10 Vazgen Sargsyan St, Yerevan 0010, Armenia)",
          "Reference portfolio of 100+ delivered sites: ULS Data Center, ACBA Bank, Evocabank, Mövenpick, Wyndham Grand, Wildberries, Pallada",
          "Formal equipment & workmanship warranty terms plus optional 24/7 SLA"
        ],
        formTitle: "Invite Smart Tech to a tender or request credentials"
      }
    });

    var stageCards = copy.stages.map(function (st) {
      return '' +
        '<article class="dev-stage-card reveal">' +
          '<span class="dev-stage-num">' + e(st.n) + '</span>' +
          '<h3>' + e(st.t) + '</h3>' +
          '<p>' + e(st.d) + '</p>' +
        '</article>';
    }).join("");

    var tenderList = copy.tenderItems.map(function (item) {
      return '<li>' + e(item) + '</li>';
    }).join("");

    return '' +
      site.sections.pageHero({
        eyebrow: copy.eyebrow,
        title: copy.title,
        text: copy.text,
        image: "/img/smart-tech.png",
        tone: "about"
      }) +
      site.sections.majorClientsStrip() +
      '<section class="section dev-section">' +
        '<div class="container">' +
          '<div class="section-head compact-head">' +
            '<div><h2 class="section-title">' + e(copy.stagesTitle) + '</h2></div>' +
            '<button type="button" class="button button-primary" data-print-presentation>' + e(copy.printBtn) + '</button>' +
          '</div>' +
          '<div class="dev-stages-grid">' + stageCards + '</div>' +
          '<div class="dev-tender-box reveal">' +
            '<h2>' + e(copy.tenderTitle) + '</h2>' +
            '<ul class="dev-tender-list">' + tenderList + '</ul>' +
            '<div class="dev-tender-actions">' +
              '<button type="button" class="button button-primary" data-print-presentation>' + e(copy.printBtn) + '</button>' +
              '<a class="button button-secondary" href="/about">Լիցենզիաներ / Лицензии</a>' +
              '<a class="button button-secondary" href="/projects">100+ Նախագծեր / Проекты</a>' +
            '</div>' +
          '</div>' +
          '<div class="dev-lead-wrap">' +
            site.sections.quickLeadForm({
              id: "quick-lead-developers",
              source: "developers-tender",
              title: copy.formTitle
            }) +
          '</div>' +
        '</div>' +
      '</section>';
  };

  function formatAmd(amount) {
    return Math.round(amount / 5000) * 5000;
  }

  function formatNumber(n) {
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  }

  function bindCalculator() {
    var root = document.querySelector("[data-cctv-calculator]");
    if (!root || root.dataset.bound === "1") return;
    root.dataset.bound = "1";

    var objEl = root.querySelector('[data-calc="object"]');
    var areaEl = root.querySelector('[data-calc="area"]');
    var camEl = root.querySelector('[data-calc="cameras"]');
    var archEl = root.querySelector('[data-calc="archive"]');
    var tierEl = root.querySelector('[data-calc="tier"]');
    var remEl = root.querySelector('[data-calc="remote"]');

    var areaVal = root.querySelector('[data-calc-val="area"]');
    var camVal = root.querySelector('[data-calc-val="cameras"]');
    var outRange = root.querySelector('[data-calc-output="range"]');
    var outEquip = root.querySelector('[data-calc-output="equip"]');
    var outWork = root.querySelector('[data-calc-output="work"]');

    var copy = pick({
      hy: { from: "սկսած", to: "մինչև", cur: "դրամ" },
      ru: { from: "от", to: "до", cur: "драм" },
      en: { from: "from", to: "to", cur: "AMD" }
    });

    function recalc() {
      var selectedOpt = objEl.options[objEl.selectedIndex];
      var mult = Number(selectedOpt && selectedOpt.getAttribute("data-mult")) || 1.0;
      var area = Number(areaEl.value) || 200;
      var cameras = Number(camEl.value) || 8;
      var archiveDays = Number(archEl.value) || 30;
      var isPro = tierEl.value === "pro";
      var hasRemote = remEl.value === "yes";

      if (areaVal) areaVal.textContent = area + " m²";
      if (camVal) camVal.textContent = String(cameras);

      var perCamEquip = isPro ? 58000 : 34000;
      var nvrBase = cameras <= 8 ? 55000 : (cameras <= 16 ? 95000 : (cameras <= 32 ? 165000 : 280000));
      var tbNeeded = Math.max(1, Math.ceil((cameras * archiveDays * (isPro ? 0.045 : 0.025))));
      var hddCost = tbNeeded * 28000;
      var poeSwitch = Math.ceil(cameras / 8) * 32000;
      var equipBase = (cameras * perCamEquip + nvrBase + hddCost + poeSwitch) * mult;

      var perCamWork = 19000 + Math.min(18000, Math.round(area / Math.max(cameras, 1) * 120));
      var remoteFee = hasRemote ? 20000 : 0;
      var workBase = (cameras * perCamWork + remoteFee) * mult;

      var equipMin = formatAmd(equipBase * 0.92);
      var equipMax = formatAmd(equipBase * 1.18);
      var workMin = formatAmd(workBase * 0.9);
      var workMax = formatAmd(workBase * 1.2);
      var totalMin = equipMin + workMin;
      var totalMax = equipMax + workMax;

      if (outRange) {
        outRange.innerHTML = copy.from + " <strong>" + formatNumber(totalMin) + "</strong> " + copy.to + " <strong>" + formatNumber(totalMax) + "</strong> " + copy.cur;
      }
      if (outEquip) {
        outEquip.textContent = formatNumber(equipMin) + " – " + formatNumber(equipMax) + " " + copy.cur;
      }
      if (outWork) {
        outWork.textContent = formatNumber(workMin) + " – " + formatNumber(workMax) + " " + copy.cur;
      }

      var detailsInput = document.querySelector("#quick-lead-calculator [data-quick-lead-details]");
      if (detailsInput) {
        detailsInput.value = "CCTV Calc: " + (selectedOpt ? selectedOpt.textContent : objEl.value) +
          ", " + area + " m2, " + cameras + " cameras (" + tierEl.value + "), archive " + archiveDays + "d, remote: " + remEl.value +
          ", est: " + formatNumber(totalMin) + "-" + formatNumber(totalMax) + " AMD";
      }
    }

    [objEl, areaEl, camEl, archEl, tierEl, remEl].forEach(function (el) {
      if (!el) return;
      el.addEventListener("input", recalc);
      el.addEventListener("change", function () {
        recalc();
        trackGoal("calculator_calculate", { cameras: camEl.value, archive: archEl.value });
      });
    });

    recalc();
  }

  function bindQuickForms() {
    var forms = document.querySelectorAll("[data-quick-lead-form]");
    forms.forEach(function (form) {
      if (form.dataset.bound === "1") return;
      form.dataset.bound = "1";
      form.addEventListener("submit", function (event) {
        event.preventDefault();
        var statusEl = form.querySelector("[data-quick-lead-status]");
        var submitBtn = form.querySelector('button[type="submit"]');
        var messages = pick({
          hy: {
            invalid: "Խնդրում ենք մուտքագրել անունը և ճիշտ հեռախոսահամար։",
            sending: "Ուղարկվում է…",
            ok: "Շնորհակալություն։ Ձեր հայտը գրանցված է, կպատասխանենք 1 ժամվա ընթացքում։",
            err: "Չհաջողվեց ուղարկել։ Խնդրում ենք զանգել +374 77 424 643 կամ գրել WhatsApp-ով։"
          },
          ru: {
            invalid: "Пожалуйста, введите имя и корректный номер телефона.",
            sending: "Отправка…",
            ok: "Спасибо! Заявка принята, мы ответим в течение 1 часа в рабочее время.",
            err: "Не удалось отправить. Позвоните +374 77 424 643 или напишите в WhatsApp."
          },
          en: {
            invalid: "Please enter your name and a valid phone number.",
            sending: "Sending…",
            ok: "Thank you! Your request has been received. We will reply within 1 hour.",
            err: "Could not submit. Please call +374 77 424 643 or message us on WhatsApp."
          }
        });

        var name = String((form.elements.name && form.elements.name.value) || "").trim();
        var phone = String((form.elements.phone && form.elements.phone.value) || "").trim();
        var objectType = String((form.elements.objectType && form.elements.objectType.value) || "").trim();
        var details = String((form.elements.details && form.elements.details.value) || "").trim();
        var source = form.getAttribute("data-lead-source") || "quick-lead";
        var digits = phone.replace(/\D/g, "");

        if (name.length < 2 || digits.length < 8) {
          if (statusEl) { statusEl.textContent = messages.invalid; statusEl.className = "quick-lead-status is-error"; }
          return;
        }

        var messageText = "Source: " + source + " | Object: " + objectType + (details ? " | " + details : "");
        if (messageText.length < 12) messageText += " | Quick lead inquiry";

        if (submitBtn) submitBtn.disabled = true;
        if (statusEl) { statusEl.textContent = messages.sending; statusEl.className = "quick-lead-status"; }

        fetch("/api/contact", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: name,
            phone: phone,
            email: "",
            message: messageText,
            website: String((form.elements.website && form.elements.website.value) || "")
          })
        })
          .then(function (res) {
            if (!res.ok) throw new Error("HTTP " + res.status);
            return res.json();
          })
          .then(function () {
            trackGoal("form_submit", { source: source, objectType: objectType });
            form.reset();
            if (statusEl) { statusEl.textContent = messages.ok; statusEl.className = "quick-lead-status is-success"; }
          })
          .catch(function () {
            if (statusEl) { statusEl.textContent = messages.err; statusEl.className = "quick-lead-status is-error"; }
          })
          .finally(function () {
            if (submitBtn) submitBtn.disabled = false;
          });
      });
    });
  }

  var globalTrackingBound = false;

  site.sections.bindConversionWidgets = function bindConversionWidgets() {
    if (typeof document === "undefined") return;

    // Ensure floating WhatsApp / Viber dock is mounted once on body
    if (!document.querySelector(".floating-messengers")) {
      var holder = document.createElement("div");
      holder.innerHTML = site.sections.floatingMessengers();
      if (holder.firstElementChild) {
        document.body.appendChild(holder.firstElementChild);
      }
    }

    bindCalculator();
    bindQuickForms();

    document.querySelectorAll("[data-print-presentation]").forEach(function (btn) {
      if (btn.dataset.bound === "1") return;
      btn.dataset.bound = "1";
      btn.addEventListener("click", function () {
        trackGoal("download_presentation", { page: window.location.pathname });
        window.print();
      });
    });

    if (!globalTrackingBound) {
      globalTrackingBound = true;
      document.addEventListener("click", function (event) {
        var link = event.target && event.target.closest ? event.target.closest("a") : null;
        if (!link) return;
        var goal = link.getAttribute("data-track-goal");
        var href = String(link.getAttribute("href") || "").toLowerCase();
        if (goal) {
          trackGoal(goal, { href: href });
        } else if (href.indexOf("tel:") === 0) {
          trackGoal("phone_click", { href: href });
        } else if (href.indexOf("wa.me") >= 0 || href.indexOf("whatsapp") >= 0) {
          trackGoal("whatsapp_click", { href: href });
        } else if (href.indexOf("viber:") === 0) {
          trackGoal("viber_click", { href: href });
        }
      });
    }
  };
})(window.SmartTech);
