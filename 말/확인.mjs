/**
 * 🌐 말 사전 확인 — `node 말/확인.mjs`
 *  · 코드가 쓰는 열쇠가 ko.json 에 다 있나
 *  · 9개 말 사전이 ko.json 과 같은 열쇠를 갖고, {자리} · <strong> 이 똑같이 들어 있나
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { 말들, 사전읽기 } from "./말.mjs";

const 여기 = path.dirname(fileURLToPath(import.meta.url));
const 뿌리 = path.resolve(여기, "..");
const ko = 사전읽기("ko");
const 탈 = [];

// 1) 코드가 쓰는 열쇠
const 읽기 = (p) => fs.readFileSync(path.join(뿌리, p), "utf8");
const scan = 읽기("검사기/scan.mjs");
const pc = 읽기("컴퓨터/훑기.mjs");
const 틀 = 읽기("아티팩트/틀.html");
const 쓰는 = new Set();
for (const m of scan.matchAll(/적기\(\s*[^,]+,\s*"(\w+)"/g)) ["title", "why", "fix"].forEach((k) => 쓰는.add(`scan.${m[1]}.${k}`));
for (const m of pc.matchAll(/적기\(\s*[^,]+,\s*[^,]+,\s*"(\w+)"/g)) 쓰는.add(`pc.${m[1]}.title`);
for (const m of (scan + pc + 틀).matchAll(/\bt\(\s*"([\w.]+)"/g)) 쓰는.add(m[1]);
for (const m of (scan + pc).matchAll(/"@([\w.]+)"/g)) 쓰는.add(m[1]);
for (const m of 틀.matchAll(/data-t(?:-html)?="([\w.]+)"/g)) 쓰는.add(m[1]);
for (const k of 쓰는) if (!k.endsWith(".") && !(k in ko)) 탈.push(`ko.json 에 없음: ${k}`);

// 2) 9개 말
const 자리 = (s) => [...String(s).matchAll(/\{(\w+)\}|<\/?strong>/g)].map((m) => m[0]).sort().join(" ");
for (const 말 of 말들) {
  if (말 === "ko") continue;
  const 사전 = 사전읽기(말);
  if (!Object.keys(사전).length) {
    탈.push(`${말}.json 이 없거나 비었어요`);
    continue;
  }
  for (const k of Object.keys(ko)) {
    if (!(k in 사전)) 탈.push(`${말}: 빠짐 ${k}`);
    else if (자리(사전[k]) !== 자리(ko[k])) 탈.push(`${말}: 자리가 다름 ${k}  (${자리(ko[k])} ↔ ${자리(사전[k])})`);
  }
  for (const k of Object.keys(사전)) if (!(k in ko)) 탈.push(`${말}: 남는 열쇠 ${k}`);
}

if (탈.length) {
  console.log(탈.slice(0, 80).join("\n"));
  console.log(`\n❌ ${탈.length}가지`);
  process.exitCode = 1;
} else console.log(`✅ 말 사전 ${말들.length}개 · 열쇠 ${Object.keys(ko).length}개 · 코드가 쓰는 열쇠 ${쓰는.size}개 — 모두 맞아요`);
