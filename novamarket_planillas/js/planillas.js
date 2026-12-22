(() => {
  const STORAGE_KEY = "novamarket_planillas_v1";
  const DEFAULT_COLS = 5, DEFAULT_ROWS = 12;
  const $ = (id) => document.getElementById(id);
  let state = loadState();
  let activeSheetId = state.sheets[0].id;

  function makeSheet(name = "Mi primera lista") {
    return { id: "s" + Date.now() + Math.random().toString(16).slice(2, 6), name,
      cols: DEFAULT_COLS, rows: Array.from({length: DEFAULT_ROWS}, () => Array(DEFAULT_COLS).fill("")) };
  }
  function loadState() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (saved && Array.isArray(saved.sheets) && saved.sheets.length) return saved;
    } catch (_) {}
    return { sheets: [makeSheet()] };
  }
  function save() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    $("saveStatus").textContent = "Guardado en este dispositivo";
  }
  function currentSheet() { return state.sheets.find(s => s.id === activeSheetId) || state.sheets[0]; }
  function columnName(n) {
    let name = "";
    while (n >= 0) { name = String.fromCharCode(n % 26 + 65) + name; n = Math.floor(n / 26) - 1; }
    return name;
  }
  function renderTabs() {
    const tabs = $("sheetTabs"); tabs.innerHTML = "";
    state.sheets.forEach(sheet => {
      const button = document.createElement("button");
      button.className = "sheet-tab" + (sheet.id === activeSheetId ? " active" : "");
      button.type = "button"; button.role = "tab"; button.textContent = sheet.name;
      button.setAttribute("aria-selected", sheet.id === activeSheetId ? "true" : "false");
      button.addEventListener("click", () => { activeSheetId = sheet.id; render(); });
      tabs.appendChild(button);
    });
  }
  function renderGrid() {
    const sheet = currentSheet(), table = $("spreadsheet");
    table.innerHTML = "";
    const thead = document.createElement("thead"), headRow = document.createElement("tr");
    const corner = document.createElement("th"); corner.textContent = "#"; headRow.appendChild(corner);
    for (let c = 0; c < sheet.cols; c++) {
      const th = document.createElement("th");
      const label = document.createElement("div"); label.className = "column-head"; label.textContent = columnName(c);
      th.appendChild(label); headRow.appendChild(th);
    }
    thead.appendChild(headRow); table.appendChild(thead);
    const tbody = document.createElement("tbody");
    sheet.rows.forEach((row, r) => {
      const tr = document.createElement("tr");
      const rowHead = document.createElement("th"); rowHead.scope = "row"; rowHead.textContent = r + 1; tr.appendChild(rowHead);
      for (let c = 0; c < sheet.cols; c++) {
        const td = document.createElement("td"), input = document.createElement("input");
        input.className = "cell-input"; input.type = "text"; input.value = row[c] ?? "";
        input.setAttribute("aria-label", `Fila ${r + 1}, columna ${columnName(c)}`);
        input.addEventListener("input", () => { sheet.rows[r][c] = input.value; save(); });
        td.appendChild(input); tr.appendChild(td);
      }
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    $("sheetInfo").textContent = `${sheet.name} · ${sheet.rows.length} filas · ${sheet.cols} columnas`;
  }
  function render() { renderTabs(); renderGrid(); save(); }

  $("newSheetBtn").addEventListener("click", () => {
    const name = prompt("Nombre de la nueva lista:", `Lista ${state.sheets.length + 1}`);
    if (name === null) return;
    const sheet = makeSheet(name.trim() || `Lista ${state.sheets.length + 1}`);
    state.sheets.push(sheet); activeSheetId = sheet.id; render();
  });
  $("addRowBtn").addEventListener("click", () => {
    const sheet = currentSheet(); sheet.rows.push(Array(sheet.cols).fill("")); renderGrid(); save();
  });
  $("addColBtn").addEventListener("click", () => {
    const sheet = currentSheet();
    if (sheet.cols >= 26) { alert("Por ahora, cada lista admite hasta 26 columnas."); return; }
    sheet.cols++; sheet.rows.forEach(row => row.push("")); renderGrid(); save();
  });
  $("renameSheetBtn").addEventListener("click", () => {
    const sheet = currentSheet(), name = prompt("Nuevo nombre para esta lista:", sheet.name);
    if (name === null) return; sheet.name = name.trim() || sheet.name; render();
  });
  $("clearBtn").addEventListener("click", () => {
    if (!confirm("¿Querés borrar todos los datos de esta lista? Esta acción no se puede deshacer.")) return;
    const sheet = currentSheet(); sheet.rows = Array.from({length: DEFAULT_ROWS}, () => Array(sheet.cols).fill("")); renderGrid(); save();
  });
  $("exportBtn").addEventListener("click", () => {
    const sheet = currentSheet();
    const csv = sheet.rows.map(row => row.map(value => `"${String(value ?? "").replace(/"/g, '""')}"`).join(";")).join("\r\n");
    const blob = new Blob(["\ufeff" + csv], {type: "text/csv;charset=utf-8;"});
    const url = URL.createObjectURL(blob), link = document.createElement("a");
    link.href = url; link.download = (sheet.name || "planilla").replace(/[\\/:*?"<>|]/g, "_") + ".csv";
    document.body.appendChild(link); link.click(); link.remove(); URL.revokeObjectURL(url);
  });
  render();
})();