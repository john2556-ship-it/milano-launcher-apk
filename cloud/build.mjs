// Tạo thư mục public/ cho Cloudflare Pages từ trang karaoke của app Android,
// và dịch JS/CSS về dạng cũ để chạy được trên trình duyệt của TV Samsung đời cũ.
import fs from "node:fs";
import path from "node:path";
import { transformSync } from "esbuild";
import { transform as cssTransform } from "lightningcss";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.join(HERE, "../app/src/main/assets/karaoke");
const OUT = path.join(HERE, "public");
export const TARGET_JS = "chrome56";                 // TV Samsung 2018+ (Tizen 4)
const TARGET_CSS = { chrome: 56 << 16 };

export function legacy(html) {
  html = html.replace(/<script>([\s\S]*?)<\/script>/g, (_, code) =>
    "<script>" + transformSync(code, { loader: "js", target: TARGET_JS }).code + "</script>");
  html = html.replace(/<style>([\s\S]*?)<\/style>/g, (_, css) => {
    try {
      const r = cssTransform({ filename: "x.css", code: Buffer.from(css), targets: TARGET_CSS, minify: false });
      return "<style>" + r.code.toString() + "</style>";
    } catch (e) { console.warn("CSS giữ nguyên:", e.message); return "<style>" + css + "</style>"; }
  });
  return html;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });
  for (const f of fs.readdirSync(SRC)) {
    if (f === "remote.html" || f === "tv.html") continue;
    fs.copyFileSync(path.join(SRC, f), path.join(OUT, f));
  }
  fs.copyFileSync(path.join(SRC, "remote.html"), path.join(OUT, "index.html"));   // điện thoại mở trang gốc
  fs.writeFileSync(path.join(OUT, "tv.html"), legacy(fs.readFileSync(path.join(SRC, "tv.html"), "utf8")));
  fs.writeFileSync(path.join(OUT, "_headers"), "/*\n  Cache-Control: no-cache\n/intro.mp4\n  Cache-Control: public, max-age=86400\n/*.woff2\n  Cache-Control: public, max-age=604800\n");
  console.log("public/:", fs.readdirSync(OUT).join(", "));
}
