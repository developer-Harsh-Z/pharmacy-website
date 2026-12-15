(() => {
  const root = document.documentElement;
  const isDemo = "demo" in root.dataset;

  const both = (hi, en) => ["hi", "en"].map((lang) => {
    const s = document.createElement("span");
    s.lang = lang;
    s.textContent = lang === "hi" ? hi : en;
    return s;
  });

  const markLang = () => document.querySelectorAll("[data-set-lang]").forEach((b) =>
    b.setAttribute("aria-pressed", b.dataset.setLang === root.dataset.lang));
  document.querySelectorAll("[data-set-lang]").forEach((b) => b.addEventListener("click", () => {
    root.dataset.lang = root.lang = b.dataset.setLang;
    try { localStorage.setItem("lang", b.dataset.setLang); } catch {}
    markLang();
  }));
  markLang();

  // Open or closed, always in Indian time.
  const front = document.querySelector("[data-open]");
  if (front) {
    const mins = (s) => { const [h, m] = s.split(":").map(Number); return h * 60 + m; };
    const open = mins(front.dataset.open), close = mins(front.dataset.close);
    const showNow = () => {
      const d = new Date(Date.now() + 330 * 60000);
      const now = d.getUTCHours() * 60 + d.getUTCMinutes();
      const allDay = open === 0 && close === 1440;
      const isOpen = now >= open && now < close;
      front.classList.toggle("is-open", isOpen);
      front.classList.toggle("is-closed", !isOpen);
      front.classList.toggle("is-24", allDay);
      front.querySelector("[data-now]").replaceChildren(...(allDay ? both("24 घंटे खुला", "Open 24 hours")
        : isOpen ? both("दुकान अभी खुली है", "The store is open now") : both("दुकान अभी बंद है", "The store is closed now")));
    };
    showNow();
    setInterval(showNow, 60000);
  }

  // In the demo, stock published from the dashboard in this browser replaces the built list.
  const store = window.STORE;
  let saved = null;
  if (store) {
    try { saved = JSON.parse(localStorage.getItem("stock:" + store.slug)); } catch {}
    if (!Array.isArray(saved?.items)) saved = null;
  }
  if (saved) {
    const d = new Date(saved.updated + "T00:00:00");
    const fmt = (l) => d.toLocaleDateString(l, { day: "numeric", month: "long", year: "numeric" });
    document.querySelectorAll("[data-updated]").forEach((e) =>
      e.replaceChildren(...both("स्टॉक अपडेट: " + fmt("hi-IN"), "Stock updated: " + fmt("en-GB"))));
    document.querySelectorAll("[data-item]").forEach((li) => {
      const item = saved.items.find((i) => i.generic === li.dataset.item);
      if (!item) return li.remove();
      const [k, h, e] = item.qty <= 0 ? ["out", "अभी नहीं है", "Out of stock"] : item.qty <= store.low ? ["low", "कम बची है", "Low stock"] : ["in", "उपलब्ध", "In stock"];
      const st = li.querySelector("[data-st]");
      st.className = "st st-" + k;
      st.replaceChildren(...both(h, e));
    });
    const body = document.querySelector(".stock tbody");
    body?.replaceChildren(...saved.items.map((item) => {
      const tr = document.createElement("tr");
      store.columns.forEach(([key, hi, en], i) => {
        const cell = document.createElement(i ? "td" : "th");
        if (!i) cell.scope = "row";
        cell.dataset.hi = hi;
        cell.dataset.en = en;
        if (key === "qty") {
          const q = item.qty;
          const [k, h, e] = q <= 0 ? ["out", "अभी नहीं है", "Out of stock"] : q <= store.low ? ["low", "कम बची है", "Low stock"] : ["in", "उपलब्ध", "In stock"];
          const s = document.createElement("span"), b = document.createElement("b");
          s.className = "st st-" + k;
          b.textContent = q;
          s.append(b, " ", ...both(h, e));
          cell.append(s);
        } else if (key === "ptr" || key === "ptc") {
          cell.className = "num";
          cell.textContent = "₹" + Number(item[key]).toFixed(2);
        } else cell.textContent = item[key];
        tr.append(cell);
      });
      return tr;
    }));
  }

  const filter = document.querySelector("[data-filter]");
  if (filter) {
    const input = filter.querySelector("input");
    const table = document.querySelector(".stock");
    const rows = [...table.tBodies[0].rows];
    const run = () => {
      const words = input.value.toLowerCase().split(/\s+/).filter(Boolean);
      let n = 0;
      rows.forEach((r) => {
        const hit = words.every((w) => r.textContent.toLowerCase().includes(w));
        r.hidden = !hit;
        n += hit;
      });
      table.hidden = n === 0;
      document.querySelector("[data-none]").hidden = n > 0;
      document.querySelector("[data-count]").replaceChildren(
        ...(words.length ? both(n === 1 ? "1 दवा मिली" : `${n} दवाएँ मिलीं`, `${n} found`) : both(`${n} दवाएँ सूची में`, `${n} medicines listed`)));
    };
    input.value = new URLSearchParams(location.search).get("q") || "";
    input.addEventListener("input", run);
    filter.addEventListener("submit", (e) => e.preventDefault());
    run();
  }

  if (isDemo) document.querySelectorAll("[data-contact]").forEach((a) => a.addEventListener("click", (e) => {
    e.preventDefault();
    document.querySelector(".toast")?.remove();
    const t = document.createElement("div");
    t.className = "toast";
    t.setAttribute("role", "status");
    const p = document.createElement("p");
    p.append(...both("डेमो: असली वेबसाइट पर यह बटन दुकान का नंबर खोलेगा।", "Demo: on the real website this button opens the store's number."));
    t.append(p);
    document.body.append(t);
    setTimeout(() => t.remove(), 5000);
  }));
})();
