/**
 * 🛡 TRIBE 방패 — TRIBE 사이트 입구(Cloudflare Worker · Pages _worker.js)를 한 겹 감싸는 해킹 막이.
 *
 *   import { 감싸기 } from "./shield.js";
 *   export default 감싸기({ async fetch(request, env, ctx) { ... } }, { 사이트: "tribetv" });
 *
 * 하는 일 (위에서부터 차례로 본다 — 하나라도 걸리면 거기서 멈추고 403 · 429 를 돌려준다)
 *   ① 갇힌 IP        — 공격을 여러 번 한 IP 는 잠깐 가둔다 (+ SHIELD_BLOCK_IPS 로 영영 막기)
 *   ② 이상한 방식     — TRACE · CONNECT 같은 요청 방식
 *   ③ 해킹 도구       — sqlmap · nikto · nuclei 같은 「훑개」 이름표(User-Agent)
 *   ④ 숨은 · 위험 파일 — /.env · /.git · /wp-admin · *.php · *.sql · dev.db …
 *   ⑤ 경로 넘기       — ../ · %2e%2e · 널 글자 · 줄바꿈 끼우기(CRLF)
 *   ⑥ 공격 글         — 주소 물음(?…=…)에 든 SQL 주입 · XSS · 명령 주입 · Log4Shell
 *   ⑦ 남의 사이트 요청 — 로그인 쿠키를 들고 TRIBE 밖 사이트에서 보낸 POST (CSRF)
 *   ⑧ 너무 큰 몸통    — 올리기 창구가 아닌데 큰 몸통
 *   ⑨ 횟수 제한       — 한 IP 가 너무 자주 (로그인 · 가입은 더 빡빡하게)
 *   그리고 나가는 답에 보안 머리글을 붙인다 (nosniff · HSTS · frame-ancestors · Referrer-Policy …)
 *
 * 몸통(글 · 코드 본문)은 기본으로 안 본다. TRIBE CODE · EDITOR · STUDIO 는 몸통에
 * <script> · SQL 같은 글자가 「정상으로」 들어가기 때문이다. 몸통 안 공격은 창구 쪽에서
 * 이미 막고 있다 (SQL 은 모두 db()`…${값}` 꼴 — 값이 따로 가서 주입이 안 된다).
 *
 * 기억은 Worker 한 개(isolate) 안에서만 한다 — Cloudflare 는 요청을 여러 곳으로 나누니,
 * 횟수 제한은 「대충」이다. 진짜로 정확히 세려면 Cloudflare 의 횟수 제한(ratelimits)을
 * SHIELD_RL 로 묶어 주면 그것도 같이 쓴다 (README 참고).
 *
 * 의존하는 것 없음 — Cloudflare Workers 와 Node 18+ 에서 그대로 돈다.
 */

/* ───────────────────────── 설정 ───────────────────────── */

/** TRIBE 사이트 주소 (web/lib/tribe-login.ts 의 TRIBE_사이트 와 맞춘다) */
const TRIBE이름들 = ["tribehome", "tribecode", "tribetv", "tribemusic", "tribe-gametopia", "tribe-art", "tribe-editor", "tribe-video", "tribe-studio", "tribe-login", "tribe-signup", "tribeblog"];
export const TRIBE출처 = [
  ...TRIBE이름들.flatMap((n) => [`https://${n}.pages.dev`, `https://${n}.zombie-killer-match.workers.dev`]),
  "https://korean568.github.io", // 케이브빌드 게임 · 허브
];

export const 기본설정 = {
  /** "막기" — 걸리면 막는다 · "지켜보기" — 막지 않고 기록만 (처음 켤 때 며칠 이걸로 두면 안전) */
  모드: "막기",
  /** 기록에 찍힐 이름 */
  사이트: "tribe",
  /** 로그인 쿠키를 들고 POST 해도 되는 곳 (자기 자신은 늘 된다) */
  허용출처: TRIBE출처,
  /** 이 주소들은 ⑥ 공격 글 검사를 건너뛴다 (정규식) — 예: 글 검색에 SQL 얘기를 쓰는 곳 */
  검사안함: [],
  횟수: {
    /** 보통 요청: 1분에 IP 하나당 (학교 와이파이는 여러 명이 IP 하나라 넉넉하게) */
    보통: { 창: 60_000, 한도: 1200 },
    /** 로그인 · 가입 · 비번 찾기: 10분에 IP 하나당 */
    로그인: { 창: 10 * 60_000, 한도: 60 },
    /** 공격으로 막힌 것이 10분에 이만큼 쌓이면 → 가두기 */
    누적: { 창: 10 * 60_000, 한도: 8 },
    /** 가두는 시간 */
    가두기: 15 * 60_000,
  },
  몸통: {
    /** 올리기 창구가 아닌 곳의 몸통 한도 */
    보통: 8 * 1024 * 1024,
    /** 올리기 창구 (영상 · 음악 · 그림) */
    올리기: 200 * 1024 * 1024,
  },
  /** 나가는 답에 보안 머리글을 붙일지 */
  보안머리글: true,
  /** SHIELD_REQUIRE_PASS 를 켜도 증표 없이 되는 /api 쓰기 (정규식) — 예: 봇 · 웹훅 받는 곳 */
  증표면제: [],
  /** 다른 사이트가 우리 화면을 <iframe> 으로 못 띄우게 (TRIBE 끼리는 된다) */
  틀막기: true,
};

/* ───────────────────────── 규칙 ───────────────────────── */

/** ③ 해킹 도구 이름표 */
const 훑개 = /(sqlmap|nikto|nmap|masscan|zgrab|nuclei|acunetix|nessus|openvas|wpscan|dirbuster|gobuster|dirsearch|feroxbuster|ffuf|wfuzz|hydra|medusa|havij|w3af|arachni|skipfish|whatweb|jaeles|xsstrike|commix|netsparker|burpcollaborator|interactsh)/i;

/** ② 받는 요청 방식 */
const 되는방식 = new Set(["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"]);

/** ④ 숨은 · 위험 파일 (주소 경로) */
const 위험경로 = [
  [/(^|\/)\.(?!well-known(\/|$))[^/]*(\/|$)/i, "숨은 파일 (.env · .git …)"],
  [/\.(php\d?|phtml|asp|aspx|ashx|jsp|jspx|cgi|pl|sql|bak|old|orig|swp|sqlite3?|db|mdb|log|pem|key|p12|pfx|ini|conf|cfg|yml|yaml|toml|tar|tgz|gz|zip|7z|rar)$/i, "위험한 파일 종류"],
  // 어디에 있든 막는 것 (TRIBE 에 없는 남의 프로그램)
  [/(^|\/)(wp-admin|wp-login|wp-content|wp-includes|xmlrpc|phpmyadmin|cgi-bin|vendor\/phpunit|jmx-console|HNAP1|node_modules)(\/|\.|$)/i, "남의 프로그램 관리 화면 찾기"],
  // 맨 앞에 올 때만 막는 것 — /u/console 같은 사람 이름 · 글 주소는 지나가게
  [/^\/(pma|adminer|server-status|server-info|actuator|manager|solr|owa|autodiscover|boaform|console|telescope|_profiler|elmah|backups?|prisma|db-setup\.mjs|dev-server\.mjs|package(-lock)?\.json|wrangler\.(toml|jsonc?)|vercel\.json|dev\.db|id_rsa|htpasswd|web\.config|docker-compose)(\/|\.|$)/i, "속 파일 찾기"],
];

/** ⑤ 경로 넘기 · 끼우기 (날것 주소 + 풀어 본 주소 둘 다 본다) */
const 넘기 = [
  [/(\.\.|%2e%2e|%252e%252e|\.%2e|%2e\.)([\/\\]|%2f|%5c|%252f|$)/i, "경로 넘기 (../)"],
  [/%00|\x00/, "널 글자 끼우기"],
  [/%0d|%0a|\r|\n/i, "줄바꿈 끼우기 (CRLF)"],
];

/** ⑥ 공격 글 (주소 물음의 이름 · 값 하나하나에) */
const 공격글 = [
  // SQL 주입
  [/\bunion\b[\s\S]{0,40}\bselect\b/i, "SQL 주입 (UNION SELECT)"],
  [/['"`]\s*\)?\s*(or|and|\|\|)\s+\(?\s*['"`]?[\w@.]+['"`]?\s*(=|<>|!=|<|>|\blike\b)/i, "SQL 주입 (' OR 1=1)"],
  [/['"`]\s*\)?\s*(or|and)\s+(true|false|not\s)/i, "SQL 주입 (' OR TRUE)"],
  [/['"`]\s*\)?\s*;?\s*(--(\s|$)|#\s*$|\/\*)/, "SQL 주입 (주석으로 자르기)"],
  [/;\s*(drop|delete|insert|update|truncate|alter|create|grant|exec|execute|shutdown)\s/i, "SQL 주입 (; DROP …)"],
  [/\b(pg_sleep|sleep|benchmark|waitfor\s+delay|dbms_pipe|pg_read_file|load_file|into\s+(out|dump)file|xp_cmdshell)\b\s*[('"]/i, "SQL 주입 (시간 끌기 · 파일 읽기)"],
  [/\b(information_schema|pg_catalog|pg_shadow|sqlite_master|sys\.tables|mysql\.user)\b/i, "SQL 주입 (표 목록 훔쳐보기)"],
  // XSS
  [/<\s*\/?\s*(script|iframe|frame|object|embed|svg|math|base|meta|link|style|form|img|video|audio|body|details|marquee|template)\b/i, "XSS (HTML 태그 끼우기)"],
  [/(^|[\s"'`<>\/=;(])on[a-z]{3,20}\s*=/i, "XSS (on…= 이벤트)"],
  [/^\s*(javascript|vbscript|livescript|data\s*:\s*text\/html)\s*:/i, "XSS (javascript: 주소)"],
  [/\b(javascript|vbscript)\s*:/i, "XSS (javascript: 주소)"],
  [/(document\s*\.\s*(cookie|domain|write)|window\s*\.\s*location|\balert\s*\(|\bprompt\s*\(|\beval\s*\(|String\.fromCharCode|fetch\s*\(\s*['"`]https?:)/i, "XSS (스크립트 실행)"],
  // 명령 주입 · 템플릿 · Log4Shell
  // 「cat 영상」 같은 검색은 지나가게 — 앞에 ; | ` $( 가 붙었을 때만
  [/([;|`]|&&|\$\()\s*(cat|ls|id|whoami|uname|wget|curl|bash|sh|zsh|nc|ncat|python3?|perl|powershell|cmd)\b/i, "명령 주입"],
  [/\$\{\s*(jndi|env|sys|java|lower|upper|::-)/i, "Log4Shell (${jndi:…})"],
  [/\{\{[\s\S]{0,40}(constructor|__proto__|config|self|request|cycler|lipsum)[\s\S]{0,40}\}\}/i, "템플릿 주입 ({{ … }})"],
  [/(__proto__|constructor\s*\[|constructor\.prototype)/i, "프로토타입 오염"],
  [/^(file|gopher|dict|ldap|jar|php|expect|phar):\/\//i, "이상한 주소 꼴 (file:// …)"],
  [/(169\.254\.169\.254|metadata\.google\.internal|100\.100\.100\.200)/i, "서버 속 주소 찾기 (SSRF)"],
];

/** 로그인 · 가입 · 비번 찾기 길 — 찍어보기(무차별 대입)를 막으려고 더 빡빡하게 센다
 *  (TRIBE BLOG 는 Next server action 이라 /login · /signup 화면 주소로 POST 한다.
 *   games/api/code.js 는 TRIBE CODE 코드 저장이라 여기 넣으면 안 된다) */
const 로그인길 = /^\/(login|signup|forgot|reset|recover)(\/|$)|^\/api\/(.*\/)?(login|signup|recover|reset|forgot|sso)(\/|$)/i;
/** 올리기 길 — 몸통이 커도 된다 (블로그 /api/upload 25MB · 사이트 /api/upload?part= 20MB 조각 · 게임토피아 게임 HTML) */
const 올리기길 = /^\/api\/(.*\/)?(upload|publish|cavebuild|code|projects|animate|tidy)(\/|$)/i;

/* ───────────────────────── 기억 (Worker 하나 안) ───────────────────────── */

const 셈 = new Map(); // "종류|IP" → { 시작, 수 }
const 갇힘 = new Map(); // IP → 풀리는 때
export const 통계 = { 본것: 0, 막은것: 0, 지켜본것: 0, 종류: {} };

function 세기(열쇠, 창, 지금) {
  let x = 셈.get(열쇠);
  if (!x || 지금 - x.시작 >= 창) {
    x = { 시작: 지금, 수: 0 };
    셈.set(열쇠, x);
  }
  x.수++;
  if (셈.size > 20000) 치우기(지금);
  return x;
}

function 치우기(지금) {
  for (const [k, v] of 셈) if (지금 - v.시작 > 15 * 60_000) 셈.delete(k);
  for (const [k, v] of 갇힘) if (v <= 지금) 갇힘.delete(k);
}

/** 시험할 때 기억을 비운다 */
export function 기억비우기() {
  셈.clear();
  갇힘.clear();
  Object.assign(통계, { 본것: 0, 막은것: 0, 지켜본것: 0, 종류: {} });
}

/* ───────────────────────── 돕는 것 ───────────────────────── */

/** %xx 를 여러 번 풀어 본다 (%253C → %3C → <) — 깨진 꼴이면 거기서 멈춘다 */
function 풀기(글) {
  let 지금 = String(글 ?? "");
  for (let i = 0; i < 3; i++) {
    let 다음;
    try {
      다음 = decodeURIComponent(지금.replace(/\+/g, " "));
    } catch {
      다음 = 지금.replace(/\+/g, " ");
    }
    if (다음 === 지금) break;
    지금 = 다음;
  }
  // 전각 꼴(＜ ＞ ＇)로 돌려 쓰는 것도 잡는다
  return 지금.normalize("NFKC");
}

function IP(request) {
  const h = request.headers;
  return h.get("cf-connecting-ip") || h.get("x-real-ip") || (h.get("x-forwarded-for") || "").split(",")[0].trim() || "알수없음";
}

/**
 * 진짜 IP. tribe-login · tribe-signup 「창문」은 TRIBE BLOG 를 대신 불러 주니, 블로그 쪽에서는
 * 모든 사람이 창문 IP 하나로 보인다 → 로그인 횟수 제한이 모두에게 한꺼번에 걸린다.
 * 그래서 창문이 진짜 IP 를 x-tribe-shield-ip 에 적고, 둘만 아는 SHIELD_PROXY_KEY 를 같이 보낸다.
 * 열쇠가 맞을 때만 믿는다 (아무나 머리글로 IP 를 속이지 못하게).
 */
export function 진짜IP(request, env = {}) {
  const 열쇠 = env.SHIELD_PROXY_KEY;
  if (열쇠 && request.headers.get("x-tribe-shield-key") === 열쇠) {
    const 적힌 = request.headers.get("x-tribe-shield-ip");
    if (적힌) return 적힌.trim().slice(0, 64);
  }
  return IP(request);
}

/** 창문(대신 불러 주는 Worker)이 블로그로 보낼 머리글에 진짜 IP 를 적는다 */
export function 창문머리(request, env, 머리) {
  머리.delete("x-tribe-shield-ip");
  머리.delete("x-tribe-shield-key");
  if (env && env.SHIELD_PROXY_KEY) {
    머리.set("x-tribe-shield-ip", IP(request));
    머리.set("x-tribe-shield-key", env.SHIELD_PROXY_KEY);
  }
  return 머리;
}

const 사건번호 = () => Date.now().toString(36).toUpperCase() + "-" + Math.random().toString(36).slice(2, 6).toUpperCase();

function 걸림(이유, 종류, 상태 = 403, 더 = {}) {
  return { 이유, 종류, 상태, ...더 };
}

/* ───────────────────────── 검사 ───────────────────────── */

/**
 * 요청 하나를 본다. 괜찮으면 null, 걸리면 { 이유, 종류, 상태 }.
 * (몸통은 읽지 않는다 — 창구가 그대로 읽을 수 있게)
 */
export function 검사(request, 설정 = 기본설정, 지금 = Date.now(), ip = IP(request)) {
  const 횟수 = { ...기본설정.횟수, ...(설정.횟수 || {}) };
  const 방식 = request.method.toUpperCase();
  const 날주소 = request.url;
  let u;
  try {
    u = new URL(날주소);
  } catch {
    return 걸림("주소 꼴이 이상해요", "이상한 주소", 400);
  }

  // ① 갇힌 IP
  const 영영 = 설정.막을IP || [];
  if (영영.includes(ip)) return 걸림("막힌 IP 예요", "막힌 IP");
  const 풀림 = 갇힘.get(ip);
  if (풀림 && 풀림 > 지금) return 걸림("공격이 여러 번 보여서 잠깐 막았어요", "갇힌 IP", 403, { 다시: Math.ceil((풀림 - 지금) / 1000) });

  // ② 이상한 방식
  if (!되는방식.has(방식)) return 걸림(`${방식} 요청은 안 받아요`, "이상한 요청 방식", 405);

  // ③ 해킹 도구
  const 이름표 = request.headers.get("user-agent") || "";
  const 도구 = 훑개.exec(이름표);
  if (도구) return 걸림(`해킹 도구(${도구[1]})예요`, "해킹 도구");
  for (const [k, v] of request.headers) {
    if (/\$\{\s*jndi/i.test(v) || /\$\{\s*jndi/i.test(풀기(v))) return 걸림(`머리글 ${k} 에 Log4Shell 공격`, "Log4Shell");
  }

  // ④ 숨은 · 위험 파일
  const 경로 = 풀기(u.pathname);
  for (const [꼴, 이름] of 위험경로) if (꼴.test(경로)) return 걸림(`${이름}: ${경로.slice(0, 80)}`, "위험 경로", 404);

  // ⑤ 경로 넘기 · 끼우기 — URL 이 ../ 를 미리 풀어 버리니 날것 주소도 같이 본다
  const 날경로물음 = 날주소.replace(/^[a-z]+:\/\/[^/]+/i, "");
  for (const [꼴, 이름] of 넘기) if (꼴.test(날경로물음) || 꼴.test(경로)) return 걸림(이름, "경로 넘기", 400);

  // ⑥ 공격 글 — 주소 물음의 이름 · 값 하나하나
  const 건너뛰기 = (설정.검사안함 || []).some((r) => r.test(u.pathname));
  if (!건너뛰기) {
    for (const [k, v] of u.searchParams) {
      for (const 글 of [풀기(k), 풀기(v)]) {
        if (!글) continue;
        for (const [꼴, 이름] of 공격글) {
          if (꼴.test(글)) return 걸림(`${이름}: ${k}=${글.slice(0, 80)}`, 이름.split(" (")[0]);
        }
      }
    }
  }

  // ⑦ 남의 사이트 요청 (CSRF) — 쿠키를 들고, 바꾸는 요청을, TRIBE 밖에서
  if (!["GET", "HEAD", "OPTIONS"].includes(방식) && request.headers.get("cookie")) {
    const 출처 = request.headers.get("origin");
    const 사이트 = request.headers.get("sec-fetch-site");
    const 허용 = new Set([u.origin, ...(설정.허용출처 || [])]);
    const 로컬 = (o) => /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(o);
    if (출처 && 출처 !== "null" && !허용.has(출처) && !로컬(출처)) return 걸림(`TRIBE 밖(${출처.slice(0, 60)})에서 온 요청`, "CSRF");
    if (출처 === "null" && 사이트 === "cross-site") return 걸림("출처를 숨긴 남의 사이트 요청", "CSRF");
  }

  // ⑧ 너무 큰 몸통
  const 몸통 = { ...기본설정.몸통, ...(설정.몸통 || {}) };
  const 길이 = Number(request.headers.get("content-length") || 0);
  const 한도 = 올리기길.test(u.pathname) ? 몸통.올리기 : 몸통.보통;
  if (길이 > 한도) return 걸림(`몸통이 너무 커요 (${Math.round(길이 / 1024 / 1024)}MB)`, "너무 큰 몸통", 413);

  // ⑨ 횟수 제한
  const 보통 = 세기("보통|" + ip, 횟수.보통.창, 지금);
  if (보통.수 > 횟수.보통.한도) return 걸림("요청이 너무 잦아요", "너무 잦음", 429, { 다시: Math.ceil((보통.시작 + 횟수.보통.창 - 지금) / 1000), 횟수만: true });
  if (로그인길.test(u.pathname) && 방식 === "POST") {
    const 로그인 = 세기("로그인|" + ip, 횟수.로그인.창, 지금);
    if (로그인.수 > 횟수.로그인.한도) return 걸림("로그인 · 가입을 너무 많이 했어요 (비밀번호 찍어보기 막기)", "로그인 찍어보기", 429, { 다시: Math.ceil((로그인.시작 + 횟수.로그인.창 - 지금) / 1000), 횟수만: true });
  }
  return null;
}

/** 공격으로 막힌 것을 센다 — 쌓이면 그 IP 를 가둔다 (횟수 제한으로 막힌 것은 안 센다) */
function 누적(ip, 설정, 지금) {
  const 횟수 = { ...기본설정.횟수, ...(설정.횟수 || {}) };
  const x = 세기("누적|" + ip, 횟수.누적.창, 지금);
  if (x.수 >= 횟수.누적.한도) {
    갇힘.set(ip, 지금 + 횟수.가두기);
    return true;
  }
  return false;
}

/* ───────────────────────── 답 ───────────────────────── */

/* ───────────────────────── 말 (TRIBE 9개 말) ─────────────────────────
 * TRIBE 와 같은 말 9가지 (web/lib/i18n/lang.ts 의 LANGS). 아랍어는 오른쪽에서 왼쪽으로.
 * 막힌 사람이 보는 말만 옮긴다 — 기록(wrangler tail)은 운영자가 보니 한국어 그대로.
 */
export const 말들 = ["ko", "en", "ja", "zh", "fr", "de", "ru", "pt", "ar"];
const 말 = {
  ko: { 제목: "TRIBE 방패가 이 요청을 막았어요", 공격: "해킹 시도처럼 보이는 요청이에요.", 잦음: "요청이 너무 잦아요. 조금 뒤에 다시 해 주세요.", 큼: "보낸 내용이 너무 커요.", 갇힘: "공격이 여러 번 보여서 잠깐 막았어요. 조금 뒤에 다시 해 주세요.", 증표: "「해커가 아닙니다」 확인이 필요해요. 화면을 새로 고쳐 주세요.", 도움: "잘못 막힌 것 같으면 운영자에게 사건 번호를 알려 주세요.", 번호: "사건 번호", 처음: "처음으로" },
  en: { 제목: "TRIBE Shield blocked this request", 공격: "This request looks like a hacking attempt.", 잦음: "Too many requests. Please try again in a moment.", 큼: "What you sent is too large.", 갇힘: "We saw several attacks from your connection, so it is blocked for a while. Please try again later.", 증표: "Please confirm “I'm not a hacker” first. Reload the page.", 도움: "If you think this is a mistake, send the incident number to the site admin.", 번호: "Incident number", 처음: "Back to home" },
  ja: { 제목: "TRIBE シールドがこのリクエストをブロックしました", 공격: "ハッキングの試みのようなリクエストです。", 잦음: "リクエストが多すぎます。少し待ってからもう一度お試しください。", 큼: "送信された内容が大きすぎます。", 갇힘: "攻撃が何度も見られたため、しばらくブロックしています。後でもう一度お試しください。", 증표: "「ハッカーではありません」の確認が必要です。ページを再読み込みしてください。", 도움: "誤ってブロックされたと思う場合は、管理者にインシデント番号をお知らせください。", 번호: "インシデント番号", 처음: "トップへ戻る" },
  zh: { 제목: "TRIBE 盾牌拦截了此请求", 공격: "此请求看起来像是黑客攻击。", 잦음: "请求过于频繁，请稍后再试。", 큼: "发送的内容太大了。", 갇힘: "检测到多次攻击，已暂时封锁。请稍后再试。", 증표: "需要先确认「我不是黑客」。请刷新页面。", 도움: "如果您认为这是误拦截，请将事件编号告知管理员。", 번호: "事件编号", 처음: "返回首页" },
  fr: { 제목: "Le bouclier TRIBE a bloqué cette requête", 공격: "Cette requête ressemble à une tentative de piratage.", 잦음: "Trop de requêtes. Veuillez réessayer dans un instant.", 큼: "Le contenu envoyé est trop volumineux.", 갇힘: "Plusieurs attaques ont été détectées, l’accès est donc bloqué pour un moment. Veuillez réessayer plus tard.", 증표: "Veuillez d’abord confirmer « Je ne suis pas un pirate ». Rechargez la page.", 도움: "Si vous pensez qu’il s’agit d’une erreur, communiquez le numéro d’incident à l’administrateur.", 번호: "Numéro d’incident", 처음: "Retour à l’accueil" },
  de: { 제목: "Der TRIBE-Schild hat diese Anfrage blockiert", 공격: "Diese Anfrage sieht nach einem Hackerangriff aus.", 잦음: "Zu viele Anfragen. Bitte versuchen Sie es gleich noch einmal.", 큼: "Der gesendete Inhalt ist zu groß.", 갇힘: "Es wurden mehrere Angriffe erkannt, daher ist der Zugang vorübergehend gesperrt. Bitte versuchen Sie es später erneut.", 증표: "Bitte bestätigen Sie zuerst „Ich bin kein Hacker“. Laden Sie die Seite neu.", 도움: "Wenn Sie glauben, dass dies ein Fehler ist, nennen Sie dem Administrator die Vorfallsnummer.", 번호: "Vorfallsnummer", 처음: "Zur Startseite" },
  ru: { 제목: "Щит TRIBE заблокировал этот запрос", 공격: "Этот запрос похож на попытку взлома.", 잦음: "Слишком много запросов. Попробуйте ещё раз чуть позже.", 큼: "Отправленные данные слишком большие.", 갇힘: "Мы заметили несколько атак, поэтому доступ временно заблокирован. Попробуйте позже.", 증표: "Сначала подтвердите «Я не хакер». Обновите страницу.", 도움: "Если вы считаете, что это ошибка, сообщите номер инцидента администратору.", 번호: "Номер инцидента", 처음: "На главную" },
  pt: { 제목: "O escudo TRIBE bloqueou esta solicitação", 공격: "Esta solicitação parece uma tentativa de invasão.", 잦음: "Muitas solicitações. Tente novamente em instantes.", 큼: "O conteúdo enviado é grande demais.", 갇힘: "Detectamos vários ataques, então o acesso foi bloqueado por um tempo. Tente novamente mais tarde.", 증표: "Confirme primeiro “Não sou um hacker”. Recarregue a página.", 도움: "Se achar que foi um engano, informe o número do incidente ao administrador.", 번호: "Número do incidente", 처음: "Voltar ao início" },
  ar: { 제목: "حظر درع TRIBE هذا الطلب", 공격: "يبدو هذا الطلب كمحاولة اختراق.", 잦음: "طلبات كثيرة جدًا. يُرجى المحاولة مرة أخرى بعد قليل.", 큼: "المحتوى المُرسَل كبير جدًا.", 갇힘: "رصدنا عدة هجمات، لذلك تم الحظر مؤقتًا. يُرجى المحاولة لاحقًا.", 증표: "يُرجى تأكيد «لست مخترقًا» أولًا. أعد تحميل الصفحة.", 도움: "إذا كنت تعتقد أن هذا خطأ، فأرسل رقم الحادثة إلى مسؤول الموقع.", 번호: "رقم الحادثة", 처음: "العودة إلى الصفحة الرئيسية" },
};

/**
 * 막힌 사람의 말 고르기. Worker 는 창고(DB)도 화면의 localStorage 도 못 보니
 *   ① 주소 ?lang=  ② TRIBE BLOG 쿠키 geulbeot.lang  ③ 브라우저 말(Accept-Language)  ④ 한국어
 */
export function 말고르기(request) {
  const 맞나 = (v) => (v && 말들.includes(v) ? v : null);
  let u;
  try {
    u = new URL(request.url);
  } catch {}
  const 물음 = 맞나((u && u.searchParams.get("lang") || "").slice(0, 2).toLowerCase());
  if (물음) return 물음;
  const 쿠키 = /(?:^|;\s*)geulbeot\.lang=([a-z]{2})/i.exec(request.headers.get("cookie") || "");
  if (쿠키 && 맞나(쿠키[1].toLowerCase())) return 쿠키[1].toLowerCase();
  const 브라우저 = (request.headers.get("accept-language") || "")
    .split(",")
    .map((s) => {
      const [태그, q] = s.trim().split(";q=");
      return { 말: 태그.slice(0, 2).toLowerCase(), q: q === undefined ? 1 : Number(q) || 0 };
    })
    .filter((x) => 말들.includes(x.말) && x.q > 0)
    .sort((a, b) => b.q - a.q)[0];
  return 브라우저 ? 브라우저.말 : "ko";
}

function 막는답(request, 걸린것, 번호) {
  const u = new URL(request.url);
  const 고른말 = 말고르기(request);
  const m = 말[고른말];
  const 까닭 = 걸린것.증표 ? m.증표 : /IP$/.test(걸린것.종류) ? m.갇힘 : 걸린것.상태 === 429 ? m.잦음 : 걸린것.상태 === 413 ? m.큼 : m.공격;
  const 머리 = { "cache-control": "no-store", "x-tribe-shield": 번호, "content-language": 고른말, vary: "Accept-Language, Cookie" };
  if (걸린것.다시) 머리["retry-after"] = String(걸린것.다시);
  if (u.pathname.startsWith("/api/") || (request.headers.get("accept") || "").includes("json")) {
    // error 는 그 사람의 말로 · kind 는 기계가 읽는 영어 이름 · 사건번호는 운영자에게 알려 줄 번호
    const kind = 걸린것.증표 ? "pass_required" : 걸린것.상태 === 429 ? "rate_limited" : 걸린것.상태 === 413 ? "too_large" : /IP$/.test(걸린것.종류) ? "ip_blocked" : "attack_blocked";
    return new Response(JSON.stringify({ error: `🛡 ${m.제목} — ${까닭}`, kind, 사건번호: 번호, incident: 번호, lang: 고른말 }), {
      status: 걸린것.상태,
      headers: { ...머리, "content-type": "application/json; charset=utf-8" },
    });
  }
  const 쪽 = `<!doctype html><html lang="${고른말}" dir="${고른말 === "ar" ? "rtl" : "ltr"}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>🛡 ${m.제목}</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0b0f17;color:#e6edf3;font-family:system-ui,"Malgun Gothic","Noto Sans","Noto Sans Arabic",sans-serif}
.k{max-width:440px;margin:16px;padding:32px;border:1px solid #30363d;border-radius:16px;background:#111823;text-align:center}
h1{font-size:22px;margin:8px 0}p{color:#9aa7b4;line-height:1.6}code{background:#1f2937;padding:2px 8px;border-radius:6px;direction:ltr;unicode-bidi:isolate}a{color:#7cc4ff}</style></head>
<body><div class="k"><div style="font-size:48px">🛡</div><h1>${m.제목}</h1>
<p>${까닭}<br>${m.도움}</p>
<p>${m.번호} <code>${번호}</code></p><p><a href="/">${m.처음}</a></p></div></body></html>`;
  return new Response(request.method === "HEAD" ? null : 쪽, { status: 걸린것.상태, headers: { ...머리, "content-type": "text/html; charset=utf-8" } });
}

/** 나가는 답에 보안 머리글을 붙인다 (이미 있으면 안 건드린다) */
export function 머리글붙이기(response, request, 설정 = 기본설정) {
  if (!response || response.status === 101 || response.webSocket) return response;
  let r;
  try {
    r = new Response(response.body, response); // 머리글을 고칠 수 있게 새로 만든다
  } catch {
    return response;
  }
  const h = r.headers;
  const 없으면 = (k, v) => {
    if (!h.has(k)) h.set(k, v);
  };
  없으면("x-content-type-options", "nosniff");
  없으면("referrer-policy", "strict-origin-when-cross-origin");
  없으면("strict-transport-security", "max-age=31536000");
  없으면("x-permitted-cross-domain-policies", "none");
  h.delete("x-powered-by");
  const 종류 = h.get("content-type") || "";
  if (설정.틀막기 !== false && 종류.includes("text/html")) {
    const 틀 = ["'self'", ...(설정.허용출처 || [])].join(" ");
    const csp = h.get("content-security-policy");
    if (!csp) h.set("content-security-policy", `frame-ancestors ${틀}; base-uri 'self'; object-src 'none'`);
    else if (!/frame-ancestors/i.test(csp)) h.set("content-security-policy", `${csp}; frame-ancestors ${틀}`);
  }
  // https 인데 Secure 가 빠진 쿠키에 붙여 준다
  if (new URL(request.url).protocol === "https:" && typeof h.getSetCookie === "function") {
    const 쿠키들 = h.getSetCookie();
    if (쿠키들.some((c) => !/;\s*secure/i.test(c))) {
      h.delete("set-cookie");
      for (const c of 쿠키들) h.append("set-cookie", /;\s*secure/i.test(c) ? c : c + "; Secure");
    }
  }
  return r;
}

/* ───────────────────────── 알리기 ───────────────────────── */

let 마지막알림 = 0;
let 쌓인알림 = [];

/** wrangler tail · Cloudflare 기록에 한 줄. SHIELD_WEBHOOK(디스코드 웹훅)이 있으면 30초에 한 번 모아서 보낸다 */
function 기록(사건, env, ctx) {
  console.log(JSON.stringify({ "🛡": "TRIBE 방패", ...사건 }));
  const 웹훅 = env && env.SHIELD_WEBHOOK;
  if (!웹훅 || 사건.횟수만) return;
  쌓인알림.push(사건);
  const 지금 = Date.now();
  if (지금 - 마지막알림 < 30_000) return;
  마지막알림 = 지금;
  const 보낼것 = 쌓인알림.splice(0, 쌓인알림.length).slice(-10);
  const 글 =
    `🛡 **TRIBE 방패** — ${보낼것.length}건 ${사건.모드 === "지켜보기" ? "(지켜보기)" : "막음"}\n` +
    보낼것.map((s) => `• \`${s.사건번호}\` ${s.사이트} · ${s.종류} · ${s.ip} · ${s.방식} ${s.경로.slice(0, 60)}${s.갇힘 ? " · 🔒 15분 가둠" : ""}`).join("\n");
  const p = fetch(웹훅, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ content: 글.slice(0, 1900) }) }).catch(() => {});
  if (ctx && ctx.waitUntil) ctx.waitUntil(p);
}

/* ───────────────────────── 해커가 아닙니다 (통과 증표) ─────────────────────────
 * 화면의 「☐ 해커가 아닙니다」(방패/gate.js)가 부르는 창구. 방패가 직접 답한다 (뒤의 Worker 는 모른다).
 *   GET  /api/_shield/challenge?mode=normal|slow  → 문제 (서명된 도전 + 어려움)
 *   POST /api/_shield/pass                         → 푼 답 + 브라우저 신호 → 통과 증표 (서명)
 * 브라우저 · 접속으로 보이는 것만 본다: ① 공격 기록 ② 해킹 도구 ③ 꾸민 브라우저 ④ 숨은 길(Tor · 데이터센터)
 *   · ① 은 거절 · ②③④ 가 수상하면 「다른 방법」(오래 걸리는 문제, 증표는 하루만)
 * 증표는 localStorage 에 두고 x-tribe-pass 머리글로 보낸다 (*.pages.dev 는 쿠키가 사이트를 못 넘는다).
 * 열쇠: SHIELD_PASS_KEY (없으면 SHIELD_PROXY_KEY). 둘 다 없으면 창구가 꺼진다 (화면은 그냥 들여보낸다).
 * SHIELD_REQUIRE_PASS="1" 이면 /api 쓰기(POST · PUT · PATCH · DELETE)에 증표가 있어야 한다.
 */
const 통과길 = /^\/api\/_shield\/(challenge|pass)$/;
export const 통과설정 = {
  /** 앞 0 비트 수 — 보통은 크롬북에서도 1초 안 · 다른 방법은 몇 초~수십 초 */
  어려움: { normal: 16, slow: 21 },
  /** 증표 수명 */
  수명: { normal: 30 * 24 * 3600_000, slow: 24 * 3600_000 },
  /** 도전을 풀 수 있는 시간 */
  도전수명: 10 * 60_000,
};
/** 데이터센터 · 클라우드 망 (사람 집 · 학교 · 폰 망이 아님) — Cloudflare 가 주는 request.cf.asn */
const 데이터센터 = new Set([16509, 14618, 8987, 15169, 396982, 19527, 8075, 14061, 16276, 24940, 63949, 20473, 31898, 45102, 37963, 132203, 45090, 12876, 51167, 9009, 60068, 212238, 136787, 53667, 46606, 36352, 55286, 209242]);
const 쓴도전 = new Map(); // 도전 → 끝나는 때 (한 도전으로 증표 하나만)

const 글로 = (s) => new TextEncoder().encode(s);
const b64u = (바이트) => btoa(String.fromCharCode(...new Uint8Array(바이트))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const b64u글 = (s) => b64u(글로(s));
const 글b64u = (s) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)));
const 열쇠캐시 = new Map();
async function 서명(열쇠, 글) {
  let k = 열쇠캐시.get(열쇠);
  if (!k) {
    k = await crypto.subtle.importKey("raw", 글로(열쇠), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
    열쇠캐시.set(열쇠, k);
  }
  return b64u(await crypto.subtle.sign("HMAC", k, 글로(글)));
}
const 같나 = (a, b) => {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
};
async function 서명묶기(열쇠, 몸) {
  const 앞 = b64u글(JSON.stringify(몸));
  return 앞 + "." + (await 서명(열쇠, 앞));
}
async function 서명풀기(열쇠, 글) {
  const [앞, 뒤] = String(글 || "").split(".");
  if (!앞 || !뒤 || !같나(뒤, await 서명(열쇠, 앞))) return null;
  try {
    return JSON.parse(글b64u(앞));
  } catch {
    return null;
  }
}
async function 해시16(s) {
  return b64u(await crypto.subtle.digest("SHA-256", 글로(s))).slice(0, 16);
}
async function 앞0비트(s) {
  const h = new Uint8Array(await crypto.subtle.digest("SHA-256", 글로(s)));
  let n = 0;
  for (const b of h) {
    if (b === 0) {
      n += 8;
      continue;
    }
    n += Math.clz32(b) - 24;
    break;
  }
  return n;
}
const 통과열쇠 = (env) => (env && (env.SHIELD_PASS_KEY || env.SHIELD_PROXY_KEY)) || "";

/** 접속으로 보이는 것 — { 공격, 도구, 꾸밈, 숨은길 } 각각 "ok" | "warn" | "bad" */
export function 접속살피기(request, ip, 지금 = Date.now()) {
  const h = request.headers;
  const 이름표 = h.get("user-agent") || "";
  const 결과 = { attack: "ok", tool: "ok", spoof: "ok", hidden: "ok" };
  const 까닭 = [];
  const 누 = 셈.get("누적|" + ip);
  const 풀림 = 갇힘.get(ip);
  const 최근 = 누 && 지금 - 누.시작 < 기본설정.횟수.누적.창 ? 누.수 : 0;
  // 갇혔거나 3번 넘게 막혔으면 거절 · 한두 번(주소를 잘못 친 것일 수도)이면 다른 방법
  if ((풀림 && 풀림 > 지금) || 최근 >= 3) {
    결과.attack = "bad";
    까닭.push("공격 기록");
  } else if (최근 > 0) {
    결과.attack = "warn";
    까닭.push("막힌 요청 " + 최근 + "번");
  }
  if (훑개.test(이름표) || /(curl|wget|python-requests|python-urllib|aiohttp|httpx|go-http-client|java\/|okhttp|libwww|scrapy|node-fetch|axios|undici|postman|insomnia|headlesschrome|phantomjs|puppeteer|playwright|selenium)/i.test(이름표) || !이름표) {
    결과.tool = 이름표 && 훑개.test(이름표) ? "bad" : "warn";
    까닭.push("도구 이름표");
  }
  const 크롬이라함 = /Chrome\/\d+/.test(이름표) && !/Edge\/\d+/.test(이름표);
  const https = new URL(request.url).protocol === "https:";
  if (!h.get("accept-language") || (크롬이라함 && https && !h.get("sec-ch-ua")) || (크롬이라함 && !h.get("sec-fetch-mode"))) {
    결과.spoof = "warn";
    까닭.push("브라우저 머리글이 안 맞음");
  }
  const cf = request.cf || {};
  if (cf.country === "T1" || 데이터센터.has(Number(cf.asn))) {
    결과.hidden = "warn";
    까닭.push(cf.country === "T1" ? "Tor" : `데이터센터 망 AS${cf.asn}`);
  }
  return { 결과, 까닭 };
}

/** 화면이 보낸 신호 — 자동 조종 · 머리 없는 브라우저 흔적 */
function 화면신호(s = {}) {
  const 까닭 = [];
  if (s.webdriver) 까닭.push("webdriver");
  if (s.headless) 까닭.push("headless");
  if (s.noLang) 까닭.push("말 목록 없음");
  if (s.uaMismatch) 까닭.push("이름표와 브라우저가 다름");
  return 까닭;
}

function 통과CORS(request, 설정) {
  const 출처 = request.headers.get("origin");
  const 로컬 = (o) => /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(o);
  const 허용 = 출처 && (출처 === new URL(request.url).origin || (설정.허용출처 || []).includes(출처) || 로컬(출처));
  return 허용 ? { "access-control-allow-origin": 출처, "access-control-allow-methods": "GET, POST", "access-control-allow-headers": "content-type", "access-control-max-age": "600", vary: "Origin" } : {};
}

/** /api/_shield/* 에 답한다 — 이 길이 아니면 null */
export async function 통과창구(request, env = {}, 설정 = 기본설정, ip = IP(request), 지금 = Date.now()) {
  const u = new URL(request.url);
  const 길 = 통과길.exec(u.pathname);
  if (!길) return null;
  const 머리 = { "cache-control": "no-store", "content-type": "application/json; charset=utf-8", ...통과CORS(request, 설정) };
  const 답 = (몸, 상태 = 200) => new Response(JSON.stringify(몸), { status: 상태, headers: 머리 });
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: 머리 });
  const 열쇠 = 통과열쇠(env);
  if (!열쇠) return 답({ off: true });
  const 살핌 = 접속살피기(request, ip, 지금);

  if (길[1] === "challenge" && request.method === "GET") {
    if (살핌.결과.attack === "bad" || 살핌.결과.tool === "bad") return 답({ deny: true, checks: 살핌.결과, incident: 사건번호() }, 403);
    const 수상 = Object.values(살핌.결과).includes("warn");
    const 방법 = u.searchParams.get("mode") === "slow" || 수상 ? "slow" : "normal";
    const c = await 서명묶기(열쇠, { r: b64u(crypto.getRandomValues(new Uint8Array(12))), t: 지금, d: 통과설정.어려움[방법], m: 방법 });
    return 답({ c, d: 통과설정.어려움[방법], mode: 방법, checks: 살핌.결과, need: 수상 && u.searchParams.get("mode") !== "slow" ? "slow" : undefined });
  }

  if (길[1] === "pass" && request.method === "POST") {
    let 몸 = {};
    try {
      몸 = JSON.parse((await request.text()).slice(0, 4000));
    } catch {}
    const 도전 = await 서명풀기(열쇠, 몸.c);
    if (!도전 || 지금 - 도전.t > 통과설정.도전수명 || 도전.t > 지금 + 60_000) return 답({ error: "bad_challenge" }, 400);
    for (const [k, v] of 쓴도전) if (v <= 지금) 쓴도전.delete(k);
    if (쓴도전.has(몸.c)) return 답({ error: "used_challenge" }, 400);
    if ((await 앞0비트(몸.c + ":" + String(몸.x ?? "").slice(0, 32))) < 도전.d) return 답({ error: "bad_work" }, 400);
    쓴도전.set(몸.c, 지금 + 통과설정.도전수명);
    if (살핌.결과.attack === "bad" || 살핌.결과.tool === "bad") return 답({ deny: true, checks: 살핌.결과, incident: 사건번호() }, 403);
    const 화면 = 화면신호(몸.s || {});
    if (화면.length) 살핌.결과.spoof = "warn";
    if (도전.m !== "slow" && (화면.length || Object.values(살핌.결과).includes("warn"))) return 답({ need: "slow", checks: 살핌.결과 });
    const 증표 = await 서명묶기(열쇠, { e: 지금 + 통과설정.수명[도전.m], m: 도전.m, u: await 해시16(request.headers.get("user-agent") || "") });
    return 답({ pass: 증표, exp: 지금 + 통과설정.수명[도전.m], mode: 도전.m, checks: 살핌.결과 });
  }
  return 답({ error: "method" }, 405);
}

/** x-tribe-pass 증표가 맞나 — 맞으면 그 안의 내용, 아니면 null */
export async function 증표확인(request, env = {}, 지금 = Date.now()) {
  const 열쇠 = 통과열쇠(env);
  if (!열쇠) return null;
  const 몸 = await 서명풀기(열쇠, request.headers.get("x-tribe-pass"));
  if (!몸 || !(몸.e > 지금)) return null;
  if (몸.u !== (await 해시16(request.headers.get("user-agent") || ""))) return null;
  return 몸;
}

/* ───────────────────────── 감싸기 ───────────────────────── */

/**
 * Worker 를 방패로 감싼다. fetch 말고 다른 것(scheduled 등)은 그대로 둔다.
 *
 * env 로 바꿀 수 있는 것 (wrangler secret / vars):
 *   SHIELD_MODE       "막기" | "지켜보기" ("block" · "watch" 도 됨)
 *   SHIELD_BLOCK_IPS  쉼표로 이은 IP — 영영 막기
 *   SHIELD_ALLOW_ORIGINS  쉼표로 이은 주소 — 허용출처에 더하기
 *   SHIELD_WEBHOOK    디스코드 웹훅 주소 — 막을 때 알림
 *   SHIELD_RL         Cloudflare ratelimits 묶음 (있으면 같이 씀)
 *   SHIELD_OFF        "1" 이면 방패를 끈다 (급할 때)
 *   SHIELD_PASS_KEY   「해커가 아닙니다」 증표 서명 열쇠 (없으면 SHIELD_PROXY_KEY)
 *   SHIELD_REQUIRE_PASS "1" 이면 /api 쓰기에 증표(x-tribe-pass)가 있어야 한다
 *   SHIELD_SCAN_KEY   우리 검사(GitHub Actions 바깥 검사)가 x-tribe-scan 머리글로 보내는 비밀 —
 *                     맞으면 막는 건 그대로 하되, 사건 기록 · 알림 · 가두기에서 뺀다 (가짜 사건이 쌓이지 않게)
 */
export function 감싸기(worker, 내설정 = {}) {
  const 바탕 = { ...기본설정, ...내설정 };
  return {
    ...worker,
    async fetch(request, env = {}, ctx = {}) {
      if (env.SHIELD_OFF === "1") return worker.fetch(request, env, ctx);
      const 설정 = { ...바탕 };
      if (env.SHIELD_MODE) 설정.모드 = /^(지켜보기|watch|report)$/i.test(env.SHIELD_MODE) ? "지켜보기" : "막기";
      if (env.SHIELD_BLOCK_IPS) 설정.막을IP = String(env.SHIELD_BLOCK_IPS).split(",").map((s) => s.trim()).filter(Boolean);
      if (env.SHIELD_ALLOW_ORIGINS) 설정.허용출처 = [...설정.허용출처, ...String(env.SHIELD_ALLOW_ORIGINS).split(",").map((s) => s.trim()).filter(Boolean)];

      const 지금 = Date.now();
      const ip = 진짜IP(request, env);
      통계.본것++;
      let 걸린것 = 검사(request, 설정, 지금, ip);

      // 「해커가 아닙니다」 증표 — 쓰기에 증표가 있어야 (켰을 때만)
      if (!걸린것 && env.SHIELD_REQUIRE_PASS === "1" && 통과열쇠(env) && !["GET", "HEAD", "OPTIONS"].includes(request.method.toUpperCase())) {
        const 길 = new URL(request.url).pathname;
        const 면제 = 통과길.test(길) || !길.startsWith("/api/") || (설정.증표면제 || []).some((r) => r.test(길));
        if (!면제 && !(await 증표확인(request, env, 지금))) 걸린것 = 걸림("「해커가 아닙니다」 증표가 없어요", "증표 없음", 403, { 횟수만: true, 증표: true });
      }

      // Cloudflare 횟수 제한 묶음이 있으면 그것도 (Worker 여러 개에 걸쳐 정확히 센다)
      if (!걸린것 && env.SHIELD_RL && typeof env.SHIELD_RL.limit === "function") {
        try {
          const { success } = await env.SHIELD_RL.limit({ key: ip });
          if (!success) 걸린것 = 걸림("요청이 너무 잦아요", "너무 잦음", 429, { 다시: 60, 횟수만: true });
        } catch {}
      }

      if (걸린것) {
        const u = new URL(request.url);
        // 우리 검사 요청이면 막기만 하고 기록 · 가두기는 안 한다
        const 우리검사 = !!env.SHIELD_SCAN_KEY && request.headers.get("x-tribe-scan") === env.SHIELD_SCAN_KEY;
        const 가둠 = !우리검사 && !걸린것.횟수만 && 걸린것.종류 !== "갇힌 IP" && 걸린것.종류 !== "막힌 IP" && 설정.모드 === "막기" && 누적(ip, 설정, 지금);
        const 번호 = 사건번호();
        통계.종류[걸린것.종류] = (통계.종류[걸린것.종류] || 0) + 1;
        const 사건 = {
          사건번호: 번호,
          때: new Date(지금).toISOString(),
          모드: 설정.모드,
          사이트: 설정.사이트,
          종류: 걸린것.종류,
          이유: 걸린것.이유,
          ip,
          나라: (request.cf && request.cf.country) || request.headers.get("cf-ipcountry") || "",
          방식: request.method,
          경로: u.pathname + u.search,
          이름표: (request.headers.get("user-agent") || "").slice(0, 120),
          갇힘: 가둠,
          횟수만: 걸린것.횟수만,
        };
        // 갇힌 IP 가 계속 두드리는 것까지 다 찍으면 기록이 넘친다 — 그건 조용히
        if (걸린것.종류 !== "갇힌 IP" && !우리검사) 기록(사건, env, ctx);
        if (설정.모드 === "막기") {
          통계.막은것++;
          return 막는답(request, 걸린것, 번호);
        }
        통계.지켜본것++;
      }

      const 통과답 = await 통과창구(request, env, 설정, ip, 지금);
      if (통과답) return 설정.보안머리글 ? 머리글붙이기(통과답, request, 설정) : 통과답;

      const 답 = await worker.fetch(request, env, ctx);
      return 설정.보안머리글 ? 머리글붙이기(답, request, 설정) : 답;
    },
  };
}

export { 감싸기 as shield };
export default 감싸기;
