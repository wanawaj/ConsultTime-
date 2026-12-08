/*
  One-time, non-destructive installer for Ian's student portal in Waj's redesign.
  Does not modify backend, credentials, Git branches or commits.
*/
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const portalPath = path.join(root, 'src', 'pages', 'PortalPage.jsx');
const appPath = path.join(root, 'src', 'App.jsx');
const requiredJSX = [
  'src/pages/StudentDashboard.jsx',
  'src/components/StudentCalendar.jsx',
  'src/components/MessageCenter.jsx',
  'src/styles/student-integration.css',
];
const cssFromIan = [
  'src/styles/student-dashboard.css',
  'src/styles/student-calendar.css',
  'src/styles/message-center.css',
];

function fail(message) {
  console.error(`\nINSTALL STOPPED: ${message}`);
  process.exit(1);
}
function absolute(rel) { return path.join(root, ...rel.split('/')); }
for (const rel of requiredJSX) if (!fs.existsSync(absolute(rel))) {
  fail(`Missing ${rel}. Copy the ZIP's src folder into the ConsultTime-Redesign project first.`);
}
if (!fs.existsSync(portalPath) || !fs.existsSync(appPath)) {
  fail('Open this ZIP inside your real ConsultTime-Redesign project (src/App.jsx and src/pages/PortalPage.jsx required).');
}

// Read and validate everything before touching any project file.
let cssSources = {};
for (const rel of cssFromIan) {
  if (fs.existsSync(absolute(rel))) continue; // Preserve any CSS already in the project.
  try {
    const bytes = execFileSync('git', ['show', `upstream/ian:${rel}`], { cwd: root, maxBuffer: 15 * 1024 * 1024 });
    if (!bytes.length) fail(`Ian's ${rel} is empty.`);
    cssSources[rel] = bytes;
  } catch (error) {
    fail(`Cannot retrieve ${rel} from upstream/ian. Run "git fetch upstream" and retry. Do NOT replace origin or reset your branch.`);
  }
}

const oldPortal = fs.readFileSync(portalPath, 'utf8');
const oldApp = fs.readFileSync(appPath, 'utf8');
let portal = oldPortal;
let app = oldApp;

if (!portal.includes('import StudentDashboard from "./StudentDashboard.jsx";')) {
  const line = 'import SelectField from "../components/SelectField.jsx";';
  if (!portal.includes(line)) fail('Unexpected PortalPage.jsx imports: integration not applied. Your file may differ from the one reviewed.');
  portal = portal.replace(line, `${line}\nimport StudentDashboard from "./StudentDashboard.jsx";`);
}
if (!portal.includes('<StudentDashboard')) {
  const anchor = '  const isStudent = user.role === "student";';
  if (!portal.includes(anchor)) fail('Cannot locate original student role check in PortalPage.jsx. No files changed.');
  const roleBranch = `  const isStudent = user.role === "student";
  if (isStudent) {
    return (
      <StudentDashboard
        user={user}
        faculty={faculty}
        appointments={appointments}
        facultyId={facultyId}
        setFacultyId={setFacultyId}
        date={date}
        setDate={setDate}
        time={time}
        setTime={setTime}
        topic={topic}
        setTopic={setTopic}
        notes={notes}
        setNotes={setNotes}
        days={days}
        times={times}
        busy={busy}
        message={message}
        error={error}
        createRequest={createRequest}
        changeStatus={changeStatus}
        refresh={refresh}
      />
    );
  }`;
  portal = portal.replace(anchor, roleBranch);
}
if (!app.includes('import { useAuth } from "./context/AuthContext.jsx";')) {
  const anchor = 'import PortalPage from "./pages/PortalPage.jsx";';
  if (!app.includes(anchor)) fail('Could not locate PortalPage import in src/App.jsx. No files changed.');
  app = app.replace(anchor, `${anchor}\nimport { useAuth } from "./context/AuthContext.jsx";`);
}
if (!app.includes('const isStudentPortal =')) {
  const start = app.indexOf('export default function App()');
  if (start < 0) fail('Could not locate App() component in src/App.jsx. No files changed.');
  const anchor = '  const { pathname } = useLocation();';
  const before = app.slice(0, start);
  let inside = app.slice(start);
  if (!inside.includes(anchor)) fail('Could not locate App() route state. No files changed.');
  inside = inside.replace(anchor, `${anchor}\n  const { user } = useAuth();\n  const isStudentPortal = pathname === "/portal" && user?.role === "student";`);
  app = before + inside;
}
if (app.includes('      <SiteHeader />')) app = app.replace('      <SiteHeader />', '      {!isStudentPortal && <SiteHeader />}');
if (app.includes('      <SiteFooter />')) app = app.replace('      <SiteFooter />', '      {!isStudentPortal && <SiteFooter />}');
if (!app.includes('!isStudentPortal && <SiteHeader />') || !app.includes('!isStudentPortal && <SiteFooter />')) {
  fail('Unexpected header/footer markup in App.jsx. No files changed.');
}
if (app.includes('className="site-main"')) app = app.replace('className="site-main"', 'className={`site-main${isStudentPortal ? " is-student-portal" : ""}`}');
if (!app.includes('is-student-portal')) fail('Could not scope student layout in App.jsx. No files changed.');

// Keep untouched copies outside the Git repository.
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const backupRoot = path.join(path.dirname(root), 'ConsultTime-Review', 'student-integration-backups', stamp);
fs.mkdirSync(backupRoot, { recursive: true });
fs.writeFileSync(path.join(backupRoot, 'App.jsx'), oldApp);
fs.writeFileSync(path.join(backupRoot, 'PortalPage.jsx'), oldPortal);
for (const [rel, bytes] of Object.entries(cssSources)) {
  const dest = absolute(rel);
  fs.mkdirSync(path.dirname(dest), {recursive:true});
  fs.writeFileSync(dest, bytes, { flag: 'wx' });
  console.log(`Added Ian CSS: ${rel}`);
}
if (portal !== oldPortal) { fs.writeFileSync(portalPath, portal); console.log('Updated src/pages/PortalPage.jsx (student-only branch)'); }
if (app !== oldApp) { fs.writeFileSync(appPath, app); console.log('Updated src/App.jsx (student-only layout)'); }
console.log('\nStudent Dashboard integration files installed.');
console.log('Backups:', backupRoot);
console.log('Next: npm run build, then npm run dev. Backend messaging still requires separate integration.');
