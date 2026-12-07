/**
 * 🔑 비밀 열쇠 꼴 — 검사기(scan.mjs)와 컴퓨터 훑기(컴퓨터/훑기.mjs)가 같이 쓴다.
 * 둘째 칸은 말 사전 열쇠(key.<이름>)의 이름이다 — 보여 줄 때 그 사람의 말로 옮긴다.
 */
export const 열쇠꼴 = [
  [/sk-ant-[A-Za-z0-9_-]{20,}/, "anthropic"],
  [/sk-(proj-)?[A-Za-z0-9]{32,}/, "openai"],
  [/AKIA[0-9A-Z]{16}/, "aws"],
  [/(ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{40,}/, "github"],
  [/xox[baprs]-[A-Za-z0-9-]{10,}/, "slack"],
  [/discord(app)?\.com\/api\/webhooks\/\d{6,}\/[\w-]{20,}/, "discord_webhook"],
  [/\b[MN][A-Za-z\d]{23,25}\.[\w-]{6}\.[\w-]{27,}\b/, "discord_bot"],
  [/postgres(ql)?:\/\/[^:\s'"`/]+:(?!password|pass|\*|\$\{|<)[^@\s'"`]{6,}@[^\s'"`]+/i, "db_url"],
  [/vercel_blob_rw_[A-Za-z0-9]{10,}/, "vercel_blob"],
  [/AIza[0-9A-Za-z_-]{35}/, "google"],
  [/-----BEGIN (RSA |EC |OPENSSH |DSA |PGP )?PRIVATE KEY-----(\\n|\s)*[A-Za-z0-9+/=]{40,}/, "private_key"],
  [/\b(sk|rk)_live_[A-Za-z0-9]{20,}|\blive_sk_[A-Za-z0-9]{20,}/, "payment"],
  [/\bnpm_[A-Za-z0-9]{36}\b/, "npm"],
];
/** 앞 8글자만 남기고 가린다 — 말과 상관없는 꼴 (예: sk-ant-a…(43)) */
export const 가려 = (s) => s.slice(0, 8) + "…(" + s.length + ")";
