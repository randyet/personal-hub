const STORAGE_KEY = "personal_hub_v1";

const defaultData = {
  noteTitle: "Welcome Note",
  noteBody: "Use this space for quick notes, AI prompts, or checklists.\nEverything saves automatically in your browser.",
  tasks: [
    { id: 1, text: "Apply for GitHub Student Developer Pack", done: false },
    { id: 2, text: "Deploy this hub to GitHub Pages or Netlify", done: false }
  ],
  links: [
    { id: 1, name: "Google AI Studio", url: "https://aistudio.google.com" },
    { id: 2, name: "GitHub Education", url: "https://education.github.com/pack" },
    { id: 3, name: "Groq Console", url: "https://console.groq.com" },
    { id: 4, name: "Hugging Face", url: "https://huggingface.co" }
  ]
};

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(defaultData);
    return { ...structuredClone(defaultData), ...JSON.parse(raw) };
  } catch {
    return structuredClone(defaultData);
  }
}

let state = loadState();

function saveState(statusMessage = "Saved locally") {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  const statusEl = document.getElementById("note-status");
  if (statusEl) statusEl.textContent = statusMessage;
}

// --- Notes ---
const noteTitleEl = document.getElementById("note-title");
const noteBodyEl = document.getElementById("note-body");
noteTitleEl.value = state.noteTitle;
noteBodyEl.value = state.noteBody;

let saveTimeout;
function handleNoteInput() {
  document.getElementById("note-status").textContent = "Saving...";
  clearTimeout(saveTimeout);
  saveTimeout = setTimeout(() => {
    state.noteTitle = noteTitleEl.value;
    state.noteBody = noteBodyEl.value;
    saveState("Saved locally");
  }, 200);
}
noteTitleEl.addEventListener("input", handleNoteInput);
noteBodyEl.addEventListener("input", handleNoteInput);

document.getElementById("download-note-btn").addEventListener("click", () => {
  const title = (noteTitleEl.value.trim() || "note").replace(/[^a-z0-9-_]+/gi, "-").toLowerCase();
  const content = `# ${noteTitleEl.value.trim() || "Untitled"}\n\n${noteBodyEl.value}`;
  downloadFile(`${title}.md`, content, "text/markdown");
});

// --- Tasks ---
const taskForm = document.getElementById("task-form");
const taskInput = document.getElementById("task-input");
const taskList = document.getElementById("task-list");

function renderTasks() {
  taskList.innerHTML = "";
  state.tasks.forEach((task) => {
    const li = document.createElement("li");
    li.className = `task-item ${task.done ? "done" : ""}`;

    const label = document.createElement("label");
    label.className = "task-left";

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = task.done;
    checkbox.addEventListener("change", () => {
      task.done = checkbox.checked;
      saveState();
      renderTasks();
    });

    const span = document.createElement("span");
    span.textContent = task.text;

    label.append(checkbox, span);

    const del = document.createElement("button");
    del.className = "delete-btn";
    del.textContent = "×";
    del.title = "Delete task";
    del.addEventListener("click", () => {
      state.tasks = state.tasks.filter((t) => t.id !== task.id);
      saveState();
      renderTasks();
    });

    li.append(label, del);
    taskList.appendChild(li);
  });
}

taskForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const text = taskInput.value.trim();
  if (!text) return;
  state.tasks.unshift({ id: Date.now(), text, done: false });
  taskInput.value = "";
  saveState();
  renderTasks();
});

document.getElementById("clear-done-btn").addEventListener("click", () => {
  state.tasks = state.tasks.filter((t) => !t.done);
  saveState();
  renderTasks();
});

// --- Links ---
const linkForm = document.getElementById("link-form");
const linkName = document.getElementById("link-name");
const linkUrl = document.getElementById("link-url");
const linkGrid = document.getElementById("link-grid");

function renderLinks() {
  linkGrid.innerHTML = "";
  state.links.forEach((item) => {
    const card = document.createElement("div");
    card.className = "link-card";

    const a = document.createElement("a");
    a.href = item.url;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.textContent = item.name;

    const del = document.createElement("button");
    del.className = "delete-btn";
    del.textContent = "×";
    del.title = "Remove link";
    del.addEventListener("click", () => {
      state.links = state.links.filter((l) => l.id !== item.id);
      saveState();
      renderLinks();
    });

    card.append(a, del);
    linkGrid.appendChild(card);
  });
}

linkForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const name = linkName.value.trim();
  const url = linkUrl.value.trim();
  if (!name || !url) return;
  state.links.push({ id: Date.now(), name, url });
  linkName.value = "";
  linkUrl.value = "";
  saveState();
  renderLinks();
});

// --- Focus Timer ---
let timerMinutes = 25;
let secondsLeft = timerMinutes * 60;
let timerInterval = null;
const timerDisplay = document.getElementById("timer-display");
const timerStartBtn = document.getElementById("timer-start");

function updateTimerDisplay() {
  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const secs = String(secondsLeft % 60).padStart(2, "0");
  timerDisplay.textContent = `${mins}:${secs}`;
}

function stopTimer() {
  clearInterval(timerInterval);
  timerInterval = null;
  timerStartBtn.textContent = "Start";
}

timerStartBtn.addEventListener("click", () => {
  if (timerInterval) {
    stopTimer();
    return;
  }
  timerStartBtn.textContent = "Pause";
  timerInterval = setInterval(() => {
    secondsLeft -= 1;
    updateTimerDisplay();
    if (secondsLeft <= 0) {
      stopTimer();
      alert("Time's up!");
    }
  }, 1000);
});

document.getElementById("timer-reset").addEventListener("click", () => {
  stopTimer();
  secondsLeft = timerMinutes * 60;
  updateTimerDisplay();
});

document.querySelectorAll(".mode-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".mode-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    timerMinutes = Number(btn.dataset.minutes);
    stopTimer();
    secondsLeft = timerMinutes * 60;
    updateTimerDisplay();
  });
});

// --- Backup Export / Import ---
function downloadFile(filename, content, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

document.getElementById("export-btn").addEventListener("click", () => {
  downloadFile("personal-hub-backup.json", JSON.stringify(state, null, 2), "application/json");
});

document.getElementById("import-input").addEventListener("change", (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(String(reader.result));
      state = { ...structuredClone(defaultData), ...parsed };
      noteTitleEl.value = state.noteTitle;
      noteBodyEl.value = state.noteBody;
      saveState("Backup imported");
      renderTasks();
      renderLinks();
    } catch {
      alert("Invalid backup JSON file.");
    }
  };
  reader.readAsText(file);
  e.target.value = "";
});

renderTasks();
renderLinks();
updateTimerDisplay();
