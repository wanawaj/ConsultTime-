#!/usr/bin/env node
/* Safely connect the ConsultTime Admin Dashboard on admin-dashboard-integration. */
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

const root = path.resolve(__dirname, "..");
const portalPath = path.join(root, "src", "pages", "PortalPage.jsx");
const appPath = path.join(root, "src", "App.jsx");
const adminPath = path.join(root, "src", "pages", "AdminDashboard.jsx");
const stylePath = path.join(root, "src", "styles", "admin-dashboard.css");
const abort = (message) => { console.error(`Admin integration stopped: ${message}`); process.exit(1); };
const read = (file) => fs.readFileSync(file, "utf8");
function replaceOnce(source, needle, replacement, label) {
  const position = source.indexOf(needle);
  if (position < 0 || source.indexOf(needle, position + needle.length) !== -1) {
    abort(`Expected exactly one ${label} anchor; nothing was changed.`);
  }
  return source.slice(0, position) + replacement + source.slice(position + needle.length);
}

try {
  const branch = execFileSync("git", ["branch", "--show-current"], { cwd: root, encoding: "utf8" }).trim();
  if (branch !== "admin-dashboard-integration") abort(`Current branch is '${branch}', not 'admin-dashboard-integration'.`);
} catch (error) {
  if (error.code === 1) process.exit(1);
  abort(`Could not verify Git state: ${error.message}`);
}
for (const file of [portalPath, appPath, adminPath, stylePath]) {
  if (!fs.existsSync(file)) abort(`Required file is missing: ${path.relative(root, file)}`);
}

const oldPortal = read(portalPath);
const oldApp = read(appPath);
let portal = oldPortal;
let app = oldApp;

const adminImport = 'import AdminDashboard from "./AdminDashboard.jsx";';
const adminBranch = '  if (user.role === "admin") {';
const hasPortalImport = portal.includes(adminImport);
const hasPortalBranch = portal.includes(adminBranch);
if (hasPortalImport !== hasPortalBranch) abort("PortalPage.jsx appears partially integrated; inspect it before running this script.");
if (!hasPortalImport) {
  portal = replaceOnce(
    portal,
    'import FacultyDashboard from "./FacultyDashboard.jsx";',
    'import FacultyDashboard from "./FacultyDashboard.jsx";\n' + adminImport,
    "FacultyDashboard import"
  );
  portal = replaceOnce(
    portal,
    '  const openRequests = appointments.filter(',
    `  if (user.role === "admin") {\n    return (\n      <AdminDashboard\n        user={user}\n        appointments={appointments}\n        summary={summary}\n        error={error}\n        message={message}\n        busy={busy}\n        refresh={refresh}\n      />\n    );\n  }\n  const openRequests = appointments.filter(`,
    "admin render branch"
  );
}

const previousRoles = '["student", "faculty"].includes(user?.role)';
const adminRoles = '["student", "faculty", "admin"].includes(user?.role)';
const previousClass = 'user?.role === "student" ? " is-student-portal" : " is-faculty-portal"';
const adminClass = 'user?.role === "student" ? " is-student-portal" : user?.role === "admin" ? " is-admin-portal" : " is-faculty-portal"';
const hasAppRoles = app.includes(adminRoles);
const hasAppClass = app.includes('" is-admin-portal"');
if (hasAppRoles !== hasAppClass) abort("App.jsx appears partially integrated; inspect it before running this script.");
if (hasPortalImport && hasPortalBranch && hasAppRoles && hasAppClass) {
  console.log("Administrator Dashboard is already connected. No source changes were needed.");
  process.exit(0);
}
// Require clean routing targets before touching source; untracked new dashboard files are OK.
try {
  const modifiedTargets = execFileSync("git", ["status", "--porcelain", "--", "src/pages/PortalPage.jsx", "src/App.jsx"], { cwd: root, encoding: "utf8" }).trim();
  if (modifiedTargets) abort("PortalPage.jsx or App.jsx has uncommitted edits. Review/save them before running this integration.");
} catch (error) {
  if (error.code === 1) process.exit(1);
  abort(`Could not verify tracked routing files: ${error.message}`);
}
if (!hasAppRoles) {
  app = replaceOnce(app, previousRoles, adminRoles, "workspace role list");
  app = replaceOnce(app, previousClass, adminClass, "workspace main class");
}

if (oldPortal === portal && oldApp === app) {
  console.log("Administrator Dashboard is already connected. No source changes were needed.");
  process.exit(0);
}

const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
const backups = path.resolve(root, "..", "ConsultTime-Review", "admin-integration-backups", timestamp);
fs.mkdirSync(backups, { recursive: true });
fs.writeFileSync(path.join(backups, "PortalPage.jsx"), oldPortal);
fs.writeFileSync(path.join(backups, "App.jsx"), oldApp);
try {
  if (oldPortal !== portal) fs.writeFileSync(portalPath, portal);
  if (oldApp !== app) fs.writeFileSync(appPath, app);
} catch (error) {
  console.error(`Write failed: ${error.message}. Restoring original files from backup.`);
  fs.copyFileSync(path.join(backups, "PortalPage.jsx"), portalPath);
  fs.copyFileSync(path.join(backups, "App.jsx"), appPath);
  process.exit(1);
}
console.log("AdminDashboard.jsx connected to PortalPage.jsx and App.jsx.");
console.log(`Original routing files backed up to: ${backups}`);
console.log("Next: npm run build && npm run dev");
