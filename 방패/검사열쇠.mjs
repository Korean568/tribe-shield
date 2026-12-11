/**
 * 🔑 검사 열쇠 넣기 — 우리 검사(GitHub Actions)가 방패 사건 기록에 안 남게 하는 비밀값.
 * 같은 값이 두 곳에 들어가야 한다 (화면에 안 찍힘):
 *   · GitHub Korean568/tribe-shield secret  TRIBE_SCAN_KEY
 *   · Cloudflare tribeblog Worker secret     SHIELD_SCAN_KEY
 *
 *   node 방패/검사열쇠.mjs github       ← 열쇠를 새로 만들어 GitHub 에 넣고, 잠깐 .env.scan-key 에 둔다 (git 에 안 올라감)
 *   node 방패/검사열쇠.mjs cloudflare   ← 형이 직접: .env.scan-key 의 열쇠를 tribeblog Worker 에 넣고 파일을 지운다
 */
import fs from "node:fs";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const 파일 = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", ".env.scan-key");
const 넣기 = (이름, 명령, 열쇠) => {
  const r = spawnSync(명령[0], 명령.slice(1), { input: 열쇠, encoding: "utf8", shell: true });
  console.log(`🔑 ${이름} … ${r.status === 0 ? "됐어요" : "안 됐어요\n" + (r.stderr || r.stdout || "").split("\n").slice(-6).join("\n")}`);
  return r.status === 0;
};

const 할것 = process.argv[2];
if (할것 === "github") {
  const 열쇠 = randomBytes(32).toString("hex");
  if (넣기("GitHub TRIBE_SCAN_KEY", ["gh", "secret", "set", "TRIBE_SCAN_KEY", "-R", "Korean568/tribe-shield"], 열쇠)) {
    fs.writeFileSync(파일, 열쇠, { mode: 0o600 });
    console.log("다음: node 방패/검사열쇠.mjs cloudflare  (Cloudflare 로그인된 컴퓨터에서)");
  }
} else if (할것 === "cloudflare") {
  if (!fs.existsSync(파일)) {
    console.log("⚠️  .env.scan-key 가 없어요 — 먼저 node 방패/검사열쇠.mjs github");
    process.exit(1);
  }
  const 열쇠 = fs.readFileSync(파일, "utf8").trim();
  if (넣기("tribeblog SHIELD_SCAN_KEY", ["npx", "wrangler", "secret", "put", "SHIELD_SCAN_KEY", "--name", "tribeblog"], 열쇠)) {
    fs.unlinkSync(파일);
    console.log("✅ 다 됐어요 — 열쇠 파일은 지웠어요. Claude 에게 「넣었어」 라고 말해 줘.");
  }
} else console.log("node 방패/검사열쇠.mjs github | cloudflare");
