import "../styles.css";
import "./library.css";
import {
  loadAll,
  update,
  remove,
  clearAll,
  toCsv,
  STATUS_LABELS,
  type SavedBeat,
  type RecordingStatus,
} from "./store";

const root = document.getElementById("library-root")!;

// UI state (filters/sort), not persisted.
const ui = {
  search: "",
  sort: "date" as "date" | "bpmAsc" | "bpmDesc" | "key" | "title" | "producer",
  keyFilter: "",
  bpmMin: "",
  bpmMax: "",
  favOnly: false,
};

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
function fmtDur(s: number): string {
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${sec.toString().padStart(2, "0")}`;
}

function applyView(beats: SavedBeat[]): SavedBeat[] {
  let out = beats;
  const q = ui.search.trim().toLowerCase();
  if (q) {
    out = out.filter((b) =>
      [b.title, b.producer, b.keyLabel, b.notes, b.source, b.tags.join(" ")]
        .join(" ")
        .toLowerCase()
        .includes(q),
    );
  }
  if (ui.keyFilter) out = out.filter((b) => b.keyLabel === ui.keyFilter);
  if (ui.favOnly) out = out.filter((b) => b.favorite);
  const min = parseFloat(ui.bpmMin);
  const max = parseFloat(ui.bpmMax);
  if (!Number.isNaN(min)) out = out.filter((b) => b.bpm >= min);
  if (!Number.isNaN(max)) out = out.filter((b) => b.bpm <= max);

  const by = ui.sort;
  out = [...out].sort((a, b) => {
    switch (by) {
      case "bpmAsc": return a.bpm - b.bpm;
      case "bpmDesc": return b.bpm - a.bpm;
      case "key": return a.keyLabel.localeCompare(b.keyLabel);
      case "title": return a.title.localeCompare(b.title);
      case "producer": return a.producer.localeCompare(b.producer);
      default: return b.dateAnalyzed.localeCompare(a.dateAnalyzed);
    }
  });
  return out;
}

function statusOptions(current: RecordingStatus): string {
  return (Object.keys(STATUS_LABELS) as RecordingStatus[])
    .map((s) => `<option value="${s}"${s === current ? " selected" : ""}>${STATUS_LABELS[s]}</option>`)
    .join("");
}

function rowHtml(b: SavedBeat): string {
  return `
  <div class="beat-card${b.favorite ? " is-fav" : ""}" data-id="${b.id}">
    <div class="beat-main">
      <button class="fav-btn" data-action="favorite" title="Favorite" aria-pressed="${b.favorite}">${b.favorite ? "★" : "☆"}</button>
      <div class="beat-title-wrap">
        <input class="beat-title" data-field="title" value="${esc(b.title)}" aria-label="Title" />
        <input class="beat-producer" data-field="producer" value="${esc(b.producer)}" placeholder="Producer" aria-label="Producer" />
      </div>
      <div class="beat-stats">
        <span class="stat-key">${esc(b.keyLabel)}</span>
        <span class="stat-chip">${esc(b.camelot)}</span>
        <span class="stat-chip">${esc(b.bpmDisplay)} BPM</span>
        <span class="stat-chip">${fmtDur(b.durationSec)}</span>
        ${b.detuned ? `<span class="stat-chip warn">${b.tuningHz} Hz</span>` : ""}
      </div>
      <select class="beat-status" data-field="status" aria-label="Recording status">${statusOptions(b.status)}</select>
      <button class="del-btn" data-action="delete" title="Delete">🗑</button>
    </div>
    <div class="beat-tags" data-tagrow>
      ${b.tags.map((t, i) => `<span class="tag">${esc(t)}<button data-action="tag-remove" data-i="${i}" aria-label="Remove tag">×</button></span>`).join("")}
      <input class="tag-input" data-action="tag-add" placeholder="+ tag" aria-label="Add tag" />
    </div>
    <textarea class="beat-notes" data-field="notes" placeholder="Notes…" rows="1" aria-label="Notes">${esc(b.notes)}</textarea>
    <div class="beat-foot">
      <input class="beat-source" data-field="source" value="${esc(b.source)}" placeholder="Source / link" aria-label="Source" />
      <span class="beat-date">Saved ${b.dateAnalyzed.slice(0, 10)}</span>
    </div>
  </div>`;
}

function render() {
  const all = loadAll();
  const view = applyView(all);
  const keys = [...new Set(all.map((b) => b.keyLabel))].sort();

  root.innerHTML = `
  <div class="lib-head">
    <h1>Your beat library</h1>
    <p class="lib-sub">${all.length} saved · stored privately in your browser</p>
  </div>

  ${
    all.length === 0
      ? `<div class="lib-empty">
          <p>No beats saved yet.</p>
          <p class="muted">Analyze a beat on the <a href="/">analyzer</a> and hit <strong>⭐ Save to library</strong>.</p>
        </div>`
      : `
  <div class="lib-toolbar">
    <input id="lib-search" class="lib-input" type="search" placeholder="Search title, producer, tags…" value="${esc(ui.search)}" />
    <select id="lib-sort" class="lib-input">
      <option value="date"${ui.sort === "date" ? " selected" : ""}>Newest</option>
      <option value="bpmAsc"${ui.sort === "bpmAsc" ? " selected" : ""}>BPM ↑</option>
      <option value="bpmDesc"${ui.sort === "bpmDesc" ? " selected" : ""}>BPM ↓</option>
      <option value="key"${ui.sort === "key" ? " selected" : ""}>Key</option>
      <option value="title"${ui.sort === "title" ? " selected" : ""}>Title</option>
      <option value="producer"${ui.sort === "producer" ? " selected" : ""}>Producer</option>
    </select>
    <select id="lib-key" class="lib-input">
      <option value="">All keys</option>
      ${keys.map((k) => `<option value="${esc(k)}"${k === ui.keyFilter ? " selected" : ""}>${esc(k)}</option>`).join("")}
    </select>
    <input id="lib-bpmmin" class="lib-input lib-bpm" type="number" placeholder="min BPM" value="${esc(ui.bpmMin)}" />
    <input id="lib-bpmmax" class="lib-input lib-bpm" type="number" placeholder="max BPM" value="${esc(ui.bpmMax)}" />
    <label class="lib-fav"><input id="lib-fav" type="checkbox"${ui.favOnly ? " checked" : ""}/> Favorites</label>
    <div class="lib-toolbar-right">
      <button id="lib-csv" class="btn btn-ghost btn-small" type="button">Export CSV</button>
      <button id="lib-clear" class="btn btn-ghost btn-small" type="button">Clear all</button>
    </div>
  </div>

  <div class="lib-list" id="lib-list">
    ${view.length ? view.map(rowHtml).join("") : `<p class="muted lib-noresults">No beats match your filters.</p>`}
  </div>`
  }`;

  wireToolbar();
  wireList();
}

function wireToolbar() {
  const q = (id: string) => document.getElementById(id);
  q("lib-search")?.addEventListener("input", (e) => {
    ui.search = (e.target as HTMLInputElement).value;
    rerenderList();
  });
  q("lib-sort")?.addEventListener("change", (e) => { ui.sort = (e.target as HTMLSelectElement).value as typeof ui.sort; rerenderList(); });
  q("lib-key")?.addEventListener("change", (e) => { ui.keyFilter = (e.target as HTMLSelectElement).value; rerenderList(); });
  q("lib-bpmmin")?.addEventListener("input", (e) => { ui.bpmMin = (e.target as HTMLInputElement).value; rerenderList(); });
  q("lib-bpmmax")?.addEventListener("input", (e) => { ui.bpmMax = (e.target as HTMLInputElement).value; rerenderList(); });
  q("lib-fav")?.addEventListener("change", (e) => { ui.favOnly = (e.target as HTMLInputElement).checked; rerenderList(); });
  q("lib-csv")?.addEventListener("click", () => {
    const csv = toCsv(applyView(loadAll()));
    const blob = new Blob([csv], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "pitchbpm-library.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  });
  q("lib-clear")?.addEventListener("click", () => {
    if (confirm("Delete your whole beat library? This can't be undone.")) {
      clearAll();
      render();
    }
  });
}

// Re-render just the list (keeps toolbar focus while typing a search).
function rerenderList() {
  const list = document.getElementById("lib-list");
  if (!list) return;
  const view = applyView(loadAll());
  list.innerHTML = view.length ? view.map(rowHtml).join("") : `<p class="muted lib-noresults">No beats match your filters.</p>`;
}

function cardId(el: HTMLElement): string | null {
  return el.closest<HTMLElement>(".beat-card")?.dataset.id ?? null;
}

function wireList() {
  const list = document.getElementById("lib-list");
  if (!list) return;

  // Edits (text / select) — save on change, no re-render.
  list.addEventListener("change", (e) => {
    const t = e.target as HTMLElement;
    const field = t.dataset.field;
    const id = cardId(t);
    if (!field || !id) return;
    const value = (t as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement).value;
    update(id, { [field]: value } as Partial<SavedBeat>);
  });

  // Clicks — favorite, delete, tag remove.
  list.addEventListener("click", (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLElement>("[data-action]");
    if (!btn) return;
    const id = cardId(btn);
    if (!id) return;
    const action = btn.dataset.action;
    const beat = loadAll().find((b) => b.id === id);
    if (!beat) return;

    if (action === "favorite") {
      update(id, { favorite: !beat.favorite });
      rerenderList();
    } else if (action === "delete") {
      if (confirm(`Delete "${beat.title}" from your library?`)) {
        remove(id);
        rerenderList();
      }
    } else if (action === "tag-remove") {
      const i = Number(btn.dataset.i);
      const tags = beat.tags.filter((_, idx) => idx !== i);
      update(id, { tags });
      rerenderList();
    }
  });

  // Add a tag on Enter.
  list.addEventListener("keydown", (e) => {
    const t = e.target as HTMLInputElement;
    if (t.dataset.action !== "tag-add" || (e as KeyboardEvent).key !== "Enter") return;
    e.preventDefault();
    const id = cardId(t);
    const val = t.value.trim();
    if (!id || !val) return;
    const beat = loadAll().find((b) => b.id === id);
    if (!beat) return;
    if (!beat.tags.includes(val)) update(id, { tags: [...beat.tags, val] });
    rerenderList();
  });
}

render();
