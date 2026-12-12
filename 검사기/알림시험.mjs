/** 🧪 알림 시험 — 가짜 GitHub 를 띄우고 알림.mjs 를 차례로 돌려 이슈가 언제 열리고 닫히는지 본다 */
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFile } from "node:child_process";
import { fileURLToPath } from "node:url";

const 여기 = path.dirname(fileURLToPath(import.meta.url));
const 자리 = fs.mkdtempSync(path.join(os.tmpdir(), "tribe-alert-"));
const 이슈들 = [];
let 소식 = [];
const 서버 = http.createServer(async (q, a) => {
  let b = "";
  for await (const c of q) b += c;
  const j = b ? JSON.parse(b) : null;
  const 답 = (st, o) => { a.writeHead(st, { "content-type": "application/json" }); a.end(JSON.stringify(o)); };
  if (q.method === "GET") return 답(200, 이슈들.filter((i) => i.state === "open"));
  if (q.url.endsWith("/labels")) return 답(201, {});
  const m = /\/issues\/(\d+)(\/comments)?$/.exec(q.url);
  if (!m) { const i = { number: 이슈들.length + 1, state: "open", html_url: "http://x", ...j }; 이슈들.push(i); 소식.push("열기"); return 답(201, i); }
  if (m[2]) { 소식.push("댓글"); return 답(201, {}); }
  Object.assign(이슈들[m[1] - 1], j);
  소식.push(j.state === "closed" ? "닫기" : "고치기");
  답(200, 이슈들[m[1] - 1]);
});
await new Promise((ok) => 서버.listen(0, "127.0.0.1", ok));
const env = { ...process.env, GITHUB_API_URL: `http://127.0.0.1:${서버.address().port}`, GITHUB_REPOSITORY: "a/b", GITHUB_TOKEN: "t" };
const ENV구멍 = { 등급: "위험", 제목: "env", 위치: "a.dev" }, API구멍 = { 등급: "높음", 제목: "cors", 위치: "b.dev" };
const 돌리기 = async (찾은것) => {
  소식 = [];
  const f = path.join(자리, "r.json");
  fs.writeFileSync(f, JSON.stringify({ 찾은것 }));
  await new Promise((ok, no) => execFile(process.execPath, [path.join(여기, "알림.mjs"), f, "--lang", "ko"], { env }, (e, o) => (e ? no(new Error(o + e.message)) : ok())));
  return 소식.join();
};

let 통과 = 0, 실패 = 0;
const 맞나 = (나온, 바란, 이름) => { if (나온 === 바란) 통과++; else { 실패++; console.log(`  ❌ ${이름} — 바란 것 [${바란}] 나온 것 [${나온}]`); } };
맞나(await 돌리기([]), "", "깨끗하면 조용히");
맞나(await 돌리기([API구멍]), "열기", "찾으면 이슈를 연다");
맞나(await 돌리기([API구멍]), "", "그대로면 조용히");
맞나(await 돌리기([ENV구멍, API구멍]), "고치기,댓글", "바뀌면 고치고 댓글");
맞나(await 돌리기([]), "댓글,닫기", "다 없어지면 닫는다");
맞나(await 돌리기([]), "", "닫힌 뒤에는 조용히");
서버.close();
fs.rmSync(자리, { recursive: true, force: true });
console.log(`${실패 ? "❌" : "✅"} 알림 ${통과}개 통과 · ${실패}개 실패`);
process.exitCode = 실패 ? 1 : 0;
