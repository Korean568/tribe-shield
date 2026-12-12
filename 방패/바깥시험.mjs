/** 🧪 바깥 검사 시험 — 가짜 사이트 · 가짜 창고로 (진짜 사이트는 안 부른다) */
import { 바깥검사, 검사할곳, 한번에, 차례 } from "./outside.js";

let 통과 = 0, 실패 = 0;
const 맞나 = (조건, 이름) => { if (조건) 통과++; else { 실패++; console.log("  ❌", 이름); } };

const 분 = 60_000;
const 바퀴 = Math.ceil(검사할곳.length / 한번에); // 몇 분에 한 바퀴
const 정각 = Date.UTC(2026, 11, 12, 3, 0); // /api 까지 보는 때
const 보통 = 정각 + 5 * 바퀴 * 분; // 같은 차례(0), /api 안 봄
const 안전 = { "x-content-type-options": "nosniff", "referrer-policy": "no-referrer", "content-security-policy": "frame-ancestors 'self'" };
let 구멍 = {}, 죽은곳 = "", 요청 = [], 보낸글 = [], 쓴수 = 0, 동시 = 0, 최대동시 = 0;
const 칸 = new Map();
const 창고 = { get: async (k) => 칸.get(k) ?? null, put: async (k, v) => { 쓴수++; 칸.set(k, v); } };
globalThis.fetch = async (주소, o) => {
  요청.push({ 주소, 머리: o.headers });
  최대동시 = Math.max(최대동시, ++동시);
  await new Promise((ok) => setTimeout(ok, 0));
  동시--;
  if (죽은곳 && 주소.startsWith(죽은곳)) throw new TypeError("down");
  if (주소 in 구멍) return new Response(구멍[주소].몸 ?? "", { headers: 구멍[주소].머리 });
  return new Response("<!doctype html>" + "x".repeat(9000), { headers: 안전 });
};
const 원래 = console.log;
const 돌리기 = async (때, 더 = {}) => {
  요청 = []; 보낸글 = []; 쓴수 = 0;
  console.log = () => {};
  try { return await 바깥검사({ 때, 검사열쇠: "k", 창고, 알리기: async (g) => void 보낸글.push(g), ...더 }); } finally { console.log = 원래; }
};

// 차례
const 모두 = new Set();
let 최대 = 0;
for (let i = 0; i < 바퀴; i++) { const r = await 돌리기(정각 + i * 분); r.볼곳.forEach((o) => 모두.add(o)); 최대 = Math.max(최대, 요청.length); 맞나(r.api도, "매시 첫 바퀴는 /api 까지 봐야 해요"); }
맞나(검사할곳.length === 12 && 모두.size === 12, `${바퀴}분이면 12곳을 다 봐야 해요`);
맞나(최대 + 3 <= 50 && 최대 === 한번에 * 10, `한 번에 요청이 50개를 넘으면 안 돼요 (${최대})`);
맞나(최대동시 <= 6, "한꺼번에 6개 넘게 열면 안 돼요");
맞나(차례(보통) === 0 && 요청.every((r) => r.머리["x-tribe-scan"] === "k"), "검사 열쇠를 같이 보내야 해요");
맞나(보낸글.length === 0, "깨끗하면 조용해야 해요");

const A = 검사할곳[0], B = 검사할곳[1];
await 돌리기(보통);
맞나(쓴수 === 0 && !요청.some((r) => r.주소.includes("/api/")), "보통 차례는 창고에 안 쓰고 /api 도 안 봐요");

// 생김 → 그대로 → 고쳐짐
구멍 = { [A + "/.env"]: { 몸: "SECRET_KEY=abc\n" } };
await 돌리기(보통);
맞나(보낸글.length === 1 && /🔴/.test(보낸글[0]) && 보낸글[0].includes(A + "/.env") && !보낸글[0].includes("abc"), "새 구멍은 알리고, 새어 나온 값은 안 적어야 해요");
await 돌리기(보통 + 바퀴 * 분);
맞나(보낸글.length === 0, "그대로면 다시 안 알려요");
구멍 = {};
await 돌리기(보통 + 2 * 바퀴 * 분);
맞나(보낸글.length === 0, "/api 를 안 본 차례는 고쳐졌다고 안 해요");
await 돌리기(정각 + 60 * 분);
맞나(보낸글.length === 1 && /✅ 고쳐진 것/.test(보낸글[0]), "다 본 차례에는 고쳐졌다고 알려요");

// CORS · 응답 없음
구멍 = { [B + "/api/me"]: { 머리: { "access-control-allow-origin": "https://evil.example", "access-control-allow-credentials": "true" } } };
await 돌리기(정각);
맞나(보낸글.length === 1 && /🟠/.test(보낸글[0]), "열린 CORS 를 알려야 해요");
구멍 = {}; 죽은곳 = B;
await 돌리기(정각 + 60 * 분);
맞나(보낸글.length === 0, "응답이 없는 것을 고쳐졌다고 하면 안 돼요");
죽은곳 = "";
await 돌리기(정각 + 120 * 분);
맞나(보낸글.length === 1, "다시 살아나서 깨끗하면 고쳐졌다고 알려요");

// 못 보냈으면 다음에 또
구멍 = { [A + "/.git/HEAD"]: { 몸: "ref: refs/heads/main" } };
const 탈 = await 돌리기(보통, { 알리기: async () => { throw new Error("DM 실패"); } }).then(() => false, () => true);
await 돌리기(보통 + 바퀴 * 분);
맞나(탈 && 보낸글.length === 1, "못 보낸 알림은 다음 바퀴에 다시 보내야 해요");

console.log(`${실패 ? "❌" : "✅"} 바깥 검사 ${통과}개 통과 · ${실패}개 실패`);
process.exit(실패 ? 1 : 0);
