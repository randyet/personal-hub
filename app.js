const STORAGE_KEY = "personal_hub_v1";
const AI_KEY_STORAGE = "personal_hub_ai_key";

const DEFAULT_PROFILE = `Location: Los Angeles / South Bay, CA (commutable to LA County, South Bay, Long Beach, Cerritos, Torrance, El Segundo, Hawthorne, Pasadena, Irvine/OC).
Education:
- National Network for Microelectronics Education (NNME) | University of Southern California (USC) | Dec 2026: Hands-on cleanroom wafer fabrication, photolithography, thin-film deposition, etching, optical metrology.
- Certificate of Achievement - Robotics Specialist | El Camino College | 2026 - Present: Introduction to Robotics, C++.
- M.S. Chemical Engineering | UC Irvine | Aug 2018.
- B.S. Chemical Engineering | CSU Long Beach | June 2016.
Work Experience:
- Nanomaterials Technician, California Nanotechnologies (Cerritos, CA, Mar 2024 - May 2024): ball milling/cryomilling nanoscale metallic powders, cryogenic liquid handling, strict SOPs, production logs, contamination control.
- Graduate Researcher (Corrosion & Coating Analysis), UC Irvine (2016 - 2018): thermal barrier coatings (TBC), substrate bond layers, hot corrosion degradation, ThermoCalc/CALPHAD phase diagrams, alloy optimization.
- Semiconductor Fabrication Intern, Northrop Grumman (Manhattan Beach, CA, Summer 2015): III-V compound semiconductor fab in cleanroom, precision mass measurements, deposition rate analysis, predictive source material consumption models.
- Fuel Cell Researcher, Caltech Materials Science Center (Pasadena, CA, 2014 - 2016): UNIX/Linux command-line simulations, DFT calculations, Pt-based alloy catalysts.
- Self-Employed E-Commerce Venture, Aleatory (Los Angeles, CA, 2019 - 2022): end-to-end operations, international sourcing, vendor negotiation, logistics, PO/cost tracking.
Technical Skills: Cleanroom operations, photolithography, thin-film deposition, etching, optical metrology, surface preparation, cryogenic handling, glovebox, ball milling, mass spectrometry, 3D printing, SPC, DOE, equipment troubleshooting, SOPs, MATLAB, Python, C++, LabVIEW, UNIX/Linux, ThermoCalc, Excel.
Preferences: Analytical, technical, hands-on engineering, R&D, semiconductor/nanofab, process/materials/coatings technician or engineer, robotics/test, or technical operations. Avoid heavy client-facing sales.`;

const defaultData = {
  noteTitle: "Welcome Note",
  noteBody: "Use this space for quick notes, AI prompts, or checklists.\nEverything saves automatically in your browser.",
  tasks: [
    { id: 1, text: "Apply for GitHub Student Developer Pack", done: false },
    { id: 2, text: "Enable GitHub Pages in repo Settings", done: false }
  ],
  links: [
    { id: 1, name: "Google AI Studio", url: "https://aistudio.google.com" },
    { id: 2, name: "GitHub Education", url: "https://education.github.com/pack" },
    { id: 3, name: "Groq Console", url: "https://console.groq.com" },
    { id: 4, name: "Hugging Face", url: "https://huggingface.co" }
  ],
  aiProvider: "gemini",
  aiModel: "gemini-2.5-flash",
  candidateProfile: DEFAULT_PROFILE,
  jobs: [
    {
      id: 1,
      dateAdded: new Date().toISOString().slice(0, 10),
      company: "Captura",
      jobTitle: "Production Quality Control (QC) Chemist",
      location: "Pasadena, CA (On-site)",
      datePosted: "Not listed",
      payShift: "$80,000 - $95,000 / Occasional off-hours sampling",
      shortSummary: "Hands-on QC chemist embedded in production to own sampling, raw material acceptance, analytical testing (NMR, GPC, FTIR, particle size), COA release, and CAPA investigations for polymer/membrane manufacturing.",
      shouldApply: "Yes",
      fitScore: 7,
      fitAnalysis: "Matches: B.S./M.S. ChemE, Caltech/materials background, hands-on lab & SOP/production log discipline (CA Nanotechnologies), chemical safety. Gaps: Pasadena commute from South Bay; limited direct NMR/GPC/FTIR & formal COA/CAPA manufacturing QC experience.",
      status: "To Review",
      notes: "Caltech spinout (electrochemical/carbon removal). Stand/lift up to 50 lb."
    }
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

// --- Tabs ---
document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".tab-panel").forEach((p) => p.classList.remove("active"));
    btn.classList.add("active");
    document.getElementById(`tab-${btn.dataset.tab}`).classList.add("active");
  });
});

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

// --- Job Tracker & AI ---
const aiSettingsPanel = document.getElementById("ai-settings-panel");
const aiProviderEl = document.getElementById("ai-provider");
const aiModelEl = document.getElementById("ai-model");
const aiKeyEl = document.getElementById("ai-key");
const profileEl = document.getElementById("candidate-profile");
const jdInputEl = document.getElementById("jd-input");
const aiStatusEl = document.getElementById("ai-status");
const jobTbody = document.getElementById("job-tbody");
const jobSearchEl = document.getElementById("job-search");
const jobFilterEl = document.getElementById("job-filter");

aiProviderEl.value = state.aiProvider || "gemini";
aiModelEl.value = state.aiModel || "gemini-2.5-flash";
aiKeyEl.value = localStorage.getItem(AI_KEY_STORAGE) || "";
profileEl.value = state.candidateProfile || DEFAULT_PROFILE;

document.getElementById("toggle-ai-settings").addEventListener("click", () => {
  aiSettingsPanel.classList.toggle("hidden");
});

aiProviderEl.addEventListener("change", () => {
  state.aiProvider = aiProviderEl.value;
  aiModelEl.value = aiProviderEl.value === "groq" ? "llama-3.3-70b-versatile" : "gemini-2.5-flash";
  state.aiModel = aiModelEl.value;
  saveState();
});

aiModelEl.addEventListener("input", () => {
  state.aiModel = aiModelEl.value.trim();
  saveState();
});

aiKeyEl.addEventListener("input", () => {
  localStorage.setItem(AI_KEY_STORAGE, aiKeyEl.value.trim());
});

profileEl.addEventListener("input", () => {
  state.candidateProfile = profileEl.value;
  saveState();
});

function verdictClass(val) {
  if (val === "Strong Yes") return "badge-strong";
  if (val === "Yes") return "badge-yes";
  if (val === "No / Skip") return "badge-no";
  return "badge-maybe";
}

function makeEditableCell(job, field, wide = false) {
  const td = document.createElement("td");
  const div = document.createElement("div");
  div.className = `cell-edit ${wide ? "cell-wide" : ""}`;
  div.contentEditable = "true";
  div.textContent = job[field] ?? "";
  div.addEventListener("blur", () => {
    const next = div.textContent.trim();
    if (job[field] !== next) {
      job[field] = next;
      saveState();
    }
  });
  td.appendChild(div);
  return td;
}

function renderJobs() {
  const query = jobSearchEl.value.trim().toLowerCase();
  const filter = jobFilterEl.value;
  const filtered = state.jobs.filter((j) => {
    const matchesStatus = filter === "ALL" || j.status === filter;
    const hay = `${j.company} ${j.jobTitle} ${j.location} ${j.shortSummary} ${j.notes}`.toLowerCase();
    return matchesStatus && (!query || hay.includes(query));
  });

  document.getElementById("job-count").textContent = String(filtered.length);
  jobTbody.innerHTML = "";

  filtered.forEach((job) => {
    const tr = document.createElement("tr");

    tr.appendChild(makeEditableCell(job, "dateAdded"));
    tr.appendChild(makeEditableCell(job, "company"));
    tr.appendChild(makeEditableCell(job, "jobTitle"));
    tr.appendChild(makeEditableCell(job, "location"));
    tr.appendChild(makeEditableCell(job, "datePosted"));
    tr.appendChild(makeEditableCell(job, "payShift"));
    tr.appendChild(makeEditableCell(job, "shortSummary", true));

    // Should Apply badge + select
    const verdictTd = document.createElement("td");
    const verdictBadge = document.createElement("span");
    verdictBadge.className = `badge ${verdictClass(job.shouldApply)}`;
    verdictBadge.textContent = job.shouldApply || "Maybe / Stretch";
    const verdictSelect = document.createElement("select");
    verdictSelect.className = "input input-sm";
    verdictSelect.style.marginTop = "6px";
    ["Strong Yes", "Yes", "Maybe / Stretch", "No / Skip"].forEach((opt) => {
      const o = document.createElement("option");
      o.value = opt;
      o.textContent = opt;
      if (job.shouldApply === opt) o.selected = true;
      verdictSelect.appendChild(o);
    });
    verdictSelect.addEventListener("change", () => {
      job.shouldApply = verdictSelect.value;
      saveState();
      renderJobs();
    });
    verdictTd.append(verdictBadge, verdictSelect);
    tr.appendChild(verdictTd);

    tr.appendChild(makeEditableCell(job, "fitScore"));
    tr.appendChild(makeEditableCell(job, "fitAnalysis", true));

    // Status dropdown
    const statusTd = document.createElement("td");
    const statusSelect = document.createElement("select");
    statusSelect.className = "input input-sm";
    ["To Review", "Applied", "Interview", "Offer", "Rejected", "Skipped"].forEach((opt) => {
      const o = document.createElement("option");
      o.value = opt;
      o.textContent = opt;
      if (job.status === opt) o.selected = true;
      statusSelect.appendChild(o);
    });
    statusSelect.addEventListener("change", () => {
      job.status = statusSelect.value;
      saveState();
    });
    statusTd.appendChild(statusSelect);
    tr.appendChild(statusTd);

    tr.appendChild(makeEditableCell(job, "notes", true));

    // Actions
    const actTd = document.createElement("td");
    const tsvBtn = document.createElement("button");
    tsvBtn.className = "btn btn-small btn-secondary";
    tsvBtn.textContent = "Copy Row";
    tsvBtn.title = "Copy tab-separated row for Google Sheets";
    tsvBtn.addEventListener("click", () => {
      const row = [
        job.dateAdded, job.company, job.jobTitle, job.location,
        job.datePosted, job.payShift, job.shortSummary, job.shouldApply,
        job.fitScore, job.fitAnalysis, job.status, job.notes
      ].map((v) => String(v ?? "").replace(/[\t\r\n]+/g, " ")).join("\t");
      navigator.clipboard.writeText(row);
      aiStatusEl.textContent = "Copied row for Google Sheets!";
    });

    const delBtn = document.createElement("button");
    delBtn.className = "delete-btn";
    delBtn.textContent = "×";
    delBtn.title = "Delete row";
    delBtn.addEventListener("click", () => {
      state.jobs = state.jobs.filter((j) => j.id !== job.id);
      saveState();
      renderJobs();
    });

    actTd.append(tsvBtn, delBtn);
    tr.appendChild(actTd);

    jobTbody.appendChild(tr);
  });
}

jobSearchEl.addEventListener("input", renderJobs);
jobFilterEl.addEventListener("change", renderJobs);

document.getElementById("add-blank-job-btn").addEventListener("click", () => {
  state.jobs.unshift({
    id: Date.now(),
    dateAdded: new Date().toISOString().slice(0, 10),
    company: "Company",
    jobTitle: "Job Title",
    location: "Not listed",
    datePosted: "Not listed",
    payShift: "Not listed",
    shortSummary: "",
    shouldApply: "Maybe / Stretch",
    fitScore: 5,
    fitAnalysis: "",
    status: "To Review",
    notes: ""
  });
  saveState();
  renderJobs();
});

async function callAIForJob(text) {
  const apiKey = aiKeyEl.value.trim();
  if (!apiKey) {
    aiSettingsPanel.classList.remove("hidden");
    throw new Error("Please paste your free Google AI Studio or Groq API key in AI Settings first.");
  }

  const today = new Date().toISOString().slice(0, 10);
  const existingSummary = state.jobs.map((j) => ({ id: j.id, company: j.company, jobTitle: j.jobTitle, status: j.status }));

  const prompt = `You are a candid technical career evaluator. Today is ${today}.
Candidate Profile:
${profileEl.value}

Existing tracked jobs:
${JSON.stringify(existingSummary)}

Analyze the user's pasted input below. It is either a NEW job posting OR an UPDATE to an existing tracked job.
Return ONLY valid JSON (no markdown fences) with this exact structure:
{
  "action": "add" or "update",
  "existingId": null or matching job id if updating,
  "job": {
    "dateAdded": "${today}",
    "company": "string",
    "jobTitle": "string",
    "location": "City, State (On-site/Hybrid/Remote) or Not listed",
    "datePosted": "YYYY-MM-DD or Not listed",
    "payShift": "range/shift or Not listed",
    "shortSummary": "1-2 crisp sentences",
    "shouldApply": "Strong Yes" | "Yes" | "Maybe / Stretch" | "No / Skip",
    "fitScore": 1-10 integer,
    "fitAnalysis": "concise honest matches and real gaps",
    "status": "To Review" | "Applied" | "Interview" | "Offer" | "Rejected" | "Skipped",
    "notes": "URL if provided + notable requirements or updates"
  }
}
Rules: Do not sugarcoat fit. Do not fabricate missing info (use "Not listed"). Default status to "To Review" (or "Skipped" for "No / Skip") unless the input states otherwise.

User Input:
${text}`;

  const provider = aiProviderEl.value;
  const model = aiModelEl.value.trim();

  if (provider === "gemini") {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: "application/json" }
      })
    });
    if (!res.ok) throw new Error(`Gemini error (${res.status}): ${await res.text()}`);
    const data = await res.json();
    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text || "";
    return JSON.parse(rawText);
  } else {
    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model,
        messages: [{ role: "user", content: prompt }],
        response_format: { type: "json_object" }
      })
    });
    if (!res.ok) throw new Error(`Groq error (${res.status}): ${await res.text()}`);
    const data = await res.json();
    return JSON.parse(data.choices?.[0]?.message?.content || "{}");
  }
}

document.getElementById("analyze-job-btn").addEventListener("click", async () => {
  const text = jdInputEl.value.trim();
  if (!text) return;
  const btn = document.getElementById("analyze-job-btn");
  btn.disabled = true;
  aiStatusEl.textContent = "Analyzing with AI...";

  try {
    const result = await callAIForJob(text);
    const parsed = result.job || result;
    if (result.action === "update" && result.existingId) {
      const idx = state.jobs.findIndex((j) => j.id === result.existingId);
      if (idx !== -1) {
        state.jobs[idx] = { ...state.jobs[idx], ...parsed, id: state.jobs[idx].id };
        aiStatusEl.textContent = `Updated ${parsed.company} — ${parsed.jobTitle}`;
      } else {
        state.jobs.unshift({ id: Date.now(), ...parsed });
      }
    } else {
      state.jobs.unshift({ id: Date.now(), ...parsed });
      aiStatusEl.textContent = `Added ${parsed.company} (${parsed.shouldApply}, ${parsed.fitScore}/10)`;
    }
    jdInputEl.value = "";
    saveState();
    renderJobs();
  } catch (err) {
    aiStatusEl.textContent = err.message;
  } finally {
    btn.disabled = false;
  }
});

document.getElementById("export-csv-btn").addEventListener("click", () => {
  const headers = [
    "Date Added", "Company", "Job Title", "City / Location", "Date Posted",
    "Pay / Shift", "Short Summary", "Should Apply?", "Fit Score (1-10)",
    "Fit Analysis & Gaps", "Status", "Job Link / Notes"
  ];
  const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const rows = state.jobs.map((j) => [
    j.dateAdded, j.company, j.jobTitle, j.location, j.datePosted,
    j.payShift, j.shortSummary, j.shouldApply, j.fitScore,
    j.fitAnalysis, j.status, j.notes
  ].map(esc).join(","));
  downloadFile("job-application-tracker.csv", [headers.map(esc).join(","), ...rows].join("\n"), "text/csv");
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
      profileEl.value = state.candidateProfile || DEFAULT_PROFILE;
      saveState("Backup imported");
      renderTasks();
      renderLinks();
      renderJobs();
    } catch {
      alert("Invalid backup JSON file.");
    }
  };
  reader.readAsText(file);
  e.target.value = "";
});

renderTasks();
renderLinks();
renderJobs();
updateTimerDisplay();
