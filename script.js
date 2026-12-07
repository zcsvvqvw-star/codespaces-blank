const STORAGE_KEY = "math-error-notes";

const defaultNotes = [
  { id: crypto.randomUUID(), problem: "이차방정식의 근의 공식", chapter: "이차방정식", difficulty: "중", memo: "판별식의 부호를 먼저 확인해야 함", status: "review", createdAt: new Date().toISOString() },
  { id: crypto.randomUUID(), problem: "두 점 사이의 거리", chapter: "좌표평면", difficulty: "하", memo: "좌표의 차를 제곱한 뒤 합산", status: "completed", createdAt: new Date().toISOString() },
  { id: crypto.randomUUID(), problem: "삼각함수의 주기", chapter: "삼각함수", difficulty: "상", memo: "주기 공식과 그래프의 개형을 함께 복습", status: "review", createdAt: new Date().toISOString() }
];

let notes = loadNotes();

const modal = document.getElementById("modal");
const form = document.getElementById("noteForm");
const searchInput = document.getElementById("searchInput");
const statusFilter = document.getElementById("statusFilter");

function loadNotes() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (!saved) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(defaultNotes));
    return [...defaultNotes];
  }
  try {
    return JSON.parse(saved);
  } catch {
    return [...defaultNotes];
  }
}

function saveNotes() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
  render();
}

function difficultyClass(difficulty) {
  return { "하": "low", "중": "medium", "상": "high" }[difficulty] || "medium";
}

function statusLabel(status) {
  return status === "completed" ? "완료" : "복습 필요";
}

function statusBadge(status) {
  return `<span class="badge ${status}">${statusLabel(status)}</span>`;
}

function escapeHtml(value) {
  const div = document.createElement("div");
  div.textContent = value;
  return div.innerHTML;
}

function render() {
  document.getElementById("totalCount").textContent = notes.length;
  document.getElementById("reviewCount").textContent = notes.filter(note => note.status === "review").length;
  document.getElementById("completedCount").textContent = notes.filter(note => note.status === "completed").length;
  document.getElementById("weeklyCount").textContent = `${notes.filter(note => note.status === "review").length}문제`;

  const recent = [...notes].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 5);
  document.getElementById("dashboardTable").innerHTML = recent.length
    ? recent.map(note => `
      <tr>
        <td><strong>${escapeHtml(note.problem)}</strong></td>
        <td>${escapeHtml(note.chapter)}</td>
        <td><span class="badge ${difficultyClass(note.difficulty)}">${escapeHtml(note.difficulty)}</span></td>
        <td>${statusBadge(note.status)}</td>
      </tr>`).join("")
    : `<tr><td class="empty-row" colspan="4">아직 등록된 오답이 없습니다.</td></tr>`;

  const query = searchInput.value.trim().toLower();
  const status = statusFilter.value;
  const filtered = notes.filter(note => {
    const matchesQuery = `${note.problem} ${note.chapter} ${note.memo}`.toLower().includes(query);
    const matchesStatus = status === "all" || note.status === status;
    return matchesQuery && matchesStatus;
  });

  document.getElementById("notesTable").innerHTML = filtered.map(note => `
    <tr>
      <td><strong>${escapeHtml(note.problem)}</strong></td>
      <td>${escapeHtml(note.chapter)}</td>
      <td><span class="badge ${difficultyClass(note.difficulty)}">${escapeHtml(note.difficulty)}</span></td>
      <td class="memo-cell" title="${escapeHtml(note.memo)}">${escapeHtml(note.memo || "-")}</td>
      <td>${statusBadge(note.status)}</td>
      <td>
        <button class="action-button" data-action="toggle" data-id="${note.id}">${note.status === "review" ? "완료" : "복습"}</button>
        <button class="action-button" data-action="edit" data-id="${note.id}">편집</button>
        <button class="action-button" data-action="delete" data-id="${note.id}">삭제</button>
      </td>
    </tr>`).join("");
  document.getElementById("emptyState").style.display = filtered.length ? "none" : "block";
}

function openModal(note) {
  form.reset();
  document.getElementById("noteId").value = note?.id || "";
  document.getElementById("modalTitle").textContent = note ? "오답 편집" : "오답 추가";
  if (note) {
    document.getElementById("problem").value = note.problem;
    document.getElementById("chapter").value = note.chapter;
    document.getElementById("difficulty").value = note.difficulty;
    document.getElementById("status").value = note.status;
    document.getElementById("memo").value = note.memo;
  }
  modal.classList.add("open");
  document.getElementById("problem").focus();
}

function closeModal() {
  modal.classList.remove("open");
}

function switchView(view) {
  document.querySelectorAll(".view").forEach(section => section.classList.remove("active"));
  document.querySelectorAll(".nav-item").forEach(item => item.classList.remove("active"));
  document.getElementById(view === "dashboard" ? "dashboardView" : "notesView").classList.add("active");
  document.querySelector(`[data-view="${view}"]`)?.classList.add("active");
  document.getElementById("pageTitle").textContent = view === "dashboard" ? "대시보드" : "오답 목록";
}

document.getElementById("openModalButton").addEventListener("click", () => openModal());
document.getElementById("closeModalButton").addEventListener("click", closeModal);
document.getElementById("cancelButton").addEventListener("click", closeModal);
modal.addEventListener("click", event => { if (event.target === modal) closeModal(); });

document.querySelectorAll("[data-view]").forEach(button => {
  button.addEventListener("click", () => switchView(button.dataset.view));
});
document.querySelectorAll("[data-view-target]").forEach(button => {
  button.addEventListener("click", () => switchView(button.dataset.viewTarget));
});

form.addEventListener("submit", event => {
  event.preventDefault();
  const id = document.getElementById("noteId").value;
  const data = {
    problem: document.getElementById("problem").value.trim(),
    chapter: document.getElementById("chapter").value.trim(),
    difficulty: document.getElementById("difficulty").value,
    status: document.getElementById("status").value,
    memo: document.getElementById("memo").value.trim()
  };

  if (id) {
    const index = notes.findIndex(note => note.id === id);
    if (index !== -1) notes[index] = { ...notes[index], ...data };
  } else {
    notes.unshift({
      id: crypto.randomUUID(),
      ...data,
      createdAt: new Date().toISOString()
    });
  }

  closeModal();
  saveNotes();
});

searchInput.addEventListener("input", render);
statusFilter.addEventListener("change", render);

document.getElementById("notesTable").addEventListener("click", event => {
  const button = event.target.closest("[data-action]");
  if (!button) return;

  const id = button.dataset.id;
  const note = notes.find(item => item.id === id);
  if (!note) return;

  if (button.dataset.action === "toggle") {
    note.status = note.status === "review" ? "completed" : "review";
    saveNotes();
  } else if (button.dataset.action === "edit") {
    openModal(note);
  } else if (button.dataset.action === "delete") {
    if (window.confirm(`"${note.problem}" 오답을 삭제할까요?`)) {
      notes = notes.filter(item => item.id !== id);
      saveNotes();
    }
  }
});

document.addEventListener("keydown", event => {
  if (event.key === "Escape") closeModal();
});

render();
