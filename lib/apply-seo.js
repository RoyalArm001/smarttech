const fs = require("fs");
const path = require("path");
const seo = require("./seo-config");

const rootDir = path.resolve(__dirname, "..");
const siteDir = rootDir;

const pageRoutes = {
  "index.html": "index",
  "services.html": "services",
  "service.html": "service",
  "projects.html": "projects",
  "album.html": "album",
  "chat.html": "chat",
  "project.html": "project",
  "our-jobs.html": "our-jobs",
  "request.html": "request",
  "partners.html": "partners",
  "team.html": "team",
  "member.html": "member",
  "about.html": "about",
  "contact.html": "contact",
  "landing.html": "landing",
  "blog.html": "blog",
  "article.html": "article"
};

Object.keys(pageRoutes).forEach((fileName) => {
  const route = pageRoutes[fileName];
  ["pages", path.join("lib", "page-templates")].forEach((dirName) => {
    const filePath = path.resolve(siteDir, dirName, fileName);
    if (!fs.existsSync(filePath)) return;
    const html = fs.readFileSync(filePath, "utf8");
    fs.writeFileSync(filePath, seo.applySeo(html, route));
  });
});

["login.html", "profile.html"].forEach((fileName) => {
  ["pages", path.join("lib", "page-templates")].forEach((dirName) => {
    const filePath = path.resolve(siteDir, dirName, fileName);
    if (!fs.existsSync(filePath)) return;
    const html = fs.readFileSync(filePath, "utf8");
    fs.writeFileSync(filePath, seo.applyAssetVersion(html));
  });
});

fs.writeFileSync(path.resolve(siteDir, "sitemap.xml"), seo.sitemapXml());
fs.writeFileSync(path.resolve(siteDir, "robots.txt"), seo.robotsTxt());

console.log("SEO metadata, cache-busting versions, robots.txt and sitemap.xml updated.");
