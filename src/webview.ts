import * as vscode from 'vscode'

/**
 * Black & white control panel.
 * Typing runs in the real editor — this UI closes when typing starts.
 * Runtime control is keyboard-only (see package.json keybindings).
 */
export function getWebviewHtml(webview: vscode.Webview): string {
  const csp = webview.cspSource
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${csp} 'unsafe-inline'; script-src ${csp} 'unsafe-inline';" />
<style>
:root {
  --bg: #000000;
  --panel: #0a0a0a;
  --elevated: #111111;
  --stroke: #222222;
  --stroke-strong: #3a3a3a;
  --text: #f5f5f5;
  --muted: #888888;
  --dim: #555555;
  --invert: #ffffff;
  --invert-text: #000000;
  --radius: 10px;
  --radius-sm: 7px;
  --font-ui: "SF Pro Text", -apple-system, BlinkMacSystemFont, "Helvetica Neue", system-ui, sans-serif;
  --font-mono: "SF Mono", "JetBrains Mono", ui-monospace, monospace;
  color-scheme: dark;
}

* { box-sizing: border-box; margin: 0; padding: 0; }

html, body {
  height: 100%;
  font-family: var(--font-ui);
  background: var(--bg);
  color: var(--text);
  -webkit-font-smoothing: antialiased;
  overflow: hidden;
  user-select: none;
  font-size: 13px;
  line-height: 1.45;
}

.app {
  height: 100%;
  display: flex;
  flex-direction: column;
  background: var(--panel);
  border-left: 1px solid var(--stroke);
}

.titlebar {
  height: 38px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  border-bottom: 1px solid var(--stroke);
  background: #050505;
}

.brand {
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: var(--text);
}
.brand span { color: var(--dim); font-weight: 500; letter-spacing: 0.12em; }

.kbd-hint {
  position: absolute;
  right: 12px;
  font-size: 9.5px;
  font-family: var(--font-mono);
  color: var(--dim);
  letter-spacing: 0.02em;
}

.body {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  padding: 12px;
  gap: 10px;
  overflow: hidden;
}

.view { display: none; flex: 1; min-height: 0; flex-direction: column; gap: 10px; }
.view.active { display: flex; }

.section-label {
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: var(--dim);
  padding: 0 2px;
}

.crumb {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 7px 10px;
  border-radius: var(--radius-sm);
  background: var(--elevated);
  border: 1px solid var(--stroke);
  font-size: 11px;
  color: var(--muted);
  min-height: 34px;
}
.crumb code {
  font-family: var(--font-mono);
  font-size: 10.5px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  flex: 1;
  color: var(--text);
}
.crumb .back {
  flex-shrink: 0;
  width: 24px;
  height: 24px;
  border-radius: 6px;
  border: 1px solid var(--stroke);
  background: transparent;
  color: var(--muted);
  cursor: pointer;
  display: grid;
  place-items: center;
  font-size: 12px;
  font-family: inherit;
}
.crumb .back:hover { border-color: var(--stroke-strong); color: var(--text); background: #161616; }
.crumb .back:disabled { opacity: 0.25; cursor: default; }

.file-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  border-radius: var(--radius);
  border: 1px solid var(--stroke);
  background: #000;
  padding: 3px;
}

.file-row {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px;
  border: none;
  border-radius: 7px;
  background: transparent;
  color: var(--text);
  cursor: pointer;
  text-align: left;
  font-family: inherit;
  font-size: 12.5px;
  transition: background 0.1s;
}
.file-row:hover { background: #161616; }
.file-row.selected { background: #1a1a1a; outline: 1px solid var(--stroke-strong); }

.file-ico {
  width: 20px;
  height: 20px;
  border-radius: 4px;
  display: grid;
  place-items: center;
  font-size: 10px;
  font-family: var(--font-mono);
  font-weight: 600;
  flex-shrink: 0;
  background: #161616;
  color: var(--muted);
  border: 1px solid var(--stroke);
}
.file-row.dir .file-ico { color: var(--text); border-color: #333; }

.file-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: 500;
}
.file-meta {
  font-size: 10px;
  color: var(--dim);
  font-family: var(--font-mono);
  text-transform: uppercase;
}
.chev { color: var(--dim); flex-shrink: 0; font-size: 11px; }

.empty {
  padding: 36px 16px;
  text-align: center;
  color: var(--muted);
  font-size: 12px;
}
.empty small {
  display: block;
  margin-top: 6px;
  color: var(--dim);
  font-size: 11px;
}

.target {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border-radius: var(--radius-sm);
  border: 1px solid var(--stroke);
  background: var(--elevated);
}
.target-info { flex: 1; min-width: 0; }
.target-info strong {
  display: block;
  font-size: 12.5px;
  font-weight: 600;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.target-info span {
  font-size: 10px;
  color: var(--muted);
  font-family: var(--font-mono);
}

.field-label {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: var(--dim);
  padding: 0 2px;
}
.field-label span { font-weight: 500; letter-spacing: 0; text-transform: none; color: var(--muted); font-family: var(--font-mono); font-size: 10px; }

textarea#code {
  width: 100%;
  flex: 1;
  min-height: 120px;
  resize: none;
  border-radius: var(--radius);
  border: 1px solid var(--stroke);
  background: #000;
  color: var(--text);
  font-family: var(--font-mono);
  font-size: 11.5px;
  line-height: 1.55;
  padding: 12px;
  outline: none;
  user-select: text;
  tab-size: 2;
}
textarea#code:focus { border-color: #555; }
textarea#code::placeholder { color: var(--dim); }

.control-card {
  border-radius: var(--radius);
  border: 1px solid var(--stroke);
  background: var(--elevated);
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.speed-row {
  display: grid;
  grid-template-columns: 42px 1fr 48px;
  align-items: center;
  gap: 10px;
}
.speed-row label {
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--dim);
}
.speed-row .val {
  font-size: 11px;
  font-weight: 600;
  text-align: right;
  color: var(--text);
  font-variant-numeric: tabular-nums;
  font-family: var(--font-mono);
}

input[type="range"] {
  -webkit-appearance: none;
  appearance: none;
  width: 100%;
  height: 2px;
  border-radius: 99px;
  background: #333;
  outline: none;
}
input[type="range"]::-webkit-slider-thumb {
  -webkit-appearance: none;
  width: 14px;
  height: 14px;
  border-radius: 50%;
  background: #fff;
  border: none;
  cursor: pointer;
}

.human-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
.toggle {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 10px;
  border-radius: 8px;
  border: 1px solid var(--stroke);
  background: #000;
  cursor: pointer;
  font-size: 11px;
  color: var(--muted);
  user-select: none;
}
.toggle input { accent-color: #fff; width: 12px; height: 12px; }
.toggle.on { color: var(--text); border-color: #444; }

.btn-row { display: flex; gap: 8px; }

.btn {
  flex: 1;
  height: 36px;
  border: none;
  border-radius: 8px;
  font-family: inherit;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.02em;
  cursor: pointer;
  transition: opacity 0.12s, background 0.12s;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
}
.btn:disabled { opacity: 0.3; cursor: default; }

.btn-primary {
  color: var(--invert-text);
  background: var(--invert);
}
.btn-primary:hover:not(:disabled) { opacity: 0.9; }

.btn-ghost {
  color: var(--text);
  background: transparent;
  border: 1px solid var(--stroke-strong);
}
.btn-ghost:hover:not(:disabled) { background: #161616; }

.hint {
  font-size: 10px;
  color: var(--dim);
  text-align: center;
  line-height: 1.5;
  font-family: var(--font-mono);
}
.hint b { color: var(--muted); font-weight: 600; }

.shortcuts {
  border-top: 1px solid var(--stroke);
  padding-top: 10px;
  display: grid;
  gap: 4px;
  font-family: var(--font-mono);
  font-size: 9.5px;
  color: var(--dim);
}
.shortcuts div { display: flex; justify-content: space-between; gap: 8px; }
.shortcuts kbd {
  color: var(--muted);
  font-family: inherit;
}

::-webkit-scrollbar { width: 4px; }
::-webkit-scrollbar-track { background: transparent; }
::-webkit-scrollbar-thumb { background: #333; border-radius: 99px; }

#toast {
  position: fixed;
  bottom: 14px;
  left: 14px;
  right: 14px;
  padding: 10px 12px;
  border-radius: 8px;
  background: #fff;
  color: #000;
  font-size: 11.5px;
  font-weight: 500;
  display: none;
  z-index: 50;
}
</style>
</head>
<body>
<div class="app">
  <header class="titlebar">
    <div class="brand">Cods <span>/ mono</span></div>
    <div class="kbd-hint">⌘⇧C</div>
  </header>

  <main class="body">
    <section id="view-files" class="view active">
      <div class="section-label">Workspace</div>
      <div class="crumb">
        <button class="back" id="navBack" disabled title="Up">←</button>
        <code id="pathLabel">…</code>
      </div>
      <div class="file-scroll" id="fileList">
        <div class="empty">Loading workspace…</div>
      </div>
      <p class="hint">select file · paste code · start · <b>panel closes</b></p>
    </section>

    <section id="view-type" class="view">
      <div class="target">
        <div class="target-info">
          <strong id="fileName">—</strong>
          <span id="statusText">paste code · start hides this panel</span>
        </div>
      </div>

      <div class="field-label">
        <div>Source</div>
        <span id="charCount">0 chars</span>
      </div>
      <textarea id="code" spellcheck="false" placeholder="// paste code to type into the open file…"></textarea>

      <div class="control-card">
        <div class="speed-row">
          <label>Speed</label>
          <input type="range" id="speed" min="1" max="10" value="5" />
          <div class="val" id="speedLabel">normal</div>
        </div>

        <div class="human-row">
          <label class="toggle on" id="togMistakes">
            <input type="checkbox" id="mistakes" checked />
            typos
          </label>
          <label class="toggle on" id="togPauses">
            <input type="checkbox" id="pauses" checked />
            pauses
          </label>
        </div>

        <div class="btn-row">
          <button class="btn btn-ghost" id="backBtn">back</button>
          <button class="btn btn-primary" id="startBtn">start typing</button>
        </div>

        <div class="shortcuts">
          <div><span>reopen panel</span><kbd>Ctrl+Shift+C</kbd></div>
          <div><span>pause / resume</span><kbd>Ctrl+Shift+Alt+P</kbd></div>
          <div><span>stop typing</span><kbd>Ctrl+Shift+Alt+X</kbd></div>
          <div><span>clipboard → file</span><kbd>Ctrl+Shift+Alt+C</kbd></div>
        </div>
      </div>
    </section>
  </main>
</div>
<div id="toast"></div>

<script>
(function () {
  "use strict";
  var vscode = acquireVsCodeApi();
  var state = {
    pathStack: [],
    currentPath: "",
    files: [],
    selected: null,
    speed: 5,
  };

  var SPEED_LABELS = ["turtle", "slow", "leisure", "casual", "normal", "brisk", "fast", "rapid", "turbo", "warp"];

  function $(id) { return document.getElementById(id); }

  function toast(msg) {
    var el = $("toast");
    el.textContent = msg;
    el.style.display = "block";
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { el.style.display = "none"; }, 2800);
  }

  function showView(name) {
    $("view-files").classList.toggle("active", name === "files");
    $("view-type").classList.toggle("active", name === "type");
  }

  function renderFiles() {
    var list = $("fileList");
    $("pathLabel").textContent = shortPath(state.currentPath || "No workspace");
    $("navBack").disabled = state.pathStack.length === 0;

    if (!state.files || !state.files.length) {
      list.innerHTML = '<div class="empty">No files here<small>Open a folder, or go up</small></div>';
      return;
    }

    var html = "";
    for (var i = 0; i < state.files.length; i++) {
      var f = state.files[i];
      var sel = state.selected && state.selected.path === f.path ? " selected" : "";
      var dir = f.isDirectory ? " dir" : "";
      var ico = f.isDirectory ? "/" : extGlyph(f.ext || f.name);
      var meta = f.isDirectory ? "" : '<span class="file-meta">' + esc((f.ext || "").slice(0, 5)) + "</span>";
      var chev = f.isDirectory ? '<span class="chev">›</span>' : "";
      html +=
        '<button type="button" class="file-row' + dir + sel + '" data-i="' + i + '">' +
        '<span class="file-ico">' + ico + "</span>" +
        '<span class="file-name">' + esc(f.name) + "</span>" +
        meta + chev +
        "</button>";
    }
    list.innerHTML = html;
    list.querySelectorAll(".file-row").forEach(function (el) {
      el.addEventListener("click", function () {
        var f = state.files[parseInt(el.getAttribute("data-i"), 10)];
        if (!f) return;
        if (f.isDirectory) {
          state.pathStack.push(state.currentPath);
          vscode.postMessage({ type: "list-dir", path: f.path });
        } else {
          state.selected = f;
          vscode.postMessage({ type: "open-file", path: f.path });
        }
      });
    });
  }

  function shortPath(p) {
    if (!p) return "…";
    var parts = p.replace(/\\\\/g, "/").split("/").filter(Boolean);
    if (parts.length <= 3) return (p.startsWith("/") ? "/" : "") + parts.join("/");
    return "…/" + parts.slice(-3).join("/");
  }

  function esc(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function extGlyph(name) {
    var e = (name.split(".").pop() || "").toLowerCase();
    var m = {
      ts: "TS", tsx: "TX", js: "JS", jsx: "JX", py: "PY", go: "GO", rs: "RS",
      rb: "RB", java: "JV", cs: "C#", cpp: "C+", c: "C", html: "<>", css: "#",
      json: "{}", md: "M", sql: "Q", vue: "V", php: "P", kt: "KT",
    };
    return m[e] || "·";
  }

  function updateCharCount() {
    var n = ($("code").value || "").length;
    $("charCount").textContent = n.toLocaleString() + " chars";
  }

  window.addEventListener("message", function (ev) {
    var msg = ev.data || {};
    switch (msg.type) {
      case "workspace":
        if (msg.roots && msg.roots.length) {
          state.currentPath = msg.roots[0].path;
          state.pathStack = [];
          vscode.postMessage({ type: "list-dir", path: state.currentPath });
        } else {
          state.files = [];
          state.currentPath = "";
          renderFiles();
          $("fileList").innerHTML =
            '<div class="empty">No workspace open<small>File → Open Folder…</small></div>';
        }
        break;
      case "dir":
        state.currentPath = msg.path;
        state.files = msg.files || [];
        renderFiles();
        break;
      case "file-opened":
        state.selected = { name: msg.name, path: msg.path, isDirectory: false };
        $("fileName").textContent = msg.name;
        $("statusText").textContent = "paste · start · panel closes";
        showView("type");
        $("code").focus();
        break;
      case "error":
        toast(msg.message || "Error");
        break;
    }
  });

  $("navBack").onclick = function () {
    if (!state.pathStack.length) return;
    var prev = state.pathStack.pop();
    vscode.postMessage({ type: "list-dir", path: prev });
  };

  $("backBtn").onclick = function () { showView("files"); };

  $("code").addEventListener("input", updateCharCount);

  $("speed").oninput = function () {
    var v = parseInt($("speed").value, 10);
    state.speed = v;
    $("speedLabel").textContent = SPEED_LABELS[Math.max(0, Math.min(9, v - 1))];
  };

  function syncToggles() {
    $("togMistakes").classList.toggle("on", $("mistakes").checked);
    $("togPauses").classList.toggle("on", $("pauses").checked);
  }
  $("mistakes").onchange = syncToggles;
  $("pauses").onchange = syncToggles;

  $("startBtn").onclick = function () {
    var code = $("code").value;
    if (!code.trim()) {
      toast("Paste some code first");
      return;
    }
    if (!state.selected) {
      toast("Select a target file first");
      return;
    }
    // Host will hide/dispose this panel — no status UI while typing
    vscode.postMessage({
      type: "start",
      code: code,
      speed: state.speed,
      path: state.selected.path,
      mistakes: $("mistakes").checked,
      pauses: $("pauses").checked,
    });
  };

  // Keyboard: Enter in empty modifiers won't steal; Ctrl+Enter starts
  document.addEventListener("keydown", function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      e.preventDefault();
      $("startBtn").click();
    }
  });

  vscode.postMessage({ type: "get-workspace" });
})();
</script>
</body>
</html>`
}
