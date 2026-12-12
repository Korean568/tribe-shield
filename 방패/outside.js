/**
 * 🔭 TRIBE 바깥 검사 — 사이트 12곳을 밖에서 찔러 새는 곳이 없나 본다.
 *
 *   · 블로그 Worker(tribeblog)의 예약이 1분마다 바깥검사() 를 부른다 → 한 번에 2곳씩, 6분이면 12곳 한 바퀴
 *   · 컴퓨터 훑기(컴퓨터/훑기.mjs)도 같은 한곳검사() 를 쓴다
 *
 * 무료 Worker 는 한 번에 바깥 요청 50개(KV 포함) · CPU 10ms 까지라 나눠서 본다: 2곳 × 최대 10개 = 20개.
 * (3곳씩 봤더니 CPU 를 7~15ms 썼다 — 2026-12-12 잰 것)
 * Worker 를 깨우는 /api 검사는 사이트마다 한 시간에 한 번만 한다 (매시 첫 바퀴).
 *
 * 알림은 「바뀔 때만」: 🔴 · 🟠 가 새로 생기거나 · 바뀌거나 · 다 없어졌을 때 한 번.
 * 못 본 것(/api 를 뺀 차례 · 응답 없음)을 「고쳐졌다」고 하지 않는다.
 */
import { TRIBE출처 } from "./shield.js";

export const 검사할곳 = TRIBE출처.filter((o) => o.endsWith(".pages.dev"));
export const 한번에 = 2;

/** [길, 맞나(몸통), 등급, 이름(pc.leak.<이름>), 알림에 쓸 말] */
const 새는곳 = [
  ["/.env", (b) => /^[A-Z_][A-Z0-9_]*=/m.test(b), "위험", "env", ".env 비밀 열쇠 파일"],
  ["/.git/HEAD", (b) => /^ref: refs\//.test(b), "위험", "git", ".git 코드 기록"],
  ["/.git/config", (b) => /\[core\]/.test(b), "위험", "git_config", ".git 설정"],
  ["/wrangler.toml", (b) => /^name\s*=/m.test(b), "보통", "wrangler", "wrangler 설정"],
  ["/package.json", (b) => /"dependencies"/.test(b), "참고", "package", "package.json"],
  ["/db-setup.mjs", (b) => /CREATE TABLE|import/i.test(b), "높음", "db_setup", "창고 만드는 코드"],
  ["/api/_db.js", (b) => /DATABASE_URL|neon/.test(b), "높음", "api_db", "창고 연결 코드"],
  ["/dev.db", (b) => /^SQLite format/.test(b), "위험", "dev_db", "창고 파일"],
];

/** 몸통은 앞 4000 바이트만 읽고 끊는다 (큰 화면을 다 받으면 무료 CPU 10ms 를 넘는다) */
async function 앞부분(r, 한도 = 4000) {
  if (!r.body) return "";
  const 읽개 = r.body.getReader();
  const 풀개 = new TextDecoder();
  let 글 = "";
  while (글.length < 한도) {
    const { value, done } = await 읽개.read();
    if (done) break;
    글 += 풀개.decode(value.subarray(0, 한도), { stream: true });
  }
  await 읽개.cancel().catch(() => {});
  return 글.slice(0, 한도);
}

async function 가져오기(주소, { 검사열쇠, 머리 = {}, 몸통 = true } = {}) {
  try {
    const r = await fetch(주소, {
      redirect: "manual",
      headers: { "user-agent": "TRIBE-shield-check/1.0", ...(검사열쇠 ? { "x-tribe-scan": 검사열쇠 } : {}), ...머리 },
      signal: AbortSignal.timeout(10_000),
    });
    let 몸 = "";
    if (몸통 && r.status === 200) 몸 = await 앞부분(r);
    else await r.body?.cancel().catch(() => {});
    return { 상태: r.status, 머리: r.headers, 몸 };
  } catch (e) {
    return { 상태: 0, 머리: new Headers(), 몸: "", 탈: String(e.cause?.code || e.name) };
  }
}

/**
 * 사이트 하나 검사.
 * @returns {{ 찾은것: {등급, 종류, 위치, 무엇?, 말?, 탈?, 빠진?, 값?}[], 다봤나: boolean }}
 */
export async function 한곳검사(o, { api도 = true, 검사열쇠 = "" } = {}) {
  const 이름 = new URL(o).hostname;
  const 찾은것 = [];
  const 첫 = await 가져오기(o + "/", { 검사열쇠, 몸통: false });
  if (!첫.상태) return { 찾은것: [{ 등급: "참고", 종류: "site_down", 위치: 이름, 탈: 첫.탈 }], 다봤나: false };
  let 다봤나 = api도;
  const h = 첫.머리;
  const 빠진 = [];
  if (!h.get("x-content-type-options")) 빠진.push("nosniff");
  const iframe = !/frame-ancestors/i.test(h.get("content-security-policy") || "") && !h.get("x-frame-options");
  if (iframe) 빠진.push("iframe");
  if (!h.get("referrer-policy")) 빠진.push("Referrer-Policy");
  if (빠진.length) 찾은것.push({ 등급: iframe ? "보통" : "참고", 종류: "headers_missing", 위치: 이름, 빠진 });
  if (h.get("x-powered-by")) 찾은것.push({ 등급: "참고", 종류: "powered_by", 위치: 이름, 값: h.get("x-powered-by") });
  for (const [길, 맞나, 등급, 무엇, 말] of 새는곳) {
    if (!api도 && 길.startsWith("/api/")) continue;
    const r = await 가져오기(o + 길, { 검사열쇠 });
    if (!r.상태) 다봤나 = false;
    if (r.상태 === 200 && !/^\s*<!doctype html|^\s*<html/i.test(r.몸) && 맞나(r.몸)) 찾은것.push({ 등급, 종류: "leak", 위치: o + 길, 무엇, 말 });
  }
  if (api도) {
    // CORS: 남의 사이트가 쿠키를 들고 /api/me 를 읽을 수 있나
    const c = await 가져오기(o + "/api/me", { 검사열쇠, 머리: { origin: "https://evil.example" }, 몸통: false });
    if (!c.상태) 다봤나 = false;
    const 허용 = c.머리.get("access-control-allow-origin");
    if ((허용 === "https://evil.example" || 허용 === "*") && c.머리.get("access-control-allow-credentials") === "true") 찾은것.push({ 등급: "높음", 종류: "cors_open", 위치: o + "/api/me" });
  }
  return { 찾은것, 다봤나 };
}

const 줄 = (f) => `${f.등급 === "위험" ? "🔴" : "🟠"} ${f.종류 === "cors_open" ? "남의 사이트가 로그인한 사람의 정보를 읽을 수 있어요" : `${f.말} 이(가) 밖에서 보여요`} — ${f.위치}`;

/** 이번에 볼 차례: 0 ~ 5 */
export const 차례 = (때) => Math.floor(때 / 60_000) % Math.ceil(검사할곳.length / 한번에);

/**
 * 예약이 1분마다 부른다.
 * @param {object} o
 * @param {number} o.때          예약 시각 (event.scheduledTime)
 * @param {string} [o.검사열쇠]  env.SHIELD_SCAN_KEY — 방패가 우리 검사를 사건으로 안 세게
 * @param {{get(k:string):Promise<string|null>, put(k:string,v:string):Promise<void>}} o.창고  KV (바뀔 때와 한 시간에 한 번만 쓴다)
 * @param {(글:string)=>Promise<void>} o.알리기  못 보내면 던져야 한다 — 그러면 다음 바퀴에 다시 알린다
 */
export async function 바깥검사({ 때 = Date.now(), 검사열쇠 = "", 창고, 알리기 }) {
  const n = 차례(때);
  const 볼곳 = 검사할곳.slice(n * 한번에, (n + 1) * 한번에);
  const api도 = new Date(때).getUTCMinutes() < Math.ceil(검사할곳.length / 한번에);
  const 열쇠 = `shield/outside/${n}`;
  const 예전 = JSON.parse((await 창고.get(열쇠)) || "{}").사이트 || {};
  const 결과들 = await Promise.all(볼곳.map((o) => 한곳검사(o, { api도, 검사열쇠 })));

  const 지금 = {};
  볼곳.forEach((o, i) => {
    const 새 = 결과들[i].찾은것.filter((f) => f.등급 === "위험" || f.등급 === "높음").map(줄);
    // 다 못 봤으면 예전 것에 더하기만 한다
    지금[o] = [...new Set(결과들[i].다봤나 ? 새 : [...(예전[o] || []), ...새])].sort();
  });
  const 앞 = 볼곳.flatMap((o) => 예전[o] || []);
  const 뒤 = 볼곳.flatMap((o) => 지금[o]);
  const 생긴 = 뒤.filter((l) => !앞.includes(l));
  const 없어진 = 앞.filter((l) => !뒤.includes(l));

  if (생긴.length || 없어진.length) {
    const 글 = [];
    if (생긴.length) 글.push("🚨 TRIBE 바깥 검사에서 구멍을 찾았어요.", "", ...생긴, "");
    if (없어진.length) 글.push("✅ 고쳐진 것", "", ...없어진, "");
    if (!뒤.length) 글.push("이 사이트들에는 이제 큰 구멍이 안 보여요.");
    await 알리기(글.join("\n").trim()); // 알린 다음에 적는다 — 못 보냈으면 다음에 또 알리게
  }
  // 한 시간에 한 번은 「살아 있음」도 같이 적는다 (하루 쓰기 6 × 24 = 144번)
  if (생긴.length || 없어진.length || api도) await 창고.put(열쇠, JSON.stringify({ 때: new Date(때).toISOString(), 사이트: 지금 }));
  console.log(JSON.stringify({ "🔭": "바깥 검사", 차례: n, 곳: 볼곳.length, api도, 큰구멍: 뒤.length, 생긴: 생긴.length, 없어진: 없어진.length }));
  return { 차례: n, 볼곳, api도, 뒤, 생긴, 없어진 };
}
