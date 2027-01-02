"use strict";

const ssr = require("../lib/ssr-renderer");
const seo = require("../lib/seo-config");
const store = require("../lib/mysql-store");

function buildFixturePayload() {
  const collections = store.seed();
  collections.company = {
    name: "Smart Tech",
    legalName: "Smart Tech LLC",
    assetBase: "",
    logo: "",
    logoOptions: [],
    heroTitle: "Smart Tech",
    heroLead: "Անվտանգություն և ինժեներական համակարգեր",
    heroImages: ["/img/smart-tech.png", "/img/smart-tech.png"],
    licenseDocuments: [],
    stats: [{ value: "2012", label: "սկիզբ" }, { value: "100+", label: "նախագիծ" }],
    aboutTitle: "Մեր մասին",
    about: ["Smart Tech LLC — անվտանգության և ինժեներական համակարգեր 2012 թվականից։"],
    values: [{ title: "Որակ", text: "Հուսալի նախագծում և տեղադրում" }]
  };
  collections.contacts = {
    phone: "+37477424643",
    secondaryPhone: "+37496424643",
    phones: [{ number: "+37477424643", label: "Գրասենյակ" }],
    email: "info@smarttechllc.am",
    emails: ["info@smarttechllc.am"],
    address: "10 Vazgen Sargsyan St, Yerevan",
    addressHy: "Վազգեն Սարգսյան 10, Երևան",
    map: { lat: 40.1763311, lng: 44.5111915 },
    socials: [{ label: "Facebook", href: "https://facebook.com/smarttech" }]
  };
  collections.navigation = [
    { href: "#top" },
    { href: "#services", submenu: true },
    { href: "#projects", submenu: true },
    { href: "#team", submenu: true },
    { href: "#partners" },
    { href: "#about" },
    { href: "#contact" }
  ];
  collections.services = [
    { id: "video-surveillance", title: "Տեսահսկում", lead: "CCTV համակարգեր", tags: ["CCTV"], image: "/img/smart-tech.png" },
    { id: "fire-security", title: "Հրդեհային ազդանշան", lead: "Հրդեհային անվտանգություն", tags: ["Fire"], image: "/img/smart-tech.png" },
    { id: "networks", title: "Ցանցեր և Wi-Fi", lead: "LAN և Wi-Fi համակարգեր", tags: ["LAN"], image: "/img/smart-tech.png" }
  ];
  collections.projects = [
    { id: "demo-project", title: "Demo Project", status: "current", works: ["CCTV", "LAN"], images: ["/img/smart-tech.png"] }
  ];
  collections.team = [
    { id: "director", title: "Տնօրեն", cardTitle: "Տնօրեն", cardMeta: "Ղեկավարում", text: "Կառավարում և որակ", image: "/img/smart-tech.png" }
  ];
  collections.partners = [{ name: "Partner", logo: "/img/smart-tech.png" }];
  collections.technologyPartners = [{ name: "Hikvision", logo: "/img/smart-tech.png" }];

  const baseDict = (title, h1, more) => ({
    nav: { home: "Home", services: "Services", projects: "Projects", team: "Team", about: "About", contact: "Contact", request: "Request", partners: "Partners", blog: "Blog" },
    common: { requestSurvey: "Survey", proposal: "Proposal", learnMore: "More", allProjects: "All Projects" },
    hero: { title: h1, kicker: title, lead: "Smart Tech engineering systems and maintenance since 2012 across Yerevan and Armenia." },
    home: { servicesEyebrow: "Services", servicesTitle: "Engineering Services", projectsEyebrow: "Projects", projectsTitle: "Our Projects", trustTitle: "Trust", galleryTitle: "Gallery", featuredTitle: "Featured" },
    servicesPage: { eyebrow: "Services", title: "Engineering Services", text: "Design, installation and support." },
    projectsPage: { eyebrow: "Projects", title: "Completed & Ongoing Projects", text: "Selected engineering works.", currentTitle: "In Progress", completedTitle: "Completed", galleryTitle: "Gallery" },
    partnersPage: { eyebrow: "Partners", title: "Clients & Technology Partners", text: "Trusted equipment and long-term clients.", brandsTitle: "Technology Brands", clientsTitle: "Clients" },
    teamPage: { eyebrow: "Team", title: "Engineering & Field Team", text: "Project managers, designers and engineers." },
    about: { eyebrow: "About", title: "About Smart Tech LLC", text: "Delivering engineering systems since 2012." },
    contact: { eyebrow: "Contact", title: "Contact Smart Tech", text: "10 Vazgen Sargsyan St, Yerevan", labels: { office: "Office", powder: "Coatings", store: "Supply", main: "Main", address: "Address", name: "Name", phone: "Phone", message: "Message", send: "Send" } },
    ...more
  });
  collections.locales = {
    hy: baseDict("Անվտանգության և ինժեներական համակարգեր", "Smart Tech"),
    ru: baseDict("Системы безопасности и инженерия", "Smart Tech"),
    en: baseDict("Security & Engineering Systems", "Smart Tech")
  };
  return { source: "mysql", updatedAt: "ssr-fixture", collections };
}

const supabaseData = buildFixturePayload();
const indexableRoutes = Object.keys(seo.routeSeo)
  .map((k) => seo.routeSeo[k])
  .filter((m) => m.includeInSitemap && !/noindex/i.test(m.robots || ""))
  .map((m) => m.canonicalPath || m.path);

const langs = ["hy", "ru", "en"];
let failures = 0;
let checked = 0;

for (const routePath of indexableRoutes) {
  for (const lang of langs) {
    const url = lang === "hy" ? routePath : routePath + "?lang=" + lang;
    checked++;
    let html;
    try {
      html = ssr.renderPageHtml(url, { supabaseData, bypassCache: true });
    } catch (err) {
      console.error("CRASH:", url, err.message);
      failures++;
      continue;
    }
    if (!html) {
      console.error("NULL HTML:", url);
      failures++;
      continue;
    }
    const h1Match = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
    const h1Text = h1Match ? h1Match[1].replace(/<[^>]+>/g, "").trim() : "";
    const mainMatch = html.match(/<main id="site-main">([\s\S]*?)<\/main>/i);
    const mainText = mainMatch ? mainMatch[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim() : "";
    const hasNoindex = /<meta[^>]+name="robots"[^>]+noindex/i.test(html);
    const hasPhone = html.includes("+37477424643") || html.includes("+374 77 424 643");
    const hasWhatsapp = html.includes("wa.me/37477424643");
    const hasHreflang = html.includes('hreflang="ru"') && html.includes('hreflang="en"') && html.includes('hreflang="hy"');
    const hasLangAttr = html.includes('<html lang="' + lang + '">');
    const hasLoadingOnly = html.includes("home-loading-shell");

    const errs = [];
    if (!h1Text) errs.push("missing H1");
    if (mainText.length < 40) errs.push("main text too short (" + mainText.length + ")");
    if (hasNoindex) errs.push("has noindex!");
    if (!hasPhone) errs.push("missing phone");
    if (!hasWhatsapp) errs.push("missing WhatsApp");
    if (!hasHreflang) errs.push("missing hreflang");
    if (!hasLangAttr) errs.push("wrong html lang");
    if (hasLoadingOnly) errs.push("still has loading shell");

    if (errs.length) {
      console.error("FAIL:", url, "->", errs.join(", "));
      failures++;
    } else if (lang === "hy") {
      console.log("OK:", url.padEnd(48), "chars:", String(mainText.length).padStart(5), "H1:", h1Text.slice(0, 42));
    }
  }
}

console.log("\nChecked " + checked + " localized SSR pages (" + indexableRoutes.length + " routes x 3 languages). Failures: " + failures);
if (failures > 0) process.exit(1);
