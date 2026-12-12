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
const 돌리기 = async (찾은것, 부분) => {
  소식 = [];
  const f = path.join(자리, "r.json");
  fs.writeFileSync(f, JSON.stringify({ 찾은것, 부분 }));
  await new Promise((ok, no) => execFile(process.execPath, [path.join(여기, "알림.mjs"), f, "--lang", "ko"], { env }, (e, o) => (e ? no(new Error(o + e.message)) : ok())));
  return 소식.join();
};

let 통과 = 0, 실패 = 0;
const 맞나 = (나온, 바란, 이름) => { if (나온 === 바란) 통과++; else { 실패++; console.log(`  ❌ ${이름} — 바란 것 [${바란}] 나온 것 [${나온}]`); } };
맞나(await 돌리기([], true), "", "깨끗하면 조용히");
맞나(await 돌리기([API구멍], false), "열기", "전체 검사가 찾으면 이슈를 연다");
맞나(await 돌리기([], true), "", "/api 를 안 본 부분 검사는 닫지 않는다");
맞나(await 돌리기([ENV구멍], true), "고치기,댓글", "부분 검사가 새것을 찾으면 더한다");
맞나(/🟠 1/.test(이슈들[0].title) && /🔴 1/.test(이슈들[0].title), true, "더해도 예전 것이 남는다");
맞나(await 돌리기([ENV구멍], true), "", "그대로면 조용히");
맞나(await 돌리기([ENV구멍, API구멍], false), "", "전체 검사도 같으면 조용히");
맞나(await 돌리기([API구멍], false), "고치기,댓글", "하나 고쳐지면 전체 검사가 뺀다");
맞나(await 돌리기([], false), "댓글,닫기", "전체 검사에서 다 없어지면 닫는다");
맞나(await 돌리기([], false), "", "닫힌 뒤에는 조용히");
서버.close();
fs.rmSync(자리, { recursive: true, force: true });
console.log(`${실패 ? "❌" : "✅"} 알림 ${통과}개 통과 · ${실패}개 실패`);
process.exitCode = 실패 ? 1 : 0;
