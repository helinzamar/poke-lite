// How this meets VG-krav:
// - Minst ett API (PokeAPI)
// - Minst två externa bibliotek: axios + animejs
// - Pakethantering via npm (imports from node_modules)
// - script.js används & byggs av Vite (importeras som ES-modul i index.html)
// - .env-example visar korrekt hantering av känsliga värden

import axios from "axios";
import anime from "animejs";


const API_BASE = import.meta.env.VITE_POKE_API_BASE || "https://pokeapi.co/api/v2";

const els = {
  search: document.querySelector("#search"),
  btnSearch: document.querySelector("#btnSearch"),
  btnClear: document.querySelector("#btnClear"),
  limit: document.querySelector("#limit"),
  btnLoad: document.querySelector("#btnLoad"),
  grid: document.querySelector("#grid"),
  status: document.querySelector("#status"),
  dialog: document.querySelector("#details"),
  dImg: document.querySelector("#d-img"),
  dName: document.querySelector("#d-name"),
  dTypes: document.querySelector("#d-types"),
  dStats: document.querySelector("#d-stats"),
  close: document.querySelector("#close")
};

function setStatus(msg) { els.status.textContent = msg || ""; }

function typeBadge(t) {
  return `<span class="badge">${t}</span>`;
}

function statBar(label, value, max = 200) {
  const pct = Math.min(100, Math.round((value / max) * 100));
  const id = `bar-${label}-${Math.random().toString(36).slice(2, 7)}`;
  return `
    <div>
      <small>${label}: ${value}</small>
      <div class="bar"><span id="${id}" style="width:0%"></span></div>
    </div>
  `;
}

function animateBars(container) {
  const bars = container.querySelectorAll(".bar > span");
  bars.forEach((el) => {
    const targetWidth = 100; // will be set inline after measuring text
    // Read the label value preceding it
    const small = el.parentElement.previousElementSibling;
    const val = Number((small.textContent.match(/: (\\d+)/) || [])[1] || 0);
    const pct = Math.min(100, Math.round((val / 200) * 100));
    anime({
      targets: el,
      width: pct + "%",
      easing: "easeOutCubic",
      duration: 800
    });
  });
}

function renderCard(item) {
  const { name, sprites, types } = item;
  const img =
    sprites.other?.["official-artwork"]?.front_default ||
    sprites.front_default ||
    "";

  const badges = types.map((t) => typeBadge(t.type.name)).join("");
  const html = `
    <article class="card" data-name="${name}">
      <div class="thumb"><img src="${img}" alt="${name}" loading="lazy" /></div>
      <div class="meta">
        <span class="name">${name}</span>
        <span class="badges">${badges}</span>
      </div>
    </article>
  `;
  return html;
}

async function fetchList(limit = 12, offset = 0) {
  const url = `${API_BASE}/pokemon?limit=${limit}&offset=${offset}`;
  const { data } = await axios.get(url, { timeout: 15000 });
  return data.results; // [{name, url}, ...]
}

async function fetchPokemon(nameOrUrl) {
  const url = nameOrUrl.startsWith("http") ? nameOrUrl : `${API_BASE}/pokemon/${nameOrUrl.toLowerCase()}`;
  const { data } = await axios.get(url, { timeout: 15000 });
  return data;
}

async function loadGrid(limit = 12) {
  try {
    setStatus("Loading list…");
    const list = await fetchList(limit, 0);
    const details = await Promise.all(list.map((p) => fetchPokemon(p.url)));
    els.grid.innerHTML = details.map(renderCard).join("");
    setStatus("");

    // Fade-in animation
    anime({
      targets: ".card",
      opacity: [0, 1],
      translateY: [8, 0],
      delay: anime.stagger(40),
      easing: "easeOutQuad",
      duration: 300
    });
  } catch (e) {
    console.error(e);
    setStatus("Failed to load. Check your connection and try again.");
  }
}

async function handleSearch() {
  const q = els.search.value.trim();
  if (!q) return;
  try {
    setStatus(`Searching "${q}"…`);
    const pokemon = await fetchPokemon(q);
    els.grid.innerHTML = renderCard(pokemon);
    setStatus("");
    anime({
      targets: ".card",
      opacity: [0, 1],
      translateY: [8, 0],
      easing: "easeOutQuad",
      duration: 300
    });
  } catch (e) {
    console.error(e);
    setStatus("Not found. Try another name.");
  }
}

function openDetails(data) {
  const { name, sprites, types, stats } = data;
  const img =
    sprites.other?.["official-artwork"]?.front_default ||
    sprites.front_default ||
    "";

  els.dImg.src = img;
  els.dImg.alt = name;
  els.dName.textContent = name;
  els.dTypes.innerHTML = types.map((t) => typeBadge(t.type.name)).join("");

  const statHtml = stats
    .map((s) => statBar(s.stat.name, s.base_stat))
    .join("");
  els.dStats.innerHTML = statHtml;

  els.dialog.showModal();

  anime({
    targets: ".modal",
    opacity: [0, 1],
    translateY: [12, 0],
    duration: 250,
    easing: "easeOutQuad"
  });

  // Animate bars after modal becomes visible
  setTimeout(() => animateBars(els.dStats), 60);
}

function wireEvents() {
  els.btnLoad.addEventListener("click", () => loadGrid(Number(els.limit.value)));
  els.btnSearch.addEventListener("click", handleSearch);
  els.btnClear.addEventListener("click", () => {
    els.search.value = "";
    loadGrid(Number(els.limit.value));
  });
  els.search.addEventListener("keydown", (e) => {
    if (e.key === "Enter") handleSearch();
  });
  els.close.addEventListener("click", () => els.dialog.close());

  els.grid.addEventListener("click", async (e) => {
    const card = e.target.closest(".card");
    if (!card) return;
    const name = card.getAttribute("data-name");
    try {
      setStatus(`Loading ${name}…`);
      const data = await fetchPokemon(name);
      setStatus("");
      openDetails(data);
    } catch (err) {
      console.error(err);
      setStatus("Failed to load details.");
    }
  });
}

function init() {
  wireEvents();
  loadGrid(); // default 12
}

init();
