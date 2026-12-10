# ConsultTime — Administrator Dashboard UI

A responsive, read-only administrator workspace for the current ConsultTime React/Vite project. Designed for your `admin-dashboard-integration` branch, **after** the Student and Faculty dashboard integrations.

## Package contents

| Path | Purpose |
| --- | --- |
| `src/pages/AdminDashboard.jsx` | Complete React administrator workspace |
| `src/styles/admin-dashboard.css` | Fully scoped responsive styling |
| `scripts/enable-admin-dashboard.cjs` | One-time routing integration with backups |

## Features

- Professional dark sidebar / crimson-accented workspace; mobile navigation.
- Overview: live appointment counts, pending, approved, registered students, scheduled 7-day chart, status distribution, next approved appointments, faculty activity.
- Consultations: working text search, status/faculty/date filters, sorting, pagination, and a read-only detail drawer.
- Faculty and student activity directories derived from actual appointment records.
- Reports: summary, status trends, scheduled dates and working CSV export with spreadsheet formula-injection protection.
- Profile: authenticated administrator information, read-only.
- Accessible focus states, detail-dialog Escape key and keyboard handling; reduced-motion support.

**Not implemented:** administrator status changes, messaging, account editing or new API endpoints. The UI avoids pretending these features exist. Appointment approval/decline remains with the authorized faculty account.

## Installation in Windows CMD

1. Stop your local dev server with **Ctrl+C**.
2. Make sure the terminal is in your current redesigned repository:

   ```cmd
   cd /d C:\Dev\ConsultTime-Redesign
   git status -sb
   ```

   The branch should be `admin-dashboard-integration`. The installer refuses to run if `src/pages/PortalPage.jsx` or `src/App.jsx` has uncommitted edits.

3. Extract this ZIP and copy/merge its `src` and `scripts` folders into `C:\Dev\ConsultTime-Redesign`. **Do not leave the package nested inside another folder.** If you have an earlier copy of `AdminDashboard.jsx`, back up your personal edits before replacing it.
4. Run:

   ```cmd
   node scripts\enable-admin-dashboard.cjs
   npm run build
   npm run dev
   ```

5. Log in locally using an existing **administrator** test account; visit `http://localhost:5173/portal`.
6. Test all six navigation sections, search/filtering, detail drawer, CSV download, and mobile layout. Confirm faculty and student dashboards still work. Use a **test database**, not production data, for functional testing.
7. Review changes before committing:

   ```cmd
   git status -sb
   git diff --check
   git diff -- src/pages/PortalPage.jsx src/App.jsx
   ```

   Don't use `git add -A` without reviewing the entire working tree.

## Data sources and compatibility

The component expects `user`, `appointments`, `summary`, `error`, `message`, `busy`, and `refresh` props passed from the existing `PortalPage.jsx`. It reuses `GET /appointments` and `GET /admin/summary` through the existing portal logic and adds **no backend, database, SMTP, OTP, or authentication modifications**.

For the installer to work, current files must contain these existing anchors:

- `PortalPage.jsx`: `import FacultyDashboard from "./FacultyDashboard.jsx";` and `  const openRequests = appointments.filter(`
- `App.jsx`: `["student", "faculty"].includes(user?.role)` and `user?.role === "student" ? " is-student-portal" : " is-faculty-portal"`

If the anchors differ, the installer stops without modifying source files. Don't force it; review the actual code first.

The installer backs up the two original routing files outside the repository under `C:\Dev\ConsultTime-Review\admin-integration-backups\<timestamp>` (based on the parent of your repository), and is idempotent if the expected changes already exist.

## Git authorship

Use truthful authorship and co-author attribution. Whoever actually implements and reviews a contribution should commit it. Team members can earn their own commits by making substantive improvements, testing fixes, or implementing new functionality—not by relabeling someone else's work.

## Important limitations

- The dashboard's faculty/student activity directories are grouped from **appointment names**, not from a full user directory. They are not complete account lists.
- The seven-day chart shows **scheduled appointment dates**, not registration dates or request creation dates.
- Data export includes personal information; distribute files only to authorized personnel.
- Tested against this package's component syntax and the supplied integration anchors, not against your full private Windows working tree. Run `npm run build` and local functional tests after copying.
