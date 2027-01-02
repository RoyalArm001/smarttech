(function (window) {
  "use strict";

  var state = {
    collections: [],
    activeId: "projects",
    data: [],
    revision: null,
    meta: null,
    entityIndex: 0,
    language: "hy",
    locales: {},
    rawJsonMode: false,
    initialized: false
  };

  var projectStagesAll = (window.SmartTech && window.SmartTech.projectStages && Array.isArray(window.SmartTech.projectStages.all))
    ? window.SmartTech.projectStages.all
    : [
        { id: "survey", labels: { hy: "Չափագրում և նախագիծ" } },
        { id: "supply", labels: { hy: "Մատակարարում" } },
        { id: "installation", labels: { hy: "Տեղադրում" } },
        { id: "programming", labels: { hy: "Ծրագրավորում" } },
        { id: "handover", labels: { hy: "Հանձնում" } }
      ];

  var COLLECTION_META = {
    projects: { label: "Նախագծեր / պրոդուկտներ", description: "Նախագծերի ավելացում, խմբագրում, նկարներ, աշխատանքներ և կարգավիճակ։", kind: "array" },
    services: { label: "Ծառայություններ", description: "Ծառայությունների քարտեր, տեքստեր, նկարներ և մանրամասներ։", kind: "array" },
    team: { label: "Աշխատակիցներ (Թիմ)", description: "Թիմի անդամներ, պաշտոններ, նկարներ և կոնտակտային տվյալներ։", kind: "array" },
    company: { label: "Գլխավոր էջ և ընկերություն", description: "Գլխավոր վերնագրեր, նկարագրություն, թվեր և ընկերության մասին բովանդակություն։", kind: "object" },
    contacts: { label: "Կոնտակտներ", description: "Էլ․ հասցե, հեռախոսներ, հասցե և սոցիալական հղումներ։", kind: "object" },
    projectSettings: { label: "Նախագծերի կարգավորումներ", description: "Գլխավոր նախագիծ, ընթացիկ նախագծերի հերթականություն և ավարտված աշխատանքների պատկերասրահ։", kind: "object" },
    partners: { label: "Գործընկերներ", description: "Հաճախորդ գործընկերների անուններ և լոգոներ։", kind: "array" },
    technologyPartners: { label: "Տեխնոլոգիական գործընկերներ", description: "Ապրանքանիշեր և տեխնոլոգիական գործընկերների լոգոներ։", kind: "array" },
    navigation: { label: "Մենյու և հղումներ", description: "Կայքի հիմնական մենյուի կետերը և հղումները։", kind: "array" },
    seoArticles: { label: "Բլոգ և հոդվածներ", description: "Եռալեզու հոդվածների վերնագրեր, նկարներ և բովանդակություն։", kind: "array" },
    seoLandings: { label: "SEO էջեր", description: "Որոնողական landing էջերի բովանդակություն։", kind: "array" },
    seo: { label: "SEO վերնագրեր և meta", description: "Էջերի title և description կարգավորումներ ըստ լեզվի։", kind: "object" },
    locales: { label: "Թարգմանություններ (HY/EN/RU)", description: "Հայերեն, անգլերեն և ռուսերեն տեքստերի ամբողջական բառարան։", kind: "object" },
    photos: { label: "Ալբոմի լուսանկարներ", description: "Հրապարակային ալբոմում ավելացված լուսանկարների ցանկ։", kind: "array" }
  };

  var COLLECTION_ORDER = Object.keys(COLLECTION_META);

  var schemas = {
    projects: {
      singular: "նախագիծ / պրոդուկտ",
      folder: "projects",
      allowAdd: true,
      allowDelete: true,
      defaults: { id: "", title: "", status: "current", stage: "survey", progress: 0, phase: "", order: 0, featured: false, works: [], images: [], systemImages: [], translations: {} },
      fields: [
        { key: "id", label: "ID / slug", type: "text", required: true, hint: "Միայն լատինատառ․ օրինակ՝ new-project" },
        { key: "title", label: "Անվանում", type: "text", required: true },
        { key: "status", label: "Նախագծի ընդհանուր կարգավիճակ", type: "select", options: [["current", "Ընթացիկ — ցուցադրել առաջինը"], ["partial", "Մասամբ ավարտված — տեղափոխել հետին պլան"], ["completed", "Ավարտված"]] },
        { key: "stage", label: "Աշխատանքի փուլ", type: "select", hint: "Փուլն ընտրեք առանձին։ Նախագիծն ավարտված է միայն «Ավարտված» կարգավիճակը նշելուց հետո։", options: [["", "Փուլը նշված չէ"]].concat(projectStagesAll.map(function (stage, index) { return [stage.id, (index + 1) + ". " + ((stage.labels && stage.labels.hy) || stage.id)]; })) },
        { key: "phase", label: "Փուլի լրացուցիչ նկարագրություն", type: "text", hint: "Ոչ պարտադիր․ օրինակ՝ մալուխավորման կամ փորձարկման մանրամասներ" },
        { key: "order", label: "Հերթականություն", type: "number" },
        { key: "featured", label: "Ցուցադրել որպես գլխավոր նախագիծ", type: "checkbox", wide: true },
        { key: "works", label: "Աշխատանքներ (մեկը՝ յուրաքանչյուր տողում)", type: "lines", wide: true },
        { key: "images", label: "Նախագծի նկարներ", type: "images", wide: true },
        { key: "translations", label: "Լեզուներ և թարգմանություններ", type: "translations", wide: true }
      ]
    },
    services: {
      singular: "ծառայություն",
      folder: "services",
      allowAdd: true,
      allowDelete: true,
      defaults: { id: "", title: "", lead: "", tags: [], image: "", gallery: [] },
      fields: [
        { key: "id", label: "ID / slug", type: "text", required: true },
        { key: "title", label: "Վերնագիր", type: "text", required: true },
        { key: "lead", label: "Կարճ նկարագրություն", type: "textarea", wide: true },
        { key: "tags", label: "Առավելություններ / tags (մեկը՝ յուրաքանչյուր տողում)", type: "lines", wide: true },
        { key: "image", label: "Գլխավոր նկար", type: "image", wide: true },
        { key: "gallery", label: "Լրացուցիչ նկարներ", type: "images", wide: true }
      ]
    },
    team: {
      singular: "աշխատակից",
      folder: "team",
      allowAdd: true,
      allowDelete: true,
      defaults: { id: "", title: "", cardTitle: "", cardMeta: "", email: "", text: "", department: "", roleLevel: "specialist", managerId: "", order: 0, level: "", experience: "", workInfo: [], image: "", coverImage: "", socials: [], certificates: [] },
      fields: [
        { key: "id", label: "ID / slug", type: "text", required: true },
        { key: "title", label: "Պաշտոն / անուն", type: "text", required: true },
        { key: "cardTitle", label: "Քարտի վերնագիր", type: "text" },
        { key: "cardMeta", label: "Քարտի ենթավերնագիր", type: "text" },
        { key: "email", label: "Էլ․ հասցե", type: "email" },
        { key: "department", label: "Բաժին", type: "text" },
        { key: "roleLevel", label: "Մակարդակ", type: "select", options: [["director", "Director"], ["manager", "Manager"], ["specialist", "Specialist"]] },
        { key: "managerId", label: "Ղեկավարի ID", type: "text" },
        { key: "order", label: "Հերթականություն", type: "number" },
        { key: "experience", label: "Փորձ", type: "text" },
        { key: "text", label: "Կենսագրություն / նկարագրություն", type: "textarea", wide: true },
        { key: "workInfo", label: "Հիմնական պարտականություններ (մեկը՝ յուրաքանչյուր տողում)", type: "lines", wide: true },
        { key: "image", label: "Անձնական նկար", type: "image", wide: true },
        { key: "coverImage", label: "Cover նկար", type: "image", wide: true }
      ]
    },
    partners: partnerSchema("գործընկեր"),
    technologyPartners: partnerSchema("տեխնոլոգիական գործընկեր"),
    navigation: {
      singular: "մենյուի կետ",
      folder: "general",
      allowAdd: true,
      allowDelete: true,
      defaults: { href: "", label: "", submenu: false },
      fields: [
        { key: "href", label: "Հղում", type: "text", required: true },
        { key: "label", label: "Անվանում", type: "text" },
        { key: "labelKey", label: "Թարգմանության բանալի (ոչ պարտադիր)", type: "text" },
        { key: "submenu", label: "Ունի ենթամենյու", type: "checkbox" }
      ]
    },
    seoLandings: {
      singular: "SEO էջ",
      folder: "general",
      allowAdd: false,
      allowDelete: false,
      defaults: { slug: "", serviceId: "", pageName: "", titleHy: "", titleEn: "", descriptionHy: "", descriptionEn: "", eyebrow: "", headline: "", lead: "", whatIs: "", whyImportant: "", heroImage: "", ogImage: "", keywords: [], process: [] },
      fields: [
        { key: "slug", label: "Հասցե (slug)", type: "text", required: true, readonly: true },
        { key: "serviceId", label: "Ծառայության ID", type: "text" },
        { key: "pageName", label: "Էջի անվանում", type: "text" },
        { key: "titleHy", label: "Title (HY)", type: "text", required: true },
        { key: "titleEn", label: "Title (EN)", type: "text" },
        { key: "descriptionHy", label: "Meta description (HY)", type: "textarea", wide: true },
        { key: "descriptionEn", label: "Meta description (EN)", type: "textarea", wide: true },
        { key: "eyebrow", label: "Eyebrow", type: "text" },
        { key: "headline", label: "Գլխավոր վերնագիր", type: "text" },
        { key: "lead", label: "Ներածական տեքստ", type: "textarea", wide: true },
        { key: "whatIs", label: "Ինչ է համակարգը", type: "textarea", wide: true },
        { key: "whyImportant", label: "Ինչու է կարևոր", type: "textarea", wide: true },
        { key: "heroImage", label: "Գլխավոր նկար", type: "image", wide: true },
        { key: "keywords", label: "Բանալի բառեր (մեկը՝ տողում)", type: "lines", wide: true },
        { key: "process", label: "Աշխատանքի փուլեր (մեկը՝ տողում)", type: "lines", wide: true },
        { key: "faq", label: "Հաճախ տրվող հարցեր (JSON)", type: "json", wide: true }
      ]
    },
    seoArticles: {
      singular: "հոդված",
      folder: "general",
      allowAdd: true,
      allowDelete: true,
      defaults: {
        slug: "",
        titleHy: "",
        titleEn: "",
        descriptionHy: "",
        excerpt: "",
        cover: "",
        ogImage: "",
        published: new Date().toISOString().slice(0, 10),
        sections: [{ heading: "", body: "" }],
        faq: [],
        translations: {
          en: { title: "", description: "", sections: [{ heading: "", body: "" }], faq: [] },
          ru: { title: "", description: "", sections: [{ heading: "", body: "" }], faq: [] }
        }
      },
      fields: [
        { key: "slug", label: "Հասցե /blog/...", type: "text", required: true, hint: "Միայն փոքրատառ լատինատառ, թվեր և - (օր. new-article)" },
        { key: "published", label: "Հրապարակման ամսաթիվ", type: "text" },
        { key: "cover", label: "Շապիկի նկար", type: "image", wide: true },
        { key: "articleLanguages", label: "Հոդվածի բովանդակություն (HY / EN / RU)", type: "articleLanguages", wide: true }
      ]
    },
    photos: {
      singular: "լուսանկար",
      folder: "album",
      allowAdd: true,
      allowDelete: true,
      defaults: { id: "", image: "", title: "", caption: "", section: "projects", status: "" },
      fields: [
        { key: "id", label: "ID", type: "text", required: true },
        { key: "title", label: "Վերնագիր", type: "text", required: true },
        { key: "caption", label: "Նկարագրություն", type: "text" },
        { key: "section", label: "Բաժին", type: "select", options: [["projects", "Ավարտված աշխատանք"], ["current", "Ընթացիկ աշխատանք"], ["completed", "Ավարտված"]] },
        { key: "status", label: "Կարգավիճակ", type: "text" },
        { key: "image", label: "Նկար", type: "image", required: true, wide: true }
      ]
    }
  };

  function partnerSchema(singular) {
    return {
      singular: singular,
      folder: "partners",
      allowAdd: true,
      allowDelete: true,
      defaults: { name: "", logo: "" },
      fields: [
        { key: "name", label: "Անվանում", type: "text", required: true },
        { key: "logo", label: "Լոգո", type: "image", wide: true }
      ]
    };
  }

  function byId(id) { return document.getElementById(id); }

  function escapeHtml(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, function (char) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#039;" }[char];
    });
  }

  function setStatus(message, isError) {
    if (typeof window.adminSetStatus === "function") window.adminSetStatus(message, isError);
  }

  function staffApi() {
    return window.SmartTechStaffApi || null;
  }

  function previewUrl(url) {
    var text = String(url || "").trim();
    if (!(/^\/(?!\/)/.test(text) || /^(?:img|src)\//.test(text) || /^https:\/\//i.test(text))) return "";
    var api = staffApi();
    if (api && typeof api.mediaPreviewUrl === "function") {
      return api.mediaPreviewUrl(text);
    }
    return text;
  }

  function requestJson(url, options) {
    if (typeof window.adminRequestJson !== "function") return Promise.reject(new Error("Admin session is not ready"));
    return window.adminRequestJson(url, options);
  }

  function prettyJson(value) {
    try { return JSON.stringify(value == null ? {} : value, null, 2); } catch (error) { return "{}"; }
  }

  function splitLines(value) {
    if (Array.isArray(value)) return value;
    return String(value || "").split(/\r?\n/).map(function (item) { return item.trim(); }).filter(Boolean);
  }

  function fileToDataUrl(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () { resolve(String(reader.result || "")); };
      reader.onerror = function () { reject(new Error("Նկարը չհաջողվեց կարդալ")); };
      reader.readAsDataURL(file);
    });
  }

  function renderCollectionNav() {
    var nav = byId("cms-collection-nav");
    if (!nav) return;
    nav.innerHTML = state.collections.map(function (item) {
      var active = item.id === state.activeId ? " is-active" : "";
      return '<button type="button" class="cms-collection-item' + active + '" data-cms-collection="' + escapeHtml(item.id) + '">' +
        '<strong>' + escapeHtml(item.label || item.id) + '</strong>' +
        '<span>' + escapeHtml(item.description || "") + '</span>' +
        (item.hasData ? '<em>live</em>' : "") + '</button>';
    }).join("");
  }

  function contactsTemplate(data) {
    data = data || {};
    return '<form class="cms-form" id="cms-object-form" data-object-kind="contacts"><div class="cms-form-grid">' +
      fieldHtml({ key: "email", label: "Էլ․ հասցե", type: "email", wide: true }, data.email) +
      fieldHtml({ key: "addressHy", label: "Հասցե (HY)", type: "text", wide: true }, data.addressHy) +
      fieldHtml({ key: "address", label: "Հասցե (EN)", type: "text", wide: true }, data.address) +
      fieldHtml({ key: "phones", label: "Հեռախոսներ (JSON)", type: "json", wide: true }, data.phones || []) +
      fieldHtml({ key: "socials", label: "Սոցիալական հղումներ (JSON)", type: "json", wide: true }, data.socials || []) +
      '</div>' + formActions(false) + '</form>';
  }

  function companyTemplate(data) {
    data = data || {};
    return '<form class="cms-form" id="cms-object-form" data-object-kind="company"><div class="cms-form-grid">' +
      fieldHtml({ key: "name", label: "Հրապարակային անուն", type: "text" }, data.name) +
      fieldHtml({ key: "legalName", label: "Իրավաբանական անուն", type: "text" }, data.legalName) +
      fieldHtml({ key: "heroTitle", label: "Գլխավոր վերնագիր", type: "text", wide: true }, data.heroTitle) +
      fieldHtml({ key: "heroLead", label: "Գլխավոր նկարագրություն", type: "textarea", wide: true }, data.heroLead) +
      fieldHtml({ key: "tagline", label: "Կարգախոս", type: "text", wide: true }, data.tagline) +
      fieldHtml({ key: "description", label: "Ընկերության նկարագրություն", type: "textarea", wide: true }, data.description) +
      fieldHtml({ key: "aboutTitle", label: "Մեր մասին վերնագիր", type: "text", wide: true }, data.aboutTitle) +
      fieldHtml({ key: "about", label: "Մեր մասին պարբերություններ (JSON)", type: "json", wide: true }, data.about || []) +
      fieldHtml({ key: "stats", label: "Գլխավոր թվեր (JSON)", type: "json", wide: true }, data.stats || []) +
      fieldHtml({ key: "values", label: "Արժեքներ (JSON)", type: "json", wide: true }, data.values || []) +
      fieldHtml({ key: "heroImages", label: "Գլխավոր նկարներ", type: "images", wide: true }, data.heroImages || []) +
      fieldHtml({ key: "logo", label: "Գլխավոր լոգո", type: "image", wide: true }, data.logo || "") +
      '</div>' + formActions(false) + '</form>';
  }

  function projectSettingsTemplate(data) {
    data = data || {};
    return '<form class="cms-form" id="cms-object-form" data-object-kind="projectSettings"><div class="cms-form-grid">' +
      fieldHtml({ key: "featuredProjectId", label: "Գլխավոր նախագծի ID", type: "text", wide: true }, data.featuredProjectId || "") +
      fieldHtml({ key: "activeProjectIds", label: "Ընթացիկ նախագծերի ID-ներ (մեկը՝ տողում)", type: "lines", wide: true }, data.activeProjectIds || []) +
      fieldHtml({ key: "completedGallery", label: "Ավարտված աշխատանքների պատկերասրահ", type: "images", wide: true }, data.completedGallery || []) +
      '</div>' + formActions(false) + '</form>';
  }

  function seoTemplate(data) {
    data = data || {};
    var tabs = languages.map(function (language) {
      var active = state.language === language[0];
      return '<button type="button" role="tab" id="cms-seo-lang-' + language[0] + '" aria-controls="cms-seo-panel-' + language[0] + '" aria-selected="' + active + '" tabindex="' + (active ? "0" : "-1") + '" data-cms-language="' + language[0] + '">' + language[1] + '</button>';
    }).join("");
    var panels = languages.map(function (language) {
      var lang = language[0];
      var entries = data[lang] && typeof data[lang] === "object" ? data[lang] : {};
      var keys = Object.keys(entries);
      var rows = keys.map(function (routeKey) {
        var meta = entries[routeKey] || {};
        return '<div class="cms-repeat-block cms-span-2">' +
          '<div class="cms-repeat-head"><strong>/' + escapeHtml(routeKey) + '</strong></div>' +
          '<div class="cms-repeat-row">' +
          '<label><span>Title</span><input type="text" data-seo-lang="' + lang + '" data-seo-route="' + escapeHtml(routeKey) + '" data-seo-field="title" value="' + escapeHtml(meta.title || "") + '" required></label>' +
          '<label><span>Description</span><input type="text" data-seo-lang="' + lang + '" data-seo-route="' + escapeHtml(routeKey) + '" data-seo-field="description" value="' + escapeHtml(meta.description || "") + '" required></label>' +
          '</div></div>';
      }).join("");
      return '<section role="tabpanel" id="cms-seo-panel-' + lang + '" aria-labelledby="cms-seo-lang-' + lang + '" data-cms-language-panel="' + lang + '"' + (state.language === lang ? "" : " hidden") + '><div class="cms-form-grid">' + rows + '</div></section>';
    }).join("");
    return '<form class="cms-form" id="cms-seo-form"><div class="cms-translations"><h3>SEO վերնագրեր և նկարագրություններ</h3><p>Խմբագրեք յուրաքանչյուր էջի վերնագիրն ու որոնողական նկարագրությունը՝ հայերեն, անգլերեն և ռուսերեն։</p><div class="cms-language-tabs" role="tablist" aria-label="SEO լեզու">' + tabs + '</div>' + panels + '</div>' + formActions(false) + '</form>';
  }

  function fieldHtml(field, value) {
    var wide = field.wide ? " cms-span-2" : "";
    var required = field.required ? " required" : "";
    var readonly = field.readonly ? " readonly" : "";
    var hint = field.hint ? '<small>' + escapeHtml(field.hint) + '</small>' : "";
    if (field.type === "checkbox") {
      return '<label class="' + wide.trim() + '"><span><input type="checkbox" data-entity-field="' + escapeHtml(field.key) + '"' + (value ? " checked" : "") + '> ' + escapeHtml(field.label) + '</span></label>';
    }
    if (field.type === "select") {
      return '<label class="' + wide.trim() + '"><span>' + escapeHtml(field.label) + '</span><select data-entity-field="' + escapeHtml(field.key) + '">' +
        (field.options || []).map(function (option) { return '<option value="' + escapeHtml(option[0]) + '"' + (String(value) === String(option[0]) ? " selected" : "") + '>' + escapeHtml(option[1]) + '</option>'; }).join("") +
        '</select>' + hint + '</label>';
    }
    if (field.type === "images") {
      return '<div class="cms-image-field cms-gallery-field' + wide + '"><span>' + escapeHtml(field.label) + '</span>' +
        '<input type="hidden" data-entity-field="' + escapeHtml(field.key) + '" data-field-type="images" value="' + escapeHtml((Array.isArray(value) ? value : splitLines(String(value || ""))).join("\n")) + '">' +
        '<div class="cms-gallery-grid"></div><label class="cms-image-upload">+ Ավելացնել նկար<input type="file" accept="image/jpeg,image/png,image/webp" data-cms-upload="' + escapeHtml(field.key) + '"></label>' +
        '<small>Առաջին նկարը գլխավորն է։ Փոփոխություններից հետո սեղմեք պահպանել։</small></div>';
    }
    if (field.type === "textarea" || field.type === "lines" || field.type === "json") {
      var text = field.type === "json" ? prettyJson(value) : (Array.isArray(value) ? value.join("\n") : String(value || ""));
      return '<label class="' + wide.trim() + '"><span>' + escapeHtml(field.label) + '</span><textarea rows="' + (field.type === "json" ? "8" : "5") + '" data-entity-field="' + escapeHtml(field.key) + '" data-field-type="' + escapeHtml(field.type) + '"' + required + '>' + escapeHtml(text) + '</textarea>' + hint + '</label>';
    }
    if (field.type === "image") {
      var imageValue = String(value || "");
      return '<div class="cms-image-field ' + wide.trim() + '"><label><span>' + escapeHtml(field.label) + '</span><input type="text" data-entity-field="' + escapeHtml(field.key) + '" data-field-type="image" value="' + escapeHtml(imageValue) + '"' + required + '></label>' +
        '<label class="cms-image-upload">Փոխել նկարը<input type="file" accept="image/jpeg,image/png,image/webp" data-cms-upload="' + escapeHtml(field.key) + '"></label>' +
        (imageValue ? '<img class="cms-image-preview cms-span-2" src="' + escapeHtml(previewUrl(imageValue)) + '" alt="">' : "") + '</div>';
    }
    var numberAttrs = field.type === "number"
      ? (field.min != null ? ' min="' + escapeHtml(field.min) + '"' : "") +
        (field.max != null ? ' max="' + escapeHtml(field.max) + '"' : "") +
        (field.step != null ? ' step="' + escapeHtml(field.step) + '"' : "")
      : "";
    return '<label class="' + wide.trim() + '"><span>' + escapeHtml(field.label) + '</span><input type="' + escapeHtml(field.type || "text") + '" data-entity-field="' + escapeHtml(field.key) + '" value="' + escapeHtml(value == null ? "" : value) + '"' + numberAttrs + required + readonly + '>' + hint + '</label>';
  }

  function formActions(allowReset) {
    return '<div class="cms-form-actions"><button type="submit" class="cms-button cms-button-primary">Պահպանել փոփոխությունները</button>' +
      (allowReset ? '<button type="button" class="cms-button cms-button-muted" data-cms-reset>Վերականգնել նախնականը</button>' : "") + '</div>';
  }

  function entityName(item, index) {
    return item && (item.title || item.titleHy || item.pageName || item.name || item.cardTitle || item.label || item.slug || item.id || item.href) || ("Նոր գրառում " + (index + 1));
  }

  function entityMeta(item) {
    if (state.activeId !== "projects") return item.slug || item.id || item.href || item.email || "";
    var labels = { current: "Ընթացիկ", partial: "Մասամբ ավարտված", completed: "Ավարտված" };
    var stage = window.SmartTech && window.SmartTech.projectStages ? window.SmartTech.projectStages.label(item, "hy") : "";
    return (labels[item.status] || labels.current) + (stage ? " · " + stage : "");
  }

  var projectTextKeys = ["title", "phase", "works"];
  var languages = [["hy", "Հայերեն"], ["en", "English"], ["ru", "Русский"]];

  function projectTranslationsHtml(item) {
    var tabs = languages.map(function (language) {
      var active = state.language === language[0];
      return '<button type="button" role="tab" id="cms-language-' + language[0] + '" aria-controls="cms-language-panel-' + language[0] + '" aria-selected="' + active + '" tabindex="' + (active ? "0" : "-1") + '" data-cms-language="' + language[0] + '">' + language[1] + '</button>';
    }).join("");
    var panels = languages.map(function (language) {
      var lang = language[0];
      var hasTranslations = item.translations && typeof item.translations === "object";
      var translation = lang === "hy" ? item : (hasTranslations && item.translations[lang] || {});
      var dictionary = state.locales[lang] && state.locales[lang].projects && state.locales[lang].projects[item.id] || {};
      var fields = schemas.projects.fields.filter(function (field) { return projectTextKeys.indexOf(field.key) >= 0; }).map(function (field) {
        if (lang === "hy") return fieldHtml(field, item[field.key]);
        var fallback = dictionary[field.key] || item[field.key] || "";
        var value = "";
        if (hasTranslations && item.translations[lang]) {
          value = translation[field.key] || "";
        } else if (dictionary[field.key]) {
          value = dictionary[field.key];
        }
        var attrs = ' lang="' + lang + '" data-translation-language="' + lang + '" data-translation-key="' + field.key + '" placeholder="' + escapeHtml(Array.isArray(fallback) ? fallback.join("\n") : fallback) + '"';
        var control = field.type === "lines"
          ? '<textarea rows="4"' + attrs + '>' + escapeHtml(Array.isArray(value) ? value.join("\n") : value) + '</textarea>'
          : '<input type="text"' + attrs + ' value="' + escapeHtml(value) + '">';
        return '<label class="cms-span-2"><span>' + escapeHtml(field.label) + '</span>' + control + '</label>';
      }).join("");
      return '<section role="tabpanel" id="cms-language-panel-' + lang + '" aria-labelledby="cms-language-' + lang + '" data-cms-language-panel="' + lang + '"' + (state.language === lang ? "" : " hidden") + '><div class="cms-form-grid">' + fields + '</div></section>';
    }).join("");
    return '<div class="cms-translations cms-span-2"><h3>Լեզուներ և թարգմանություններ</h3><p>Խմբագրեք հայերեն, անգլերեն և ռուսերեն տարբերակները առանձին թաբերում և պահպանեք։</p><div class="cms-language-tabs" role="tablist" aria-label="Խմբագրման լեզու">' + tabs + '</div>' + panels + '</div>';
  }

  function articleLanguagesHtml(item) {
    var tabs = languages.map(function (language) {
      var active = state.language === language[0];
      return '<button type="button" role="tab" id="cms-article-lang-' + language[0] + '" aria-controls="cms-article-panel-' + language[0] + '" aria-selected="' + active + '" tabindex="' + (active ? "0" : "-1") + '" data-cms-language="' + language[0] + '">' + language[1] + '</button>';
    }).join("");
    var panels = languages.map(function (language) {
      var lang = language[0];
      var source = lang === "hy"
        ? { title: item.titleHy || "", description: item.descriptionHy || "", sections: item.sections || [], faq: item.faq || [] }
        : ((item.translations && item.translations[lang]) || { title: "", description: "", sections: [], faq: [] });
      var sections = Array.isArray(source.sections) && source.sections.length ? source.sections : [{ heading: "", body: "" }];
      var sectionBlocks = sections.map(function (section, idx) {
        return '<div class="cms-repeat-block" data-article-section>' +
          '<div class="cms-repeat-head"><strong>Բաժին ' + (idx + 1) + '</strong>' +
          '<button type="button" class="cms-button cms-danger" data-remove-article-section>Հեռացնել</button></div>' +
          '<label><span>Ենթավերնագիր</span><input type="text" data-section-field="heading" value="' + escapeHtml(section.heading || "") + '"></label>' +
          '<label><span>Տեքստ</span><textarea rows="4" data-section-field="body">' + escapeHtml(section.body || "") + '</textarea></label>' +
          '</div>';
      }).join("");
      var fields = '<label class="cms-span-2"><span>Վերնագիր</span><input type="text" lang="' + lang + '" data-article-lang="' + lang + '" data-article-field="title" value="' + escapeHtml(source.title || "") + '" required></label>' +
        '<label class="cms-span-2"><span>Կարճ նկարագրություն</span><textarea rows="3" lang="' + lang + '" data-article-lang="' + lang + '" data-article-field="description" required>' + escapeHtml(source.description || "") + '</textarea></label>' +
        '<div class="cms-span-2 cms-repeat-list" data-article-sections="' + lang + '">' + sectionBlocks +
        '<button type="button" class="cms-button cms-button-muted" data-add-article-section="' + lang + '">+ Ավելացնել բաժին</button></div>' +
        '<label class="cms-span-2"><span>FAQ (JSON)</span><textarea rows="4" lang="' + lang + '" data-article-lang="' + lang + '" data-article-field="faq">' + escapeHtml(prettyJson(source.faq || [])) + '</textarea></label>';
      return '<section role="tabpanel" id="cms-article-panel-' + lang + '" aria-labelledby="cms-article-lang-' + lang + '" data-cms-language-panel="' + lang + '"' + (state.language === lang ? "" : " hidden") + '><div class="cms-form-grid">' + fields + '</div></section>';
    }).join("");
    return '<div class="cms-translations cms-span-2"><h3>Հոդվածի լեզուներ</h3><p>Լրացրեք հայերեն, անգլերեն և ռուսերեն տարբերակները։ Պահպանելուց հետո հոդվածը միանգամից հրապարակվում է /blog/ հասցեում։</p><div class="cms-language-tabs" role="tablist" aria-label="Հոդվածի լեզու">' + tabs + '</div>' + panels + '</div>';
  }

  function readArticleLanguages(form, output) {
    function readSections(lang) {
      var list = form.querySelector('[data-article-sections="' + lang + '"]');
      if (!list) return [];
      return Array.prototype.map.call(list.querySelectorAll("[data-article-section]"), function (block) {
        return {
          heading: block.querySelector('[data-section-field="heading"]').value.trim(),
          body: block.querySelector('[data-section-field="body"]').value.trim()
        };
      }).filter(function (s) { return s.heading || s.body; });
    }
    output.titleHy = form.querySelector('[data-article-lang="hy"][data-article-field="title"]').value.trim();
    output.descriptionHy = form.querySelector('[data-article-lang="hy"][data-article-field="description"]').value.trim();
    output.excerpt = output.descriptionHy;
    output.sections = readSections("hy");
    output.faq = JSON.parse(form.querySelector('[data-article-lang="hy"][data-article-field="faq"]').value || "[]");
    output.translations = Object.assign({}, output.translations || {});
    ["en", "ru"].forEach(function (lang) {
      var title = form.querySelector('[data-article-lang="' + lang + '"][data-article-field="title"]').value.trim();
      var description = form.querySelector('[data-article-lang="' + lang + '"][data-article-field="description"]').value.trim();
      var faq = JSON.parse(form.querySelector('[data-article-lang="' + lang + '"][data-article-field="faq"]').value || "[]");
      output.translations[lang] = {
        title: title,
        description: description,
        sections: readSections(lang),
        faq: faq
      };
    });
    output.titleEn = output.translations.en.title;
    if (output.cover && (!output.ogImage || /\/img\/smart-tech\.png$/.test(output.ogImage) || output.ogImage.indexOf("/media/") >= 0)) {
      output.ogImage = output.cover.indexOf("http") === 0 ? output.cover : "https://smarttechllc.am" + output.cover;
    }
  }

  function readProjectTranslations(form, base) {
    var output = Object.assign({}, base || {});
    ["en", "ru"].forEach(function (lang) {
      var translation = Object.assign({}, output[lang] || {});
      form.querySelectorAll('[data-translation-language="' + lang + '"]').forEach(function (control) {
        var key = control.getAttribute("data-translation-key");
        var value = key === "works" ? splitLines(control.value) : control.value.trim();
        if (value.length) translation[key] = value;
        else delete translation[key];
      });
      if (Object.keys(translation).length) output[lang] = translation;
      else delete output[lang];
    });
    return output;
  }

  function arrayEditorTemplate(data, schema) {
    var items = Array.isArray(data) ? data : [];
    if (state.entityIndex >= items.length) state.entityIndex = Math.max(0, items.length - 1);
    var current = items[state.entityIndex];
    var list = items.map(function (item, index) {
      return '<button type="button" class="cms-entity-item' + (index === state.entityIndex ? " is-active" : "") + '" data-entity-index="' + index + '"><strong>' + escapeHtml(entityName(item, index)) + '</strong><small>' + escapeHtml(entityMeta(item)) + '</small></button>';
    }).join("");
    var addBtn = schema.allowAdd === false ? "" : '<button type="button" class="cms-add-item" data-add-entity>+ Ավելացնել</button>';
    var delBtn = schema.allowDelete === false ? "" : '<button type="button" class="cms-button cms-danger" data-delete-entity>Ջնջել այս ' + escapeHtml(schema.singular) + '</button>';
    var editor = current ? '<form class="cms-form" id="cms-entity-form" data-entity-index="' + state.entityIndex + '"><div class="cms-form-grid">' +
      schema.fields.map(function (field) {
        if (field.type === "translations") return projectTranslationsHtml(current);
        if (field.type === "articleLanguages") return articleLanguagesHtml(current);
        if (state.activeId === "projects" && projectTextKeys.indexOf(field.key) >= 0) return "";
        var val = field.key === "stage" && window.SmartTech && window.SmartTech.projectStages
          ? window.SmartTech.projectStages.selected(current)
          : current[field.key];
        return fieldHtml(field, val);
      }).join("") +
      '</div><div class="cms-form-actions"><button type="submit" class="cms-button cms-button-primary">Պահպանել ամբողջ բաժինը</button>' + delBtn + '</div></form>' :
      '<div class="cms-entity-empty"><p>Այս բաժնում գրառում չկա։<br>Սեղմեք «+ Ավելացնել»։</p><button type="button" class="cms-button cms-button-primary" data-save-empty>Պահպանել դատարկ բաժինը</button></div>';
    return '<div class="cms-entity-shell"><aside class="cms-entity-list-panel"><div class="cms-entity-toolbar"><strong>Գրառումներ (' + items.length + ')</strong>' + addBtn + '</div><div class="cms-entity-list">' + list + '</div></aside><div class="cms-entity-editor">' + editor + '</div></div>';
  }

  function jsonEditorTemplate(data) {
    return '<form class="cms-form" id="cms-json-form"><p class="cms-json-help">Խմբագրեք JSON տվյալները՝ պահպանելով ID-ները և կառուցվածքը։</p><label><span>JSON կարգավորում</span><textarea class="cms-json-editor" rows="24" spellcheck="false">' + escapeHtml(prettyJson(data)) + '</textarea></label><div class="cms-form-actions"><button type="button" class="cms-button cms-button-muted" data-cms-format>Կարգավորել JSON-ը</button><button type="submit" class="cms-button cms-button-primary">Պահպանել</button></div></form>';
  }

  function renderEditor() {
    var panel = byId("cms-editor-panel");
    var title = byId("cms-editor-title");
    var subtitle = byId("cms-editor-subtitle");
    var toggle = byId("cms-mode-toggle");
    if (!panel || !state.meta) return;
    if (title) title.textContent = state.meta.label || state.activeId;
    if (subtitle) subtitle.textContent = state.meta.description || "";
    if (toggle) {
      toggle.hidden = state.activeId === "locales";
      toggle.textContent = state.rawJsonMode ? "Վիզուալ խմբագրիչ" : "JSON ռեժիմ";
    }
    if (state.rawJsonMode || state.activeId === "locales") panel.innerHTML = jsonEditorTemplate(state.data);
    else if (state.activeId === "contacts") panel.innerHTML = contactsTemplate(state.data);
    else if (state.activeId === "company") panel.innerHTML = companyTemplate(state.data);
    else if (state.activeId === "projectSettings") panel.innerHTML = projectSettingsTemplate(state.data);
    else if (state.activeId === "seo") panel.innerHTML = seoTemplate(state.data);
    else if (schemas[state.activeId]) panel.innerHTML = arrayEditorTemplate(state.data, schemas[state.activeId]);
    else panel.innerHTML = jsonEditorTemplate(state.data);
    bindEditorEvents();
  }

  function readFields(form, schema, base) {
    var output = Object.assign({}, base || {});
    schema.fields.forEach(function (field) {
      if (field.type === "translations") {
        output.translations = readProjectTranslations(form, output.translations);
        return;
      }
      if (field.type === "articleLanguages") {
        readArticleLanguages(form, output);
        return;
      }
      var control = form.querySelector('[data-entity-field="' + field.key + '"]');
      if (!control) return;
      if (field.type === "checkbox") output[field.key] = !!control.checked;
      else if (field.type === "number") {
        var numericValue = Number(control.value || 0);
        if (field.min != null) numericValue = Math.max(Number(field.min), numericValue);
        if (field.max != null) numericValue = Math.min(Number(field.max), numericValue);
        output[field.key] = numericValue;
      }
      else if (field.type === "lines" || field.type === "images") output[field.key] = splitLines(control.value);
      else if (field.type === "json") output[field.key] = JSON.parse(control.value || "{}");
      else if (field.key === "managerId") output[field.key] = control.value.trim() || null;
      else output[field.key] = control.value.trim();
    });
    return output;
  }

  function commitEntityForm() {
    var form = byId("cms-entity-form");
    var schema = schemas[state.activeId];
    if (!form || !schema || !Array.isArray(state.data)) return;
    var index = Number(form.getAttribute("data-entity-index"));
    var updated = readFields(form, schema, state.data[index]);
    if (state.activeId === "projects") {
      if (window.SmartTech && window.SmartTech.projectStages) {
        updated.stage = window.SmartTech.projectStages.selected(updated);
      }
      updated.progress = updated.status === "completed" ? 100 : (updated.status === "partial" ? 50 : 0);
    }
    state.data[index] = updated;
  }

  function readObjectForm(form) {
    var output = Object.assign({}, state.data || {});
    form.querySelectorAll("[data-entity-field]").forEach(function (control) {
      var key = control.getAttribute("data-entity-field");
      var type = control.getAttribute("data-field-type") || control.type;
      if (type === "json") output[key] = JSON.parse(control.value || "{}");
      else if (type === "images" || type === "lines") output[key] = splitLines(control.value);
      else output[key] = control.value.trim();
    });
    return output;
  }

  function readSeoForm(form) {
    var output = JSON.parse(JSON.stringify(state.data || {}));
    form.querySelectorAll("[data-seo-lang]").forEach(function (input) {
      var lang = input.getAttribute("data-seo-lang");
      var route = input.getAttribute("data-seo-route");
      var field = input.getAttribute("data-seo-field");
      output[lang] = output[lang] || {};
      output[lang][route] = output[lang][route] || {};
      output[lang][route][field] = input.value.trim();
    });
    return output;
  }

  function savePayload(payload) {
    var api = staffApi();
    setStatus("Փոփոխությունները պահպանվում են...");
    if (api) {
      return api.putDocument(state.activeId, { revision: state.revision, body: payload })
        .then(function () { return api.getDocument(state.activeId); })
        .then(function (doc) {
          state.data = doc.body;
          state.revision = doc.revision;
          try { localStorage.setItem("smarttech.cms.updated", String(Date.now())); } catch (error) {}
          setStatus((state.meta.label || state.activeId) + " բաժինը հրապարակված է կայքում։");
          renderEditor();
          if (typeof api.onDocumentSaved === "function") api.onDocumentSaved(state.activeId);
        })
        .catch(function (error) { setStatus(error.message, true); });
    }
    return requestJson("/api/admin/cms/" + encodeURIComponent(state.activeId), { method: "PUT", body: payload })
      .then(function (response) {
        state.data = response.data != null ? response.data : payload;
        try { localStorage.setItem("smarttech.cms.updated", String(Date.now())); } catch (error) {}
        setStatus((state.meta.label || state.activeId) + " բաժինը պահպանված է։");
        renderEditor();
      })
      .catch(function (error) { setStatus(error.message, true); });
  }

  function renderGallery(container) {
    var target = container.querySelector('[data-field-type="images"]');
    var grid = container.querySelector(".cms-gallery-grid");
    if (!target || !grid) return;
    var urls = splitLines(target.value);
    grid.innerHTML = urls.length ? urls.map(function (url, index) {
      return '<div class="cms-gallery-card"><img src="' + escapeHtml(previewUrl(url)) + '" alt="Նկար ' + (index + 1) + '"><span>' + (index === 0 ? "Գլխավոր նկար" : "Նկար " + (index + 1)) + '</span><div class="cms-gallery-actions">' +
        '<label class="cms-image-upload">Փոխարինել<input type="file" accept="image/jpeg,image/png,image/webp" data-cms-upload="' + escapeHtml(target.getAttribute("data-entity-field")) + '" data-replace-index="' + index + '"></label>' +
        (index ? '<button type="button" data-gallery-first="' + index + '">Դարձնել գլխավոր</button>' : "") +
        '<button type="button" data-gallery-remove="' + index + '">Հեռացնել ցանկից</button></div></div>';
    }).join("") : '<p class="cms-gallery-empty">Նկարներ դեռ չկան։ Ավելացրեք առաջին նկարը։</p>';
    grid.querySelectorAll("img").forEach(function (img) {
      img.addEventListener("error", function () {
        img.hidden = true;
        var message = document.createElement("p");
        message.textContent = "Նկարը հասանելի չէ։ Փոխարինեք այն։";
        img.after(message);
      });
    });
    grid.querySelectorAll("[data-cms-upload]").forEach(function (input) {
      input.addEventListener("change", function () { uploadIntoField(input); });
    });
    grid.querySelectorAll("button").forEach(function (button) {
      button.addEventListener("click", function () {
        var current = splitLines(target.value);
        var remove = button.hasAttribute("data-gallery-remove");
        var index = Number(button.getAttribute(remove ? "data-gallery-remove" : "data-gallery-first"));
        var selected = current.splice(index, 1)[0];
        if (!remove) current.unshift(selected);
        target.value = current.join("\n");
        renderGallery(container);
      });
    });
  }

  function uploadIntoField(input) {
    var file = input.files && input.files[0];
    if (!file) return;
    var api = staffApi();
    var maxBytes = api ? 6 * 1024 * 1024 : 7 * 1024 * 1024;
    if (file.size > maxBytes) return setStatus("Նկարը պետք է լինի մինչև " + (api ? "6MB" : "7MB") + "։", true);
    var field = input.getAttribute("data-cms-upload");
    var schema = schemas[state.activeId] || { folder: "general" };
    setStatus("Նկարը բեռնվում է...");
    input.disabled = true;

    var uploadPromise = api
      ? api.uploadMedia(file)
      : fileToDataUrl(file).then(function (dataUrl) {
          return requestJson("/api/admin/media/images", {
            method: "POST",
            body: { folder: schema.folder, title: file.name, file: { name: file.name, mime: file.type, data: dataUrl } }
          }).then(function (payload) { return { url: payload.asset && payload.asset.url }; });
        });

    uploadPromise.then(function (asset) {
      var target = input.closest(".cms-image-field").querySelector('[data-entity-field="' + field + '"]');
      if (!target || !asset || !asset.url) return;
      if (target.getAttribute("data-field-type") === "images") {
        var images = splitLines(target.value);
        if (input.hasAttribute("data-replace-index")) images[Number(input.getAttribute("data-replace-index"))] = asset.url;
        else if (images.indexOf(asset.url) < 0) images.push(asset.url);
        target.value = images.join("\n");
        renderGallery(input.closest(".cms-image-field"));
      } else {
        target.value = asset.url;
        var fieldBox = input.closest(".cms-image-field");
        var preview = fieldBox.querySelector(".cms-image-preview");
        if (!preview) {
          preview = document.createElement("img");
          preview.className = "cms-image-preview cms-span-2";
          preview.alt = "";
          fieldBox.appendChild(preview);
        }
        preview.src = previewUrl(asset.url);
      }
      setStatus("Նկարը բեռնված է (" + asset.url + ")։ Սեղմեք պահպանել՝ այն գրառմանը կապելու համար։");
    }).catch(function (error) { setStatus(error.message, true); }).finally(function () { input.disabled = false; input.value = ""; });
  }

  function bindEditorEvents() {
    var panel = byId("cms-editor-panel");
    if (!panel) return;

    panel.querySelectorAll("button[data-entity-index]").forEach(function (button) {
      button.addEventListener("click", function () {
        try { commitEntityForm(); } catch (error) { return setStatus("JSON սխալ՝ " + error.message, true); }
        state.entityIndex = Number(button.getAttribute("data-entity-index"));
        renderEditor();
      });
    });

    var languageTabs = panel.querySelectorAll("[data-cms-language]");
    function selectLanguage(button) {
      if (!button) return;
      state.language = button.getAttribute("data-cms-language");
      languageTabs.forEach(function (tab) {
        var active = tab === button;
        tab.setAttribute("aria-selected", String(active));
        tab.tabIndex = active ? 0 : -1;
      });
      panel.querySelectorAll("[data-cms-language-panel]").forEach(function (section) {
        section.hidden = section.getAttribute("data-cms-language-panel") !== state.language;
      });
    }
    languageTabs.forEach(function (button, index) {
      button.addEventListener("click", function () { selectLanguage(button); });
      button.addEventListener("keydown", function (event) {
        var next = event.key === "ArrowRight" ? (index + 1) % 3 : event.key === "ArrowLeft" ? (index + 2) % 3 : event.key === "Home" ? 0 : event.key === "End" ? 2 : -1;
        if (next < 0) return;
        event.preventDefault();
        selectLanguage(languageTabs[next]);
        languageTabs[next].focus();
      });
    });

    panel.querySelectorAll("[data-add-article-section]").forEach(function (button) {
      button.addEventListener("click", function () {
        var lang = button.getAttribute("data-add-article-section");
        var list = panel.querySelector('[data-article-sections="' + lang + '"]');
        if (!list) return;
        var count = list.querySelectorAll("[data-article-section]").length + 1;
        var block = document.createElement("div");
        block.className = "cms-repeat-block";
        block.setAttribute("data-article-section", "");
        block.innerHTML = '<div class="cms-repeat-head"><strong>Բաժին ' + count + '</strong>' +
          '<button type="button" class="cms-button cms-danger" data-remove-article-section>Հեռացնել</button></div>' +
          '<label><span>Ենթավերնագիր</span><input type="text" data-section-field="heading"></label>' +
          '<label><span>Տեքստ</span><textarea rows="4" data-section-field="body"></textarea></label>';
        list.insertBefore(block, button);
      });
    });

    panel.addEventListener("click", function (event) {
      var removeBtn = event.target.closest("[data-remove-article-section]");
      if (!removeBtn) return;
      var list = removeBtn.closest("[data-article-sections]");
      if (!list || list.querySelectorAll("[data-article-section]").length <= 1) return;
      removeBtn.closest("[data-article-section]").remove();
    });

    var add = panel.querySelector("[data-add-entity]");
    if (add) add.addEventListener("click", function () {
      try { commitEntityForm(); } catch (error) { return setStatus("JSON սխալ՝ " + error.message, true); }
      var schema = schemas[state.activeId];
      if (!Array.isArray(state.data)) state.data = [];
      var item = JSON.parse(JSON.stringify(schema.defaults));
      if (Object.prototype.hasOwnProperty.call(item, "id")) item.id = "new-" + Date.now();
      if (Object.prototype.hasOwnProperty.call(item, "slug")) item.slug = "new-" + Date.now();
      if (state.activeId === "seoArticles") {
        state.data.unshift(item);
        state.entityIndex = 0;
      } else {
        state.data.push(item);
        state.entityIndex = state.data.length - 1;
      }
      renderEditor();
    });

    var remove = panel.querySelector("[data-delete-entity]");
    if (remove) remove.addEventListener("click", function () {
      if (!window.confirm("Ջնջե՞լ այս գրառումը։ Փոփոխությունը վերջնական կլինի պահպանելուց հետո։")) return;
      state.data.splice(state.entityIndex, 1);
      state.entityIndex = Math.max(0, state.entityIndex - 1);
      renderEditor();
      setStatus("Գրառումը հանված է։ Սեղմեք պահպանել՝ փոփոխությունը հաստատելու համար։");
    });

    var saveEmpty = panel.querySelector("[data-save-empty]");
    if (saveEmpty) saveEmpty.addEventListener("click", function () { savePayload([]); });

    panel.querySelectorAll("[data-cms-upload]").forEach(function (input) {
      input.addEventListener("change", function () { uploadIntoField(input); });
    });
    panel.querySelectorAll(".cms-gallery-field").forEach(renderGallery);

    var entityForm = byId("cms-entity-form");
    if (entityForm && state.activeId === "projects") {
      var statusControl = entityForm.querySelector('[data-entity-field="status"]');
      var stageControl = entityForm.querySelector('[data-entity-field="stage"]');
      function syncCompletedStage() {
        stageControl.disabled = statusControl.value === "completed";
        if (stageControl.disabled) stageControl.value = "handover";
      }
      statusControl.addEventListener("change", syncCompletedStage);
      syncCompletedStage();
    }
    if (entityForm) entityForm.addEventListener("invalid", function (event) {
      var section = event.target.closest("[data-cms-language-panel]");
      if (section && section.hidden) {
        selectLanguage(panel.querySelector('[data-cms-language="' + section.getAttribute("data-cms-language-panel") + '"]'));
      }
    }, true);
    if (entityForm) entityForm.addEventListener("submit", function (event) {
      event.preventDefault();
      try { commitEntityForm(); } catch (error) { return setStatus("JSON սխալ՝ " + error.message, true); }
      savePayload(state.data);
    });

    var objectForm = byId("cms-object-form");
    if (objectForm) objectForm.addEventListener("submit", function (event) {
      event.preventDefault();
      try { savePayload(readObjectForm(objectForm)); } catch (error) { setStatus("JSON սխալ՝ " + error.message, true); }
    });

    var seoForm = byId("cms-seo-form");
    if (seoForm) seoForm.addEventListener("submit", function (event) {
      event.preventDefault();
      try { savePayload(readSeoForm(seoForm)); } catch (error) { setStatus("Սխալ՝ " + error.message, true); }
    });

    var jsonForm = byId("cms-json-form");
    if (jsonForm) jsonForm.addEventListener("submit", function (event) {
      event.preventDefault();
      try { savePayload(JSON.parse(jsonForm.querySelector(".cms-json-editor").value || "{}")); } catch (error) { setStatus("JSON սխալ՝ " + error.message, true); }
    });

    var format = panel.querySelector("[data-cms-format]");
    if (format) format.addEventListener("click", function () {
      var textarea = panel.querySelector(".cms-json-editor");
      try { textarea.value = prettyJson(JSON.parse(textarea.value || "{}")); setStatus("JSON ձևաչափը կարգավորված է։"); } catch (error) { setStatus("JSON սխալ՝ " + error.message, true); }
    });
  }

  function loadCollection(id) {
    state.activeId = id;
    state.entityIndex = 0;
    state.rawJsonMode = false;
    renderCollectionNav();
    var api = staffApi();
    if (api) {
      return Promise.all([
        api.getDocument(id),
        id === "projects" ? api.getDocument("locales").catch(function () { return { body: {} }; }) : Promise.resolve(null)
      ]).then(function (results) {
        if (state.activeId !== id) return;
        var doc = results[0];
        if (results[1]) state.locales = results[1].body || {};
        state.meta = COLLECTION_META[id] || { label: id, description: "" };
        state.revision = doc.revision;
        state.data = doc.body != null ? doc.body : (state.meta.kind === "array" ? [] : {});
        renderEditor();
      });
    }
    return Promise.all([
      requestJson("/api/admin/cms/" + encodeURIComponent(id)),
      id === "projects" ? requestJson("/api/admin/cms/locales").catch(function () { return { data: {} }; }) : Promise.resolve(null)
    ]).then(function (results) {
      if (state.activeId !== id) return;
      var payload = results[0];
      if (results[1]) state.locales = results[1].data || {};
      state.meta = payload.meta || { label: id, description: "" };
      state.data = payload.data != null ? payload.data : (state.meta.kind === "array" ? [] : {});
      renderEditor();
    });
  }

  function loadCollections() {
    var api = staffApi();
    if (api) {
      var ids = api.collectionIds().slice().sort(function (a, b) {
        var ia = COLLECTION_ORDER.indexOf(a);
        var ib = COLLECTION_ORDER.indexOf(b);
        if (ia < 0 && ib < 0) return a.localeCompare(b);
        if (ia < 0) return 1;
        if (ib < 0) return -1;
        return ia - ib;
      });
      state.collections = ids.map(function (id) {
        return Object.assign({ id: id, hasData: true }, COLLECTION_META[id] || { label: id, description: "Կայքի բովանդակության բաժին։" });
      });
      renderCollectionNav();
      var preferred = state.collections.some(function (item) { return item.id === state.activeId; })
        ? state.activeId
        : ((state.collections[0] && state.collections[0].id) || "projects");
      return loadCollection(preferred);
    }
    return requestJson("/api/admin/cms").then(function (payload) {
      state.collections = (payload.collections || []).filter(function (item) { return item && item.id; });
      renderCollectionNav();
      var preferred = state.collections.some(function (item) { return item.id === state.activeId; }) ? state.activeId : ((state.collections[0] && state.collections[0].id) || "contacts");
      return loadCollection(preferred);
    });
  }

  function bindNav() {
    var nav = byId("cms-collection-nav");
    if (nav) {
      nav.addEventListener("click", function (event) {
        var button = event.target.closest("[data-cms-collection]");
        if (!button) return;
        if (typeof window.adminSwitchWorkspace === "function") window.adminSwitchWorkspace("cms");
        var id = button.getAttribute("data-cms-collection");
        if (!id || id === state.activeId) return;
        setStatus("");
        loadCollection(id).catch(function (error) { setStatus(error.message, true); });
      });
    }
    var toggle = byId("cms-mode-toggle");
    if (toggle) {
      toggle.addEventListener("click", function () {
        if (!state.rawJsonMode) {
          try { commitEntityForm(); } catch (error) { return setStatus("JSON սխալ՝ " + error.message, true); }
        }
        state.rawJsonMode = !state.rawJsonMode;
        renderEditor();
      });
    }
  }

  function openCmsWorkspace() {
    if (!state.collections.length) loadCollections().catch(function (error) { setStatus(error.message, true); });
  }

  window.SmartTechAdminCms = {
    init: function () { if (!state.initialized) { state.initialized = true; bindNav(); } },
    open: openCmsWorkspace,
    reload: loadCollections,
    loadCollection: loadCollection
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", window.SmartTechAdminCms.init);
  else window.SmartTechAdminCms.init();
})(window);
