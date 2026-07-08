"use strict";

/* ============================================================
   THE REGISTER — PES University CS Alumni Dashboard
   ============================================================ */

/* -------------------------
   GLOBAL STATE
-------------------------- */

let alumni = [];
let filteredAlumni = [];

let currentPage = 1;
const cardsPerPage = 20;
let currentView = "grid";
let currentSort = "name-asc";

let companyChart = null;
let skillChart = null;
let batchChart = null;

const companies = new Set();
const skills = new Set();
const batches = new Set();

const FAV_KEY = "register_favourites";
let favourites = new Set(loadFavourites());

/* -------------------------
   DOM ELEMENTS
-------------------------- */

const loadingScreen   = document.getElementById("loadingScreen");
const searchInput     = document.getElementById("searchInput");
const companyFilter   = document.getElementById("companyFilter");
const skillFilter     = document.getElementById("skillFilter");
const batchFilter     = document.getElementById("batchFilter");
const statusFilter    = document.getElementById("statusFilter");
const favOnlyCheck    = document.getElementById("favOnlyCheck");
const sortSelect      = document.getElementById("sortSelect");
const cardContainer   = document.getElementById("cardContainer");
const pagination      = document.getElementById("pagination");
const resetBtn        = document.getElementById("resetBtn");
const exportBtn       = document.getElementById("exportCSV");
const themeToggle     = document.getElementById("themeToggle");
const favToggleNav    = document.getElementById("favToggleNav");
const scrollTopBtn    = document.getElementById("scrollTop");
const gridViewBtn     = document.getElementById("gridViewBtn");
const listViewBtn     = document.getElementById("listViewBtn");
const resultCountNote = document.getElementById("resultCountNote");
const footerCount     = document.getElementById("footerCount");
const toast           = document.getElementById("toast");
const toastMsg        = document.getElementById("toastMsg");

/* -------------------------
   REFERENCE DATA
-------------------------- */

const COMPANY_LIST = [
  "Google","Microsoft","Amazon","Apple","Meta","Netflix","Adobe","Oracle","Intel","NVIDIA",
  "IBM","HPE","Dell","Cisco","Qualcomm","Samsung","Texas Instruments","Bosch","Siemens",
  "Accenture","TCS","Infosys","Wipro","Cognizant","Capgemini","Mindtree","LTIMindtree","Mphasis",
  "Deloitte","EY","PwC","KPMG","ZS Associates","Publicis Sapient","Thoughtworks",
  "Flipkart","Myntra","Meesho","Vyapar","Authify",
  "Goldman Sachs","JP Morgan","Morgan Stanley","HSBC","Bajaj Finserv","Progress ShareFile",
  "CGI","Boomi","Pure Storage","Applied Materials","Sigma Infosolutions","Textron","F5"
];

const SKILL_LIST = [
  "Python","Java","C","C++","C#","SQL","JavaScript","TypeScript",
  "React","Angular","Vue","Node","Express","Spring","Spring Boot","Django","Flask",
  "AWS","Azure","GCP","Docker","Kubernetes",
  "Machine Learning","Deep Learning","Artificial Intelligence","AI","Computer Vision","NLP",
  "Power BI","Tableau","Cloud","DevOps","Git","Selenium","Automation","Figma","Arduino",
  "MySQL","MongoDB","PostgreSQL"
];

/* -------------------------
   HELPERS
-------------------------- */

function readField(obj, names) {
  for (const key of names) {
    if (obj[key] !== undefined && obj[key] !== null && obj[key] !== "") return obj[key];
  }
  return "";
}

function loadFavourites() {
  try {
    const raw = localStorage.getItem(FAV_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    return [];
  }
}

function saveFavourites() {
  localStorage.setItem(FAV_KEY, JSON.stringify([...favourites]));
}

function showToast(message) {
  toastMsg.textContent = message;
  toast.classList.add("show");
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => toast.classList.remove("show"), 2600);
}

function avatarColor(name) {
  const palette = ["#b8863b","#45506b","#2f6f4f","#a8402c","#5b4b8a","#1f6f78"];
  let hash = 0;
  for (let i = 0; i < (name || "").length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return palette[Math.abs(hash) % palette.length];
}

function getInitials(name) {
  if (!name) return "NA";
  return name.split(" ").filter(Boolean).map(w => w[0]).join("").substring(0, 2).toUpperCase();
}

/* -------------------------
   SRN → BATCH PARSER
   Format observed: PES<campus>UG<YY><branch><roll>
-------------------------- */

function parseBatch(srn) {
  if (!srn) return null;
  const match = srn.match(/(?:UG|PG)(\d{2})/i);
  if (!match) return null;
  const yy = parseInt(match[1], 10);
  return 2000 + yy;
}

/* -------------------------
   DETECTION
-------------------------- */

function detectCompany(text) {
  if (!text) return "Unknown";
  const lower = text.toLowerCase();
  for (const company of COMPANY_LIST) {
    if (lower.includes(company.toLowerCase())) return company;
  }
  return "Unknown";
}

function detectSkills(text) {
  if (!text) return [];
  const lower = text.toLowerCase();
  const found = [];
  for (const skill of SKILL_LIST) {
    if (lower.includes(skill.toLowerCase())) found.push(skill);
  }
  return [...new Set(found)];
}

function classifyStatus(currentCompany, headline, company) {
  const text = `${currentCompany} ${headline}`.toLowerCase();
  if (text.includes("intern")) return "Intern";
  if (
    text.includes("pes university") ||
    text.includes("pesu") ||
    text.includes("student") ||
    text.includes("pursuing") ||
    text.includes("join to view profile") ||
    text.includes("has a verification")
  ) return "Student";
  if (company !== "Unknown") return "Employed";
  if (/(engineer|developer|founder|researcher|analyst|specialist|consultant|scientist|representative|associate|swe)/.test(text)) {
    return "Employed";
  }
  return "Unknown";
}

/* -------------------------
   NORMALIZE + PREPROCESS
-------------------------- */

function normalize(person, index) {
  const name = readField(person, ["name", "Name"]);
  const srn = readField(person, ["srn", "SRN"]);
  const headline = readField(person, ["headline", "Title"]);
  const current_company = readField(person, ["current_company"]);
  const linkedin_url = readField(person, ["linkedin_url", "LinkedIn", "linkedin"]);

  const combined = `${headline} ${current_company}`;
  const company = detectCompany(combined);
  const skillArray = detectSkills(combined);
  const status = classifyStatus(current_company, headline, company);
  const batch = parseBatch(srn);

  if (company !== "Unknown") companies.add(company);
  skillArray.forEach(s => skills.add(s));
  if (batch) batches.add(batch);

  return {
    id: index,
    name,
    srn,
    headline,
    current_company,
    linkedin_url,
    company,
    skills: skillArray,
    status,
    batch
  };
}

function preprocessData(raw) {
  alumni = raw.map((p, i) => normalize(p, i));
}

/* -------------------------
   LOAD DATA
-------------------------- */

async function loadData() {
  try {
    const response = await fetch("merged_output_cleaned.json");
    if (!response.ok) throw new Error("Could not load the register data.");
    const raw = await response.json();
    preprocessData(raw);
    filteredAlumni = [...alumni];
    initializeDashboard();
  } catch (error) {
    console.error(error);
    cardContainer.innerHTML = `
      <div class="empty-state">
        <i class="fa-solid fa-triangle-exclamation"></i>
        <h3>The register could not be opened</h3>
        <p>${error.message} Make sure data.json sits alongside this page and is served over http(s), not opened directly as a file.</p>
      </div>`;
    loadingScreen.style.opacity = "0";
    setTimeout(() => (loadingScreen.style.display = "none"), 400);
  }
}

/* ============================================================
   POPULATE FILTERS
============================================================ */

function populateFilters() {
  companyFilter.innerHTML = `<option value="">All companies</option>`;
  [...companies].sort().forEach(c => {
    const opt = document.createElement("option");
    opt.value = c; opt.textContent = c;
    companyFilter.appendChild(opt);
  });

  skillFilter.innerHTML = `<option value="">All skills</option>`;
  [...skills].sort().forEach(s => {
    const opt = document.createElement("option");
    opt.value = s; opt.textContent = s;
    skillFilter.appendChild(opt);
  });

  batchFilter.innerHTML = `<option value="">All batches</option>`;
  [...batches].sort((a, b) => b - a).forEach(b => {
    const opt = document.createElement("option");
    opt.value = b; opt.textContent = `Batch of ${b}`;
    batchFilter.appendChild(opt);
  });
}

/* ============================================================
   STATISTICS
============================================================ */

function updateStatistics() {
  document.getElementById("totalAlumni").textContent = filteredAlumni.length;

  const uniqueCompanies = new Set(filteredAlumni.map(a => a.company).filter(c => c !== "Unknown"));
  document.getElementById("totalCompanies").textContent = uniqueCompanies.size;

  const working = filteredAlumni.filter(a => a.status === "Employed" || a.status === "Intern");
  document.getElementById("internships").textContent = working.length;

  const students = filteredAlumni.filter(a => a.status === "Student");
  document.getElementById("students").textContent = students.length;

  resultCountNote.textContent = `${filteredAlumni.length} of ${alumni.length} entries match your filters.`;
  footerCount.textContent = `${alumni.length} entries on file`;
}

/* ============================================================
   CARD RENDERING
============================================================ */

const STATUS_CLASS = {
  Employed: "status-employed",
  Intern: "status-intern",
  Student: "status-student",
  Unknown: "status-unknown"
};

function createCard(person) {
  const skillHTML = person.skills.length
    ? person.skills.slice(0, 4).map(s => `<span class="skill">${s}</span>`).join("") +
      (person.skills.length > 4 ? `<span class="skill more">+${person.skills.length - 4}</span>` : "")
    : `<span class="skill">No skills tagged</span>`;

  const isFav = favourites.has(person.id);
  const statusClass = STATUS_CLASS[person.status] || "status-unknown";
  const color = avatarColor(person.name);

  return `
<div class="alumni-card">
  ${person.batch ? `<div class="stamp">Batch ${person.batch}</div>` : ""}
  <div class="alumni-top">
    <div class="avatar" style="background:${color}">${getInitials(person.name)}</div>
    <div>
      <div class="alumni-name">${person.name || "Unknown"}</div>
      <div class="alumni-company">${person.company !== "Unknown" ? person.company : (person.current_company || "—")}</div>
      <span class="status-badge ${statusClass}">${person.status}</span>
    </div>
  </div>
  <div class="alumni-headline">${person.headline || ""}</div>
  <div class="skills">${skillHTML}</div>
  <div class="card-buttons">
    <button class="btn view-btn" onclick="showProfile(${person.id})"><i class="fa-solid fa-id-card"></i> Profile</button>
    ${person.linkedin_url ? `<a href="${person.linkedin_url}" target="_blank" rel="noopener" class="btn linkedin-btn"><i class="fa-brands fa-linkedin"></i> LinkedIn</a>` : ""}
    <button class="btn fav-btn ${isFav ? "active" : ""}" title="Toggle favourite" onclick="toggleFavourite(${person.id}, event)"><i class="fa-${isFav ? "solid" : "regular"} fa-star"></i></button>
  </div>
</div>`;
}

function renderCards() {
  const start = (currentPage - 1) * cardsPerPage;
  const end = start + cardsPerPage;
  const pageData = filteredAlumni.slice(start, end);

  if (!pageData.length) {
    cardContainer.innerHTML = `
      <div class="empty-state">
        <i class="fa-solid fa-magnifying-glass-minus"></i>
        <h3>No entries match</h3>
        <p>Try widening your filters or clearing the search.</p>
      </div>`;
    return;
  }

  cardContainer.innerHTML = pageData.map(createCard).join("");
}

/* ============================================================
   PAGINATION
============================================================ */

function renderPagination() {
  pagination.innerHTML = "";
  const totalPages = Math.ceil(filteredAlumni.length / cardsPerPage);
  if (totalPages <= 1) return;

  const makeBtn = (label, disabled, onClick, active) => {
    const btn = document.createElement("button");
    btn.innerHTML = label;
    btn.disabled = !!disabled;
    if (active) btn.classList.add("active");
    btn.onclick = onClick;
    return btn;
  };

  pagination.appendChild(makeBtn("&laquo;", currentPage === 1, () => { currentPage--; refreshDashboard(); }));

  const windowSize = 2;
  for (let i = 1; i <= totalPages; i++) {
    if (i === 1 || i === totalPages || Math.abs(i - currentPage) <= windowSize) {
      pagination.appendChild(makeBtn(i, false, () => { currentPage = i; refreshDashboard(); }, i === currentPage));
    } else if (i === 2 || i === totalPages - 1) {
      const span = document.createElement("span");
      span.textContent = "…";
      span.style.padding = "0 6px";
      span.style.color = "var(--text-light)";
      pagination.appendChild(span);
    }
  }

  pagination.appendChild(makeBtn("&raquo;", currentPage === totalPages, () => { currentPage++; refreshDashboard(); }));
}

/* ============================================================
   SORT
============================================================ */

function sortAlumni() {
  const [key, dir] = currentSort.split("-");
  filteredAlumni.sort((a, b) => {
    let result = 0;
    if (key === "name") result = (a.name || "").localeCompare(b.name || "");
    else if (key === "batch") result = (a.batch || 0) - (b.batch || 0);
    else if (key === "skills") result = a.skills.length - b.skills.length;
    return dir === "desc" ? -result : result;
  });
}

/* ============================================================
   FILTERING
============================================================ */

function applyFilters() {
  const search = searchInput.value.toLowerCase().trim();
  const company = companyFilter.value;
  const skill = skillFilter.value;
  const batch = batchFilter.value;
  const status = statusFilter.value;
  const favOnly = favOnlyCheck.checked;

  filteredAlumni = alumni.filter(person => {
    const text = `${person.name} ${person.headline} ${person.company} ${person.current_company} ${person.skills.join(" ")}`.toLowerCase();

    if (search && !text.includes(search)) return false;
    if (company && person.company !== company) return false;
    if (skill && !person.skills.includes(skill)) return false;
    if (batch && String(person.batch) !== batch) return false;
    if (status && person.status !== status) return false;
    if (favOnly && !favourites.has(person.id)) return false;
    return true;
  });

  sortAlumni();
  currentPage = 1;
  refreshDashboard();
}

/* ============================================================
   FAVOURITES
============================================================ */

function toggleFavourite(id, evt) {
  if (evt) evt.stopPropagation();
  if (favourites.has(id)) {
    favourites.delete(id);
    showToast("Removed from favourites");
  } else {
    favourites.add(id);
    showToast("Added to favourites");
  }
  saveFavourites();
  renderCards();
  if (favOnlyCheck.checked) applyFilters();
}

/* ============================================================
   PROFILE MODAL
============================================================ */

function showProfile(id) {
  const person = alumni.find(a => a.id === id);
  if (!person) return;

  const modal = document.getElementById("profileModal");
  const content = document.getElementById("modalContent");
  const isFav = favourites.has(person.id);
  const statusClass = STATUS_CLASS[person.status] || "status-unknown";
  const color = avatarColor(person.name);

  content.innerHTML = `
    <div class="modal-header">
      <div class="modal-avatar" style="background:${color}">${getInitials(person.name)}</div>
      <div>
        <h2>${person.name || "Unknown"}</h2>
        <p>${person.headline || "No headline on file"}</p>
        <span class="status-badge ${statusClass}">${person.status}</span>
      </div>
    </div>

    <div class="modal-row">
      <b>Current company / role</b>
      <span>${person.current_company || "—"}</span>
    </div>

    <div class="modal-row">
      <b>Detected recruiter</b>
      <span>${person.company !== "Unknown" ? person.company : "Not identified from headline"}</span>
    </div>

    <div class="modal-row">
      <b>Batch</b>
      <span>${person.batch ? `Class of ${person.batch}` : "Unavailable"}</span>
    </div>

    <div class="modal-row">
      <b>SRN</b>
      <span class="mono">${person.srn || "—"}</span>
    </div>

    <div class="modal-row">
      <b>Skills tagged</b>
      <span>${person.skills.length ? person.skills.join(", ") : "None detected"}</span>
    </div>

    <div class="modal-actions">
      ${person.linkedin_url ? `<a href="${person.linkedin_url}" target="_blank" rel="noopener" class="btn linkedin-btn"><i class="fa-brands fa-linkedin"></i> Open LinkedIn</a>` : ""}
      <button class="btn view-btn" onclick="copyProfileLink('${(person.linkedin_url || "").replace(/'/g, "\\'")}')"><i class="fa-solid fa-link"></i> Copy link</button>
      <button class="btn fav-btn ${isFav ? "active" : ""}" onclick="toggleFavourite(${person.id})"><i class="fa-${isFav ? "solid" : "regular"} fa-star"></i></button>
    </div>
  `;

  modal.classList.remove("hidden");
}

function closeModal() {
  document.getElementById("profileModal").classList.add("hidden");
}

function copyProfileLink(url) {
  if (!url) {
    showToast("No LinkedIn link on file");
    return;
  }
  navigator.clipboard.writeText(url)
    .then(() => showToast("Link copied to clipboard"))
    .catch(() => showToast("Could not copy link"));
}

/* ============================================================
   CHARTS
============================================================ */

function chartColors() {
  const dark = document.body.classList.contains("dark");
  return {
    text: dark ? "#a9b0c8" : "#45506b",
    grid: dark ? "#2b3454" : "#ded5bd",
    accent: "#b8863b",
    palette: ["#b8863b", "#45506b", "#2f6f4f", "#a8402c", "#5b4b8a", "#1f6f78", "#93691f", "#6b7592", "#8a5f24", "#12182b"]
  };
}

function getCompanyCounts() {
  const counts = {};
  filteredAlumni.forEach(p => {
    if (p.company === "Unknown") return;
    counts[p.company] = (counts[p.company] || 0) + 1;
  });
  return Object.entries(counts).sort((a, b) => b[1] - a[1]);
}

function renderCompanyChart() {
  const canvas = document.getElementById("companyChart");
  if (!canvas) return;
  const colors = chartColors();
  const data = getCompanyCounts().slice(0, 8);

  if (companyChart) companyChart.destroy();
  companyChart = new Chart(canvas, {
    type: "bar",
    data: {
      labels: data.map(d => d[0]),
      datasets: [{ label: "Alumni", data: data.map(d => d[1]), backgroundColor: colors.accent, borderRadius: 5, maxBarThickness: 28 }]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        y: { beginAtZero: true, ticks: { color: colors.text, precision: 0 }, grid: { color: colors.grid } },
        x: { ticks: { color: colors.text }, grid: { display: false } }
      }
    }
  });
}

function renderSkillChart() {
  const canvas = document.getElementById("skillChart");
  if (!canvas) return;
  const colors = chartColors();
  const counts = {};
  filteredAlumni.forEach(p => p.skills.forEach(s => { counts[s] = (counts[s] || 0) + 1; }));
  const top = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 8);

  if (skillChart) skillChart.destroy();
  skillChart = new Chart(canvas, {
    type: "doughnut",
    data: {
      labels: top.map(s => s[0]),
      datasets: [{ data: top.map(s => s[1]), backgroundColor: colors.palette, borderColor: colors.grid, borderWidth: 2 }]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { position: "right", labels: { color: colors.text, boxWidth: 12, font: { size: 11 } } } }
    }
  });
}

function renderBatchChart() {
  const canvas = document.getElementById("batchChart");
  if (!canvas) return;
  const colors = chartColors();
  const counts = {};
  filteredAlumni.forEach(p => { if (p.batch) counts[p.batch] = (counts[p.batch] || 0) + 1; });
  const sortedYears = Object.keys(counts).sort();

  if (batchChart) batchChart.destroy();
  batchChart = new Chart(canvas, {
    type: "bar",
    data: {
      labels: sortedYears.map(y => `'${String(y).slice(-2)}`),
      datasets: [{ label: "Entries", data: sortedYears.map(y => counts[y]), backgroundColor: "#45506b", borderRadius: 5, maxBarThickness: 34 }]
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        y: { beginAtZero: true, ticks: { color: colors.text, precision: 0 }, grid: { color: colors.grid } },
        x: { ticks: { color: colors.text }, grid: { display: false } }
      }
    }
  });
}

/* ============================================================
   LEADERBOARD
============================================================ */

function renderTopRecruiters() {
  const container = document.getElementById("topRecruiters");
  const data = getCompanyCounts().slice(0, 10);

  if (!data.length) {
    container.innerHTML = `<p style="color:var(--text-light); font-size:14px;">No recruiters identified in the current selection.</p>`;
    return;
  }

  const max = data[0][1];
  container.innerHTML = data.map(([company, count], i) => `
    <div class="company-row">
      <span class="rank">${String(i + 1).padStart(2, "0")}</span>
      <span class="name">${company}</span>
      <div class="bar-track"><div class="bar-fill" style="width:${(count / max) * 100}%"></div></div>
      <span class="count">${count}</span>
    </div>
  `).join("");
}

/* ============================================================
   REFRESH / INIT
============================================================ */

function refreshDashboard() {
  updateStatistics();
  renderCards();
  renderPagination();
  renderCompanyChart();
  renderSkillChart();
  renderBatchChart();
  renderTopRecruiters();
}

function initializeDashboard() {
  populateFilters();
  sortAlumni();
  refreshDashboard();
  loadingScreen.style.opacity = "0";
  setTimeout(() => (loadingScreen.style.display = "none"), 400);
}

/* ============================================================
   RESET
============================================================ */

function resetDashboard() {
  searchInput.value = "";
  companyFilter.value = "";
  skillFilter.value = "";
  batchFilter.value = "";
  statusFilter.value = "";
  favOnlyCheck.checked = false;
  favToggleNav.classList.remove("active");
  sortSelect.value = "name-asc";
  currentSort = "name-asc";
  filteredAlumni = [...alumni];
  sortAlumni();
  currentPage = 1;
  refreshDashboard();
  showToast("Filters reset");
}

/* ============================================================
   EXPORT CSV
============================================================ */

function exportCSV() {
  let csv = "Name,SRN,Batch,Status,Company,Headline,LinkedIn\n";
  filteredAlumni.forEach(p => {
    const row = [p.name, p.srn, p.batch || "", p.status, p.company, p.headline, p.linkedin_url]
      .map(v => `"${String(v || "").replace(/"/g, '""')}"`)
      .join(",");
    csv += row + "\n";
  });
  const blob = new Blob([csv], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "alumni_register.csv";
  a.click();
  URL.revokeObjectURL(url);
  showToast(`Exported ${filteredAlumni.length} entries`);
}

/* ============================================================
   VIEW TOGGLE
============================================================ */

function setView(view) {
  currentView = view;
  cardContainer.classList.toggle("list-view", view === "list");
  gridViewBtn.classList.toggle("active", view === "grid");
  listViewBtn.classList.toggle("active", view === "list");
}

/* ============================================================
   THEME
============================================================ */

function initializeTheme() {
  const saved = localStorage.getItem("theme");
  if (saved === "dark") document.body.classList.add("dark");
}

/* ============================================================
   EVENT LISTENERS
============================================================ */

searchInput.addEventListener("input", applyFilters);
companyFilter.addEventListener("change", applyFilters);
skillFilter.addEventListener("change", applyFilters);
batchFilter.addEventListener("change", applyFilters);
statusFilter.addEventListener("change", applyFilters);
favOnlyCheck.addEventListener("change", () => {
  favToggleNav.classList.toggle("active", favOnlyCheck.checked);
  applyFilters();
});

sortSelect.addEventListener("change", () => {
  currentSort = sortSelect.value;
  sortAlumni();
  currentPage = 1;
  refreshDashboard();
});

resetBtn.addEventListener("click", resetDashboard);
exportBtn.addEventListener("click", exportCSV);

gridViewBtn.addEventListener("click", () => setView("grid"));
listViewBtn.addEventListener("click", () => setView("list"));

favToggleNav.addEventListener("click", () => {
  favOnlyCheck.checked = !favOnlyCheck.checked;
  favToggleNav.classList.toggle("active", favOnlyCheck.checked);
  applyFilters();
});

themeToggle.onclick = () => {
  document.body.classList.toggle("dark");
  localStorage.setItem("theme", document.body.classList.contains("dark") ? "dark" : "light");
  renderCompanyChart();
  renderSkillChart();
  renderBatchChart();
};

document.getElementById("profileModal").addEventListener("click", e => {
  if (e.target.id === "profileModal") closeModal();
});
document.getElementById("modalClose").addEventListener("click", closeModal);

document.addEventListener("keydown", e => {
  if (e.key === "Escape") closeModal();
  if (e.key === "/" && document.activeElement !== searchInput) {
    e.preventDefault();
    searchInput.focus();
  }
});

window.addEventListener("scroll", () => {
  scrollTopBtn.style.display = window.scrollY > 250 ? "flex" : "none";
});
scrollTopBtn.onclick = () => window.scrollTo({ top: 0, behavior: "smooth" });

initializeTheme();

document.addEventListener("DOMContentLoaded", loadData);
