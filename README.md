# College Lab Usage & Attendance Management System (Prototype)

A lightweight, static front-end prototype built with **HTML5, CSS3, and vanilla JavaScript** for demonstrating a college lab session, workstation allocation, and live attendance workflow.

> **Important Limitation:** This is a client-side demonstration prototype using `localStorage` for persistence and `sessionStorage` for per-tab login state. It syncs changes across tabs within the **same browser**, and does **not** provide real-time network communication across separate computers or browsers.

---

## Project Structure

- `index.html` &mdash; Login screen and role-based dashboards (Admin, Teacher, Student, HOD)
- `style.css` &mdash; Minimal, responsive administrative styling
- `script.js` &mdash; State management (`localStorage`), role authentication, and interactive workflows
- `README.md` &mdash; Setup, credentials, and Render deployment guide

---

## Demo Login Credentials

Student IDs are preserved as strings (`23102085`, `2210159`) where the first two digits denote the admission year.

| Role | User ID | Password | Notes |
| --- | --- | --- | --- |
| **Admin** | `admin` | `admin123` | Configure PC-to-Lab mapping, master data, and overview |
| **Teacher** | `T001` | `teacher123` | Start lab sessions and monitor live student lobby |
| **Student 1** | `23102085` | `student123` | Rahul Sharma (`PC-001`, initially `Lab 01`) |
| **Student 2** | `2210159` | `student123` | Amit Patel (`PC-004`, initially `Lab 02`) |
| **HOD** | `hod` | `hod123` | Monitor active labs and aggregate counts (no student names/IDs) |

You can also use the **Demo Switch** dropdown in the top header bar after signing in to switch roles quickly within the same tab, or open multiple tabs in the same browser (each tab maintains its own logged-in role while sharing `localStorage` data).

---

## How to Run Locally

Because this is a pure static site with no build step or backend:

1. **Option A (Direct file open):** Double-click `index.html` to open it in any modern browser.
2. **Option B (Local static server &mdash; recommended for multi-tab testing):**
   Run any simple static HTTP server from the project folder, for example:
   ```bash
   python -m http.server 8080
   ```
   Then open `http://localhost:8080` in your browser.

---

## How to Deploy as a Static Site on Render

1. Push `index.html`, `style.css`, `script.js`, and `README.md` to a GitHub/GitLab repository.
2. Log in to [Render](https://render.com/) and click **New +** &rarr; **Static Site**.
3. Connect your repository.
4. Configure the Static Site settings:
   - **Build Command:** *(leave empty)*
   - **Publish Directory:** `.`
5. Click **Create Static Site**. Render will serve `index.html` directly over HTTPS.

---

## Recommended Demonstration Flow

1. **Admin (`admin`):**
   - Inspect the System Overview, PC-to-Lab table (`PC-001`..`PC-007`), and Master Data tabs (`Subjects`, `Labs`, `Semesters`, `Classes / Divisions`, `Teachers`).
   - Reassign a PC's lab (e.g., move `PC-002` or `PC-001`) and observe the **PC Relocation History** log with timestamp.
   - Edit or add a subject (e.g., modify `Computer Networks`) to show dynamic updates in Teacher dropdowns.
2. **Teacher (`T001`):**
   - Select Lab (`Lab 01`), Semester, Class/Division, Subject, independent Start Time, Duration, and Scheduled End Time, then click **Start Lab Session**.
3. **Student (`23102085`):**
   - Verify workstation identity (`PC-001` in `Lab 01`) and click **Join Session**.
   - Test **Simulate Disconnect**, **Simulate Reconnect**, **Leave Session**, and **Rejoin Session**.
   - Optionally toggle *"Show sessions in other labs"* or reassign `PC-001` in Admin to demonstrate the lab mismatch block warning.
4. **Teacher (`T001`) Live Lobby:**
   - Observe updated counts (`Total Students Joined`, `Connected`, `Disconnected`, `Left`), status badges, and expandable **Activity History** per student.
5. **HOD (`hod`):**
   - View all active lab sessions with aggregate counts only (`Total Joined`, `Connected`, `Disconnected`), confirming individual student names and IDs remain hidden.
