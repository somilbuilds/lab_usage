(function () {
  "use strict";

  const STORAGE_KEY = "college_lab_usage_prototype_v1";
  const SESSION_USER_KEY = "college_lab_session_user_v1";

  // Hardcoded demo accounts (Student IDs strictly stored as strings)
  const HARDCODED_ACCOUNTS = {
    admin: {
      id: "admin",
      password: "admin123",
      role: "admin",
      name: "System Administrator"
    },
    hod: {
      id: "hod",
      password: "hod123",
      role: "hod",
      name: "Head of Department"
    }
  };

  const DEMO_STUDENTS = [
    {
      id: "23102085",
      password: "student123",
      role: "student",
      name: "Rahul Sharma",
      machineId: "PC-001"
    },
    {
      id: "2210159",
      password: "student123",
      role: "student",
      name: "Amit Patel",
      machineId: "PC-004"
    }
  ];

  // UI state (non-persistent view preferences)
  const uiState = {
    activeMasterTab: "subjects",
    editingMasterItem: null, // { type, id }
    expandedStudentIds: new Set(),
    selectedTeacherSessionId: null,
    adminSection: "all"
  };

  /* ---------------- UTILITIES ---------------- */
  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function generateId(prefix) {
    return prefix + "-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 6);
  }

  function formatTimestamp(date) {
    const d = date ? new Date(date) : new Date();
    return d.toLocaleString("en-IN", {
      year: "numeric",
      month: "short",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: true
    });
  }

  function formatTime24To12(timeStr) {
    if (!timeStr || !timeStr.includes(":")) return timeStr || "--:--";
    const [hStr, mStr] = timeStr.split(":");
    let h = parseInt(hStr, 10);
    const suffix = h >= 12 ? "PM" : "AM";
    h = h % 12 || 12;
    return `${String(h).padStart(2, "0")}:${mStr} ${suffix}`;
  }

  function getCurrentTimeHHMM(offsetMinutes = 0) {
    const d = new Date(Date.now() + offsetMinutes * 60000);
    const hh = String(d.getHours()).padStart(2, "0");
    const mm = String(d.getMinutes()).padStart(2, "0");
    return `${hh}:${mm}`;
  }

  function addMinutesToHHMM(timeStr, minutes) {
    if (!timeStr || !timeStr.includes(":")) return getCurrentTimeHHMM(minutes);
    const [h, m] = timeStr.split(":").map(Number);
    const total = (h * 60 + m + Number(minutes || 0)) % (24 * 60);
    const wrapped = total < 0 ? total + 24 * 60 : total;
    const hh = String(Math.floor(wrapped / 60)).padStart(2, "0");
    const mm = String(wrapped % 60).padStart(2, "0");
    return `${hh}:${mm}`;
  }

  /* ---------------- STATE MANAGEMENT ---------------- */
  function getDefaultState() {
    return {
      labs: [
        { id: "lab-1", name: "Lab 01" },
        { id: "lab-2", name: "Lab 02" },
        { id: "lab-3", name: "Lab 03" }
      ],
      pcs: [
        { machineId: "PC-001", lab: "Lab 01" },
        { machineId: "PC-002", lab: "Lab 01" },
        { machineId: "PC-003", lab: "Lab 01" },
        { machineId: "PC-004", lab: "Lab 02" },
        { machineId: "PC-005", lab: "Lab 02" },
        { machineId: "PC-006", lab: "Lab 03" },
        { machineId: "PC-007", lab: "Lab 03" }
      ],
      relocationHistory: [],
      subjects: [
        { id: "sub-1", name: "Computer Networks" },
        { id: "sub-2", name: "DBMS" },
        { id: "sub-3", name: "Operating Systems" },
        { id: "sub-4", name: "Java Programming" }
      ],
      semesters: [
        { id: "sem-1", name: "Sem 3" },
        { id: "sem-2", name: "Sem 4" },
        { id: "sem-3", name: "Sem 5" },
        { id: "sem-4", name: "Sem 6" }
      ],
      divisions: [
        { id: "div-1", name: "CSE-A" },
        { id: "div-2", name: "CSE-B" },
        { id: "div-3", name: "IT-A" }
      ],
      teachers: [
        { id: "T001", name: "Prof. S. Verma", password: "teacher123" },
        { id: "T002", name: "Prof. N. Kulkarni", password: "teacher123" }
      ],
      sessions: []
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const initial = getDefaultState();
        localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
        return initial;
      }
      const parsed = JSON.parse(raw);
      return { ...getDefaultState(), ...parsed };
    } catch (err) {
      console.error("Failed to read state from localStorage:", err);
      return getDefaultState();
    }
  }

  function saveState(state) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  function getCurrentUser() {
    try {
      const raw = sessionStorage.getItem(SESSION_USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function setCurrentUser(user) {
    if (user) {
      sessionStorage.setItem(SESSION_USER_KEY, JSON.stringify(user));
    } else {
      sessionStorage.removeItem(SESSION_USER_KEY);
    }
  }

  function showToast(message, type = "success") {
    const toast = document.getElementById("global-toast");
    if (!toast) return;
    toast.className = `alert alert-${type}`;
    toast.textContent = message;
    toast.classList.remove("hidden");
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => {
      toast.classList.add("hidden");
    }, 4000);
  }

  /* ---------------- AUTHENTICATION ---------------- */
  function authenticateUser(userIdInput, passwordInput) {
    const id = String(userIdInput).trim();
    const pw = String(passwordInput);
    const state = loadState();

    if (HARDCODED_ACCOUNTS[id] && HARDCODED_ACCOUNTS[id].password === pw) {
      return { ...HARDCODED_ACCOUNTS[id] };
    }

    const teacher = state.teachers.find((t) => String(t.id) === id);
    if (teacher && (teacher.password || "teacher123") === pw) {
      return {
        id: String(teacher.id),
        role: "teacher",
        name: teacher.name
      };
    }

    const student = DEMO_STUDENTS.find((s) => String(s.id) === id);
    if (student && student.password === pw) {
      return {
        id: String(student.id),
        role: "student",
        name: student.name,
        machineId: student.machineId
      };
    }

    return null;
  }

  function switchToDemoAccount(accountId) {
    const state = loadState();
    const id = String(accountId);
    let user = null;

    if (HARDCODED_ACCOUNTS[id]) {
      user = { ...HARDCODED_ACCOUNTS[id] };
    } else {
      const teacher = state.teachers.find((t) => String(t.id) === id);
      if (teacher) {
        user = { id: String(teacher.id), role: "teacher", name: teacher.name };
      } else {
        const student = DEMO_STUDENTS.find((s) => String(s.id) === id);
        if (student) {
          user = {
            id: String(student.id),
            role: "student",
            name: student.name,
            machineId: student.machineId
          };
        }
      }
    }

    if (user) {
      setCurrentUser(user);
      uiState.adminSection = "all";
      renderApp();
      showToast(`Switched active demo view to ${user.name} (${user.role.toUpperCase()})`, "info");
    }
  }

  /* ---------------- HELPERS FOR DOMAIN DATA ---------------- */
  function getAssignedLabForMachine(state, machineId) {
    const pc = state.pcs.find((p) => p.machineId === machineId);
    return pc ? pc.lab : "Unassigned";
  }

  function getStudentForMachine(machineId) {
    return DEMO_STUDENTS.find((s) => s.machineId === machineId) || null;
  }

  function getSessionCounts(session) {
    const records = Object.values(session.attendance || {});
    let connected = 0;
    let disconnected = 0;
    let left = 0;

    for (const r of records) {
      if (r.status === "Joined") connected++;
      else if (r.status === "Disconnected") disconnected++;
      else if (r.status === "Left") left++;
    }

    return {
      totalJoined: connected + disconnected,
      connected,
      disconnected,
      left,
      totalRoster: records.length
    };
  }

  function getActiveTeacherRecord(user, state) {
    if (!user || user.role !== "teacher") return null;
    return state.teachers.find((t) => String(t.id) === String(user.id)) || {
      id: String(user.id),
      name: user.name
    };
  }

  /* ---------------- RENDER SHELL & NAVIGATION ---------------- */
  function renderApp() {
    const user = getCurrentUser();
    const loginView = document.getElementById("login-view");
    const appView = document.getElementById("app-view");

    if (!user) {
      loginView.classList.remove("hidden");
      appView.classList.add("hidden");
      return;
    }

    loginView.classList.add("hidden");
    appView.classList.remove("hidden");

    const state = loadState();
    const resolvedName =
      user.role === "teacher"
        ? (getActiveTeacherRecord(user, state)?.name || user.name)
        : user.name;

    document.getElementById("header-role-badge").textContent = user.role.toUpperCase();
    document.getElementById("header-user-info").textContent = `${resolvedName} (ID: ${user.id})`;

    const demoSelect = document.getElementById("demo-role-select");
    if (Array.from(demoSelect.options).some((opt) => opt.value === String(user.id))) {
      demoSelect.value = String(user.id);
    }

    renderSidebar(user.role);

    document.getElementById("dashboard-admin").classList.add("hidden");
    document.getElementById("dashboard-teacher").classList.add("hidden");
    document.getElementById("dashboard-student").classList.add("hidden");
    document.getElementById("dashboard-hod").classList.add("hidden");

    if (user.role === "admin") {
      document.getElementById("dashboard-admin").classList.remove("hidden");
      renderAdminDashboard(state);
    } else if (user.role === "teacher") {
      document.getElementById("dashboard-teacher").classList.remove("hidden");
      renderTeacherDashboard(state, user);
    } else if (user.role === "student") {
      document.getElementById("dashboard-student").classList.remove("hidden");
      renderStudentDashboard(state, user);
    } else if (user.role === "hod") {
      document.getElementById("dashboard-hod").classList.remove("hidden");
      renderHodDashboard(state);
    }
  }

  function renderSidebar(role) {
    const nav = document.getElementById("sidebar-nav");
    let items = [];

    if (role === "admin") {
      items = [
        { id: "all", label: "All Admin Sections" },
        { id: "admin-overview-panel", label: "System Overview" },
        { id: "admin-pc-panel", label: "PC-to-Lab Mapping" },
        { id: "admin-master-panel", label: "Master Data" }
      ];
      nav.innerHTML = items
        .map(
          (item) => `
          <button type="button" class="nav-link ${uiState.adminSection === item.id ? "active" : ""}" data-admin-nav="${item.id}">
            ${escapeHtml(item.label)}
          </button>`
        )
        .join("");

      nav.querySelectorAll("[data-admin-nav]").forEach((btn) => {
        btn.addEventListener("click", () => {
          uiState.adminSection = btn.getAttribute("data-admin-nav");
          renderSidebar("admin");
          applyAdminSectionFilter();
        });
      });
      applyAdminSectionFilter();
    } else if (role === "teacher") {
      nav.innerHTML = `
        <button type="button" class="nav-link active">Lab Session &amp; Lobby</button>
      `;
    } else if (role === "student") {
      nav.innerHTML = `
        <button type="button" class="nav-link active">My Lab Sessions</button>
      `;
    } else if (role === "hod") {
      nav.innerHTML = `
        <button type="button" class="nav-link active">Active Lab Monitoring</button>
      `;
    }
  }

  function applyAdminSectionFilter() {
    const panels = ["admin-overview-panel", "admin-pc-panel", "admin-master-panel"];
    panels.forEach((panelId) => {
      const el = document.getElementById(panelId);
      if (!el) return;
      if (uiState.adminSection === "all" || uiState.adminSection === panelId) {
        el.classList.remove("hidden");
      } else {
        el.classList.add("hidden");
      }
    });
  }

  /* ---------------- ADMIN DASHBOARD ---------------- */
  function renderAdminDashboard(state) {
    renderAdminOverview(state);
    renderPcMapping(state);
    renderMasterData(state);
  }

  function renderAdminOverview(state) {
    const activeSessions = state.sessions.filter((s) => s.status === "active");
    let totalJoinedStudents = 0;
    activeSessions.forEach((s) => {
      totalJoinedStudents += getSessionCounts(s).totalJoined;
    });

    const container = document.getElementById("admin-overview-metrics");
    container.innerHTML = `
      <div class="metric-cell">
        <div class="metric-label">Total Labs</div>
        <div class="metric-value">${state.labs.length}</div>
      </div>
      <div class="metric-cell">
        <div class="metric-label">Total Registered PCs</div>
        <div class="metric-value">${state.pcs.length}</div>
      </div>
      <div class="metric-cell">
        <div class="metric-label">Active Sessions</div>
        <div class="metric-value">${activeSessions.length}</div>
      </div>
      <div class="metric-cell">
        <div class="metric-label">Students Currently Joined</div>
        <div class="metric-value">${totalJoinedStudents}</div>
      </div>
    `;
  }

  function renderPcMapping(state) {
    const tbody = document.getElementById("pc-mapping-tbody");
    tbody.innerHTML = state.pcs
      .map((pc) => {
        const student = getStudentForMachine(pc.machineId);
        const studentLabel = student
          ? `${escapeHtml(student.id)} &mdash; ${escapeHtml(student.name)}`
          : `<span class="field-hint">No demo student bound</span>`;

        const options = state.labs
          .map(
            (lab) =>
              `<option value="${escapeHtml(lab.name)}" ${pc.lab === lab.name ? "selected" : ""}>${escapeHtml(lab.name)}</option>`
          )
          .join("");

        return `
          <tr>
            <td><strong>${escapeHtml(pc.machineId)}</strong></td>
            <td>${studentLabel}</td>
            <td><span class="badge badge-active">${escapeHtml(pc.lab)}</span></td>
            <td>
              <select class="pc-lab-select" data-machine="${escapeHtml(pc.machineId)}" aria-label="Assign lab for ${escapeHtml(pc.machineId)}">
                ${options}
              </select>
            </td>
          </tr>
        `;
      })
      .join("");

    tbody.querySelectorAll(".pc-lab-select").forEach((select) => {
      select.addEventListener("change", (e) => {
        const machineId = e.target.getAttribute("data-machine");
        const newLab = e.target.value;
        handlePcRelocation(machineId, newLab);
      });
    });

    const histTbody = document.getElementById("pc-history-tbody");
    if (!state.relocationHistory.length) {
      histTbody.innerHTML = `<tr><td colspan="4" class="field-hint">No PC relocations recorded yet. Change a lab dropdown above to test.</td></tr>`;
    } else {
      histTbody.innerHTML = state.relocationHistory
        .slice()
        .reverse()
        .map(
          (item) => `
          <tr>
            <td>${escapeHtml(item.timestamp)}</td>
            <td><strong>${escapeHtml(item.machineId)}</strong></td>
            <td>${escapeHtml(item.previousLab)}</td>
            <td><strong>${escapeHtml(item.newLab)}</strong></td>
          </tr>
        `
        )
        .join("");
    }
  }

  function handlePcRelocation(machineId, newLab) {
    const state = loadState();
    const pc = state.pcs.find((p) => p.machineId === machineId);
    if (!pc || pc.lab === newLab) return;

    const previousLab = pc.lab;
    pc.lab = newLab;

    state.relocationHistory.push({
      id: generateId("reloc"),
      machineId,
      previousLab,
      newLab,
      timestamp: formatTimestamp()
    });

    saveState(state);
    renderApp();
    showToast(`${machineId} reassigned from ${previousLab} to ${newLab}.`, "success");
  }

  /* ---------------- MASTER DATA MANAGEMENT ---------------- */
  function renderMasterData(state) {
    const tabs = document.querySelectorAll("#master-tabs .tab-btn");
    tabs.forEach((btn) => {
      const type = btn.getAttribute("data-master");
      btn.classList.toggle("active", type === uiState.activeMasterTab);
    });

    const type = uiState.activeMasterTab;
    const container = document.getElementById("master-data-content");
    const items = state[type] || [];

    const singularMap = {
      subjects: "Subject",
      labs: "Lab",
      semesters: "Semester",
      divisions: "Class / Division",
      teachers: "Teacher"
    };
    const label = singularMap[type];

    const addFormHtml =
      type === "teachers"
        ? `
        <form id="master-add-form" class="inline-form">
          <div class="form-group">
            <label for="master-new-id">Teacher ID</label>
            <input type="text" id="master-new-id" placeholder="e.g., T003" required />
          </div>
          <div class="form-group" style="flex:1; min-width:200px;">
            <label for="master-new-name">Teacher Name</label>
            <input type="text" id="master-new-name" placeholder="e.g., Prof. R. Mehta" required />
          </div>
          <button type="submit" class="btn btn-primary btn-sm">Add ${label}</button>
        </form>
      `
        : `
        <form id="master-add-form" class="inline-form">
          <div class="form-group" style="flex:1; min-width:220px;">
            <label for="master-new-name">New ${label} Name</label>
            <input type="text" id="master-new-name" placeholder="Enter ${label.toLowerCase()} name" required />
          </div>
          <button type="submit" class="btn btn-primary btn-sm">Add ${label}</button>
        </form>
      `;

    const rowsHtml = items
      .map((item) => {
        const isEditing =
          uiState.editingMasterItem &&
          uiState.editingMasterItem.type === type &&
          uiState.editingMasterItem.id === item.id;

        if (isEditing) {
          return `
            <tr>
              ${type === "teachers" ? `<td><code>${escapeHtml(item.id)}</code></td>` : ""}
              <td>
                <input type="text" class="master-edit-input" value="${escapeHtml(item.name)}" aria-label="Edit ${label} name" />
              </td>
              <td>
                <div class="action-group">
                  <button type="button" class="btn btn-xs btn-primary master-save-btn" data-id="${escapeHtml(item.id)}">Save</button>
                  <button type="button" class="btn btn-xs btn-secondary master-cancel-btn">Cancel</button>
                </div>
              </td>
            </tr>
          `;
        }

        return `
          <tr>
            ${type === "teachers" ? `<td><code>${escapeHtml(item.id)}</code></td>` : ""}
            <td>${escapeHtml(item.name)}</td>
            <td>
              <div class="action-group">
                <button type="button" class="btn btn-xs btn-secondary master-edit-btn" data-id="${escapeHtml(item.id)}">Edit</button>
                <button type="button" class="btn btn-xs btn-danger master-delete-btn" data-id="${escapeHtml(item.id)}">Delete</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join("");

    container.innerHTML = `
      ${addFormHtml}
      <div class="table-responsive">
        <table class="data-table">
          <thead>
            <tr>
              ${type === "teachers" ? "<th>Teacher ID</th>" : ""}
              <th>${label} Name</th>
              <th style="width: 170px;">Actions</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml || `<tr><td colspan="${type === "teachers" ? 3 : 2}" class="field-hint">No records found.</td></tr>`}
          </tbody>
        </table>
      </div>
    `;

    // Bind add form
    document.getElementById("master-add-form").addEventListener("submit", (e) => {
      e.preventDefault();
      handleMasterAdd(type);
    });

    // Bind edit/save/cancel/delete
    container.querySelectorAll(".master-edit-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        uiState.editingMasterItem = { type, id: btn.getAttribute("data-id") };
        renderMasterData(loadState());
      });
    });

    container.querySelectorAll(".master-cancel-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        uiState.editingMasterItem = null;
        renderMasterData(loadState());
      });
    });

    container.querySelectorAll(".master-save-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-id");
        const input = container.querySelector(".master-edit-input");
        handleMasterEdit(type, id, input ? input.value : "");
      });
    });

    container.querySelectorAll(".master-delete-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.getAttribute("data-id");
        handleMasterDelete(type, id);
      });
    });
  }

  function handleMasterAdd(type) {
    const state = loadState();
    const nameInput = document.getElementById("master-new-name");
    const name = nameInput ? nameInput.value.trim() : "";

    if (!name) {
      showToast("Name cannot be empty.", "error");
      return;
    }

    if (type === "teachers") {
      const idInput = document.getElementById("master-new-id");
      const id = idInput ? idInput.value.trim() : "";
      if (!id) {
        showToast("Teacher ID is required.", "error");
        return;
      }
      if (state.teachers.some((t) => String(t.id).toLowerCase() === id.toLowerCase())) {
        showToast(`Teacher ID "${id}" already exists.`, "error");
        return;
      }
      state.teachers.push({ id, name, password: "teacher123" });
    } else {
      if (state[type].some((item) => item.name.toLowerCase() === name.toLowerCase())) {
        showToast(`"${name}" already exists.`, "error");
        return;
      }
      state[type].push({ id: generateId(type.slice(0, 3)), name });
    }

    saveState(state);
    uiState.editingMasterItem = null;
    renderApp();
    showToast(`Added "${name}".`, "success");
  }

  function handleMasterEdit(type, id, rawNewName) {
    const newName = String(rawNewName).trim();
    if (!newName) {
      showToast("Name cannot be empty.", "error");
      return;
    }

    const state = loadState();
    const list = state[type];
    const target = list.find((item) => String(item.id) === String(id));
    if (!target) return;

    const oldName = target.name;
    if (list.some((item) => String(item.id) !== String(id) && item.name.toLowerCase() === newName.toLowerCase())) {
      showToast(`"${newName}" already exists.`, "error");
      return;
    }

    target.name = newName;

    // Keep linked records consistent when Labs or Teachers are renamed
    if (type === "labs" && oldName !== newName) {
      state.pcs.forEach((pc) => {
        if (pc.lab === oldName) pc.lab = newName;
      });
      state.sessions.forEach((sess) => {
        if (sess.labName === oldName) sess.labName = newName;
      });
    } else if (type === "teachers" && oldName !== newName) {
      state.sessions.forEach((sess) => {
        if (String(sess.teacherId) === String(id)) sess.teacherName = newName;
      });
    }

    saveState(state);
    uiState.editingMasterItem = null;
    renderApp();
    showToast(`Updated "${oldName}" to "${newName}".`, "success");
  }

  function handleMasterDelete(type, id) {
    const state = loadState();
    const target = state[type].find((item) => String(item.id) === String(id));
    if (!target) return;

    if (type === "labs") {
      const assignedPcs = state.pcs.filter((pc) => pc.lab === target.name);
      if (assignedPcs.length > 0) {
        showToast(`Cannot delete ${target.name}: ${assignedPcs.length} PC(s) are assigned to it. Reassign PCs first.`, "error");
        return;
      }
      const activeInLab = state.sessions.some((s) => s.status === "active" && s.labName === target.name);
      if (activeInLab) {
        showToast(`Cannot delete ${target.name}: an active lab session is running in it.`, "error");
        return;
      }
    }

    if (type === "teachers" && String(target.id) === "T001") {
      showToast("Cannot delete primary demo account T001.", "error");
      return;
    }

    if (state[type].length <= 1) {
      showToast("At least one entry must remain in this list.", "error");
      return;
    }

    state[type] = state[type].filter((item) => String(item.id) !== String(id));
    saveState(state);
    uiState.editingMasterItem = null;
    renderApp();
    showToast(`Deleted "${target.name}".`, "success");
  }

  /* ---------------- TEACHER DASHBOARD ---------------- */
  function renderTeacherDashboard(state, user) {
    populateTeacherDropdowns(state);
    ensureTeacherTimeDefaults();
    renderTeacherLobby(state, user);
  }

  function populateTeacherDropdowns(state) {
    const fillSelect = (selectId, items, prevVal) => {
      const el = document.getElementById(selectId);
      const current = prevVal || el.value;
      el.innerHTML = items
        .map((item) => `<option value="${escapeHtml(item.name)}">${escapeHtml(item.name)}</option>`)
        .join("");
      if (current && items.some((i) => i.name === current)) {
        el.value = current;
      }
    };

    fillSelect("session-lab", state.labs);
    fillSelect("session-semester", state.semesters);
    fillSelect("session-division", state.divisions);
    fillSelect("session-subject", state.subjects);
  }

  function ensureTeacherTimeDefaults() {
    const startInput = document.getElementById("session-start-time");
    const durationInput = document.getElementById("session-duration");
    const endInput = document.getElementById("session-end-time");

    if (!startInput.value) {
      startInput.value = getCurrentTimeHHMM(0);
    }
    if (!durationInput.value) {
      durationInput.value = "120";
    }
    if (!endInput.value) {
      endInput.value = addMinutesToHHMM(startInput.value, parseInt(durationInput.value, 10) || 120);
    }
  }

  function handleStartSessionSubmit(e) {
    e.preventDefault();
    const user = getCurrentUser();
    if (!user || user.role !== "teacher") return;

    const state = loadState();
    const labName = document.getElementById("session-lab").value;
    const semester = document.getElementById("session-semester").value;
    const division = document.getElementById("session-division").value;
    const subject = document.getElementById("session-subject").value;
    const startTime = document.getElementById("session-start-time").value;
    const durationMinutes = parseInt(document.getElementById("session-duration").value, 10);
    const endTime = document.getElementById("session-end-time").value;

    if (!labName || !semester || !division || !subject || !startTime || !endTime || !durationMinutes || durationMinutes < 1) {
      showToast("Please complete all session fields with valid values.", "error");
      return;
    }

    const existingInLab = state.sessions.find((s) => s.status === "active" && s.labName === labName);
    if (existingInLab) {
      showToast(`${labName} already has an active session (${existingInLab.subject}). End it first or select another lab.`, "error");
      return;
    }

    const teacherRecord = getActiveTeacherRecord(user, state);
    const newSession = {
      id: generateId("sess"),
      labName,
      semester,
      division,
      subject,
      teacherId: String(user.id),
      teacherName: teacherRecord ? teacherRecord.name : user.name,
      startTime,
      durationMinutes,
      endTime,
      status: "active",
      createdAt: formatTimestamp(),
      endedAt: null,
      attendance: {}
    };

    state.sessions.push(newSession);
    saveState(state);
    uiState.selectedTeacherSessionId = newSession.id;
    renderApp();
    showToast(`Started ${subject} session in ${labName}.`, "success");
  }

  function renderTeacherLobby(state, user) {
    const teacherActiveSessions = state.sessions.filter(
      (s) => s.status === "active" && String(s.teacherId) === String(user.id)
    );

    const selectorWrap = document.getElementById("teacher-session-selector-wrap");
    const selector = document.getElementById("teacher-active-session-select");
    const container = document.getElementById("teacher-lobby-content");

    if (teacherActiveSessions.length === 0) {
      selectorWrap.classList.add("hidden");
      container.innerHTML = `
        <div class="empty-state">
          No active lab session running for you right now. Use the form above to start a lab session.
        </div>
      `;
      return;
    }

    if (teacherActiveSessions.length > 1) {
      selectorWrap.classList.remove("hidden");
      selector.innerHTML = teacherActiveSessions
        .map(
          (s) =>
            `<option value="${escapeHtml(s.id)}">${escapeHtml(s.labName)} &mdash; ${escapeHtml(s.subject)} (${escapeHtml(s.division)})</option>`
        )
        .join("");

      if (teacherActiveSessions.some((s) => s.id === uiState.selectedTeacherSessionId)) {
        selector.value = uiState.selectedTeacherSessionId;
      } else {
        uiState.selectedTeacherSessionId = teacherActiveSessions[0].id;
        selector.value = uiState.selectedTeacherSessionId;
      }
    } else {
      selectorWrap.classList.add("hidden");
      uiState.selectedTeacherSessionId = teacherActiveSessions[0].id;
    }

    const session =
      teacherActiveSessions.find((s) => s.id === uiState.selectedTeacherSessionId) ||
      teacherActiveSessions[0];

    const counts = getSessionCounts(session);
    const records = Object.values(session.attendance || {});

    const studentRows = records
      .map((rec) => {
        const isExpanded = uiState.expandedStudentIds.has(rec.studentId);
        const badgeClass =
          rec.status === "Joined"
            ? "badge-joined"
            : rec.status === "Disconnected"
            ? "badge-disconnected"
            : "badge-left";

        let simButtons = "";
        if (rec.status === "Joined") {
          simButtons = `<button type="button" class="btn btn-xs btn-secondary sim-disconnect-btn" data-sess="${escapeHtml(session.id)}" data-student="${escapeHtml(rec.studentId)}">Simulate Disconnect</button>`;
        } else if (rec.status === "Disconnected") {
          simButtons = `<button type="button" class="btn btn-xs btn-primary sim-reconnect-btn" data-sess="${escapeHtml(session.id)}" data-student="${escapeHtml(rec.studentId)}">Simulate Reconnect</button>`;
        }

        const historyItems = (rec.history || [])
          .map(
            (h) =>
              `<li><strong>${escapeHtml(h.event)}</strong> &mdash; ${escapeHtml(h.timestamp)} ${h.details ? `(${escapeHtml(h.details)})` : ""}</li>`
          )
          .join("");

        return `
          <tr>
            <td><code>${escapeHtml(rec.studentId)}</code></td>
            <td>${escapeHtml(rec.studentName)}</td>
            <td><strong>${escapeHtml(rec.machineId)}</strong></td>
            <td><span class="badge ${badgeClass}">${escapeHtml(rec.status)}</span></td>
            <td>
              <div class="action-group">
                <button type="button" class="btn btn-xs btn-secondary toggle-history-btn" data-student="${escapeHtml(rec.studentId)}">
                  ${isExpanded ? "Hide History" : `History (${(rec.history || []).length})`}
                </button>
                ${simButtons}
              </div>
            </td>
          </tr>
          ${
            isExpanded
              ? `
            <tr class="history-row">
              <td colspan="5">
                <strong>Activity History for ${escapeHtml(rec.studentName)} (${escapeHtml(rec.studentId)}):</strong>
                <ul class="history-list">${historyItems}</ul>
              </td>
            </tr>
          `
              : ""
          }
        `;
      })
      .join("");

    container.innerHTML = `
      <div class="lobby-header-bar">
        <div class="lobby-meta">
          <span><strong>Lab:</strong> ${escapeHtml(session.labName)}</span>
          <span><strong>Subject:</strong> ${escapeHtml(session.subject)}</span>
          <span><strong>Class:</strong> ${escapeHtml(session.semester)} / ${escapeHtml(session.division)}</span>
          <span><strong>Teacher:</strong> ${escapeHtml(session.teacherName)}</span>
          <span><strong>Start:</strong> ${escapeHtml(formatTime24To12(session.startTime))}</span>
          <span><strong>Scheduled End:</strong> ${escapeHtml(formatTime24To12(session.endTime))}</span>
        </div>
        <button type="button" id="end-session-btn" class="btn btn-danger btn-sm" data-sess="${escapeHtml(session.id)}">End Session</button>
      </div>

      <div class="summary-strip" style="margin-bottom: 16px;">
        <div class="metric-cell">
          <div class="metric-label">Total Students Joined</div>
          <div class="metric-value">${counts.totalJoined}</div>
        </div>
        <div class="metric-cell">
          <div class="metric-label">Connected</div>
          <div class="metric-value">${counts.connected}</div>
        </div>
        <div class="metric-cell">
          <div class="metric-label">Disconnected</div>
          <div class="metric-value">${counts.disconnected}</div>
        </div>
        <div class="metric-cell">
          <div class="metric-label">Left Session</div>
          <div class="metric-value">${counts.left}</div>
        </div>
      </div>

      <div class="table-responsive">
        <table class="data-table">
          <thead>
            <tr>
              <th>Student ID</th>
              <th>Student Name</th>
              <th>Machine ID</th>
              <th>Current Status</th>
              <th>Activity &amp; Demo Controls</th>
            </tr>
          </thead>
          <tbody>
            ${
              studentRows ||
              `<tr><td colspan="5" class="field-hint">Waiting for students in ${escapeHtml(session.labName)} to join...</td></tr>`
            }
          </tbody>
        </table>
      </div>
    `;

    document.getElementById("end-session-btn").addEventListener("click", (e) => {
      endLabSession(e.target.getAttribute("data-sess"));
    });

    container.querySelectorAll(".toggle-history-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const sid = btn.getAttribute("data-student");
        if (uiState.expandedStudentIds.has(sid)) {
          uiState.expandedStudentIds.delete(sid);
        } else {
          uiState.expandedStudentIds.add(sid);
        }
        renderTeacherLobby(loadState(), getCurrentUser());
      });
    });

    container.querySelectorAll(".sim-disconnect-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        updateStudentAttendance(
          btn.getAttribute("data-sess"),
          btn.getAttribute("data-student"),
          "Disconnected",
          "Simulated Disconnect"
        );
      });
    });

    container.querySelectorAll(".sim-reconnect-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        updateStudentAttendance(
          btn.getAttribute("data-sess"),
          btn.getAttribute("data-student"),
          "Joined",
          "Reconnected"
        );
      });
    });
  }

  function endLabSession(sessionId) {
    const state = loadState();
    const session = state.sessions.find((s) => s.id === sessionId);
    if (!session) return;
    session.status = "ended";
    session.endedAt = formatTimestamp();
    saveState(state);
    renderApp();
    showToast(`Ended ${session.subject} session in ${session.labName}.`, "info");
  }

  /* ---------------- STUDENT DASHBOARD ---------------- */
  function renderStudentDashboard(state, user) {
    const studentId = String(user.id);
    const machineId = user.machineId;
    const assignedLab = getAssignedLabForMachine(state, machineId);

    document.getElementById("student-identity-bar").innerHTML = `
      <div class="metric-cell">
        <div class="metric-label">Student ID</div>
        <div class="metric-value small-text"><code>${escapeHtml(studentId)}</code></div>
      </div>
      <div class="metric-cell">
        <div class="metric-label">Student Name</div>
        <div class="metric-value small-text">${escapeHtml(user.name)}</div>
      </div>
      <div class="metric-cell">
        <div class="metric-label">Assigned Machine ID</div>
        <div class="metric-value small-text">${escapeHtml(machineId)}</div>
      </div>
      <div class="metric-cell">
        <div class="metric-label">PC Assigned Lab</div>
        <div class="metric-value small-text">${escapeHtml(assignedLab)}</div>
      </div>
    `;

    // Check if the student is currently joined/disconnected in a session whose lab no longer matches their PC's lab
    const mismatchedActive = state.sessions.filter(
      (s) =>
        s.status === "active" &&
        s.labName !== assignedLab &&
        s.attendance &&
        s.attendance[studentId] &&
        (s.attendance[studentId].status === "Joined" || s.attendance[studentId].status === "Disconnected")
    );

    const warningBanner = document.getElementById("student-warning-banner");
    if (mismatchedActive.length > 0) {
      const m = mismatchedActive[0];
      warningBanner.textContent = `Lab Mismatch Warning: Your workstation (${machineId}) is currently assigned to ${assignedLab}, which does not match your previous session in ${m.labName} (${m.subject}). Joining or continuing sessions outside ${assignedLab} is blocked.`;
      warningBanner.classList.remove("hidden");
    } else {
      warningBanner.classList.add("hidden");
    }

    const showOtherLabs = document.getElementById("student-show-other-labs").checked;
    const activeSessions = state.sessions.filter((s) => s.status === "active");
    const matchingSessions = activeSessions.filter((s) => s.labName === assignedLab);
    const otherSessions = activeSessions.filter((s) => s.labName !== assignedLab);

    const container = document.getElementById("student-sessions-content");

    if (matchingSessions.length === 0 && (!showOtherLabs || otherSessions.length === 0)) {
      container.innerHTML = `
        <div class="empty-state">
          No active lab session is currently running in <strong>${escapeHtml(assignedLab)}</strong>.
          Please wait for your teacher to start a session.
        </div>
      `;
      return;
    }

    const renderSessionRows = (list, isMismatch) =>
      list
        .map((sess) => {
          const rec = sess.attendance ? sess.attendance[studentId] : null;
          const currentStatus = rec ? rec.status : "Not Joined";

          let statusBadge = `<span class="badge badge-left">Not Joined</span>`;
          if (currentStatus === "Joined") statusBadge = `<span class="badge badge-joined">Joined</span>`;
          else if (currentStatus === "Disconnected") statusBadge = `<span class="badge badge-disconnected">Disconnected</span>`;
          else if (currentStatus === "Left") statusBadge = `<span class="badge badge-left">Left</span>`;

          let actionsHtml = "";
          if (isMismatch) {
            actionsHtml = `
              <div class="action-group">
                <button type="button" class="btn btn-xs btn-secondary student-blocked-btn" data-sess-lab="${escapeHtml(sess.labName)}">
                  Join Blocked (Lab Mismatch)
                </button>
              </div>
            `;
          } else if (!rec) {
            actionsHtml = `<button type="button" class="btn btn-xs btn-primary student-join-btn" data-sess="${escapeHtml(sess.id)}">Join Session</button>`;
          } else if (rec.status === "Joined") {
            actionsHtml = `
              <div class="action-group">
                <button type="button" class="btn btn-xs btn-secondary student-disconnect-btn" data-sess="${escapeHtml(sess.id)}">Simulate Disconnect</button>
                <button type="button" class="btn btn-xs btn-danger student-leave-btn" data-sess="${escapeHtml(sess.id)}">Leave Session</button>
              </div>
            `;
          } else if (rec.status === "Disconnected") {
            actionsHtml = `
              <div class="action-group">
                <button type="button" class="btn btn-xs btn-primary student-reconnect-btn" data-sess="${escapeHtml(sess.id)}">Simulate Reconnect</button>
                <button type="button" class="btn btn-xs btn-danger student-leave-btn" data-sess="${escapeHtml(sess.id)}">Leave Session</button>
              </div>
            `;
          } else if (rec.status === "Left") {
            actionsHtml = `<button type="button" class="btn btn-xs btn-primary student-rejoin-btn" data-sess="${escapeHtml(sess.id)}">Rejoin Session</button>`;
          }

          return `
            <tr>
              <td>
                <strong>${escapeHtml(sess.labName)}</strong>
                ${isMismatch ? `<div><span class="badge badge-blocked">Lab Mismatch</span></div>` : ""}
              </td>
              <td>
                <strong>${escapeHtml(sess.subject)}</strong>
                <div class="field-hint">${escapeHtml(sess.semester)} / ${escapeHtml(sess.division)}</div>
              </td>
              <td>${escapeHtml(sess.teacherName)}</td>
              <td>${escapeHtml(formatTime24To12(sess.startTime))} &ndash; ${escapeHtml(formatTime24To12(sess.endTime))}</td>
              <td>${statusBadge}</td>
              <td>${actionsHtml}</td>
            </tr>
          `;
        })
        .join("");

    let html = "";
    if (matchingSessions.length === 0) {
      html += `
        <div class="alert alert-info">
          No active lab session is currently running in <strong>${escapeHtml(assignedLab)}</strong>.
        </div>
      `;
    }

    const combinedRows =
      renderSessionRows(matchingSessions, false) +
      (showOtherLabs ? renderSessionRows(otherSessions, true) : "");

    html += `
      <div class="table-responsive">
        <table class="data-table">
          <thead>
            <tr>
              <th>Lab</th>
              <th>Subject &amp; Class</th>
              <th>Teacher</th>
              <th>Session Timing</th>
              <th>Your Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            ${combinedRows}
          </tbody>
        </table>
      </div>
    `;

    container.innerHTML = html;

    container.querySelectorAll(".student-join-btn").forEach((btn) => {
      btn.addEventListener("click", () => handleStudentJoin(btn.getAttribute("data-sess"), false));
    });
    container.querySelectorAll(".student-rejoin-btn").forEach((btn) => {
      btn.addEventListener("click", () => handleStudentJoin(btn.getAttribute("data-sess"), true));
    });
    container.querySelectorAll(".student-leave-btn").forEach((btn) => {
      btn.addEventListener("click", () =>
        updateStudentAttendance(btn.getAttribute("data-sess"), studentId, "Left", "Student Left")
      );
    });
    container.querySelectorAll(".student-disconnect-btn").forEach((btn) => {
      btn.addEventListener("click", () =>
        updateStudentAttendance(btn.getAttribute("data-sess"), studentId, "Disconnected", "Simulated Disconnect")
      );
    });
    container.querySelectorAll(".student-reconnect-btn").forEach((btn) => {
      btn.addEventListener("click", () =>
        updateStudentAttendance(btn.getAttribute("data-sess"), studentId, "Joined", "Reconnected")
      );
    });
    container.querySelectorAll(".student-blocked-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const sessLab = btn.getAttribute("data-sess-lab");
        const banner = document.getElementById("student-warning-banner");
        banner.textContent = `Access Blocked: Your assigned workstation (${machineId}) is mapped to ${assignedLab}, which does not match the selected session's lab (${sessLab}).`;
        banner.classList.remove("hidden");
        showToast(`Blocked: ${machineId} is assigned to ${assignedLab}, not ${sessLab}.`, "error");
      });
    });
  }

  function handleStudentJoin(sessionId, isRejoin) {
    const user = getCurrentUser();
    if (!user || user.role !== "student") return;

    const state = loadState();
    const session = state.sessions.find((s) => s.id === sessionId && s.status === "active");
    if (!session) {
      showToast("This lab session is no longer active.", "error");
      renderApp();
      return;
    }

    const assignedLab = getAssignedLabForMachine(state, user.machineId);
    if (assignedLab !== session.labName) {
      const banner = document.getElementById("student-warning-banner");
      banner.textContent = `Access Blocked: Your assigned PC (${user.machineId}) is mapped to ${assignedLab}, which does not match ${session.labName}.`;
      banner.classList.remove("hidden");
      showToast(`Join blocked: ${user.machineId} is assigned to ${assignedLab}, not ${session.labName}.`, "error");
      return;
    }

    const studentId = String(user.id);
    if (!session.attendance) session.attendance = {};

    const eventLabel = isRejoin ? "Rejoined" : "Joined";
    if (!session.attendance[studentId]) {
      session.attendance[studentId] = {
        studentId,
        studentName: user.name,
        machineId: user.machineId,
        status: "Joined",
        history: []
      };
    } else {
      session.attendance[studentId].status = "Joined";
      session.attendance[studentId].machineId = user.machineId;
    }

    session.attendance[studentId].history.push({
      event: eventLabel,
      timestamp: formatTimestamp(),
      details: `${user.machineId} (${assignedLab})`
    });

    saveState(state);
    renderApp();
    showToast(`${eventLabel} ${session.subject} (${session.labName}).`, "success");
  }

  function updateStudentAttendance(sessionId, studentId, newStatus, eventLabel) {
    const state = loadState();
    const session = state.sessions.find((s) => s.id === sessionId && s.status === "active");
    if (!session || !session.attendance || !session.attendance[String(studentId)]) return;

    const rec = session.attendance[String(studentId)];
    rec.status = newStatus;
    rec.history.push({
      event: eventLabel,
      timestamp: formatTimestamp(),
      details: rec.machineId
    });

    saveState(state);
    renderApp();
    showToast(`${rec.studentName} marked as ${newStatus}.`, "info");
  }

  /* ---------------- HOD DASHBOARD (PRIVACY-SAFE AGGREGATES ONLY) ---------------- */
  function renderHodDashboard(state) {
    const activeSessions = state.sessions.filter((s) => s.status === "active");

    let totalJoined = 0;
    let totalConnected = 0;
    let totalDisconnected = 0;

    activeSessions.forEach((s) => {
      const c = getSessionCounts(s);
      totalJoined += c.totalJoined;
      totalConnected += c.connected;
      totalDisconnected += c.disconnected;
    });

    document.getElementById("hod-summary-metrics").innerHTML = `
      <div class="metric-cell">
        <div class="metric-label">Active Lab Sessions</div>
        <div class="metric-value">${activeSessions.length}</div>
      </div>
      <div class="metric-cell">
        <div class="metric-label">Total Joined Students</div>
        <div class="metric-value">${totalJoined}</div>
      </div>
      <div class="metric-cell">
        <div class="metric-label">Connected Students</div>
        <div class="metric-value">${totalConnected}</div>
      </div>
      <div class="metric-cell">
        <div class="metric-label">Disconnected Students</div>
        <div class="metric-value">${totalDisconnected}</div>
      </div>
    `;

    const container = document.getElementById("hod-sessions-content");
    if (activeSessions.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          No lab sessions are currently active. When a teacher starts a lab session, live attendance counts will appear here.
        </div>
      `;
      return;
    }

    const rows = activeSessions
      .map((s) => {
        const c = getSessionCounts(s);
        return `
          <tr>
            <td><strong>${escapeHtml(s.labName)}</strong></td>
            <td>${escapeHtml(s.teacherName)}</td>
            <td>${escapeHtml(s.subject)}</td>
            <td>${escapeHtml(s.semester)} / ${escapeHtml(s.division)}</td>
            <td>${escapeHtml(formatTime24To12(s.startTime))}</td>
            <td>${escapeHtml(formatTime24To12(s.endTime))}</td>
            <td><strong>${c.totalJoined}</strong></td>
            <td><span class="badge badge-joined">${c.connected}</span></td>
            <td><span class="badge badge-disconnected">${c.disconnected}</span></td>
          </tr>
        `;
      })
      .join("");

    container.innerHTML = `
      <div class="table-responsive">
        <table class="data-table">
          <thead>
            <tr>
              <th>Lab Number</th>
              <th>Teacher Name</th>
              <th>Subject</th>
              <th>Semester / Class</th>
              <th>Start Time</th>
              <th>Scheduled End Time</th>
              <th>Total Joined</th>
              <th>Connected</th>
              <th>Disconnected</th>
            </tr>
          </thead>
          <tbody>
            ${rows}
          </tbody>
        </table>
      </div>
    `;
  }

  /* ---------------- EVENT BINDINGS & INIT ---------------- */
  function initEventListeners() {
    // Login form
    document.getElementById("login-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const idVal = document.getElementById("login-id").value;
      const pwVal = document.getElementById("login-password").value;
      const errBox = document.getElementById("login-error");

      const user = authenticateUser(idVal, pwVal);
      if (!user) {
        errBox.textContent = "Invalid User ID or Password. Please check the demo credentials below.";
        errBox.classList.remove("hidden");
        return;
      }

      errBox.classList.add("hidden");
      setCurrentUser(user);
      renderApp();
    });

    // Quick-fill credentials on login screen
    document.querySelectorAll(".fill-cred-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.getElementById("login-id").value = btn.getAttribute("data-id");
        document.getElementById("login-password").value = btn.getAttribute("data-pw");
        document.getElementById("login-error").classList.add("hidden");
      });
    });

    // Logout
    document.getElementById("logout-btn").addEventListener("click", () => {
      setCurrentUser(null);
      document.getElementById("login-form").reset();
      renderApp();
    });

    // Demo Role Switcher
    document.getElementById("demo-role-select").addEventListener("change", (e) => {
      switchToDemoAccount(e.target.value);
    });

    // Reset Demo Data
    document.getElementById("reset-demo-btn").addEventListener("click", () => {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(getDefaultState()));
      uiState.editingMasterItem = null;
      uiState.expandedStudentIds.clear();
      uiState.selectedTeacherSessionId = null;
      renderApp();
      showToast("All demo data has been reset to initial defaults.", "info");
    });

    // Admin Master Data Tabs
    document.querySelectorAll("#master-tabs .tab-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        uiState.activeMasterTab = btn.getAttribute("data-master");
        uiState.editingMasterItem = null;
        renderMasterData(loadState());
      });
    });

    // Teacher Start Session Form
    document.getElementById("start-session-form").addEventListener("submit", handleStartSessionSubmit);

    // Optional manual auto-fill button (start time and end time remain independently configurable)
    document.getElementById("calc-end-time-btn").addEventListener("click", () => {
      const start = document.getElementById("session-start-time").value || getCurrentTimeHHMM(0);
      const dur = parseInt(document.getElementById("session-duration").value, 10) || 120;
      document.getElementById("session-end-time").value = addMinutesToHHMM(start, dur);
    });

    // Teacher Active Session Selector
    document.getElementById("teacher-active-session-select").addEventListener("change", (e) => {
      uiState.selectedTeacherSessionId = e.target.value;
      renderTeacherLobby(loadState(), getCurrentUser());
    });

    // Student Show Other Labs toggle
    document.getElementById("student-show-other-labs").addEventListener("change", () => {
      renderStudentDashboard(loadState(), getCurrentUser());
    });

    // Sync UI across multiple tabs in the same browser when localStorage changes
    window.addEventListener("storage", (e) => {
      if (e.key === STORAGE_KEY && getCurrentUser()) {
        renderApp();
      }
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    loadState(); // Ensure initial state exists in localStorage
    initEventListeners();
    renderApp();
  });
})();
