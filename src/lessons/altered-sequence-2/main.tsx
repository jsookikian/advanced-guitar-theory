import { createRoot } from "react-dom/client";
import App from "./lesson";
import { RHYTHM, RHYTHMS } from "./lick";
document.body.style.margin = "0";
createRoot(document.getElementById("root")!).render(<App />);

// TEMPORARY, while the rhythm is chosen: a switch between the three ways to play the cell. Each reloads the page with ?rhythm=, keeping the
// step. Take this out (and the ?rhythm= reading in lick.ts) once one is picked.
const bar = document.createElement("div");
bar.setAttribute("style", "position:fixed;left:8px;bottom:76px;z-index:50;display:flex;gap:4px;align-items:center;padding:4px 6px;border:1px solid #4d3533;border-radius:8px;background:#fdfcfb;font:600 11px system-ui,sans-serif;color:#4d3533");
bar.append("Rhythm:");
for (const r of RHYTHMS) {
  const b = document.createElement("button");
  b.textContent = r.name;
  b.setAttribute("aria-pressed", String(r.id === RHYTHM));
  b.setAttribute("style", `font:inherit;padding:3px 6px;border:1px solid #4d3533;border-radius:5px;cursor:pointer;${r.id === RHYTHM ? "background:#4d3533;color:#fdfcfb" : "background:#fdfcfb;color:#4d3533"}`);
  b.onclick = () => { location.search = `?rhythm=${r.id}`; };
  bar.append(b);
}
document.body.append(bar);
