/**
 * 🖼 아티팩트 화면 만들기 — `node 아티팩트/만들기.mjs`
 * 틀.html 에 진짜 방패 코드(방패/shield.js)와 검사 결과(보고서/보고서.json, 코드 조각은 빼고)를 넣어
 * 아티팩트/index.html 을 만든다. 먼저 `npm run scan` 을 돌려 두어야 한다.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { 말들, 사전읽기 } from "../말/말.mjs";

const 여기 = path.dirname(fileURLToPath(import.meta.url));
const 뿌리 = path.resolve(여기, "..");

// 방패: export 를 떼어 화면 스크립트 안에서 바로 쓰게 한다. </ 는 <\/ 로 (스크립트가 일찍 닫히지 않게)
const 방패 = fs
  .readFileSync(path.join(뿌리, "방패", "shield.js"), "utf8")
  .replace(/^export \{[^}]*\};?\s*$/gm, "")
  .replace(/^export default .*$/gm, "")
  .replace(/^export (const|function|async function|let) /gm, "$1 ")
  .replace(/<\//g, "<\\/");

const 보고서 = JSON.parse(fs.readFileSync(path.join(뿌리, "보고서", "보고서.json"), "utf8"));
const 묶음 = new Map();
for (const f of 보고서.찾은것) {
  if (f.확인) continue; // 사람이 확인한 것은 점수에서 뺐다 — 화면에는 몇 곳인지만
  const k = f.등급 + "|" + f.종류;
  if (!묶음.has(k)) 묶음.set(k, { 등급: f.등급, 종류: f.종류, 값: f.값 || {}, 고침: f.고침 || "fix", 수: 0, 위치: [] });
  const g = 묶음.get(k);
  g.수++;
  if (g.위치.length < 4) g.위치.push(f.위치.replace(/:\d+$/, ""));
}
for (const g of 묶음.values()) g.위치 = [...new Set(g.위치)];
const 찾은것 = [...묶음.values()];
const 파일수 = String(보고서.파일수 ?? "");
const 날 = new Date(보고서.때);
const 때 = `${날.getFullYear()}-${String(날.getMonth() + 1).padStart(2, "0")}-${String(날.getDate()).padStart(2, "0")}`;
const 제이슨 = (v) => JSON.stringify(v).replace(/</g, "\\u003c");

// 화면에 쓰는 말 사전만 (9개 말)
const 쓸것 = /^(page|kind|level|scan|key)./;
const 사전들 = Object.fromEntries(
  말들.map((l) => [l, Object.fromEntries(Object.entries(사전읽기(l)).filter(([k]) => 쓸것.test(k) && !k.startsWith("scan.ui.")))]).filter(([, d]) => Object.keys(d).length),
);

const 틀 = fs.readFileSync(path.join(여기, "틀.html"), "utf8");
const 쪽 = 틀
  .replace("/*__SHIELD__*/", () => 방패)
  .replace("__FIND__", () => 제이슨(찾은것))
  .replace("__COUNT__", () => 제이슨(보고서.셈))
  .replace("__LANGS__", () => 제이슨(사전들))
  .replaceAll("__SCORE__", String(보고서.점수))
  .replaceAll("__REVIEWED__", String(보고서.확인수 || 0))
  .replaceAll("__FILES__", 파일수)
  .replaceAll("__WHEN__", 때);
fs.writeFileSync(path.join(여기, "index.html"), 쪽);
console.log("🖼", path.join(여기, "index.html"), Math.round(쪽.length / 1024) + "KB", "· 말 " + Object.keys(사전들).join(" "));
