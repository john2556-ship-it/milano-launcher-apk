// Đóng gói Milano Launcher cho TV Samsung (Tizen) thành dist/MilanoLauncher.wgt
// Chạy: cd cloud && npm install ; cd ../tizen && node build.mjs
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { legacy } from "../cloud/build.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const STAGE = path.join(HERE, "dist", "stage");
const OUT = path.join(HERE, "dist", "MilanoLauncher.wgt");
fs.rmSync(path.join(HERE, "dist"), { recursive: true, force: true });
fs.mkdirSync(STAGE, { recursive: true });

let html = fs.readFileSync(path.join(HERE, "../app/src/main/assets/index.html"), "utf8");
html = html.replace(/<head>/i, '<head>\n<script src="bridge.js"></script>');   // cầu nối chạy trước launcher
fs.writeFileSync(path.join(STAGE, "index.html"), legacy(html));
for (const f of ["config.xml", "icon.png"]) fs.copyFileSync(path.join(HERE, f), path.join(STAGE, f));
fs.writeFileSync(path.join(STAGE, "bridge.js"), fs.readFileSync(path.join(HERE, "bridge.js"), "utf8"));
execFileSync("zip", ["-q", "-r", "-X", OUT, "."], { cwd: STAGE });
console.log("Đã tạo", OUT, (fs.statSync(OUT).size / 1024).toFixed(0) + " KB");
