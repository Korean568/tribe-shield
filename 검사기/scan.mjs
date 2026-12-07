/**
 * 🔍 TRIBE 검사기 — TRIBE 코드를 훑어서 해커가 노릴 만한 곳을 찾아 보고서로 낸다.
 *
 *   node 검사기/scan.mjs                    ← ../블로그 (TRIBE) 를 검사
 *   node 검사기/scan.mjs <폴더> [<폴더> …]   ← 다른 폴더도
 *   node 검사기/scan.mjs --npm              ← npm audit (알려진 구멍 있는 꾸러미) 도 같이
 *
 * 결과: 화면 + 보고서/보고서.html · 보고서/보고서.json
 *   🔴 위험  — 지금 바로 고쳐야 할 것 (비밀 열쇠가 코드에 · 배포 파일에 .env …)
 *   🟠 높음  — 해킹에 쓰일 수 있는 것 (SQL 주입 꼴 · 로그인 확인 없는 창구 …)
 *   🟡 보통  — 조심할 것 (innerHTML · 찍어보기 막기 없음 …)
 *   🔵 참고  — 알아 두면 좋은 것
 *
 * 코드는 하나도 안 고친다. 읽기만 한다. 비밀 열쇠는 보고서에 앞 몇 글자만 찍는다.
 */
import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const 여기 = path.dirname(fileURLToPath(import.meta.url));
const 프로그램 = path.resolve(여기, "..");
const 인자 = process.argv.slice(2);
const npm도 = 인자.includes("--npm");
const 폴더들 = 인자.filter((a) => !a.startsWith("--"));
const 대상들 = (폴더들.length ? 폴더들 : [path.resolve(프로그램, "..", "블로그")]).map((p) => path.resolve(p));

const 등급 = {
  위험: { 점: 15, 표: "🔴", 색: "#ff4d4f" },
  높음: { 점: 6, 표: "🟠", 색: "#ff9f43" },
  보통: { 점: 2, 표: "🟡", 색: "#f6c343" },
  참고: { 점: 0, 표: "🔵", 색: "#4dabf7" },
};

/* ───────────────────────── 훑을 파일 ───────────────────────── */

const 안볼폴더 = new Set(["node_modules", ".git", ".next", ".open-next", ".wrangler", ".vercel", "generated", "캡처", ".turbo", "coverage"]);
const 볼끝 = /\.(m?js|cjs|ts|tsx|jsx|html?|json|jsonc|toml|ya?ml|env|txt|md|sql|sh|ps1|py)$/i;
const 안볼파일 = /(package-lock\.json|\.min\.js|tsbuildinfo|i18n-todo\.json|mt-.*\.txt|\.map)$/i;

function* 훑기(뿌리, 폴더 = 뿌리) {
  let 들 = [];
  try {
    들 = fs.readdirSync(폴더, { withFileTypes: true });
  } catch {
    return;
  }
  for (const e of 들) {
    const p = path.join(폴더, e.name);
    if (e.isDirectory()) {
      if (안볼폴더.has(e.name)) continue;
      // cloudflare/out 은 배포 묶음 — 아래에서 따로 본다 (같은 코드가 두 번 나오지 않게)
      if (path.relative(뿌리, p).split(path.sep).join("/") === "cloudflare/out") continue;
      yield* 훑기(뿌리, p);
    } else if (e.isFile() && (볼끝.test(e.name) || e.name.startsWith(".env")) && !안볼파일.test(e.name)) {
      yield p;
    }
  }
}

/* ───────────────────────── 규칙 ───────────────────────── */

const 찾은것 = [];
let 뿌리지금 = "";
const 상대 = (p) => path.relative(뿌리지금, p).split(path.sep).join("/");
function 적기(등, 종류, 파일, 줄, 설명, 고치기, 조각 = "") {
  const 위치 = 파일 ? 상대(파일) + (줄 ? ":" + 줄 : "") : "";
  if (찾은것.some((f) => f.위치 === 위치 && f.종류 === 종류)) return;
  찾은것.push({ 등급: 등, 종류, 대상: path.basename(뿌리지금), 위치, 설명, 고치기, 조각: 조각.trim().slice(0, 160) });
}

/** 비밀 열쇠 꼴 */
const 열쇠꼴 = [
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
const 가려 = (s) => s.slice(0, 8) + "…(" + s.length + "글자 · 가림)";

function 비밀검사(파일, 글, 줄들) {
  const 이름 = path.basename(파일);
  const env파일 = 이름.startsWith(".env");
  줄들.forEach((줄, i) => {
    if (줄.length > 2000) return;
    for (const [꼴, 무엇] of 열쇠꼴) {
      const m = 꼴.exec(줄);
      if (!m) continue;
      if (env파일) continue; // .env 에 있는 것은 정상 — 대신 git · 배포에 새는지 따로 본다
      적기("위험", "비밀 열쇠가 코드에", 파일, i + 1, `${무엇}가 코드 파일에 그대로 적혀 있어요. 이 파일이 GitHub · 배포에 올라가면 누구나 가져갈 수 있어요.`, "열쇠를 지금 바로 새로 발급(옛 것 폐기)하고, 코드에서는 process.env / env 로 읽으세요.", 줄.replace(m[0], 가려(m[0])));
    }
    // 이름이 비밀번호 · 열쇠인데 값이 글자로 박힌 것
    const g = /\b(password|passwd|secret|api[_-]?key|access[_-]?token|auth[_-]?token|client[_-]?secret)\s*[:=]\s*['"`]([^'"`\s]{10,})['"`]/i.exec(줄);
    if (g && !env파일 && !/(example|placeholder|xxxx|your[_-]|여기에|\$\{|process\.env|changeme|dummy|test)/i.test(g[2]) && !/\.(md|txt)$/i.test(이름)) {
      적기("높음", "비밀번호 · 열쇠가 글자로", 파일, i + 1, `「${g[1]}」 값이 코드에 글자로 박혀 있어요.`, "환경 변수(.env · wrangler secret)로 옮기세요.", 줄.replace(g[2], 가려(g[2])));
    }
  });
}

function 코드검사(파일, 글, 줄들) {
  const r = 상대(파일);
  const 서버 = /(^|\/)(api|app\/api|lib|scripts|cloudflare|actions)\//.test(r) || /route\.ts$/.test(r);
  const 화면 = /\.(html?|jsx|tsx)$/.test(파일) || (!서버 && /\.m?js$/.test(파일));

  줄들.forEach((줄, i) => {
    const n = i + 1;
    const t = 줄.trim();
    if (t.startsWith("//") || t.startsWith("*") || t.startsWith("/*")) return;

    // ── SQL 주입 ──
    // 글자가 박힌 SQL(표 만들기 같은 것)은 괜찮다 — ${…} · + 로 값을 이어 붙일 때만
    if (/\$(query|execute)RawUnsafe\s*\(/.test(줄) && /\$\{|\+\s*[\wㄱ-힝]/.test(줄들.slice(i, i + 25).join("\n").split(/`\s*\)/)[0]))
      적기(/(^|\/)scripts\//.test(r) ? "참고" : "높음","SQL 주입 위험 (RawUnsafe)", 파일, n, "$queryRawUnsafe / $executeRawUnsafe 는 글자를 그대로 SQL 로 이어 붙여요. 값이 사람 입력이면 SQL 주입이 돼요.", "$queryRaw`… ${값}` 꼴(태그 템플릿)로 바꾸세요 — 값이 따로 가서 안전해요.", 줄);
    if (/\.(query|unsafe)\s*\(\s*(`[^`]*\$\{|['"][^'"]*['"]\s*\+)/.test(줄))
      적기("높음", "SQL 주입 위험 (글자 이어 붙이기)", 파일, n, "SQL 문을 글자 이어 붙이기(${…} · +)로 만들고 있어요.", "값은 $1, $2 자리표나 db()`…${값}` 태그 템플릿으로 넘기세요.", 줄);
    if (/\b(sql|db\(\))\s*\(\s*(`[^`]*\$\{|['"][^'"]*['"]\s*\+)/.test(줄))
      적기("높음", "SQL 주입 위험 (함수처럼 부름)", 파일, n, "neon 을 db()(`…`) 처럼 함수로 부르면서 글자를 이어 붙이고 있어요.", "db()`…${값}` 꼴(괄호 없이 바로 `)로 쓰세요.", 줄);

    // ── XSS ──
    // t("재생") 같은 번역 · 글자 덩어리는 벗겨 내고, 남은 변수가 있을 때만
    const 벗긴줄 = 줄
      .replace(/\b(t|tr|TRIBE_I18N\.t)\(\s*(["'])[^"']*\2\s*\)/g, '""')
      .replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, '""')
      .replace(/`(?:\\.|[^`\\])*`/g, (m) => (/\$\{(?!\s*(t|esc|escape|이스)\()/.test(m) ? "${x}" : '""'));
    if (/\.(innerHTML|outerHTML)\s*\+?=/.test(벗긴줄) && /(\$\{x\}|\+\s*[A-Za-z_$\u3131-\uD79D(]|=\s*[A-Za-z_$\u3131-\uD79D][\w$\u3131-\uD79D.]*\s*[;)]?\s*$)/.test(벗긴줄.split(/innerHTML|outerHTML/)[1] || "") && !/(escape|esc\(|이스\(|이스케이프|글자만|sanitize|DOMPurify)/i.test(줄))
      적기("보통", "XSS 위험 (innerHTML)", 파일, n, "innerHTML 에 변수를 넣고 있어요. 그 값이 사람이 쓴 글이면 <script> · <img onerror> 가 실행돼요.", "textContent 를 쓰거나, 넣기 전에 & < > \" ' 를 바꿔(escape) 주세요.", 줄);
    if (/insertAdjacentHTML\s*\(/.test(줄) && /(\$\{|\+)/.test(줄) && !/(escape|esc\(|sanitize)/i.test(줄))
      적기("보통", "XSS 위험 (insertAdjacentHTML)", 파일, n, "insertAdjacentHTML 에 변수를 넣고 있어요.", "createElement + textContent 로 바꾸거나 escape 하세요.", 줄);
    if (/document\.write\s*\(/.test(줄)) 적기("보통", "XSS 위험 (document.write)", 파일, n, "document.write 는 넣은 글자를 HTML 로 실행해요.", "DOM 을 직접 만드세요.", 줄);
    if (/dangerouslySetInnerHTML/.test(줄) && !/(sanitize|DOMPurify|escape|JSON\.stringify)/i.test(줄))
      적기("보통", "XSS 위험 (dangerouslySetInnerHTML)", 파일, n, "React 에서 HTML 을 그대로 넣고 있어요.", "넣는 값이 사람 입력이 아닌지 확인하고, 맞다면 DOMPurify 같은 거르개를 쓰세요.", 줄);
    if (/(^|[^.\w])eval\s*\(|new\s+Function\s*\(/.test(줄))
      적기("참고", "코드 실행 (eval · new Function)", 파일, n, "글자를 코드로 실행하고 있어요. 남이 쓴 글자가 들어가면 그 사람 코드가 우리 사이트에서 돌아요.", "사람이 만든 코드는 sandbox iframe(다른 주소)에서만 돌리세요.", 줄);

    // ── 위험한 무작위 ──
    if (/Math\.random\s*\(/.test(줄) && /(token|session|secret|password|code|nonce|salt|표|비번|코드|열쇠|도장)/i.test(줄) && 서버)
      적기("높음", "맞힐 수 있는 무작위 (Math.random)", 파일, n, "로그인 표 · 코드를 Math.random 으로 만들면 해커가 다음 값을 맞힐 수 있어요.", "crypto.randomBytes / crypto.getRandomValues 를 쓰세요.", 줄);

    // ── 쿠키 · CORS ──
    if (/httpOnly\s*:\s*false/i.test(줄)) 적기("보통", "HttpOnly 가 꺼진 쿠키", 파일, n, "화면 코드(XSS)가 이 쿠키를 훔쳐 갈 수 있어요.", "로그인 쿠키라면 httpOnly: true 로.", 줄);
    if (/secure\s*:\s*false/i.test(줄)) 적기("보통", "Secure 가 꺼진 쿠키", 파일, n, "http(안 잠긴 길)로도 쿠키가 가요.", "secure: true (또는 production 일 때 true).", 줄);
    if (/document\.cookie\s*=/.test(줄) && /(sid|session|token|auth)/i.test(줄)) 적기("높음", "화면에서 로그인 쿠키를 만듦", 파일, n, "화면 코드가 로그인 쿠키를 만들면 HttpOnly 를 못 붙여서 XSS 로 훔쳐 갈 수 있어요.", "서버에서 Set-Cookie(HttpOnly)로.", 줄);
    if (/access-control-allow-origin['"]?\s*[,:]\s*['"]\*['"]/i.test(줄) && /access-control-allow-credentials/i.test(글))
      적기("높음", "CORS: 모두 허용 + 쿠키", 파일, n, "아무 사이트나 쿠키를 들고 이 창구를 부를 수 있어요.", "허용할 주소를 목록으로 정하세요.", 줄);
    if (/access-control-allow-origin['"]?\s*[,:]\s*(req\.headers\.origin|origin|request\.headers\.get\(\s*['"]origin)/i.test(줄) && !/(includes|has\(|허용|allow|TRIBE_사이트|test\()/i.test(글))
      적기("높음", "CORS: 출처를 그대로 되돌려 줌", 파일, n, "요청한 사이트 주소를 그대로 허용해서, 아무 사이트나 통과해요.", "허용 목록에 있을 때만 되돌려 주세요.", 줄);

    // ── 열린 이동 (open redirect) ──
    if (서버 && /(res\.redirect|redirect)\s*\(\s*(req\.query|searchParams\.get|물음\(|req\.body)/.test(줄))
      적기("보통", "열린 이동 (open redirect)", 파일, n, "사람이 준 주소로 그대로 보내면, 피싱 사이트로 보내는 데 쓰여요.", "돌아갈곳() 처럼 허용 목록으로 확인하세요.", 줄);

    // ── 화면에 남은 열쇠 이름 ──
    if (화면 && /process\.env\.(?!NEXT_PUBLIC_|NODE_ENV)[A-Z_]*(SECRET|KEY|TOKEN|PASSWORD|DATABASE_URL)/.test(줄) && /\.(html?)$/.test(파일))
      적기("높음", "화면 파일에 비밀 이름", 파일, n, "화면(HTML)에서 비밀 환경 변수를 쓰고 있어요.", "서버 창구에서만 쓰세요.", 줄);
  });

  // ── 비밀번호 찍어보기 막기 ──
  if (/bcrypt\.compare\s*\(/.test(글) && 서버 && !path.basename(파일).startsWith("_") && !/(_try|attempt|횟수|limit|잠금|쉼|lock|rate|찍어보기|tries)/i.test(글))
    적기("보통", "비밀번호 찍어보기 막기 없음", 파일, 줄들.findIndex((l) => /bcrypt\.compare/.test(l)) + 1, "비밀번호를 맞춰 보는 곳에 「몇 번 틀리면 쉬기」가 없어요. 해커가 비밀번호를 수천 번 찍어 볼 수 있어요.", "같은 아이디 · IP 로 5번 틀리면 10분 쉬게 하세요 (cavebuild_try 처럼) — 🛡 방패의 로그인 횟수 제한도 도움이 돼요.");
}

/** 창구(api)가 로그인 확인 없이 무언가를 바꾸는가 */
function 창구검사(파일, 글) {
  const r = 상대(파일);
  const 사이트창구 = /(^|\/)api\/[^/_][^/]*\.m?js$/.test(r);
  const 넥스트창구 = /app\/api\/.*route\.ts$/.test(r);
  if (!사이트창구 && !넥스트창구) return;
  const 바꿈 = 넥스트창구 ? /export\s+(async\s+)?function\s+(POST|PUT|PATCH|DELETE)\b|export\s+const\s+(POST|PUT|PATCH|DELETE)\b/.test(글) : /method\s*(===|!==|==|!=)\s*['"](POST|PUT|PATCH|DELETE)['"]|case\s+['"](POST|PUT|PATCH|DELETE)['"]/.test(글);
  if (!바꿈) return;
  if (/status\(\s*410|답\(res,\s*410/.test(글)) return; // 닫힌 창구
  const 로그인봄 = /(지금사람|쿠키읽기|currentUser|getSession|getCurrentUser|session|세션|관리자인가|CRON_SECRET|authorization|표받기|token|도장|로그인|requireUser|whoami|me\(|cavebuild_session|tribe_session|sso|서명|signature|hmac|verify)/i.test(글);
  if (!로그인봄) 적기("높음", "로그인 확인 없이 바꾸는 창구", 파일, 0, "POST · DELETE 같은 「바꾸는」 요청을 받는데, 누가 보냈는지 확인하는 코드가 안 보여요. 아무나 부를 수 있을지 몰라요.", "누가 보냈는지(로그인 · 관리자 · 비밀 열쇠) 먼저 확인하세요. 일부러 열어 둔 것이면 괜찮아요.");
}

/** 배포 묶음 · git 에 새는 파일 */
function 새는파일검사(뿌리) {
  const 위험이름 = /(^\.env(\..*)?$|\.(db|sqlite3?|sql|pem|key|p12|pfx|bak|dump)$|^id_rsa|^\.git$|^\.npmrc$|^secrets?\.(json|ya?ml)$|^dev\.(err\.)?log$)/i;
  const 배포곳 = [];
  const out = path.join(뿌리, "cloudflare", "out");
  if (fs.existsSync(out)) for (const d of fs.readdirSync(out)) 배포곳.push(path.join(out, d, "public"));
  for (const p of [path.join(뿌리, "web", "public"), path.join(뿌리, "web", ".open-next", "assets")]) 배포곳.push(p);
  const 돌기 = (폴더) => {
    if (!fs.existsSync(폴더)) return;
    for (const e of fs.readdirSync(폴더, { withFileTypes: true })) {
      const p = path.join(폴더, e.name);
      if (위험이름.test(e.name)) 적기("위험", "배포 파일에 비밀 파일", p, 0, `「${e.name}」 이 인터넷에 올라가는 폴더에 들어 있어요. 누구나 주소만 알면 내려받아요.`, "이 파일을 지우고, 묶는 스크립트(cloudflare/build.mjs)가 빼도록 하세요. 안에 열쇠가 있었다면 새로 발급하세요.");
      if (e.isDirectory() && e.name !== "node_modules") 돌기(p);
      // 배포 묶음 안 코드에 박힌 열쇠
      else if (e.isFile() && /\.(m?js|html?|json)$/.test(e.name) && fs.statSync(p).size < 3_000_000) {
        const 글 = fs.readFileSync(p, "utf8");
        for (const [꼴, 무엇] of 열쇠꼴) {
          const m = 꼴.exec(글);
          if (m) 적기("위험", "배포 파일에 비밀 열쇠", p, 글.slice(0, m.index).split("\n").length, `${무엇}가 인터넷에 올라가는 파일에 들어 있어요.`, "열쇠를 새로 발급하고, 그 값이 화면 파일로 들어가지 않게 하세요.", 가려(m[0]));
        }
      }
    }
  };
  배포곳.forEach(돌기);

  // git 에 올라간 비밀 파일
  try {
    const 목록 = execSync("git ls-files", { cwd: 뿌리, encoding: "utf8", maxBuffer: 64 * 1024 * 1024, stdio: ["ignore", "pipe", "ignore"] }).split("\n").filter(Boolean);
    for (const f of 목록) {
      const 이름 = f.split("/").pop();
      if (위험이름.test(이름) && !/\.env\.(example|sample|template)$/i.test(이름) && !/(^|\/)migrations\//.test(f))
        적기("위험", "git 에 비밀 파일", path.join(뿌리, f), 0, `「${f}」 가 git 에 올라가 있어요. GitHub 에 올리면 누구나 봐요 (지워도 기록에 남아요).`, "git rm --cached 로 빼고 .gitignore 에 넣으세요. 안에 열쇠가 있었다면 새로 발급하세요.");
    }
    const 무시 = fs.existsSync(path.join(뿌리, ".gitignore")) ? fs.readFileSync(path.join(뿌리, ".gitignore"), "utf8") : "";
    if (!/\.env/.test(무시)) 적기("높음", ".gitignore 에 .env 없음", path.join(뿌리, ".gitignore"), 0, ".env 가 .gitignore 에 없어서 실수로 git 에 올라갈 수 있어요.", ".gitignore 에 .env* 를 넣으세요.");
  } catch {
    /* git 이 아닌 폴더 */
  }
}

/** 방패가 달렸는가 */
function 방패검사(뿌리) {
  const 빌드 = path.join(뿌리, "cloudflare", "build.mjs");
  const 블로그 = path.join(뿌리, "web", "cloudflare-worker.mjs");
  for (const f of [빌드, 블로그]) {
    if (!fs.existsSync(f)) continue;
    if (!/감싸기|shield/.test(fs.readFileSync(f, "utf8")))
      적기("보통", "🛡 방패가 아직 안 달림", f, 0, "이 Worker 입구에는 아직 TRIBE 방패가 없어요 — 사이트 전체 IP 횟수 제한 · 공격 글 막기 · 보안 머리글이 없어요.", "해킹 방지 프로그램의 `node 설치.mjs` 로 붙이세요 (README 참고).");
  }
}

/** npm audit */
function npm검사(뿌리) {
  for (const d of [뿌리, path.join(뿌리, "web")]) {
    if (!fs.existsSync(path.join(d, "package-lock.json"))) continue;
    let j;
    try {
      j = JSON.parse(execSync("npm audit --json --omit=dev", { cwd: d, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 64 * 1024 * 1024 }));
    } catch (e) {
      try {
        j = JSON.parse(e.stdout);
      } catch {
        continue;
      }
    }
    for (const [이름, v] of Object.entries(j.vulnerabilities || {})) {
      const 등 = v.severity === "critical" ? "위험" : v.severity === "high" ? "높음" : v.severity === "moderate" ? "보통" : "참고";
      적기(등, "알려진 구멍이 있는 꾸러미", path.join(d, "package.json"), 0, `${이름} (${v.severity}) — ${(v.via || []).map((x) => (typeof x === "string" ? x : x.title)).filter(Boolean).slice(0, 2).join(" / ")}`, v.fixAvailable ? "npm audit fix 로 고칠 수 있어요." : "새 판이 나올 때까지 지켜보세요.");
    }
  }
}

/* ───────────────────────── 돌리기 ───────────────────────── */

const 시작 = Date.now();
let 본파일 = 0;
for (const 뿌리 of 대상들) {
  if (!fs.existsSync(뿌리)) {
    console.log("⚠️  폴더가 없어요:", 뿌리);
    continue;
  }
  뿌리지금 = 뿌리;
  console.log("🔍 검사하는 중:", 뿌리);
  for (const 파일 of 훑기(뿌리)) {
    let 글;
    try {
      if (fs.statSync(파일).size > 2_000_000) continue;
      글 = fs.readFileSync(파일, "utf8");
    } catch {
      continue;
    }
    본파일++;
    const 줄들 = 글.split(/\r?\n/);
    비밀검사(파일, 글, 줄들);
    if (/\.(m?js|cjs|ts|tsx|jsx|html?)$/.test(파일)) {
      코드검사(파일, 글, 줄들);
      창구검사(파일, 글);
    }
  }
  새는파일검사(뿌리);
  방패검사(뿌리);
  if (npm도) npm검사(뿌리);
}

/* ───────────────────────── 보고서 ───────────────────────── */

const 순서 = ["위험", "높음", "보통", "참고"];
찾은것.sort((a, b) => 순서.indexOf(a.등급) - 순서.indexOf(b.등급) || a.위치.localeCompare(b.위치));
const 셈 = Object.fromEntries(순서.map((g) => [g, 찾은것.filter((f) => f.등급 === g).length]));
// 같은 종류는 3번까지만 깎는다 (한 가지 버릇이 수십 곳에 있어도 점수가 0 이 되지 않게)
const 깎은수 = {};
const 점수 = Math.max(0, 100 - 찾은것.reduce((s, f) => ((깎은수[f.종류] = (깎은수[f.종류] || 0) + 1) <= 3 ? s + 등급[f.등급].점 : s), 0));
const 판정 = 셈.위험 ? "🚨 바로 고쳐야 할 것이 있어요" : 셈.높음 ? "⚠️ 고치면 좋은 것이 있어요" : "✅ 큰 구멍은 안 보여요";

console.log(`\n${판정}  — 보안 점수 ${점수}/100  (파일 ${본파일}개 · ${((Date.now() - 시작) / 1000).toFixed(1)}초)`);
console.log(순서.map((g) => `${등급[g].표} ${g} ${셈[g]}`).join("   "));
const 종류별 = {};
for (const f of 찾은것) (종류별[f.등급 + "|" + f.종류] ||= []).push(f);
for (const [k, 들] of Object.entries(종류별)) {
  const [등, 종류] = k.split("|");
  console.log(`\n${등급[등].표} ${종류} (${들.length})`);
  for (const f of 들.slice(0, 6)) console.log(`   ${f.위치}${f.조각 ? "  ·  " + f.조각.slice(0, 90) : ""}`);
  if (들.length > 6) console.log(`   … 그리고 ${들.length - 6}곳 더 (보고서 참고)`);
}

const 보고서폴더 = path.join(프로그램, "보고서");
fs.mkdirSync(보고서폴더, { recursive: true });
const 때 = new Date();
fs.writeFileSync(path.join(보고서폴더, "보고서.json"), JSON.stringify({ 때: 때.toISOString(), 대상: 대상들.map((d) => path.basename(d)), 파일수: 본파일, 점수, 셈, 찾은것 }, null, 2));

const 이스 = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const 줄들html = 찾은것
  .map(
    (f) => `<tr data-g="${f.등급}"><td><span class="tag" style="--c:${등급[f.등급].색}">${등급[f.등급].표} ${f.등급}</span></td>
<td><b>${이스(f.종류)}</b><div class="loc">${이스(f.대상)} · ${이스(f.위치)}</div>${f.조각 ? `<pre>${이스(f.조각)}</pre>` : ""}</td>
<td>${이스(f.설명)}</td><td class="fix">${이스(f.고치기)}</td></tr>`,
  )
  .join("\n");
const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>🔍 TRIBE 보안 검사 보고서</title>
<style>
:root{color-scheme:dark}*{box-sizing:border-box}body{margin:0;background:#0b0f17;color:#e6edf3;font:14px/1.6 system-ui,"Malgun Gothic",sans-serif}
header{padding:32px 24px 8px;max-width:1200px;margin:auto}h1{margin:0;font-size:26px}.sub{color:#8b98a5}
.cards{display:flex;gap:12px;flex-wrap:wrap;max-width:1200px;margin:16px auto;padding:0 24px}
.card{flex:1;min-width:140px;background:#111823;border:1px solid #243041;border-radius:14px;padding:16px}
.card .n{font-size:30px;font-weight:700}.score .n{color:${점수 >= 80 ? "#52c41a" : 점수 >= 50 ? "#f6c343" : "#ff4d4f"}}
.bar{max-width:1200px;margin:8px auto;padding:0 24px;display:flex;gap:8px;flex-wrap:wrap}
button{background:#111823;color:#e6edf3;border:1px solid #243041;border-radius:999px;padding:6px 14px;cursor:pointer}button.on{background:#1f6feb;border-color:#1f6feb}
main{max-width:1200px;margin:auto;padding:8px 24px 48px}table{width:100%;border-collapse:collapse}
td{vertical-align:top;padding:12px 10px;border-bottom:1px solid #1d2633}td:first-child{white-space:nowrap}
.tag{border:1px solid var(--c);color:var(--c);border-radius:999px;padding:2px 10px;font-size:12px}
.loc{color:#7cc4ff;font-family:ui-monospace,Consolas,monospace;font-size:12px;word-break:break-all}
pre{margin:6px 0 0;background:#0d1117;border:1px solid #1d2633;border-radius:8px;padding:6px 8px;white-space:pre-wrap;word-break:break-all;font-size:12px;color:#c9d1d9}
.fix{color:#9be9a8}footer{color:#6e7b88;text-align:center;padding:24px}
</style></head><body>
<header><h1>🔍 TRIBE 보안 검사 보고서</h1><div class="sub">${이스(때.toLocaleString("ko-KR"))} · ${이스(대상들.map((d) => path.basename(d)).join(", "))} · 파일 ${본파일}개 · ${이스(판정)}</div></header>
<div class="cards"><div class="card score"><div>보안 점수</div><div class="n">${점수}<small>/100</small></div></div>
${순서.map((g) => `<div class="card"><div>${등급[g].표} ${g}</div><div class="n" style="color:${등급[g].색}">${셈[g]}</div></div>`).join("")}</div>
<div class="bar"><button class="on" data-f="">모두</button>${순서.map((g) => `<button data-f="${g}">${등급[g].표} ${g}</button>`).join("")}</div>
<main><table><tbody>${줄들html || `<tr><td colspan="4">찾은 것이 없어요 🎉</td></tr>`}</tbody></table></main>
<footer>🛡 TRIBE 해킹 방지 프로그램 — 코드는 읽기만 했어요. 비밀 열쇠는 앞 8글자만 보여요.</footer>
<script>document.querySelectorAll("button").forEach(b=>b.onclick=()=>{document.querySelectorAll("button").forEach(x=>x.classList.toggle("on",x===b));document.querySelectorAll("tr[data-g]").forEach(r=>r.style.display=!b.dataset.f||r.dataset.g===b.dataset.f?"":"none")})</script>
</body></html>`;
fs.writeFileSync(path.join(보고서폴더, "보고서.html"), html);
console.log(`\n📄 보고서: ${path.join(보고서폴더, "보고서.html")}`);
process.exitCode = 셈.위험 ? 2 : 0;
