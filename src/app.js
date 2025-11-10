const API = "https://deploy-backend-1-096r.onrender.com";

async function fetchInsights() {
  const res = await fetch(API + "/insights");
  if (!res.ok) { document.getElementById('insights').innerText = "Failed to load insights"; return; }
  const data = await res.json();
  document.getElementById('insights').innerText = data.summary;
}

async function fetchTasks(filters = {}) {
  const params = new URLSearchParams();
  if (filters.status) params.append("status", filters.status);
  if (filters.priority) params.append("priority", filters.priority);
  params.append("sort", "due_date");
  const res = await fetch(API + "/tasks?" + params.toString());
  const list = document.getElementById("task-list");
  list.innerHTML = "";
  if (!res.ok) { list.innerHTML = "<li>Failed to load tasks</li>"; return; }
  const tasks = await res.json();
  if (tasks.length === 0) { list.innerHTML = "<li>No tasks found</li>"; return; }
  tasks.forEach(t => {
    const li = document.createElement("li");
    li.innerHTML = `<div>
      <strong>${t.title}</strong>
      <div class="meta">${t.priority} • ${t.status} • due ${t.due_date}</div>
    </div>
    <div>
      <button onclick="mark('${t.id}','In Progress')">In Progress</button>
      <button onclick="mark('${t.id}','Done')">Done</button>
    </div>`;
    list.appendChild(li);
  });
}

async function mark(id, status) {
  await fetch(API + "/tasks/" + id, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status })
  });
  await refresh();
}

async function addTask(form) {
  const title = form.title.value.trim();
  const description = form.description.value.trim();
  const priority = form.priority.value;
  const due_date = form.due_date.value;
  if (!title || !due_date) return alert("Title and due date required");
  const res = await fetch(API + "/tasks", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title, description, priority, due_date })
  });
  if (!res.ok) return alert("Failed to add task");
  form.reset();
  await refresh();
}

async function refresh() {
  const status = document.getElementById("filter-status").value;
  const priority = document.getElementById("filter-priority").value;
  await fetchTasks({ status, priority });
  await fetchInsights();
}

document.getElementById("task-form").addEventListener("submit", function(e){
  e.preventDefault();
  addTask(e.target);
});

document.getElementById("apply-filters").addEventListener("click", refresh);
document.getElementById("clear-filters").addEventListener("click", function(){
  document.getElementById("filter-status").value = "";
  document.getElementById("filter-priority").value = "";
  refresh();
});

// Initial load
refresh();
