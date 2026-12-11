/** 🛡 방패/gate.src.js + 말/*.json 의 gate.* → 방패/gate.js (페이지에 그대로 올리는 파일) */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { 말들, 사전읽기 } from "../말/말.mjs";

const 여기 = path.dirname(fileURLToPath(import.meta.url));
const 모음 = {};
for (const l of 말들) {
  const 사전 = 사전읽기(l);
  모음[l] = Object.fromEntries(Object.entries(사전).filter(([k]) => k.startsWith("gate.")).map(([k, v]) => [k.slice(5), v]));
}
const 원본 = fs.readFileSync(path.join(여기, "gate.src.js"), "utf8");
if (!원본.includes("/*__TEXT__*/ {}")) throw new Error("gate.src.js 에 /*__TEXT__*/ {} 자리가 없어요");
const 결과 = 원본.replace("/*__TEXT__*/ {}", JSON.stringify(모음));
fs.writeFileSync(path.join(여기, "gate.js"), 결과);
console.log(`✅ 방패/gate.js — ${말들.length}개 말 · ${Object.keys(모음.ko).length}개 글 · ${(결과.length / 1024).toFixed(1)}KB`);
