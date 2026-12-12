/** 🧪 검사 깨우기 시험 — 가짜 GitHub 로 (진짜 GitHub 는 안 부른다) */
import { 깨우기 } from "./worker.js";

let 통과 = 0, 실패 = 0;
const 맞나 = (조건, 이름) => { if (조건) 통과++; else { 실패++; console.log("  ❌", 이름); } };
const env = { GITHUB_TOKEN: "t" };
const 정각 = Date.UTC(2026, 11, 12, 3, 0), 나중 = Date.UTC(2026, 11, 12, 3, 25);
const 원래 = console.log;
async function 해보기(답들, 때, e = env) {
  const 부른것 = [];
  globalThis.fetch = async (주소, o) => {
    부른것.push({ 방식: o.method, 주소, 몸: o.body ? JSON.parse(o.body) : null, 머리: o.headers });
    return new Response(답들[0] === 204 ? null : "x", { status: 답들.shift() });
  };
  console.log = () => {};
  let 오류 = null;
  try { await 깨우기(e, 때); } catch (x) { 오류 = x; }
  console.log = 원래;
  return { 부른것, 오류 };
}

let r = await 해보기([204], 나중);
맞나(!r.오류 && r.부른것.length === 1 && r.부른것[0].주소.endsWith("/tribe-shield/actions/workflows/tribe-check.yml/dispatches"), "검사를 한 번 깨워야 해요");
맞나(r.부른것[0].몸.ref === "main" && r.부른것[0].몸.inputs.api === "false", "보통은 /api 검사를 빼야 해요");
r = await 해보기([204], 정각);
맞나(r.부른것[0].몸.inputs.api === "true", "매시 첫 차례에는 /api 까지 봐야 해요");
r = await 해보기([422, 204, 204], 나중);
맞나(!r.오류 && r.부른것.map((x) => x.방식).join() === "POST,PUT,POST", "꺼진 워크플로는 켜고 다시 깨워야 해요");
r = await 해보기([401], 나중);
맞나(/401/.test(r.오류?.message) && r.부른것.length === 1, "토큰이 틀리면 실패로 남아야 해요");
r = await 해보기([], 나중, {});
맞나(/GITHUB_TOKEN/.test(r.오류?.message) && r.부른것.length === 0, "토큰이 없으면 안 불러야 해요");
console.log(`${실패 ? "❌" : "✅"} 검사 깨우기 ${통과}개 통과 · ${실패}개 실패`);
process.exit(실패 ? 1 : 0);
