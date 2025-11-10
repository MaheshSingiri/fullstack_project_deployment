// -------------- CONFIG --------------
// Set your backend API here. Use Render URL or http://localhost:3000 for local testing.
const API = "https://deploying-backend-1-2xf6.onrender.com";

// -------------- SELECTORS --------------
const qs = s => document.querySelector(s);
const qsa = s => Array.from(document.querySelectorAll(s));

const selectors = {
  form: "#task-form",
  title: "#title",
  description: "#description",
  priority: "#priority",
  due_date: "#due_date",
  addBtn: "#add-btn",
  resetBtn: "#reset-btn",
  taskList: "#task-list",
  insights: "#insights",
  filterStatus: "#filter-status",
  filterPriority: "#filter-priority",
  applyFilters: "#apply-filters",
  clearFilters: "#clear-filters",
  refreshBtn: "#refresh-btn",
  sortBy: "#sort-by",
  createMsg: "#create-msg"
};

// -------------- UTIL --------------
function escapeHtml(str = "") {
  return String(str).replace(/[&<>"'`=\/]/g, s => ({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;','/':'&#x2F;','`':'&#x60;','=':'&#x3D;'
  })[s]);
}

function showMessage(msg, ok = true) {
  const el = qs(selectors.createMsg);
  el.textContent = msg;
  el.style.color = ok ? "green" : "crimson";
  if (msg) setTimeout(()=> el.textContent = "", 3000);
}

// -------------- NETWORK --------------
async function fetchJSON(path, opts = {}) {
  const url = API + path;
  const res = await fetch(url, opts);
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null } catch (e) { data = text }
  if (!res.ok) {
    const err = typeof data === "string" ? data : JSON.stringify(data);
    throw new Error(`HTTP ${res.status}: ${err}`);
  }
  return data;
}

// -------------- APP LOGIC --------------
async function fetchInsights() {
  try {
    const data = await fetchJSON("/insights");
    qs(selectors.insights).textContent = data.summary || JSON.stringify(data);
  } catch (err) {
    console.error("insights error", err);
    qs(selectors.insights).textContent = "Failed to load insights";
  }
}

function buildQuery(params = {}) {
  const q = new URLSearchParams();
  if (params.status) q.append("status", params.status);
  if (params.priority) q.append("priority", params.priority);
  if (params.sort) q.append("sort", params.sort);
  return q.toString() ? "?" + q.toString() : "";
}

async function fetchTasks({ status = "", priority = "", sort = "due_date" } = {}) {
  try {
    const query = buildQuery({ status, priority, sort });
    const tasks = await fetchJSON("/tasks" + query);
    renderTasks(Array.isArray(tasks) ? tasks : []);
  } catch (err) {
    console.error("fetchTasks error", err);
    qs(selectors.taskList).innerHTML = `<div class="msg">Failed to load tasks — check console</div>`;
  }
}

function renderTasks(tasks = []) {
  const root = qs(selectors.taskList);
  root.innerHTML = "";
  if (!tasks.length) {
    root.innerHTML = `<div class="msg">No tasks found</div>`;
    return;
  }

  tasks.forEach(t => {
    const div = document.createElement("div");
    div.className = "task";
    const safeTitle = escapeHtml(t.title);
    const safeDesc = escapeHtml(t.description || "");
    const due = t.due_date || "—";

    div.innerHTML = `
      <div class="left">
        <h3>${safeTitle}</h3>
        <div class="meta">${safeDesc}</div>
        <div class="meta" style="margin-top:6px">${t.priority} • ${t.status} • due ${due}</div>
      </div>

      <div class="controls" aria-hidden="false">
        <button data-id="${t.id}" data-action="inprogress" title="Mark In Progress">In Progress</button>
        <button data-id="${t.id}" data-action="done" title="Mark Done">Done</button>
        <select data-id="${t.id}" class="small-select" aria-label="Change priority">
          <option ${t.priority==="Low"?"selected":""}>Low</option>
          <option ${t.priority==="Medium"?"selected":""}>Medium</option>
          <option ${t.priority==="High"?"selected":""}>High</option>
        </select>
      </div>
    `;
    root.appendChild(div);
  });
}

// -------------- ACTIONS --------------
async function addTask(e) {
  e && e.preventDefault();
  const title = qs(selectors.title).value.trim();
  const description = qs(selectors.description).value.trim();
  const priority = qs(selectors.priority).value;
  const due_date = qs(selectors.due_date).value;
  if (!title || !due_date) return showMessage("Title and due date are required", false);

  try {
    await fetchJSON("/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, description, priority, due_date })
    });
    qs(selectors.form).reset();
    showMessage("Task added");
    await reload();
  } catch (err) {
    console.error("addTask error", err);
    showMessage("Failed to add task", false);
  }
}

async function updateTaskStatus(id, status) {
  try {
    await fetchJSON(`/tasks/${id}`, {
      method: "PATCH",
      headers: { "Content-Type":"application/json" },
      body: JSON.stringify({ status })
    });
    await reload();
  } catch (err) {
    console.error("update status error", err);
    alert("Failed to update status — see console");
  }
}

async function updateTaskPriority(id, priority) {
  try {
    await fetchJSON(`/tasks/${id}`, {
      method: "PATCH",
      headers: { "Content-Type":"application/json" },
      body: JSON.stringify({ priority })
    });
    await reload();
  } catch (err) {
    console.error("update priority error", err);
    alert("Failed to update priority — see console");
  }
}

async function reload() {
  const status = qs(selectors.filterStatus).value;
  const priority = qs(selectors.filterPriority).value;
  const sort = qs(selectors.sortBy).value;
  await fetchTasks({ status, priority, sort });
  await fetchInsights();
}

// -------------- EVENTS --------------
function wire() {
  qs(selectors.form).addEventListener("submit", addTask);
  qs(selectors.resetBtn).addEventListener("click", () => qs(selectors.form).reset());
  qs(selectors.applyFilters).addEventListener("click", reload);
  qs(selectors.clearFilters).addEventListener("click", () => {
    qs(selectors.filterStatus).value = "";
    qs(selectors.filterPriority).value = "";
    qs(selectors.sortBy).value = "due_date";
    reload();
  });
  qs(selectors.refreshBtn).addEventListener("click", reload);

  // Delegated click handling for buttons in task list
  qs(selectors.taskList).addEventListener("click", async (ev) => {
    const btn = ev.target.closest("button");
    if (!btn) return;
    const id = btn.dataset.id;
    const action = btn.dataset.action;
    if (!id || !action) return;
    const status = action === "done" ? "Done" : "In Progress";
    await updateTaskStatus(id, status);
  });

  // Delegated change for priority select
  qs(selectors.taskList).addEventListener("change", async (ev) => {
    const sel = ev.target.closest("select");
    if (!sel || !sel.dataset.id) return;
    const id = sel.dataset.id;
    const priority = sel.value;
    await updateTaskPriority(id, priority);
  });
}

// -------------- INIT --------------
document.addEventListener("DOMContentLoaded", async () => {
  wire();
  await reload();
});
