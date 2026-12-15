(() => {
  const $ = (id) => document.getElementById(id);
  const store = window.STORE, key = "stock:" + store.slug;
  const cols = store.columns.map(([k, , en]) => [k, en]);
  const isNum = (k) => k === "qty" || k === "ptr" || k === "ptc";
  const todayIST = () => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
  const nice = (iso) => new Date(iso + "T00:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(key)); } catch {}
  if (!Array.isArray(saved?.items)) saved = null;
  let items = structuredClone(saved?.items ?? store.items);
  let updated = saved?.updated ?? store.updated;
  let dirty = false;

  // Returns a clean number, or null when the text is not valid for that column.
  const parse = (k, text) => {
    const s = String(text ?? "").trim();
    if (!(k === "qty" ? /^\d+$/ : /^\d+(\.\d{1,2})?$/).test(s)) return null;
    return Number(s);
  };

  const showState = () => {
    $("state").textContent = dirty ? "You have changes that are not published" : "Published on " + nice(updated);
    $("publish").textContent = dirty ? "Publish stock" : "Confirm stock for today";
    const days = Math.floor((Date.parse(todayIST()) - Date.parse(updated)) / 864e5);
    $("stale").hidden = days < 7;
    $("stale").textContent = `Stock was last updated ${days} days ago. Check the quantities and publish this week's list.`;
  };
  const change = () => { dirty = true; showState(); };

  const toast = (text, undo) => {
    document.querySelector(".toast")?.remove();
    const t = document.createElement("div"), p = document.createElement("p");
    t.className = "toast";
    t.setAttribute("role", "status");
    p.textContent = text;
    t.append(p);
    if (undo) {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = "Undo";
      b.onclick = () => { undo(); t.remove(); };
      t.append(b);
    }
    document.body.append(t);
    setTimeout(() => t.remove(), 8000);
  };

  const draw = () => {
    const words = $("find").value.toLowerCase().split(/\s+/).filter(Boolean);
    const shown = items.filter((it) => words.every((w) => cols.some(([k]) => String(it[k]).toLowerCase().includes(w))));
    $("none").hidden = shown.length > 0;
    $("none").textContent = items.length ? "No item matches that search." : "The list is empty. Add an item or import a CSV.";
    $("rows").replaceChildren(...shown.map((it) => {
      const tr = document.createElement("tr");
      cols.forEach(([k, label], i) => {
        const c = document.createElement(i ? "td" : "th");
        if (!i) c.scope = "row";
        c.dataset.en = label;
        if (isNum(k)) {
          c.className = k === "qty" ? "q" : "p";
          const inp = document.createElement("input");
          inp.type = "text";
          inp.inputMode = k === "qty" ? "numeric" : "decimal";
          inp.value = it[k];
          inp.setAttribute("aria-label", `${label}, ${it[cols[0][0]]}`);
          inp.oninput = () => {
            const v = parse(k, inp.value);
            inp.setCustomValidity(v === null ? "invalid" : "");
            $("error").textContent = "";
            if (v !== null) it[k] = v;
            change();
          };
          c.append(inp);
        } else c.textContent = it[k];
        tr.append(c);
      });
      const td = document.createElement("td"), b = document.createElement("button");
      td.dataset.en = "";
      b.type = "button";
      b.className = "link";
      b.textContent = "Remove";
      b.setAttribute("aria-label", "Remove " + it[cols[0][0]]);
      b.onclick = () => {
        const at = items.indexOf(it);
        items.splice(at, 1);
        change();
        draw();
        toast(`Removed ${it[cols[0][0]]}`, () => { items.splice(at, 0, it); change(); draw(); });
      };
      td.append(b);
      tr.append(td);
      return tr;
    }));
  };

  $("store").textContent = store.name.en;
  $("head").replaceChildren(...[...cols.map(([, l]) => l), "Remove"].map((l) => {
    const th = document.createElement("th");
    th.scope = "col";
    th.textContent = l;
    return th;
  }));
  $("fields").replaceChildren(...cols.map(([k, l]) => {
    const w = document.createElement("label"), i = document.createElement("input");
    w.append(l, i);
    i.name = k;
    i.required = true;
    i.autocomplete = "off";
    if (isNum(k)) i.inputMode = k === "qty" ? "numeric" : "decimal";
    return w;
  }));

  $("find").oninput = draw;

  $("add").onsubmit = (e) => {
    e.preventDefault();
    const it = {};
    for (const [k, l] of cols) {
      const el = e.target.elements[k];
      it[k] = isNum(k) ? parse(k, el.value) : el.value.trim();
      if (it[k] === null || it[k] === "") {
        $("error").textContent = isNum(k) ? `${l}: enter a number, for example 25.` : `${l}: enter a value.`;
        el.focus();
        return;
      }
    }
    $("error").textContent = "";
    items.unshift(it);
    e.target.reset();
    $("find").value = "";
    change();
    draw();
    toast(`Added ${it[cols[0][0]]}`);
  };

  $("publish").onclick = () => {
    const bad = document.querySelector("#rows input:invalid");
    if (bad) {
      $("error").textContent = `${bad.getAttribute("aria-label")}: enter a number, for example 25.`;
      bad.focus();
      return;
    }
    const now = todayIST();
    try { localStorage.setItem(key, JSON.stringify({ updated: now, items })); } catch {
      $("error").textContent = "This browser blocked saving. Turn off private browsing and publish again.";
      return;
    }
    updated = now;
    dirty = false;
    showState();
    toast("Stock published");
  };

  const csvCell = (v) => /[",\r\n]/.test(v) ? `"${String(v).replaceAll('"', '""')}"` : v;
  $("export").onclick = () => {
    const text = [cols.map(([k]) => k), ...items.map((it) => cols.map(([k]) => csvCell(String(it[k]))))].map((r) => r.join(",")).join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["﻿" + text], { type: "text/csv" }));
    a.download = `${store.slug}-stock.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  const readCsv = (text) => {
    const rows = [[]];
    let cell = "", quoted = false;
    text = text.replace(/^﻿/, "");
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (quoted) {
        if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
        else if (ch === '"') quoted = false;
        else cell += ch;
      } else if (ch === '"') quoted = true;
      else if (ch === ",") { rows.at(-1).push(cell); cell = ""; }
      else if (ch === "\n") { rows.at(-1).push(cell); cell = ""; rows.push([]); }
      else if (ch !== "\r") cell += ch;
    }
    rows.at(-1).push(cell);
    return rows.filter((r) => r.some((c) => c.trim()));
  };

  $("file").onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const [head = [], ...rows] = readCsv(await file.text());
    e.target.value = "";
    const names = head.map((h) => h.trim().toLowerCase());
    const missing = cols.filter(([k]) => !names.includes(k)).map(([k]) => k);
    if (missing.length) { $("error").textContent = `The CSV needs these columns in its first row: ${missing.join(", ")}.`; return; }
    const next = [];
    for (const [n, r] of rows.entries()) {
      const it = {};
      for (const [k] of cols) {
        const raw = (r[names.indexOf(k)] ?? "").trim();
        it[k] = isNum(k) ? parse(k, raw) : raw;
        if (it[k] === null || it[k] === "") { $("error").textContent = `CSV row ${n + 2}: check the "${k}" column. Nothing was imported.`; return; }
      }
      next.push(it);
    }
    if (!next.length) { $("error").textContent = "The CSV has no items. Nothing was imported."; return; }
    const before = items;
    $("error").textContent = "";
    items = next;
    change();
    draw();
    toast(`Imported ${next.length} items`, () => { items = before; change(); draw(); });
  };

  addEventListener("beforeunload", (e) => { if (dirty) e.preventDefault(); });
  showState();
  draw();
})();
