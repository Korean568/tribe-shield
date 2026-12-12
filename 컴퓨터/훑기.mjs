/**
 * 🖥 컴퓨터 훑기 — TRIBE 를 만드는 이 컴퓨터가 털리면 TRIBE 도 털린다. 그래서 컴퓨터도 본다.
 *
 *   node 컴퓨터/훑기.mjs                 ← 먼저 물어본다 (예 / 아니오)
 *   node 컴퓨터/훑기.mjs --예             ← 허락한 것으로 (--yes 도 돼요)
 *   node 컴퓨터/훑기.mjs --아니오          ← 거절한 것으로 → 「바깥에서 TRIBE 사이트 검사」를 대신 한다 (--no)
 *   node 컴퓨터/훑기.mjs --예 --폴더 <경로> ← 훑을 폴더를 정한다 (기본: 바탕화면 · 문서 · 다운로드)
 *   node 컴퓨터/훑기.mjs --lang en         ← 9개 말 (ko en ja zh fr de ru pt ar) — 없으면 컴퓨터 말
 *   node 컴퓨터/훑기.mjs --ci              ← GitHub Actions 용: 컴퓨터는 안 보고 바깥 검사만, 늘 0 으로 끝냄
 *                                           (/api 를 찌르는 검사는 --api 를 줄 때만 · TRIBE_SCAN_KEY 가 있으면 x-tribe-scan 머리글로 보냄)
 *
 * 허락하면 (읽기만 한다 — 아무것도 안 바꾸고, 밖으로 아무것도 안 보낸다)
 *   ① 윈도우 보안   — 백신 · 실시간 보호 · 방화벽 · 사용자 계정 컨트롤 · 업데이트 · 화면 잠금
 *   ② 열린 문       — 같은 와이파이의 남이 들어올 수 있는 프로그램 (개발 서버 · DB · 원격 데스크톱)
 *   ③ 개발 도구 열쇠 — Cloudflare(wrangler) · GitHub · npm · SSH 열쇠가 어떻게 놓여 있나
 *   ④ 굴러다니는 비밀 — 바탕화면 · 문서 · 다운로드에 .env · 열쇠 파일 · 글 속 API 열쇠
 * 거절하면
 *   ⑤ 바깥에서 TRIBE 사이트 검사 — 해커가 보는 그대로: 보안 머리글 · /.env · /.git 이 새는지 · CORS
 *
 * 결과: 화면 + 보고서/컴퓨터.html (이 컴퓨터에만 남는다 — git 에 안 올라간다)
 * 보이는 글은 모두 말/<말>.json 사전에서 온다 (pc.<종류>.title · why · fix).
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import readline from "node:readline/promises";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { 열쇠꼴, 가려 } from "../검사기/열쇠꼴.mjs";
import { TRIBE출처 } from "../방패/shield.js";
import { 말정하기, 옮기개, 등급열쇠 } from "../말/말.mjs";

const 여기 = path.dirname(fileURLToPath(import.meta.url));
const 프로그램 = path.resolve(여기, "..");
const 집 = os.homedir();
const 윈도우 = process.platform === "win32";
const 인자 = process.argv.slice(2);
const t = 옮기개(말정하기(인자)); // --lang 은 여기서 빠진다
const CI = 인자.includes("--ci");
const 폴더자리 = 인자.indexOf("--폴더");
const 정한폴더 = 폴더자리 >= 0 ? 인자.slice(폴더자리 + 1).filter((a) => !a.startsWith("--")) : [];
/** --만 1,4  ← 몇 가지만 (1 윈도우 보안 · 2 열린 문 · 3 개발 도구 열쇠 · 4 굴러다니는 비밀) */
const 만자리 = 인자.indexOf("--만");
const 할것 = new Set(만자리 >= 0 ? String(인자[만자리 + 1] || "").split(/[,\s]+/).map(Number) : [1, 2, 3, 4]);
if (만자리 >= 0) 인자.splice(만자리 + 1, 1);

const 등급 = { 위험: { 점: 15, 표: "🔴", 색: "#ff4d4f" }, 높음: { 점: 6, 표: "🟠", 색: "#ff9f43" }, 보통: { 점: 2, 표: "🟡", 색: "#f6c343" }, 참고: { 점: 0, 표: "🔵", 색: "#4dabf7" }, 좋음: { 점: 0, 표: "🟢", 색: "#52c41a" } };
const 등이름 = (g) => t(등급열쇠[g]);
const 찾은것 = [];
/**
 * 묶음 = 1~5 (pc.sec.<묶음>). 종류 = 사전 열쇠 이름 (pc.<종류>.title · .why · .fix — why · fix 는 없어도 된다).
 * 고르기 = { why: "why_git" } 처럼 다른 설명 · 고치기 열쇠를 쓸 때.
 */
function 적기(등, 묶음, 종류, 위치 = "", 값 = {}, 조각 = "", 고르기 = {}) {
  const 글 = (끝) => {
    const k = `pc.${종류}.${고르기[끝] || 끝}`;
    return t.있나(k) ? t(k, 값) : "";
  };
  찾은것.push({ 등급: 등, 묶음, 종류, 값, 제목: 글("title"), 위치, 설명: 글("why"), 고치기: 글("fix"), 조각 });
}

/* ───────────────────────── 물어보기 ───────────────────────── */

const 예말 = /^(예|네|응|ㅇ|좋아|y|yes|ok|okay|sure|はい|うん|ええ|是|好|对|對|行|oui|ja|jawohl|да|ага|sim|si|sí|نعم|ايوه|أجل)/;

async function 물어보기() {
  if (인자.includes("--예") || 인자.includes("--yes")) return true;
  if (CI || 인자.includes("--아니오") || 인자.includes("--no")) return false;
  console.log("\n" + t("pc.ui.ask", { folders: 정한폴더.length ? 정한폴더.join(", ") : t("pc.ui.default_folders") }) + "\n");
  if (!process.stdin.isTTY) {
    console.log("  " + t("pc.ui.no_tty") + "\n");
    return false;
  }
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const 답 = (await rl.question("  " + t("pc.ui.question") + " › ")).trim().toLowerCase();
  rl.close();
  return 예말.test(답);
}

/* ───────────────────────── ① 윈도우 보안 · ② 열린 문 ───────────────────────── */

function 파워셸(글) {
  try {
    const 나 = execFileSync("powershell", ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-Command", "[Console]::OutputEncoding=[Text.Encoding]::UTF8;" + 글], { encoding: "utf8", timeout: 60_000, stdio: ["ignore", "pipe", "ignore"], windowsHide: true });
    return JSON.parse(나.trim() || "null");
  } catch {
    return null;
  }
}

const 보안물음 = `
$o=[ordered]@{}
try{$o.av=@(Get-CimInstance -Namespace root/SecurityCenter2 -ClassName AntiVirusProduct -ErrorAction Stop|%{@{n=$_.displayName;s=$_.productState}})}catch{}
try{$m=Get-MpComputerStatus -ErrorAction Stop;$o.def=@{on=$m.AntivirusEnabled;rt=$m.RealTimeProtectionEnabled;sig=$m.AntivirusSignatureAge;mode=$m.AMRunningMode}}catch{}
try{$o.fw=@(Get-NetFirewallProfile -ErrorAction Stop|%{@{n="$($_.Name)";e=[bool]$_.Enabled}})}catch{}
try{$o.uac=(Get-ItemProperty HKLM:\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\Policies\\System -ErrorAction Stop).EnableLUA}catch{}
try{$d=Get-ItemProperty 'HKCU:\\Control Panel\\Desktop' -ErrorAction Stop;$o.ss=@{on="$($d.ScreenSaveActive)";secure="$($d.ScreenSaverIsSecure)";t="$($d.ScreenSaveTimeOut)"}}catch{}
try{$h=Get-HotFix -ErrorAction Stop|?{$_.InstalledOn}|sort InstalledOn -desc|select -first 1;$o.upd=[int]((Get-Date)-$h.InstalledOn).TotalDays}catch{}
try{$o.net=@(Get-NetConnectionProfile -ErrorAction Stop|%{@{n="$($_.Name)";c="$($_.NetworkCategory)"}})}catch{}
try{$o.rdp=(Get-ItemProperty 'HKLM:\\System\\CurrentControlSet\\Control\\Terminal Server' -ErrorAction Stop).fDenyTSConnections}catch{}
try{$o.ports=@(Get-NetTCPConnection -State Listen -ErrorAction Stop|%{@{a="$($_.LocalAddress)";p=$_.LocalPort;n="$((Get-Process -Id $_.OwningProcess -ErrorAction SilentlyContinue).ProcessName)"}})}catch{}
$o|ConvertTo-Json -Depth 4 -Compress`;

function 윈도우보안() {
  const 묶음 = 1;
  if (!윈도우) return 적기("참고", 묶음, "not_windows");
  const o = 파워셸(보안물음);
  if (!o) return 적기("참고", 묶음, "win_unreadable");

  // 백신 — 다른 백신이 있으면 Defender 가 꺼져 있어도 괜찮다
  const 백신들 = (o.av || []).map((a) => ({ 이름: a.n, 켜짐: ((a.s >> 12) & 0xf) === 1 }));
  const 켜진백신 = 백신들.filter((a) => a.켜짐);
  if (켜진백신.length) 적기("좋음", 묶음, "av_on", "", { names: 켜진백신.map((a) => a.이름).join(", ") });
  else if (o.def && o.def.rt) 적기("좋음", 묶음, "av_on", "", { names: "Microsoft Defender" });
  else 적기("위험", 묶음, "av_off");
  // Bitdefender 같은 다른 백신이 돌면 윈도우가 Defender 를 쉬게(passive) 한다 — 그때 Defender 사전이 오래된 건 괜찮다
  // (「Bitdefender」 에도 defender 가 들어 있다 — 그래서 Windows · Microsoft Defender 만 Defender 로 본다)
  const 다른백신 = 켜진백신.some((a) => !/(windows|microsoft)\s*defender/i.test(a.이름));
  const 디펜더가주인 = o.def && o.def.on !== false && !다른백신 && !/passive|수동|disabled|sxs|not running/i.test(String(o.def.mode || ""));
  // 65535 는 「모름」(한 번도 안 받음 · 꺼짐) — 날짜로 보지 않는다
  if (디펜더가주인 && o.def.sig > 7 && o.def.sig < 65535) 적기("보통", 묶음, "av_old_signatures", "", { days: o.def.sig });

  // 방화벽
  const 꺼진벽 = (o.fw || []).filter((f) => !f.e).map((f) => f.n);
  if (o.fw && !꺼진벽.length) 적기("좋음", 묶음, "fw_on", "", { names: (o.fw || []).map((f) => f.n).join(" · ") });
  else if (꺼진벽.length) 적기(꺼진벽.includes("Public") ? "위험" : "높음", 묶음, "fw_off", 꺼진벽.join(", "));

  if (o.uac === 0) 적기("높음", 묶음, "uac_off");
  else if (o.uac === 1) 적기("좋음", 묶음, "uac_on");

  if (typeof o.upd === "number") {
    if (o.upd > 60) 적기("높음", 묶음, "update_old", "", { days: o.upd });
    else if (o.upd > 35) 적기("보통", 묶음, "update_month", "", { days: o.upd });
    else 적기("좋음", 묶음, "update_recent", "", { days: o.upd });
  }

  if (o.ss && !(o.ss.on === "1" && o.ss.secure === "1")) 적기("참고", 묶음, "screen_lock");

  // Tailscale · ZeroTier 같은 VPN 이나 가상 네트워크(WSL · Hyper-V)는 「개인」이 맞다 — 와이파이 · 유선만 본다
  for (const n of o.net || []) if (n.c === "Private" && !/tailscale|zerotier|vpn|wireguard|vethernet|wsl|hyper-v|virtualbox|vmware|hamachi/i.test(n.n)) 적기("참고", 묶음, "net_private", n.n);

  // ② 열린 문
  const 문 = 2;
  if (o.rdp === 0) 적기("높음", 문, "rdp_on", t("pc.ui.port", { port: 3389 }));
  const 모두 = (a) => a === "0.0.0.0" || a === "::";
  const 개발 = /^(node|python\d*|java|ruby|php|deno|bun|dotnet|postgres|mysqld|mariadbd|redis-server|mongod|memcached|docker.*|com\.docker.*|wslrelay|vite|esbuild|workerd)$/i;
  const 위험포트 = { 5432: "PostgreSQL", 3306: "MySQL", 6379: "Redis", 27017: "MongoDB", 9229: "@pc.name.node_debugger", 9222: "@pc.name.chrome_debugger", 5900: "VNC", 23: "Telnet", 21: "FTP" };
  const 본 = new Set();
  for (const p of o.ports || []) {
    const 열쇠 = p.p + "|" + p.n;
    if (!모두(p.a) || 본.has(열쇠)) continue;
    본.add(열쇠);
    const 어디 = t("pc.ui.port_proc", { port: p.p, proc: p.n || "?" });
    if (위험포트[p.p]) 적기("높음", 문, "port_risky", 어디, { what: 위험포트[p.p] });
    else if (개발.test(p.n || "")) 적기("보통", 문, "port_dev", 어디);
  }
  if (o.ports && !찾은것.some((f) => f.묶음 === 문)) 적기("좋음", 문, "ports_ok");
}

/* ───────────────────────── ③ 개발 도구 열쇠 ───────────────────────── */

const 있나 = (p) => {
  try {
    return fs.statSync(p).isFile();
  } catch {
    return false;
  }
};
const 읽기 = (p) => {
  try {
    return fs.readFileSync(p, "utf8");
  } catch {
    return "";
  }
};

/** openssh-key-v1 열쇠가 비밀번호로 잠겨 있나 */
function SSH잠김(글) {
  if (/ENCRYPTED/.test(글)) return true;
  const m = /-----BEGIN OPENSSH PRIVATE KEY-----([\s\S]*?)-----END/.exec(글);
  if (!m) return null;
  const b = Buffer.from(m[1].replace(/\s+/g, ""), "base64");
  const 앞 = "openssh-key-v1\0".length;
  if (b.length < 앞 + 4) return null;
  const 길이 = b.readUInt32BE(앞);
  return b.slice(앞 + 4, 앞 + 4 + 길이).toString() !== "none";
}

function 개발열쇠() {
  const 묶음 = 3;
  const 앱 = process.env.APPDATA || path.join(집, "AppData", "Roaming");
  const wrangler = [path.join(집, ".wrangler", "config", "default.toml"), path.join(앱, "xdg.config", ".wrangler", "config", "default.toml"), path.join(집, ".config", ".wrangler", "config", "default.toml"), path.join(집, "Library", "Preferences", ".wrangler", "config", "default.toml")].find(있나);
  if (wrangler) 적기("참고", 묶음, "wrangler_login", wrangler);

  const gc = path.join(집, ".git-credentials");
  if (있나(gc)) {
    const 줄 = 읽기(gc).split(/\r?\n/).filter((l) => /:\/\/[^:]+:[^@]+@/.test(l)).length;
    적기("높음", 묶음, "git_credentials", gc, { n: 줄 });
  }
  const gh = path.join(앱, "GitHub CLI", "hosts.yml");
  if (/oauth_token\s*:/.test(읽기(gh))) 적기("보통", 묶음, "gh_plain", gh);
  else if (있나(gh) || 윈도우) 적기("좋음", 묶음, "gh_keyring");

  for (const p of [path.join(집, ".npmrc"), path.join(process.cwd(), ".npmrc")]) if (/_authToken\s*=/.test(읽기(p))) 적기("보통", 묶음, "npm_plain", p);
  if (있나(path.join(집, ".aws", "credentials"))) 적기("보통", 묶음, "aws_file", path.join(집, ".aws", "credentials"));

  const ssh = path.join(집, ".ssh");
  let 들 = [];
  try {
    들 = fs.readdirSync(ssh);
  } catch {}
  for (const f of 들) {
    if (f.endsWith(".pub") || !/^id_|\.pem$|_key$/.test(f)) continue;
    const 잠김 = SSH잠김(읽기(path.join(ssh, f)));
    if (잠김 === false) 적기("보통", 묶음, "ssh_no_pass", path.join(ssh, f), { path: path.join(ssh, f) });
    else if (잠김) 적기("좋음", 묶음, "ssh_locked", f);
  }
}

/* ───────────────────────── ④ 굴러다니는 비밀 ───────────────────────── */

const 안볼폴더 = new Set(["node_modules", ".git", ".next", ".open-next", ".wrangler", ".vercel", ".cache", "AppData", "$RECYCLE.BIN", "My Music", "My Pictures", "My Videos", "보고서", "__pycache__", ".venv", "venv", "dist", "build", "out", "coverage", "generated", "Library"]);
/** 둘째 칸은 사전 열쇠 pc.file.<이름> */
const 열쇠파일 = [
  [/^\.env(\.(?!example|sample|template|defaults?$)[\w.-]+)?$/i, "env"],
  [/\.(pem|ppk|p12|pfx)$/i, "cert"],
  [/^id_(rsa|ed25519|ecdsa|dsa)$/i, "ssh"],
  [/^(credentials|client_secret.*|.*service[-_]?account.*)\.json$/i, "cloud"],
  [/(비밀번호|비번|password|passwords|계정정보|accounts?)\.(txt|xlsx?|csv|docx?|hwp)$/i, "password"],
];
const 글끝 = /\.(txt|md|json|env|m?js|cjs|ts|tsx|py|toml|ya?ml|ini|cfg|conf|csv|html?|log|bat|ps1|sh)$/i;

function git뿌리(파일, 멈출곳) {
  let d = path.dirname(파일);
  while (d.startsWith(멈출곳) && d.length >= 멈출곳.length) {
    if (fs.existsSync(path.join(d, ".git"))) return d;
    const 위 = path.dirname(d);
    if (위 === d) break;
    d = 위;
  }
  return null;
}
function git물음(뿌리, ...a) {
  try {
    execFileSync("git", ["-C", 뿌리, ...a], { stdio: "ignore", timeout: 10_000, windowsHide: true });
    return true;
  } catch {
    return false;
  }
}

function 굴러다니는비밀() {
  const 묶음 = 4;
  const od = process.env.OneDrive;
  const 폴더들 = 정한폴더.length
    ? 정한폴더.map((p) => path.resolve(p))
    : [...new Set([path.join(집, "Desktop"), path.join(집, "Documents"), path.join(집, "Downloads"), ...(od ? [path.join(od, "Desktop"), path.join(od, "Documents"), path.join(od, "바탕 화면"), path.join(od, "문서")] : [])])].filter((p) => fs.existsSync(p));
  const 끝시간 = Date.now() + 45_000;
  let 본 = 0, 읽은 = 0, 멈춤 = false;
  const 우리 = path.resolve(프로그램);

  const 돌기 = (뿌리, 폴더, 깊이) => {
    if (깊이 > 9 || 멈춤) return;
    let 들 = [];
    try {
      들 = fs.readdirSync(폴더, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of 들) {
      if (Date.now() > 끝시간 || 본 > 300_000) {
        멈춤 = true;
        return;
      }
      const p = path.join(폴더, e.name);
      if (p === 우리) continue; // 이 프로그램 (열쇠 꼴 목록이 들어 있다)
      if (e.isDirectory()) {
        if (!안볼폴더.has(e.name) && !e.isSymbolicLink()) 돌기(뿌리, p, 깊이 + 1);
        continue;
      }
      if (!e.isFile()) continue;
      본++;
      // 이름으로
      let 걸린 = 열쇠파일.find(([꼴]) => 꼴.test(e.name));
      // .pem · .p12 같은 「인증서」는 공개된 것이 대부분이다 (예: 블렌더 · 파이썬에 딸린 cacert.pem).
      // 안에 개인 열쇠(PRIVATE KEY)가 있을 때만 적는다. .p12 · .pfx 는 열어 볼 수 없으니 프로그램 폴더 안이면 넘긴다.
      if (걸린 && 걸린[1] === "cert") {
        if (/\.(pem)$/i.test(e.name)) {
          let 앞 = "";
          try {
            if (fs.statSync(p).size < 2_000_000) 앞 = 읽기(p);
          } catch {}
          if (!/-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(앞)) 걸린 = null;
        } else if (/[\\/](site-packages|Program Files|lib|resources)[\\/]/i.test(p)) 걸린 = null;
      }
      if (걸린) {
        const g = git뿌리(p, 뿌리);
        if (걸린[1] === "env" && g) {
          const 상대 = path.relative(g, p).split(path.sep).join("/");
          if (git물음(g, "ls-files", "--error-unmatch", 상대)) 적기("위험", 묶음, "env_in_git", p);
          else if (!git물음(g, "check-ignore", "-q", 상대)) 적기("높음", 묶음, "env_not_ignored", p);
          // .gitignore 에 든 .env 는 정상 — 안 적는다
        } else if (걸린[1] === "password") 적기("높음", 묶음, "loose_password", p);
        else 적기(/[\\/]Downloads[\\/]/i.test(p) ? "보통" : "참고", 묶음, "loose_key_file", p, { what: "@pc.file." + 걸린[1] });
        continue;
      }
      // 글 속 열쇠
      if (!글끝.test(e.name)) continue;
      let 크기 = 0;
      try {
        크기 = fs.statSync(p).size;
      } catch {}
      if (!크기 || 크기 > 300_000) continue;
      읽은++;
      const 글 = 읽기(p);
      for (const [꼴, 무엇] of 열쇠꼴) {
        const m = 꼴.exec(글);
        if (!m) continue;
        const 줄 = 글.slice(0, m.index).split("\n").length;
        const g = git뿌리(p, 뿌리);
        const 올라감 = g && git물음(g, "ls-files", "--error-unmatch", path.relative(g, p).split(path.sep).join("/"));
        적기(올라감 ? "위험" : "높음", 묶음, "key_in_file", `${p}:${줄}`, { what: "@key." + 무엇 }, 가려(m[0]), 올라감 ? { why: "why_git" } : {});
        break;
      }
    }
  };
  for (const f of 폴더들) 돌기(f, f, 0);
  적기("참고", 묶음, "scanned", 폴더들.join(" · "), { seen: 본.toLocaleString(t.지역), read: 읽은.toLocaleString(t.지역) }, "", 멈춤 ? { why: "why_stopped" } : {});
}

/* ───────────────────────── ⑤ 바깥에서 TRIBE 사이트 검사 ───────────────────────── */

async function 가져오기(주소, 머리 = {}) {
  try {
    const 검사열쇠 = process.env.TRIBE_SCAN_KEY ? { "x-tribe-scan": process.env.TRIBE_SCAN_KEY } : {};
    const r = await fetch(주소, { redirect: "manual", headers: { "user-agent": "TRIBE-shield-check/1.0", ...검사열쇠, ...머리 }, signal: AbortSignal.timeout(10_000) });
    const 몸 = r.status === 200 ? (await r.text()).slice(0, 4000) : "";
    return { 상태: r.status, 머리: r.headers, 몸 };
  } catch (e) {
    return { 상태: 0, 머리: new Headers(), 몸: "", 탈: String(e.cause?.code || e.name) };
  }
}

/** [길, 맞나, 등급, 사전 열쇠 pc.leak.<이름>] */
const 새는곳 = [
  ["/.env", (b) => /^[A-Z_][A-Z0-9_]*=/m.test(b), "위험", "env"],
  ["/.git/HEAD", (b) => /^ref: refs\//.test(b), "위험", "git"],
  ["/.git/config", (b) => /\[core\]/.test(b), "위험", "git_config"],
  ["/wrangler.toml", (b) => /^name\s*=/m.test(b), "보통", "wrangler"],
  ["/package.json", (b) => /"dependencies"/.test(b), "참고", "package"],
  ["/db-setup.mjs", (b) => /CREATE TABLE|import/i.test(b), "높음", "db_setup"],
  ["/api/_db.js", (b) => /DATABASE_URL|neon/.test(b), "높음", "api_db"],
  ["/dev.db", (b) => /^SQLite format/.test(b), "위험", "dev_db"],
];

/** CI 에서는 /api 를 찌르는 검사(Worker 를 부름)를 --api 를 줄 때만 (워크플로가 한 시간에 한 번 준다) */
const api도 = !CI || 인자.includes("--api");

async function 사이트검사() {
  const 묶음 = 5;
  const 사이트들 = TRIBE출처.filter((o) => o.endsWith(".pages.dev"));
  console.log("\n🌐 " + t("pc.ui.outside_start", { n: 사이트들.length }) + "\n");
  const 한곳 = async (o) => {
    const 이름 = new URL(o).hostname;
    const 첫 = await 가져오기(o + "/");
    if (!첫.상태) return 적기("참고", 묶음, "site_down", 이름, { err: 첫.탈 });
    const h = 첫.머리;
    const 빠진 = [];
    if (!h.get("x-content-type-options")) 빠진.push("nosniff");
    const iframe = !/frame-ancestors/i.test(h.get("content-security-policy") || "") && !h.get("x-frame-options");
    if (iframe) 빠진.push(t("pc.ui.iframe_block"));
    if (!h.get("referrer-policy")) 빠진.push("Referrer-Policy");
    if (빠진.length) 적기(iframe ? "보통" : "참고", 묶음, "headers_missing", 이름, { list: 빠진.join(" · ") });
    if (h.get("x-powered-by")) 적기("참고", 묶음, "powered_by", 이름, { value: h.get("x-powered-by") });
    for (const [길, 맞나, 등, 무엇] of 새는곳) {
      if (!api도 && 길.startsWith("/api/")) continue;
      const r = await 가져오기(o + 길);
      if (r.상태 === 200 && !/^\s*<!doctype html|^\s*<html/i.test(r.몸) && 맞나(r.몸)) 적기(등, 묶음, "leak", o + 길, { what: "@pc.leak." + 무엇 });
    }
    // CORS: 남의 사이트가 쿠키를 들고 /api/me 를 읽을 수 있나
    const c = api도 ? await 가져오기(o + "/api/me", { origin: "https://evil.example" }) : { 머리: new Headers() };
    const 허용 = c.머리.get("access-control-allow-origin");
    if (허용 && (허용 === "https://evil.example" || 허용 === "*") && c.머리.get("access-control-allow-credentials") === "true") 적기("높음", 묶음, "cors_open", o + "/api/me");
    process.stdout.write(`  ${빠진.length ? "·" : "✓"} ${이름}\n`);
  };
  for (let i = 0; i < 사이트들.length; i += 4) await Promise.all(사이트들.slice(i, i + 4).map(한곳));
  if (!찾은것.some((f) => f.묶음 === 묶음 && ["위험", "높음"].includes(f.등급))) 적기("좋음", 묶음, "outside_ok", t("pc.ui.sites", { n: 사이트들.length }));
}

/* ───────────────────────── 보고서 ───────────────────────── */

function 보고서(제목, 허락) {
  const 순서 = ["위험", "높음", "보통", "참고", "좋음"];
  찾은것.sort((a, b) => a.묶음 - b.묶음 || 순서.indexOf(a.등급) - 순서.indexOf(b.등급));
  const 셈 = Object.fromEntries(순서.map((g) => [g, 찾은것.filter((f) => f.등급 === g).length]));
  const 깎은수 = {};
  const 점수 = Math.max(0, 100 - 찾은것.reduce((s, f) => ((깎은수[f.종류] = (깎은수[f.종류] || 0) + 1) <= 3 ? s + 등급[f.등급].점 : s), 0));
  const 판정 = 셈.위험 ? "🚨 " + t("scan.ui.verdict_critical") : 셈.높음 ? "⚠️ " + t("scan.ui.verdict_high") : "✅ " + t("scan.ui.verdict_ok");
  const 묶음이름 = (n) => t("pc.sec." + n);
  console.log(`\n${판정}  — ${t("pc.ui.score_line", { title: 제목, score: 점수 })}`);
  console.log(순서.map((g) => `${등급[g].표} ${등이름(g)} ${셈[g]}`).join("   "));
  let 묶음 = 0;
  for (const f of 찾은것) {
    if (f.묶음 !== 묶음) console.log(`\n${묶음이름((묶음 = f.묶음))}`);
    console.log(`  ${등급[f.등급].표} ${f.제목}${f.위치 ? "  ·  " + f.위치 : ""}${f.조각 ? "  ·  " + f.조각 : ""}`);
    if (f.고치기 && f.등급 !== "좋음" && f.등급 !== "참고") console.log(`       → ${f.고치기}`);
  }
  const 이스 = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const html = `<!doctype html><html lang="${t.말}" dir="${t.rtl ? "rtl" : "ltr"}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>🖥 ${이스(제목)}</title>
<style>:root{color-scheme:dark}body{margin:0;background:#0b0f17;color:#e6edf3;font:14px/1.6 system-ui,"Malgun Gothic",sans-serif}.w{max-width:1100px;margin:auto;padding:28px 20px}
h1{margin:0;font-size:26px}h2{margin:28px 0 8px;font-size:18px}.s{color:#8b98a5}.n{font-size:44px;font-weight:800}.c{display:flex;gap:14px;flex-wrap:wrap;margin:12px 0}
.c div{background:#111823;border:1px solid #243041;border-radius:12px;padding:10px 16px}.r{display:grid;grid-template-columns:6em minmax(0,1fr);gap:4px 14px;padding:10px 0;border-bottom:1px solid #1d2633}
.t{border:1px solid var(--c);color:var(--c);border-radius:999px;padding:1px 8px;font-size:12px;height:fit-content;text-align:center}.l{color:#7cc4ff;font:12px ui-monospace,Consolas,monospace;word-break:break-all;direction:ltr;unicode-bidi:isolate;text-align:start}.f{color:#9be9a8}</style></head><body><div class="w">
<h1>🖥 ${이스(제목)}</h1><div class="s">${이스(new Date().toLocaleString(t.지역))} · ${이스(t(허락 ? "pc.ui.sub_yes" : "pc.ui.sub_no"))}</div>
<div class="c"><div><div>${이스(t("scan.ui.score"))}</div><div class="n">${점수}</div></div>${순서.map((g) => `<div><div>${등급[g].표} ${이스(등이름(g))}</div><div class="n" style="color:${등급[g].색}">${셈[g]}</div></div>`).join("")}</div>
${[...new Set(찾은것.map((f) => f.묶음))].map((m) => `<h2>${이스(묶음이름(m))}</h2>` + 찾은것.filter((f) => f.묶음 === m).map((f) => `<div class="r"><span class="t" style="--c:${등급[f.등급].색}">${등급[f.등급].표} ${이스(등이름(f.등급))}</span><div><b>${이스(f.제목)}</b>${f.위치 ? `<div class="l">${이스(f.위치)}</div>` : ""}${f.조각 ? `<div class="l">${이스(f.조각)}</div>` : ""}${f.설명 ? `<div>${이스(f.설명)}</div>` : ""}${f.고치기 && f.등급 !== "좋음" ? `<div class="f">→ ${이스(f.고치기)}</div>` : ""}</div></div>`).join("")).join("")}
<p class="s">🛡 ${이스(t("pc.ui.footer"))}</p></div></body></html>`;
  const 곳 = path.join(프로그램, "보고서");
  fs.mkdirSync(곳, { recursive: true });
  fs.writeFileSync(path.join(곳, "컴퓨터.html"), html);
  fs.writeFileSync(path.join(곳, "컴퓨터.json"), JSON.stringify({ 때: new Date().toISOString(), 말: t.말, 허락, 부분: !api도, 점수, 셈, 찾은것 }, null, 2));
  console.log("\n📄 " + t("scan.ui.report", { path: path.join(곳, "컴퓨터.html") }));
  process.exitCode = 셈.위험 && !CI ? 2 : 0; // CI 는 알림 스크립트(검사기/알림.mjs)가 정한다
}

/* ───────────────────────── 돌리기 ───────────────────────── */

const 허락 = await 물어보기();
if (허락) {
  console.log("\n🖥  " + t("pc.ui.thanks") + "\n");
  if (할것.has(1) || 할것.has(2)) {
    console.log(`  ${t("pc.sec.1")} · ${t("pc.sec.2")} …`);
    윈도우보안();
  }
  if (할것.has(3)) {
    console.log(`  ${t("pc.sec.3")} …`);
    개발열쇠();
  }
  if (할것.has(4)) {
    console.log(`  ${t("pc.sec.4")} … ${t("pc.ui.max45")}`);
    굴러다니는비밀();
  }
  보고서(t("pc.ui.title_pc"), true);
} else {
  console.log("\n🙆 " + t("pc.ui.declined"));
  await 사이트검사();
  보고서(t("pc.ui.title_outside"), false);
  console.log("💡 " + t("pc.ui.tip_scan"));
}
