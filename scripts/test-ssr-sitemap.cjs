"use strict";

const ssr = require("../lib/ssr-renderer");
const seo = require("../lib/seo-config");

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
      html = ssr.renderPageHtml(url);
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
    if (mainText.length < 80) errs.push("main text too short (" + mainText.length + ")");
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
