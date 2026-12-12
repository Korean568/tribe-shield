/**
 * 🔔 검사 알림 — GitHub Actions 에서 검사가 끝난 뒤 돌린다. 「바뀔 때만」 알린다.
 *
 *   node 검사기/알림.mjs <보고서.json> --이름 "TRIBE 바깥 검사" --표 tribe-check [--lang ko]
 *
 *   🔴 · 🟠 가 새로 생기면   → 이슈를 연다 (형에게 메일 1통)
 *   찾은 것이 바뀌면         → 이슈를 고치고 댓글 1개
 *   그대로면                → 아무것도 안 한다 (5분마다 메일이 쏟아지지 않게)
 *   다 없어지면              → 「다시 괜찮아요」 댓글을 달고 이슈를 닫는다
 *   부분 검사(/api 를 뺀 것) → 새로 생긴 것만 더한다. 안 본 것을 「고쳐졌다」고 닫지 않는다 (닫기는 전체 검사만)
 *
 * 필요한 것: GITHUB_TOKEN (permissions: issues: write) · GITHUB_REPOSITORY. 없으면 찾은 것만 찍는다.
 * 사람이 확인한 것(확인함.json)은 알리지 않는다. 실행은 늘 성공으로 끝낸다 (메일은 이슈로만).
 */
import fs from "node:fs";
import { createHash } from "node:crypto";
import { 말정하기, 옮기개 } from "../말/말.mjs";

const 인자 = process.argv.slice(2);
const t = 옮기개(말정하기(인자));
const 꺼내기 = (...이름들) => {
  const i = 인자.findIndex((a) => 이름들.includes(a));
  if (i < 0) return "";
  const v = 인자[i + 1] || "";
  인자.splice(i, 2);
  return v;
};
const 이름 = 꺼내기("--이름", "--name") || "TRIBE";
const 표 = 꺼내기("--표", "--label") || "tribe-check";
const 보고서파일 = 인자.find((a) => !a.startsWith("--"));
if (!보고서파일 || !fs.existsSync(보고서파일)) {
  console.log("⚠️ ", t("alert.no_report", { path: 보고서파일 || "?" }));
  process.exit(1);
}

const 보고서 = JSON.parse(fs.readFileSync(보고서파일, "utf8"));
const 큰것 = (보고서.찾은것 || []).filter((f) => (f.등급 === "위험" || f.등급 === "높음") && !f.확인);
const 줄 = (f) => `${f.등급 === "위험" ? "🔴" : "🟠"} ${f.제목}${f.위치 ? " · `" + String(f.위치).replace(/`/g, "'") + "`" : ""}`;
const 줄들 = [...new Set(큰것.map(줄))].sort();
const 부분 = !!보고서.부분;
const 세기 = (목록) => ({ 위험: 목록.filter((l) => l.startsWith("🔴")).length, 높음: 목록.filter((l) => l.startsWith("🟠")).length });
const 셈 = 세기(줄들);

const 저장소 = process.env.GITHUB_REPOSITORY;
const 열쇠 = process.env.GITHUB_TOKEN;
const 기록주소 = process.env.GITHUB_RUN_ID ? `${process.env.GITHUB_SERVER_URL || "https://github.com"}/${저장소}/actions/runs/${process.env.GITHUB_RUN_ID}` : "";

console.log(`🔔 ${이름}: 🔴 ${셈.위험} · 🟠 ${셈.높음}`);
for (const l of 줄들) console.log("   " + l);
if (!저장소 || !열쇠) {
  console.log("ℹ️ ", t("alert.no_token"));
  process.exit(0);
}

async function 깃허브(방식, 길, 몸) {
  const r = await fetch(`${process.env.GITHUB_API_URL || "https://api.github.com"}/repos/${저장소}${길}`, {
    method: 방식,
    headers: { authorization: `Bearer ${열쇠}`, accept: "application/vnd.github+json", "x-github-api-version": "2022-11-28", "user-agent": "tribe-shield-alert", ...(몸 ? { "content-type": "application/json" } : {}) },
    body: 몸 ? JSON.stringify(몸) : undefined,
  });
  if (!r.ok && !(방식 === "POST" && 길 === "/labels" && r.status === 422)) throw new Error(`GitHub ${방식} ${길} → ${r.status} ${(await r.text()).slice(0, 200)}`);
  return r.status === 204 ? null : r.json().catch(() => null);
}

const 기록줄 = 기록주소 ? "\n\n" + t("alert.run", { url: 기록주소 }) : "";
/** 적을 줄들로 이슈 글을 만든다 */
const 글짓기 = (적을것) => {
  const 지문 = createHash("sha1").update(적을것.join("\n")).digest("hex").slice(0, 16);
  const 목록 = 적을것.map((l) => "- " + l).join("\n");
  const 수 = 세기(적을것);
  return {
    표시: `tribe-shield:${지문}`,
    목록,
    제목: t("alert.title", { name: 이름, critical: 수.위험, high: 수.높음 }),
    본문: `${t("alert.body_head")}\n\n${목록}${기록줄}\n\n<!-- tribe-shield:${지문} -->`,
  };
};

try {
  const 열린 = (await 깃허브("GET", `/issues?labels=${encodeURIComponent(표)}&state=open&per_page=10`)) || [];
  const 이슈 = 열린.find((i) => !i.pull_request);
  // 부분 검사는 이미 적힌 것에 새것을 더하기만 한다
  const 적힌것 = 이슈 && 부분 ? String(이슈.body || "").split(/\r?\n/).filter((l) => /^- (🔴|🟠)/u.test(l)).map((l) => l.slice(2)) : [];
  const 적을것 = [...new Set([...적힌것, ...줄들])].sort();
  const { 표시, 목록, 제목, 본문 } = 글짓기(적을것);
  if (적을것.length) {
    if (!이슈) {
      await 깃허브("POST", "/labels", { name: 표, color: "d73a4a", description: "TRIBE shield check" });
      const 새 = await 깃허브("POST", "/issues", { title: 제목, body: 본문, labels: [표] });
      console.log("🚨", t("alert.open", { url: 새.html_url }));
    } else if (!String(이슈.body || "").includes(표시)) {
      await 깃허브("PATCH", `/issues/${이슈.number}`, { title: 제목, body: 본문 });
      await 깃허브("POST", `/issues/${이슈.number}/comments`, { body: `${t("alert.changed")}\n\n${목록}${기록줄}` });
      console.log("✏️ ", t("alert.updated", { url: 이슈.html_url }));
    } else console.log("·", t("alert.kept", { url: 이슈.html_url }));
  } else if (이슈 && !부분) {
    await 깃허브("POST", `/issues/${이슈.number}/comments`, { body: t("alert.clear") + 기록줄 });
    await 깃허브("PATCH", `/issues/${이슈.number}`, { state: "closed", state_reason: "completed" });
    console.log("✅", t("alert.closed", { url: 이슈.html_url }));
  } else console.log("✅", t("alert.ok"));
} catch (e) {
  // 알림이 안 되면 그때만 실행을 실패로 (그래야 누가 본다)
  console.log("❌", String(e.message || e));
  process.exitCode = 1;
}
