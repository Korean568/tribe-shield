/**
 * 🔍 TRIBE 검사기 — TRIBE 코드를 훑어서 해커가 노릴 만한 곳을 찾아 보고서로 낸다.
 *
 *   node 검사기/scan.mjs                    ← ../블로그 (TRIBE) 를 검사
 *   node 검사기/scan.mjs <폴더> [<폴더> …]   ← 다른 폴더도
 *   node 검사기/scan.mjs --npm              ← npm audit (알려진 구멍 있는 꾸러미) 도 같이
 *   node 검사기/scan.mjs <폴더> --대상 블로그  ← 이름을 정해서 (Actions 처럼 폴더 이름이 다를 때)
 *   node 검사기/scan.mjs --lang en          ← 9개 말 (ko en ja zh fr de ru pt ar) — 없으면 컴퓨터 말
 *
 * 결과: 화면 + 보고서/보고서.html · 보고서/보고서.json
 *   🔴 위험  — 지금 바로 고쳐야 할 것 (비밀 열쇠가 코드에 · 배포 파일에 .env …)
 *   🟠 높음  — 해킹에 쓰일 수 있는 것 (SQL 주입 꼴 · 로그인 확인 없는 창구 …)
 *   🟡 보통  — 조심할 것 (innerHTML · 찍어보기 막기 없음 …)
 *   🔵 참고  — 알아 두면 좋은 것
 *
 * 코드는 하나도 안 고친다. 읽기만 한다. 비밀 열쇠는 보고서에 앞 몇 글자만 찍는다.
 * 보이는 글은 모두 말/<말>.json 사전에서 온다 (scan.<종류>.title · why · fix).
 */
import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { 열쇠꼴, 가려 } from "./열쇠꼴.mjs";
import { 말정하기, 옮기개, 등급열쇠 } from "../말/말.mjs";

const 여기 = path.dirname(fileURLToPath(import.meta.url));
const 프로그램 = path.resolve(여기, "..");
const 인자 = process.argv.slice(2);
const t = 옮기개(말정하기(인자)); // --lang 은 여기서 빠진다
/** 값이 붙는 옵션을 꺼낸다 (--확인함 games3d/home.js 처럼) */
function 꺼내기(...이름들) {
  const i = 인자.findIndex((a) => 이름들.includes(a));
  if (i < 0) return "";
  const v = 인자[i + 1] || "";
  인자.splice(i, 2);
  return v;
}
const 확인넣기 = {
  파일: 꺼내기("--확인함", "--reviewed").split(path.sep).join("/"),
  종류: 꺼내기("--종류", "--kind"),
  까닭: 꺼내기("--까닭", "--reason"),
  누가: 꺼내기("--누가", "--by"),
};
/** --대상 블로그 — 검사한 곳의 이름 (확인함.json 의 대상과 맞춘다 · Actions 에서는 폴더 이름이 다르니까) */
const 정한이름 = 꺼내기("--대상", "--name");
const 이름 = (뿌리) => 정한이름 || path.basename(뿌리);
const npm도 = 인자.includes("--npm");
const 폴더들 = 인자.filter((a) => !a.startsWith("--"));
const 대상들 = (폴더들.length ? 폴더들 : [path.resolve(프로그램, "..", "블로그")]).map((p) => path.resolve(p));

const 등급 = {
  위험: { 점: 15, 표: "🔴", 색: "#ff4d4f" },
  높음: { 점: 6, 표: "🟠", 색: "#ff9f43" },
  보통: { 점: 2, 표: "🟡", 색: "#f6c343" },
  참고: { 점: 0, 표: "🔵", 색: "#4dabf7" },
};
const 등이름 = (g) => t(등급열쇠[g]);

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
/**
 * 종류 = 사전 열쇠 이름 (scan.<종류>.title · .why · .fix). 값 = 글 속 {자리}에 들어갈 것 ("@key.aws" 는 그것도 옮김).
 * 고침 을 주면 scan.<종류>.<고침> 을 고치는 법으로 쓴다.
 */
function 적기(등, 종류, 파일, 줄, 값 = {}, 조각 = "", 고침 = "fix") {
  const 위치 = 파일 ? 상대(파일) + (줄 ? ":" + 줄 : "") : "";
  if (찾은것.some((f) => f.위치 === 위치 && f.종류 === 종류)) return;
  찾은것.push({
    등급: 등,
    종류,
    값,
    고침,
    제목: t(`scan.${종류}.title`, 값),
    설명: t(`scan.${종류}.why`, 값),
    고치기: t(`scan.${종류}.${고침}`, 값),
    대상: 이름(뿌리지금),
    위치,
    조각: 조각.trim().slice(0, 160),
  });
}

function 비밀검사(파일, 글, 줄들) {
  const 이름 = path.basename(파일);
  const env파일 = 이름.startsWith(".env");
  줄들.forEach((줄, i) => {
    if (줄.length > 2000) return;
    for (const [꼴, 무엇] of 열쇠꼴) {
      const m = 꼴.exec(줄);
      if (!m) continue;
      if (env파일) continue; // .env 에 있는 것은 정상 — 대신 git · 배포에 새는지 따로 본다
      적기("위험", "secret_in_code", 파일, i + 1, { what: "@key." + 무엇 }, 줄.replace(m[0], 가려(m[0])));
    }
    // 이름이 비밀번호 · 열쇠인데 값이 글자로 박힌 것
    const g = /\b(password|passwd|secret|api[_-]?key|access[_-]?token|auth[_-]?token|client[_-]?secret)\s*[:=]\s*['"`]([^'"`\s]{10,})['"`]/i.exec(줄);
    if (g && !env파일 && !/(example|placeholder|xxxx|your[_-]|여기에|\$\{|process\.env|changeme|dummy|test)/i.test(g[2]) && !/\.(md|txt)$/i.test(이름)) {
      적기("높음", "hardcoded_secret", 파일, i + 1, { name: g[1] }, 줄.replace(g[2], 가려(g[2])));
    }
  });
}

function 코드검사(파일, 글, 줄들) {
  const r = 상대(파일);
  const 서버 = /(^|\/)(api|app\/api|lib|scripts|cloudflare|actions)\//.test(r) || /route\.ts$/.test(r);
  const 화면 = /\.(html?|jsx|tsx)$/.test(파일) || (!서버 && /\.m?js$/.test(파일));

  줄들.forEach((줄, i) => {
    const n = i + 1;
    const 다듬 = 줄.trim();
    if (다듬.startsWith("//") || 다듬.startsWith("*") || 다듬.startsWith("/*")) return;

    // ── SQL 주입 ──
    // 글자가 박힌 SQL(표 만들기 같은 것)은 괜찮다 — ${…} · + 로 값을 이어 붙일 때만
    if (/\$(query|execute)RawUnsafe\s*\(/.test(줄) && /\$\{|\+\s*[\wㄱ-힝]/.test(줄들.slice(i, i + 25).join("\n").split(/`\s*\)/)[0]))
      적기(/(^|\/)scripts\//.test(r) ? "참고" : "높음", "sql_raw_unsafe", 파일, n, {}, 줄);
    if (/\.(query|unsafe)\s*\(\s*(`[^`]*\$\{|['"][^'"]*['"]\s*\+)/.test(줄)) 적기("높음", "sql_concat", 파일, n, {}, 줄);
    if (/\b(sql|db\(\))\s*\(\s*(`[^`]*\$\{|['"][^'"]*['"]\s*\+)/.test(줄)) 적기("높음", "sql_call", 파일, n, {}, 줄);

    // ── XSS ──
    // t("재생") 같은 번역 · 글자 덩어리는 벗겨 내고, 남은 변수가 있을 때만
    const 벗긴줄 = 줄
      .replace(/\b(t|tr|TRIBE_I18N\.t)\(\s*(["'])[^"']*\2\s*\)/g, '""')
      .replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, '""')
      .replace(/`(?:\\.|[^`\\])*`/g, (m) => (/\$\{(?!\s*(t|esc|escape|이스)\()/.test(m) ? "${x}" : '""'));
    if (/\.(innerHTML|outerHTML)\s*\+?=/.test(벗긴줄) && /(\$\{x\}|\+\s*[A-Za-z_$\u3131-\uD79D(]|=\s*[A-Za-z_$\u3131-\uD79D][\w$\u3131-\uD79D.]*\s*[;)]?\s*$)/.test(벗긴줄.split(/innerHTML|outerHTML/)[1] || "") && !/(escape|esc\(|이스\(|이스케이프|글자만|sanitize|DOMPurify)/i.test(줄))
      적기("보통", "xss_innerhtml", 파일, n, {}, 줄);
    if (/insertAdjacentHTML\s*\(/.test(줄) && /(\$\{|\+)/.test(줄) && !/(escape|esc\(|sanitize)/i.test(줄)) 적기("보통", "xss_insert_adjacent", 파일, n, {}, 줄);
    if (/document\.write\s*\(/.test(줄)) 적기("보통", "xss_document_write", 파일, n, {}, 줄);
    if (/dangerouslySetInnerHTML/.test(줄) && !/(sanitize|DOMPurify|escape|JSON\.stringify)/i.test(줄)) 적기("보통", "xss_dangerously", 파일, n, {}, 줄);
    if (/(^|[^.\w])eval\s*\(|new\s+Function\s*\(/.test(줄)) 적기("참고", "code_eval", 파일, n, {}, 줄);

    // ── 위험한 무작위 ──
    if (/Math\.random\s*\(/.test(줄) && /(token|session|secret|password|code|nonce|salt|표|비번|코드|열쇠|도장)/i.test(줄) && 서버) 적기("높음", "weak_random", 파일, n, {}, 줄);

    // ── 쿠키 · CORS ──
    if (/httpOnly\s*:\s*false/i.test(줄)) 적기("보통", "cookie_no_httponly", 파일, n, {}, 줄);
    if (/secure\s*:\s*false/i.test(줄)) 적기("보통", "cookie_no_secure", 파일, n, {}, 줄);
    if (/document\.cookie\s*=/.test(줄) && /(sid|session|token|auth)/i.test(줄)) 적기("높음", "cookie_from_page", 파일, n, {}, 줄);
    if (/access-control-allow-origin['"]?\s*[,:]\s*['"]\*['"]/i.test(줄) && /access-control-allow-credentials/i.test(글)) 적기("높음", "cors_star_credentials", 파일, n, {}, 줄);
    if (/access-control-allow-origin['"]?\s*[,:]\s*(req\.headers\.origin|origin|request\.headers\.get\(\s*['"]origin)/i.test(줄) && !/(includes|has\(|허용|allow|TRIBE_사이트|test\()/i.test(글))
      적기("높음", "cors_reflect", 파일, n, {}, 줄);

    // ── 열린 이동 (open redirect) ──
    if (서버 && /(res\.redirect|redirect)\s*\(\s*(req\.query|searchParams\.get|물음\(|req\.body)/.test(줄)) 적기("보통", "open_redirect", 파일, n, {}, 줄);

    // ── 화면에 남은 열쇠 이름 ──
    if (화면 && /process\.env\.(?!NEXT_PUBLIC_|NODE_ENV)[A-Z_]*(SECRET|KEY|TOKEN|PASSWORD|DATABASE_URL)/.test(줄) && /\.(html?)$/.test(파일)) 적기("높음", "secret_name_in_page", 파일, n, {}, 줄);
  });

  // ── 비밀번호 찍어보기 막기 ── (여기서 바로 적지 않고, 다 훑은 뒤 「부르는 쪽」까지 보고 정한다)
  if (/bcrypt\.compare\s*\(/.test(글) && 서버 && !path.basename(파일).startsWith("_") && !잠금말.test(글))
    찍기후보.push({ 파일, 줄: 줄들.findIndex((l) => /bcrypt\.compare/.test(l)) + 1, 이름들: [...글.matchAll(/export\s+(?:async\s+)?(?:function|const)\s+([\p{L}\p{N}_$]+)/gu)].map((m) => m[1]) });
  if (/^\s*import\b/m.test(글)) 코드들.set(파일, 글);
}

const 잠금말 = /(_try|attempt|횟수|limit|잠금|쉼|lock|rate|찍어보기|tries)/i;
let 찍기후보 = [];
let 코드들 = new Map();
/**
 * 비밀번호를 맞춰 보는 함수(예: TRIBE로그인 · verifyPassword)는 그 함수를 「부르는 쪽」에서 막는 일이 많다.
 * 그 파일을 가져다(import) 그 함수를 부르는 파일 중에 잠금(login-lock 같은)이 있는 곳이 있으면 막은 것으로 본다.
 */
function 찍기정리() {
  for (const h of 찍기후보) {
    const 모듈 = path.basename(h.파일).replace(/\.[^.]+$/, "");
    const 가져옴 = new RegExp(`from\\s+['"][^'"]*\\b${모듈.replace(/[.*+?^${}()|[\]\\-]/g, "\\$&")}(\\.[mc]?[jt]sx?)?['"]`);
    const 막음 = [...코드들].some(([f, 글]) => f !== h.파일 && 가져옴.test(글) && h.이름들.some((n) => 글.includes(n + "(")) && 잠금말.test(글));
    if (!막음) 적기("보통", "no_bruteforce_limit", h.파일, h.줄);
  }
  찍기후보 = [];
  코드들 = new Map();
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
  if (!로그인봄) 적기("높음", "api_no_auth", 파일, 0);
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
      if (위험이름.test(e.name)) 적기("위험", "deploy_secret_file", p, 0, { name: e.name });
      if (e.isDirectory() && e.name !== "node_modules") 돌기(p);
      // 배포 묶음 안 코드에 박힌 열쇠
      else if (e.isFile() && /\.(m?js|html?|json)$/.test(e.name) && fs.statSync(p).size < 3_000_000) {
        const 글 = fs.readFileSync(p, "utf8");
        for (const [꼴, 무엇] of 열쇠꼴) {
          const m = 꼴.exec(글);
          if (m) 적기("위험", "deploy_secret_key", p, 글.slice(0, m.index).split("\n").length, { what: "@key." + 무엇 }, 가려(m[0]));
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
      if (위험이름.test(이름) && !/\.env\.(example|sample|template)$/i.test(이름) && !/(^|\/)migrations\//.test(f)) 적기("위험", "git_secret_file", path.join(뿌리, f), 0, { file: f });
    }
    const 무시 = fs.existsSync(path.join(뿌리, ".gitignore")) ? fs.readFileSync(path.join(뿌리, ".gitignore"), "utf8") : "";
    if (!/\.env/.test(무시)) 적기("높음", "gitignore_no_env", path.join(뿌리, ".gitignore"), 0);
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
    if (!/감싸기|shield/.test(fs.readFileSync(f, "utf8"))) 적기("보통", "shield_missing", f, 0);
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
      const via = (v.via || []).map((x) => (typeof x === "string" ? x : x.title)).filter(Boolean).slice(0, 2).join(" / ");
      적기(등, "npm_vuln", path.join(d, "package.json"), 0, { name: 이름, severity: v.severity, via }, "", v.fixAvailable ? "fix" : "fix_wait");
    }
  }
}

/* ───────────────────────── 돌리기 ───────────────────────── */

const 시작 = Date.now();
let 본파일 = 0;
for (const 뿌리 of 대상들) {
  if (!fs.existsSync(뿌리)) {
    console.log("⚠️ ", t("scan.ui.no_folder", { path: 뿌리 }));
    continue;
  }
  뿌리지금 = 뿌리;
  console.log("🔍", t("scan.ui.scanning", { path: 뿌리 }));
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
  찍기정리();
  새는파일검사(뿌리);
  방패검사(뿌리);
  if (npm도) npm검사(뿌리);
}

/* ───────────────────────── 사람이 확인함 ───────────────────────── */
/**
 * 검사기/확인함.json — 사람이 읽어 보고 「괜찮다」고 한 것. 점수에서 빼고 따로 보여 준다.
 * 줄 번호가 아니라 그 줄의 글(조각)로 맞춘다. 줄이 옮겨져도 그대로 맞고, 같은 파일에 새로 생긴 것은 다시 걸린다.
 *   node 검사기/scan.mjs --확인함 games3d/home.js --까닭 "사람 글은 GB.esc 로 escape" [--종류 xss_innerhtml] [--누가 이름]
 */
const 확인파일 = path.join(여기, "확인함.json");
const 확인목록 = fs.existsSync(확인파일) ? JSON.parse(fs.readFileSync(확인파일, "utf8")) : [];
const 지문 = (f) => createHash("sha1").update(f.종류 + "\n" + (f.조각 || "")).digest("hex").slice(0, 12);
const 파일만 = (위치) => 위치.replace(/:\d+$/, "");
const 맞는확인 = (f) => 확인목록.find((e) => e.대상 === f.대상 && e.종류 === f.종류 && e.파일 === 파일만(f.위치) && (!e.조각 || e.조각.includes(지문(f))));

if (확인넣기.파일) {
  if (!확인넣기.까닭) {
    console.log("\n⚠️ ", t("scan.ui.need_reason"));
    process.exit(1);
  }
  const 넣을것 = 찾은것.filter((f) => 파일만(f.위치) === 확인넣기.파일 && (!확인넣기.종류 || f.종류 === 확인넣기.종류) && !맞는확인(f));
  const 묶음 = {};
  for (const f of 넣을것) (묶음[f.대상 + "|" + f.종류] ||= []).push(f);
  for (const 들 of Object.values(묶음)) {
    const 있던 = 확인목록.find((e) => e.대상 === 들[0].대상 && e.종류 === 들[0].종류 && e.파일 === 확인넣기.파일 && e.조각);
    const 지문들 = 들.map(지문);
    if (있던) 있던.조각 = [...new Set([...있던.조각, ...지문들])];
    else 확인목록.push({ 대상: 들[0].대상, 종류: 들[0].종류, 파일: 확인넣기.파일, 조각: 지문들, 까닭: 확인넣기.까닭, 누가: 확인넣기.누가 || "", 때: new Date().toISOString().slice(0, 10) });
  }
  fs.writeFileSync(확인파일, JSON.stringify(확인목록, null, 2) + "\n");
  console.log("\n✔ ", 넣을것.length ? t("scan.ui.reviewed_added", { n: 넣을것.length, file: 확인넣기.파일 }) : t("scan.ui.reviewed_none", { file: 확인넣기.파일 }));
}

for (const f of 찾은것) {
  const e = 맞는확인(f);
  if (e) f.확인 = { 까닭: e.까닭, 누가: e.누가, 때: e.때 };
}
// 목록에 있는데 이제 안 나오는 것 (고쳐졌거나 줄이 바뀜) — 지금 검사한 대상 것만 센다
const 검사한대상 = new Set(대상들.map(이름));
const 안나옴 = 확인목록.filter((e) => 검사한대상.has(e.대상)).reduce((n, e) => n + (e.조각 ? e.조각.filter((c) => ![...찾은것].some((f) => f.확인 && f.대상 === e.대상 && 파일만(f.위치) === e.파일 && 지문(f) === c)).length : 0), 0);
const 확인한것 = 찾은것.filter((f) => f.확인);
const 남은것 = 찾은것.filter((f) => !f.확인);

/* ───────────────────────── 보고서 ───────────────────────── */

const 순서 = ["위험", "높음", "보통", "참고"];
찾은것.sort((a, b) => !!a.확인 - !!b.확인 || 순서.indexOf(a.등급) - 순서.indexOf(b.등급) || a.위치.localeCompare(b.위치));
남은것.sort((a, b) => 순서.indexOf(a.등급) - 순서.indexOf(b.등급) || a.위치.localeCompare(b.위치));
const 셈 = Object.fromEntries(순서.map((g) => [g, 남은것.filter((f) => f.등급 === g).length]));
// 같은 종류는 3번까지만 깎는다 (한 가지 버릇이 수십 곳에 있어도 점수가 0 이 되지 않게). 사람이 확인한 것은 안 깎는다
const 깎은수 = {};
const 점수 = Math.max(0, 100 - 남은것.reduce((s, f) => ((깎은수[f.종류] = (깎은수[f.종류] || 0) + 1) <= 3 ? s + 등급[f.등급].점 : s), 0));
const 판정 = 셈.위험 ? "🚨 " + t("scan.ui.verdict_critical") : 셈.높음 ? "⚠️ " + t("scan.ui.verdict_high") : "✅ " + t("scan.ui.verdict_ok");
const 초 = ((Date.now() - 시작) / 1000).toFixed(1);

console.log(`\n${판정}  — ${t("scan.ui.summary", { score: 점수, files: 본파일, sec: 초 })}`);
console.log(순서.map((g) => `${등급[g].표} ${등이름(g)} ${셈[g]}`).join("   "));
const 종류별 = {};
for (const f of 남은것) (종류별[f.등급 + "|" + f.종류] ||= []).push(f);
for (const [k, 들] of Object.entries(종류별)) {
  const [등] = k.split("|");
  console.log(`\n${등급[등].표} ${들[0].제목} (${들.length})`);
  for (const f of 들.slice(0, 6)) console.log(`   ${f.위치}${f.조각 ? "  ·  " + f.조각.slice(0, 90) : ""}`);
  if (들.length > 6) console.log("   " + t("scan.ui.more", { n: 들.length - 6 }));
}
if (확인한것.length) console.log("\n✔ " + t("scan.ui.reviewed_n", { n: 확인한것.length }));
if (안나옴) console.log("ℹ️  " + t("scan.ui.reviewed_stale", { n: 안나옴 }));

const 보고서폴더 = path.join(프로그램, "보고서");
fs.mkdirSync(보고서폴더, { recursive: true });
const 때 = new Date();
fs.writeFileSync(path.join(보고서폴더, "보고서.json"), JSON.stringify({ 때: 때.toISOString(), 말: t.말, 대상: 대상들.map(이름), 파일수: 본파일, 점수, 셈, 확인수: 확인한것.length, 찾은것 }, null, 2));

const 이스 = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const 줄들html = 찾은것
  .map(
    (f) => `<tr data-g="${f.확인 ? "확인" : f.등급}"${f.확인 ? ' class="ok"' : ""}><td><span class="tag" style="--c:${f.확인 ? "#8b98a5" : 등급[f.등급].색}">${f.확인 ? "✔ " + 이스(t("scan.ui.reviewed")) : 등급[f.등급].표 + " " + 이스(등이름(f.등급))}</span></td>
<td><b>${이스(f.제목)}</b><div class="loc">${이스(f.대상)} · ${이스(f.위치)}</div>${f.조각 ? `<pre dir="ltr">${이스(f.조각)}</pre>` : ""}</td>
<td>${이스(f.설명)}</td><td class="fix">${f.확인 ? `✔ ${이스(f.확인.까닭)}<div class="loc">${이스([f.확인.누가, f.확인.때].filter(Boolean).join(" · "))}</div>` : 이스(f.고치기)}</td></tr>`,
  )
  .join("\n");
const html = `<!doctype html><html lang="${t.말}" dir="${t.rtl ? "rtl" : "ltr"}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>🔍 ${이스(t("scan.ui.report_title"))}</title>
<style>
:root{color-scheme:dark}*{box-sizing:border-box}body{margin:0;background:#0b0f17;color:#e6edf3;font:14px/1.6 system-ui,"Malgun Gothic",sans-serif}
header{padding:32px 24px 8px;max-width:1200px;margin:auto}h1{margin:0;font-size:26px}.sub{color:#8b98a5}
.cards{display:flex;gap:12px;flex-wrap:wrap;max-width:1200px;margin:16px auto;padding:0 24px}
.card{flex:1;min-width:140px;background:#111823;border:1px solid #243041;border-radius:14px;padding:16px}
.card .n{font-size:30px;font-weight:700}.score .n{color:${점수 >= 80 ? "#52c41a" : 점수 >= 50 ? "#f6c343" : "#ff4d4f"}}
.bar{max-width:1200px;margin:8px auto;padding:0 24px;display:flex;gap:8px;flex-wrap:wrap}
button{background:#111823;color:#e6edf3;border:1px solid #243041;border-radius:999px;padding:6px 14px;cursor:pointer}button.on{background:#1f6feb;border-color:#1f6feb}
main{max-width:1200px;margin:auto;padding:8px 24px 48px}table{width:100%;border-collapse:collapse}
td{vertical-align:top;padding:12px 10px;border-bottom:1px solid #1d2633;text-align:start}td:first-child{white-space:nowrap}
.tag{border:1px solid var(--c);color:var(--c);border-radius:999px;padding:2px 10px;font-size:12px}
.loc{color:#7cc4ff;font-family:ui-monospace,Consolas,monospace;font-size:12px;word-break:break-all;direction:ltr;unicode-bidi:isolate}
pre{margin:6px 0 0;background:#0d1117;border:1px solid #1d2633;border-radius:8px;padding:6px 8px;white-space:pre-wrap;word-break:break-all;font-size:12px;color:#c9d1d9;text-align:left}
.fix{color:#9be9a8}tr.ok{opacity:.6}footer{color:#6e7b88;text-align:center;padding:24px}
</style></head><body>
<header><h1>🔍 ${이스(t("scan.ui.report_title"))}</h1><div class="sub">${이스(때.toLocaleString(t.지역))} · ${이스(대상들.map(이름).join(", "))} · ${이스(t("scan.ui.files", { n: 본파일 }))} · ${이스(판정)}</div></header>
<div class="cards"><div class="card score"><div>${이스(t("scan.ui.score"))}</div><div class="n">${점수}<small>/100</small></div></div>
${순서.map((g) => `<div class="card"><div>${등급[g].표} ${이스(등이름(g))}</div><div class="n" style="color:${등급[g].색}">${셈[g]}</div></div>`).join("")}</div>
<div class="bar"><button class="on" data-f="">${이스(t("scan.ui.all"))}</button>${순서.map((g) => `<button data-f="${g}">${등급[g].표} ${이스(등이름(g))}</button>`).join("")}${확인한것.length ? `<button data-f="확인">✔ ${이스(t("scan.ui.reviewed"))} ${확인한것.length}</button>` : ""}</div>
<main><table><tbody>${줄들html || `<tr><td colspan="4">${이스(t("scan.ui.none"))} 🎉</td></tr>`}</tbody></table></main>
<footer>🛡 ${이스(t("scan.ui.footer"))}</footer>
<script>document.querySelectorAll("button").forEach(b=>b.onclick=()=>{document.querySelectorAll("button").forEach(x=>x.classList.toggle("on",x===b));document.querySelectorAll("tr[data-g]").forEach(r=>r.style.display=!b.dataset.f||r.dataset.g===b.dataset.f?"":"none")})</script>
</body></html>`;
fs.writeFileSync(path.join(보고서폴더, "보고서.html"), html);
console.log("\n📄", t("scan.ui.report", { path: path.join(보고서폴더, "보고서.html") }));
process.exitCode = 셈.위험 ? 2 : 0;
