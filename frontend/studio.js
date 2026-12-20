"use strict";
const $ = (id) => document.getElementById(id);
const detail = [
  "PromptTrace Evaluator",
  "Evaluation",
  "Evaluate replayed or locally extracted answers against the supplied evidence. Inspect prompt versions and failed checks.",
];
const esc = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const pct = (n) => (n == null ? "—" : (n * 100).toFixed(1) + "%");
const fmt = (n) => (n == null ? "—" : Number(n).toFixed(4));
const num = (n) => String(n).padStart(2, "0");
const note = (s) => '<p class="note">' + esc(s) + "</p>";
const group = (name, html) =>
  "<details><summary>" + esc(name) + "</summary>" + html + "</details>";
const table = (heads, rows) =>
  '<div class="scroll"><table><thead><tr>' +
  heads.map((v) => "<th>" + esc(v) + "</th>").join("") +
  "</tr></thead><tbody>" +
  rows
    .map(
      (row) =>
        "<tr>" + row.map((v) => "<td>" + esc(v) + "</td>").join("") + "</tr>",
    )
    .join("") +
  "</tbody></table></div>";
const kpis = (o) =>
  '<div class="kpis">' +
  Object.entries(o)
    .map(
      ([key, value]) =>
        '<div class="kpi"><b>' + esc(value) + "</b>" + esc(key) + "</div>",
    )
    .join("") +
  "</div>";
let cfg,
  project = 6,
  busy = false,
  serial = 0;
async function api(path, body) {
  const res = await fetch(
    path,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-Studio": "local" },
          body: JSON.stringify(body),
        }
      : {},
  );
  const result = await res.json();
  if (!res.ok) throw Error(result.error || "Request failed");
  return result;
}
function controls(n) {
  const d = cfg.defaults;
  const label = (k, v) => '<label for="' + k + '">' + esc(v) + "</label>";
  const field = (k, v, kind = "text") =>
    label(k, v) +
    '<input id="' +
    k +
    '" type="' +
    kind +
    '" value="' +
    esc(d[k]) +
    '" ' +
    (kind === "number" ? 'step="any" required' : "") +
    ">";
  const area = (k, v, r = 6, value = d[k]) =>
    label(k, v) +
    '<textarea spellcheck="false" id="' +
    k +
    '" rows="' +
    r +
    '">' +
    esc(value) +
    "</textarea>";
  const file = (k, v, accept = ".png,.jpg,.jpeg") =>
    label(k, v) +
    '<input type="file" multiple id="' +
    k +
    '" accept="' +
    accept +
    '">';
  const select = (k, v, items) =>
    label(k, v) +
    '<select id="' +
    k +
    '">' +
    items.map((i) => "<option>" + esc(i) + "</option>").join("") +
    "</select>";
  return (
    select("mode", "Evaluation mode", ["replay", "extractive"]) +
    field("repeat", "Repetitions", "number") +
    area("suite", "Prompts, cases and saved responses · JSON", 17) +
    note(
      "When editing templates, supply matching saved replies. Repetition replays the same data.",
    )
  );
}
function history() {
  $("history").innerHTML =
    '<option value="">Previous runs</option>' +
    cfg.history
      .filter((r) => r.project === project)
      .map(
        (r) =>
          '<option value="' +
          esc(r.id) +
          '">' +
          (r.kind === "study" ? "Study · " : "Custom · ") +
          esc(r.created) +
          " · " +
          esc(r.id.slice(-4)) +
          "</option>",
      )
      .join("");
}
function openProject(n) {
  if (busy) return;
  project = n;
  serial++;
  const desc = detail[2];
  $("subtitle").textContent = desc;

  $("fields").innerHTML = controls(n);
  history();
  $("tag").textContent = "Ready";
  $("res").innerHTML =
    "<h3>Example result</h3>" +
    note(
      "This saved example uses the default inputs. Run the experiment to generate a new result.",
    ) +
    view({ report: cfg.sample, project: n, files: [] }) +
    note("Use the run selector to reopen saved results.");
}
function view(rec) {
  const { project: n, report: r, id, files } = rec;
  const base = "/file/" + id + "/";
  return (
    table(
      ["Version", "Pass rate", "Failures"],
      Object.entries(r.versions).map(([k, v]) => [
        k,
        pct(v.pass_rate),
        Object.entries(v.failures)
          .map(([a, b]) => a + " × " + b)
          .join(", ") || "None",
      ]),
    ) +
    table(
      ["Case", "Version", "Reply", "Issue"],
      r.traces.map((t) => [
        t.case,
        t.version,
        t.answer,
        t.failures.join(", ") || "Pass",
      ]),
    )
  );
}
function display(rec) {
  $("tag").textContent = "Saved";
  $("res").innerHTML =
    note(rec.created) +
    view(rec) +
    '<h3>Download files</h3><div class="files">' +
    rec.files
      .map(
        (file) =>
          '<a download href="/file/' +
          rec.id +
          "/" +
          file +
          '">' +
          esc(file) +
          "</a>",
      )
      .join("") +
    "</div>" +
    group(
      "Inspect JSON",
      "<pre>" + esc(JSON.stringify(rec.report, null, 2)) + "</pre>",
    );
}
function fileData(f) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(Error("Could not read file"));
    reader.onload = () =>
      resolve({ name: f.name, data: String(reader.result).split(",")[1] });
    reader.readAsDataURL(f);
  });
}
async function inputs() {
  const d = structuredClone(cfg.defaults);
  for (const key of Object.keys(d)) {
    if (key === "docs") {
      Object.keys(d.docs).forEach(
        (name, i) => (d.docs[name] = $("doc" + i).value),
      );
    } else d[key] = $(key).value;
  }
  let total = 0;
  for (const input of document.querySelectorAll("input[type=file]")) {
    const files = Array.from(input.files);
    total += files.reduce((s, f) => s + f.size, 0);
    if (total > 10 * 1024 * 1024) throw Error("Limit all uploads to 10 MB.");
    d[input.id] = await Promise.all(files.map(fileData));
  }
  return d;
}

function workspace(r, rows, m, fail) {
  const misses = rows.filter((x) => x[1] !== x[2] || x[1] !== x[3]);
  if (fail) {
    const kind = state.kind || "Any miss";
    const list = misses.filter(
      (x) =>
        kind === "Any miss" ||
        (kind === "Regression"
          ? x[1] === x[2]
          : kind === "Recovery"
            ? x[1] === x[3]
            : x.slice(2, 4).includes("Abstain")),
    );
    return `<div class="stack"><h1>Failure explorer</h1><div class="tabs">${["Any miss", "Regression", "Recovery", "Abstention"].map((k) => action(k, "kind", k, k === kind ? "active" : "")).join("")}${chip(list.length + " cases")}</div>${list.map(([q, t, a, b, ra, rb]) => `<article class="panel"><h3>${esc(q)}</h3><p>Expected <strong>${esc(t)}</strong></p><div class="pair"><div class="a">A &nbsp; ${esc(a)} · rank ${ra}</div><div class="b">B &nbsp; ${esc(b)} · rank ${rb}</div></div></article>`).join("") || note("No matches for this filter.")}</div>`;
  }
  return `<div class="spread"><h1>Prompt split test</h1>${chip("SQuAD / 24 questions")}</div>
 <form id="study"><div class="pair"><article class="a"><div class="spread"><b>A &nbsp; Original</b><h2>${m.Original}</h2></div><p>Raw question</p><code>{question}</code>${meter(parseInt(m.Original) / rows.length)}</article>
 <article class="b"><div class="spread"><b>B &nbsp; Challenger</b><h2>${m.Variant}</h2></div>${query(2)}${meter(parseInt(m.Variant) / rows.length)}</article></div>
 <div class="spread">${range()}<b>${m["Score drops"]} similarity drops</b>${submit()}</div></form>
 <div class="panel"><div class="spread"><h2>Retrieval log</h2>${action("Explore " + misses.length + " misses →", "open")}</div><p>Last tested prefix &nbsp; <code>${esc(r.query)}</code></p>${table(r.columns, rows)}</div>`;
}
function interact(op, item) {
  if (op === "open") go(1);
  else {
    state.kind = item;
    render();
  }
}

const links = [...document.querySelectorAll("nav a")];
const meter = (x) =>
  `<span class="meter"><i style="width:${Math.min(100, Math.max(0, x * 100))}%"></i></span>`;
const chip = (x) => `<span class="chip">${esc(x)}</span>`;
let current,
  custom,
  page = 0,
  state = {},
  draft,
  setting;
function message(s) {
  clearTimeout(message.timer);
  $("status").textContent = s;
  if (!busy)
    message.timer = setTimeout(() => ($("status").textContent = ""), 6500);
}
function go(index) {
  location.hash = links[index].hash;
  render();
}
function render() {
  if (!cfg) return;
  const match = links.findIndex((a) => a.hash === location.hash && !a.hidden);
  page = match < 0 ? (cfg.study ? 0 : 2) : match;
  links.forEach((a, i) =>
    i === page
      ? a.setAttribute("aria-current", "page")
      : a.removeAttribute("aria-current"),
  );
  document.title = links[page].textContent + " · " + $("brand").textContent;
  $("work").hidden = page === 2;
  $("custom").hidden = page !== 2;
  const record = page === 2 ? custom : current;
  $("history").value = record?.id || "";
  $("erase").hidden = !record?.id || !cfg.study;
  $("trace").innerHTML =
    page === 2
      ? ""
      : `<div class="spread"><b>${esc(record?.created || "Saved example")} · ${esc(current.report.model)} / ${esc(current.report.source)}</b>${record?.id ? files(record) : "Run with your settings to save a result."}</div>${note(current.report.note)}`;
  if (page === 2) return;
  const report = current.report;
  $("work").innerHTML = workspace(report, report.rows, report.metrics, page);
  if ($("dial"))
    $("dial").oninput = (e) => {
      setting = +e.target.value;
      $("val").textContent = setting;
    };
  if ($("prompt"))
    $("prompt").oninput = (e) => {
      draft = e.target.value;
    };
  if ($("study"))
    $("study").onsubmit = (e) => {
      e.preventDefault();
      perform(() => api("/study", { project, query: draft, value: setting }));
    };
  document
    .querySelectorAll("[data-do]")
    .forEach(
      (el) =>
        (el.onclick = () => interact(el.dataset.do, el.dataset.item, report)),
    );
}
function files(record) {
  return (
    '<div class="files">' +
    record.files
      .map(
        (f) =>
          `<a download href="/file/${record.id}/${encodeURIComponent(f)}">${esc(f)}</a>`,
      )
      .join("") +
    "</div>"
  );
}
function action(label, op, item = "", cls = "") {
  return `<button type="button" class="${cls}" data-do="${esc(op)}" data-item="${esc(item)}">${esc(label)}</button>`;
}
function query(lines = 3) {
  return `<label for="prompt">${esc(cfg.study.label)}</label><textarea id="prompt" rows="${lines}" maxlength="1200" required>${esc(draft)}</textarea>`;
}
function range() {
  const s = cfg.study;
  return `<div><label for="dial">${esc(s.parameter)} <output id="val">${setting}</output></label><input type="range" id="dial" min="${s.min}" max="${s.max}" step="${s.step}" value="${setting}"></div>`;
}
function submit() {
  return `<button class="primary" id="measure" type="submit">${esc(cfg.study.action)} &nbsp; →</button>`;
}
async function perform(actionFn, keep = false) {
  if (busy) return;
  busy = true;
  $("run").disabled = $("history").disabled = $("erase").disabled = true;
  if ($("measure")) $("measure").disabled = true;
  message("Working…");
  try {
    const result = await actionFn();
    cfg.history = [
      result,
      ...cfg.history.filter((x) => x.id !== result.id),
    ].slice(0, 80);
    history();
    if (result.kind === "study") {
      current = result;
      draft = result.report.query;
      setting = result.report.parameter;
      if (!keep) state = {};
      go(0);
    } else {
      custom = result;
      display(result);
      go(2);
    }
    message("");
  } catch (err) {
    busy = false;
    message(err.message);
    $("history").value = (page === 2 ? custom : current)?.id || "";
  } finally {
    busy = false;
    $("run").disabled = $("history").disabled = $("erase").disabled = false;
    if ($("measure")) $("measure").disabled = false;
  }
}
async function start() {
  try {
    cfg = await api("/config");
  } catch (err) {
    $("gate").hidden = false;
    $("issue").textContent = err.message;
    $("gate").onsubmit = async (e) => {
      e.preventDefault();
      try {
        await api("/auth", { key: $("secret").value });
        location.reload();
      } catch (error) {
        $("issue").textContent = error.message;
      }
    };
    return;
  }
  links[0].hidden = links[1].hidden = !cfg.study;
  links[2].hidden = !!cfg.demo;
  $("logout").hidden = !cfg.private;
  $("logout").onclick = async () => {
    await api("/logout", {});
    location.reload();
  };
  $("history").onchange = (e) => {
    const id = e.target.value;
    if (id) perform(() => api("/run/" + id));
  };
  $("erase").onclick = async () => {
    const rec = page === 2 ? custom : current;
    if (!rec?.id || !confirm("Delete this saved result and all its files?"))
      return;
    try {
      await api("/erase", { id: rec.id });
      cfg.history = cfg.history.filter((x) => x.id !== rec.id);
      if (rec === custom) {
        custom = null;
        openProject(project);
      } else {
        current = { report: cfg.preview };
        state = {};
        draft = cfg.study.query;
        setting = cfg.study.value;
      }
      history();
      render();
    } catch (err) {
      message(err.message);
    }
  };
  $("form").onsubmit = (e) => {
    e.preventDefault();
    perform(async () => api("/run", { project, inputs: await inputs() }));
  };
  $("reset").onclick = () => {
    $("fields").innerHTML = controls(project);
  };
  if (!cfg.demo) openProject(project);
  else history();
  if (cfg.study) {
    current = { report: cfg.preview };
    draft = cfg.study.query;
    setting = cfg.study.value;
  }
  $("shell").hidden = false;
  window.addEventListener("hashchange", render);
  render();
}
start().catch((err) => message(err.message));
