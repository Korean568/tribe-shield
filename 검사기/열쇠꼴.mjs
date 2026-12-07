/** 🔑 비밀 열쇠 꼴 — 검사기(scan.mjs)와 컴퓨터 훑기(컴퓨터/훑기.mjs)가 같이 쓴다 */
export const 열쇠꼴 = [
  [/sk-ant-[A-Za-z0-9_-]{20,}/, "Anthropic(Claude) API 열쇠"],
  [/sk-(proj-)?[A-Za-z0-9]{32,}/, "OpenAI API 열쇠"],
  [/AKIA[0-9A-Z]{16}/, "AWS 열쇠"],
  [/(ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{40,}/, "GitHub 열쇠"],
  [/xox[baprs]-[A-Za-z0-9-]{10,}/, "Slack 열쇠"],
  [/discord(app)?\.com\/api\/webhooks\/\d{6,}\/[\w-]{20,}/, "Discord 웹훅 주소"],
  [/\b[MN][A-Za-z\d]{23,25}\.[\w-]{6}\.[\w-]{27,}\b/, "Discord 봇 토큰"],
  [/postgres(ql)?:\/\/[^:\s'"`/]+:(?!password|pass|\*|\$\{|<)[^@\s'"`]{6,}@[^\s'"`]+/i, "데이터베이스 주소(비밀번호 포함)"],
  [/vercel_blob_rw_[A-Za-z0-9]{10,}/, "Vercel Blob 열쇠"],
  [/AIza[0-9A-Za-z_-]{35}/, "Google API 열쇠"],
  [/-----BEGIN (RSA |EC |OPENSSH |DSA |PGP )?PRIVATE KEY-----(\\n|\s)*[A-Za-z0-9+/=]{40,}/, "개인 열쇠(private key)"],
  [/\b(sk|rk)_live_[A-Za-z0-9]{20,}|\blive_sk_[A-Za-z0-9]{20,}/, "결제 열쇠(Stripe · 토스)"],
  [/\bnpm_[A-Za-z0-9]{36}\b/, "npm 열쇠"],
];
export const 가려 = (s) => s.slice(0, 8) + "…(" + s.length + "글자 · 가림)";
