const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const rootDir = path.resolve(__dirname, "..");

const REQUIRED_CORE_FILES = ["src/core/namespace.js"];

const ROOT_FILES = [
  "app.js", "lib/load-env.js", "lib/mysql-members.js", "lib/mysql-store.js", "lib/release-manager.js", "lib/staff-crypto.js", "lib/staff-app.js", "admin/console.js", "admin/server.js", "scripts/migrate-all-to-mysql.cjs", "scripts/mysql.cjs", "scripts/migrate-images-to-mysql.cjs",
  "new-start.js",
  "lib/storage-url.js",
  "lib/repository-content.js",
  "lib/disabled-admin.js",
  "lib/hosting-routes.js",
  "server.js",
  "admin/cms-store.js",
  "lib/seo-config.js",
  "lib/ssr-renderer.js",
  "lib/project-seo.js",
  "lib/project-seo-routes.js",
  "lib/publication-routes.js",
  "lib/design-previews.js",
  "scripts/preview-designs.cjs",
  "src/previews/controls.js",
  "lib/seo-landings.js",
  "lib/seo-articles.js",
  "lib/build-static.js",
  "lib/apply-seo.js",
  "lib/check-syntax.js",
  "admin/panel.js",
  "admin/messages.js",
  "admin/cms-editor.js",
  "src/main.js"
];

const SCAN_DIRS = [
  "src/core",
  "src/sections",
  "src/content"
];

function ensureCoreBootstrap() {
  REQUIRED_CORE_FILES.forEach((relativePath) => {
    const filePath = path.join(rootDir, relativePath);
    if (fs.existsSync(filePath)) return;
    throw new Error("Missing required core module: " + relativePath);
  });
}

function collectJsFiles(dir, results) {
  const absoluteDir = path.join(rootDir, dir);
  if (!fs.existsSync(absoluteDir)) return;

  fs.readdirSync(absoluteDir, { withFileTypes: true }).forEach((entry) => {
    const relativePath = path.join(dir, entry.name).replace(/\\/g, "/");
    if (entry.isDirectory()) {
      collectJsFiles(relativePath, results);
      return;
    }
    if (entry.isFile() && entry.name.endsWith(".js")) {
      results.push(relativePath);
    }
  });
}

function collectFiles() {
  const files = ROOT_FILES.slice();
  SCAN_DIRS.forEach((dir) => collectJsFiles(dir, files));
  return Array.from(new Set(files)).sort();
}

ensureCoreBootstrap();

const files = collectFiles();

files.forEach((file) => {
  const filePath = path.join(rootDir, file);
  if (!fs.existsSync(filePath)) {
    throw new Error("Syntax check failed: missing file " + file);
  }
  try {
    execFileSync(process.execPath, ["--check", filePath], {
      stdio: ["ignore", "pipe", "pipe"]
    });
    console.log("Syntax OK:", file);
  } catch (error) {
    const details = error.stderr ? String(error.stderr).trim() : error.message;
    throw new Error("Syntax check failed in " + file + (details ? "\n" + details : ""));
  }
});

console.log("Syntax check OK (" + files.length + " files)");
