/**
 * 🔑 검사 열쇠 새로 넣기 — 형이 직접 돌린다 (열쇠가 새어 나갔을 때만).
 *
 *   node 방패/검사열쇠.mjs
 *
 * 아무도 모르는 긴 열쇠를 새로 만들어 tribeblog Worker 의 SHIELD_SCAN_KEY 에 넣는다 (화면에 안 찍힘).
 *   · 바깥 검사(방패/outside.js)가 x-tribe-scan 으로 보내면 방패가 사건으로 안 센다
 *   · 바깥 검사가 블로그에 「DM 보내 줘」 할 때도 이 열쇠로 확인한다
 * 검사도 방패도 같은 Worker 안에 있어서 한 곳에만 넣으면 된다.
 */
import { randomBytes } from "node:crypto";
import { spawnSync } from "node:child_process";

const r = spawnSync("npx wrangler secret put SHIELD_SCAN_KEY --name tribeblog", { input: randomBytes(32).toString("hex"), encoding: "utf8", shell: true });
console.log(`🔑 tribeblog SHIELD_SCAN_KEY … ${r.status === 0 ? "됐어요" : "안 됐어요\n" + (r.stderr || r.stdout || "").split("\n").slice(-6).join("\n")}`);
process.exitCode = r.status ? 1 : 0;
