/**
 * 🖥 컴퓨터 훑기 — TRIBE 를 만드는 이 컴퓨터가 털리면 TRIBE 도 털린다. 그래서 컴퓨터도 본다.
 *
 *   node 컴퓨터/훑기.mjs                 ← 먼저 물어본다 (예 / 아니오)
 *   node 컴퓨터/훑기.mjs --예             ← 허락한 것으로
 *   node 컴퓨터/훑기.mjs --아니오          ← 거절한 것으로 → 「바깥에서 TRIBE 사이트 검사」를 대신 한다
 *   node 컴퓨터/훑기.mjs --예 --폴더 <경로> ← 훑을 폴더를 정한다 (기본: 바탕화면 · 문서 · 다운로드)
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
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import readline from "node:readline/promises";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { 열쇠꼴, 가려 } from "../검사기/열쇠꼴.mjs";
import { TRIBE출처 } from "../방패/shield.js";

const 여기 = path.dirname(fileURLToPath(import.meta.url));
const 프로그램 = path.resolve(여기, "..");
const 집 = os.homedir();
const 윈도우 = process.platform === "win32";
const 인자 = process.argv.slice(2);
const 폴더자리 = 인자.indexOf("--폴더");
const 정한폴더 = 폴더자리 >= 0 ? 인자.slice(폴더자리 + 1).filter((a) => !a.startsWith("--")) : [];
/** --만 1,4  ← 몇 가지만 (1 윈도우 보안 · 2 열린 문 · 3 개발 도구 열쇠 · 4 굴러다니는 비밀) */
const 만자리 = 인자.indexOf("--만");
const 할것 = new Set(만자리 >= 0 ? String(인자[만자리 + 1] || "").split(/[,\s]+/).map(Number) : [1, 2, 3, 4]);
if (만자리 >= 0) 인자.splice(만자리 + 1, 1);

const 등급 = { 위험: { 점: 15, 표: "🔴", 색: "#ff4d4f" }, 높음: { 점: 6, 표: "🟠", 색: "#ff9f43" }, 보통: { 점: 2, 표: "🟡", 색: "#f6c343" }, 참고: { 점: 0, 표: "🔵", 색: "#4dabf7" }, 좋음: { 점: 0, 표: "🟢", 색: "#52c41a" } };
const 찾은것 = [];
const 적기 = (등, 묶음, 종류, 위치, 설명, 고치기 = "", 조각 = "") => 찾은것.push({ 등급: 등, 묶음, 종류, 위치, 설명, 고치기, 조각 });

/* ───────────────────────── 물어보기 ───────────────────────── */

const 허락글 = `
🖥  컴퓨터를 훑어도 될까요?

  TRIBE 를 만드는 이 컴퓨터가 털리면 Cloudflare · GitHub 열쇠도 같이 털려요. 그래서 이걸 봐요:
   ① 윈도우 보안 — 백신 · 방화벽 · 업데이트 · 화면 잠금이 켜져 있나
   ② 열린 문     — 같은 와이파이의 남이 들어올 수 있는 프로그램이 있나
   ③ 개발 도구 열쇠 — Cloudflare · GitHub · npm · SSH 열쇠가 안전하게 놓여 있나
   ④ 굴러다니는 비밀 — ${정한폴더.length ? 정한폴더.join(", ") : "바탕화면 · 문서 · 다운로드"} 의 파일을 읽어서 .env · API 열쇠가 굴러다니나

  ✔ 읽기만 해요. 아무것도 안 바꾸고, 아무것도 밖으로 안 보내요.
  ✔ 찾은 열쇠는 앞 8글자만 보여 주고, 보고서는 이 컴퓨터(보고서/컴퓨터.html)에만 남아요.
  ✘ 브라우저 비밀번호 · 사진 · 메일은 안 봐요.

  거절하면 컴퓨터는 안 보고, 대신 「바깥에서 TRIBE 사이트 검사」를 해요.
`;

async function 물어보기() {
  if (인자.includes("--예") || 인자.includes("--yes")) return true;
  if (인자.includes("--아니오") || 인자.includes("--no")) return false;
  console.log(허락글);
  if (!process.stdin.isTTY) {
    console.log("  (물어볼 수 없는 창이라 거절한 것으로 할게요. 허락하려면 --예 를 붙여 주세요.)\n");
    return false;
  }
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const 답 = (await rl.question("  훑어도 될까요? (예/아니오) › ")).trim().toLowerCase();
  rl.close();
  return /^(예|네|응|ㅇ|ㅇㅇ|y|yes|ok|좋아)/.test(답);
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
  const 묶음 = "① 윈도우 보안";
  if (!윈도우) return 적기("참고", 묶음, "윈도우가 아니에요", "", "이 검사는 윈도우용이에요. 맥 · 리눅스는 ③ · ④ 만 봐요.");
  const o = 파워셸(보안물음);
  if (!o) return 적기("참고", 묶음, "윈도우 보안을 못 읽었어요", "", "PowerShell 에 물어보지 못했어요.");

  // 백신 — 다른 백신이 있으면 Defender 가 꺼져 있어도 괜찮다
  const 백신들 = (o.av || []).map((a) => ({ 이름: a.n, 켜짐: ((a.s >> 12) & 0xf) === 1 }));
  const 켜진백신 = 백신들.filter((a) => a.켜짐);
  if (켜진백신.length) 적기("좋음", 묶음, "백신이 켜져 있어요", "", 켜진백신.map((a) => a.이름).join(", "));
  else if (o.def && o.def.rt) 적기("좋음", 묶음, "백신이 켜져 있어요", "", "Microsoft Defender 실시간 보호");
  else 적기("위험", 묶음, "백신이 꺼져 있어요", "", "실시간 보호가 꺼져 있으면 내려받은 파일 속 악성 코드가 그대로 돌아요. 그러면 Cloudflare · GitHub 열쇠를 훔쳐 가요.", "설정 → 개인 정보 및 보안 → Windows 보안 → 바이러스 및 위협 방지 → 실시간 보호 켜기");
  if (o.def && o.def.sig > 7) 적기("보통", 묶음, "백신 사전이 오래됐어요", "", `Defender 바이러스 사전이 ${o.def.sig}일 전 것이에요. 새 악성 코드를 못 알아봐요.`, "Windows 보안 → 바이러스 및 위협 방지 → 업데이트 확인");

  // 방화벽
  const 꺼진벽 = (o.fw || []).filter((f) => !f.e).map((f) => f.n);
  if (o.fw && !꺼진벽.length) 적기("좋음", 묶음, "방화벽이 켜져 있어요", "", (o.fw || []).map((f) => f.n).join(" · "));
  else if (꺼진벽.length) 적기(꺼진벽.includes("Public") ? "위험" : "높음", 묶음, "방화벽이 꺼져 있어요", 꺼진벽.join(", "), "방화벽이 꺼져 있으면 같은 와이파이(학교 · 카페)의 누구나 이 컴퓨터에 열린 프로그램에 바로 들어와요.", "Windows 보안 → 방화벽 및 네트워크 보호 → 모두 켜기");

  if (o.uac === 0) 적기("높음", 묶음, "사용자 계정 컨트롤(UAC)이 꺼져 있어요", "", "프로그램이 묻지도 않고 관리자 권한을 가져가요.", "제어판 → 사용자 계정 → 사용자 계정 컨트롤 설정 변경 → 기본값");
  else if (o.uac === 1) 적기("좋음", 묶음, "사용자 계정 컨트롤(UAC)이 켜져 있어요");

  if (typeof o.upd === "number") {
    if (o.upd > 60) 적기("높음", 묶음, "윈도우 업데이트가 오래됐어요", "", `마지막 업데이트가 ${o.upd}일 전이에요. 알려진 구멍이 그대로 열려 있어요.`, "설정 → Windows 업데이트 → 업데이트 확인");
    else if (o.upd > 35) 적기("보통", 묶음, "윈도우 업데이트가 한 달 넘었어요", "", `마지막 업데이트가 ${o.upd}일 전이에요.`, "설정 → Windows 업데이트 → 업데이트 확인");
    else 적기("좋음", 묶음, "윈도우 업데이트가 최근이에요", "", `${o.upd}일 전`);
  }

  if (o.ss && !(o.ss.on === "1" && o.ss.secure === "1"))
    적기("참고", 묶음, "자리를 비워도 화면이 저절로 안 잠길 수 있어요", "", "동아리방 · 교실에서 자리를 비우면, 누구나 이 컴퓨터로 TRIBE 를 지우거나 바꿀 수 있어요 (Cloudflare · GitHub 에 로그인돼 있으니까요).", "자리를 뜰 때 Win + L. 설정 → 개인 설정 → 잠금 화면 → 화면 보호기 → 「다시 시작할 때 로그온 화면 표시」");

  // Tailscale · ZeroTier 같은 VPN 이나 가상 네트워크(WSL · Hyper-V)는 「개인」이 맞다 — 와이파이 · 유선만 본다
  for (const n of o.net || []) if (n.c === "Private" && !/tailscale|zerotier|vpn|wireguard|vethernet|wsl|hyper-v|virtualbox|vmware|hamachi/i.test(n.n)) 적기("참고", 묶음, "와이파이가 「개인 네트워크」예요", n.n, "학교 · 카페 와이파이를 개인 네트워크로 두면 이 컴퓨터가 남에게 보이고 파일 공유가 열려요. 집 와이파이면 괜찮아요.", "설정 → 네트워크 및 인터넷 → 와이파이 → 속성 → 공용 네트워크");

  // ② 열린 문
  const 문 = "② 열린 문";
  if (o.rdp === 0) 적기("높음", 문, "원격 데스크톱이 켜져 있어요", "포트 3389", "비밀번호를 찍어 보는 공격이 가장 많이 들어오는 문이에요.", "쓰지 않으면 설정 → 시스템 → 원격 데스크톱 → 끄기");
  const 모두 = (a) => a === "0.0.0.0" || a === "::";
  const 개발 = /^(node|python\d*|java|ruby|php|deno|bun|dotnet|postgres|mysqld|mariadbd|redis-server|mongod|memcached|docker.*|com\.docker.*|wslrelay|vite|esbuild|workerd)$/i;
  const 위험포트 = { 5432: "PostgreSQL", 3306: "MySQL", 6379: "Redis", 27017: "MongoDB", 9229: "Node 디버거", 9222: "크롬 디버거", 5900: "VNC", 23: "텔넷", 21: "FTP" };
  const 본 = new Set();
  for (const p of o.ports || []) {
    const 열쇠 = p.p + "|" + p.n;
    if (!모두(p.a) || 본.has(열쇠)) continue;
    본.add(열쇠);
    if (위험포트[p.p]) 적기("높음", 문, `${위험포트[p.p]} 가 와이파이 전체에 열려 있어요`, `포트 ${p.p} · ${p.n || "?"}`, "같은 와이파이의 누구나 이 문을 두드릴 수 있어요. 데이터베이스 · 디버거는 특히 위험해요.", "127.0.0.1 (이 컴퓨터만)에서만 열리게 설정하거나, 쓰지 않으면 끄세요.");
    else if (개발.test(p.n || "")) 적기("보통", 문, "개발 서버가 와이파이 전체에 열려 있어요", `포트 ${p.p} · ${p.n}`, "만들던 TRIBE 화면 · 창구를 같은 와이파이의 누구나 열어 볼 수 있어요 (아직 안 막은 구멍까지).", "개발 서버는 --hostname 127.0.0.1 (Next) · --host localhost (Vite) 로 켜세요.");
  }
  if (o.ports && !찾은것.some((f) => f.묶음 === 문)) 적기("좋음", 문, "와이파이에 위험하게 열린 문이 없어요");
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
  const 묶음 = "③ 개발 도구 열쇠";
  const 앱 = process.env.APPDATA || path.join(집, "AppData", "Roaming");
  const wrangler = [path.join(집, ".wrangler", "config", "default.toml"), path.join(앱, "xdg.config", ".wrangler", "config", "default.toml"), path.join(집, ".config", ".wrangler", "config", "default.toml"), path.join(집, "Library", "Preferences", ".wrangler", "config", "default.toml")].find(있나);
  if (wrangler) 적기("참고", 묶음, "Cloudflare 에 로그인돼 있어요", wrangler, "이 컴퓨터를 쓰는 사람은 누구나 TRIBE 사이트를 올리고 · 바꾸고 · 지울 수 있어요. 열쇠 파일은 Windows 계정으로만 지켜져요.", "자리를 뜰 때 Win + L. 동아리 공용 컴퓨터라면 다 쓰고 `npx wrangler logout`.");

  const gc = path.join(집, ".git-credentials");
  if (있나(gc)) {
    const 줄 = 읽기(gc).split(/\r?\n/).filter((l) => /:\/\/[^:]+:[^@]+@/.test(l)).length;
    적기("높음", 묶음, "GitHub 비밀번호 · 토큰이 글자 파일로", gc, `git 이 열쇠 ${줄}개를 잠그지 않은 글자 파일에 적어 두었어요. 악성 프로그램이 제일 먼저 훔쳐 가는 파일이에요.`, "git config --global credential.helper manager 로 바꾸고 이 파일을 지운 뒤, GitHub 에서 그 토큰을 폐기하세요.");
  }
  const gh = path.join(앱, "GitHub CLI", "hosts.yml");
  if (/oauth_token\s*:/.test(읽기(gh))) 적기("보통", 묶음, "GitHub CLI 열쇠가 글자 파일로", gh, "gh 열쇠가 윈도우 자격 증명 관리자가 아니라 글자 파일에 있어요.", "gh auth logout 뒤 gh auth login (그러면 keyring 에 넣어요)");
  else if (있나(gh) || 윈도우) 적기("좋음", 묶음, "GitHub 열쇠는 잠긴 곳(keyring)에 있어요");

  for (const p of [path.join(집, ".npmrc"), path.join(process.cwd(), ".npmrc")]) if (/_authToken\s*=/.test(읽기(p))) 적기("보통", 묶음, "npm 열쇠가 글자 파일로", p, "npm 에 꾸러미를 올릴 수 있는 열쇠예요.", "npm logout · 필요할 때만 로그인");
  if (있나(path.join(집, ".aws", "credentials"))) 적기("보통", 묶음, "AWS 열쇠 파일이 있어요", path.join(집, ".aws", "credentials"), "AWS 열쇠는 요금 폭탄으로 이어질 수 있어요.", "안 쓰면 지우고 AWS 에서 폐기하세요.");

  const ssh = path.join(집, ".ssh");
  let 들 = [];
  try {
    들 = fs.readdirSync(ssh);
  } catch {}
  for (const f of 들) {
    if (f.endsWith(".pub") || !/^id_|\.pem$|_key$/.test(f)) continue;
    const 잠김 = SSH잠김(읽기(path.join(ssh, f)));
    if (잠김 === false) 적기("보통", 묶음, "비밀번호 없는 SSH 열쇠", path.join(ssh, f), "이 파일 하나만 가져가면 GitHub · 서버에 바로 들어가요.", `ssh-keygen -p -f "${path.join(ssh, f)}" 로 비밀번호를 거세요.`);
    else if (잠김) 적기("좋음", 묶음, "SSH 열쇠가 비밀번호로 잠겨 있어요", f);
  }
}

/* ───────────────────────── ④ 굴러다니는 비밀 ───────────────────────── */

const 안볼폴더 = new Set(["node_modules", ".git", ".next", ".open-next", ".wrangler", ".vercel", ".cache", "AppData", "$RECYCLE.BIN", "My Music", "My Pictures", "My Videos", "보고서", "__pycache__", ".venv", "venv", "dist", "build", "out", "coverage", "generated", "Library"]);
const 열쇠파일 = [
  [/^\.env(\.(?!example|sample|template|defaults?$)[\w.-]+)?$/i, ".env 파일"],
  [/\.(pem|ppk|p12|pfx)$/i, "열쇠 · 인증서 파일"],
  [/^id_(rsa|ed25519|ecdsa|dsa)$/i, "SSH 개인 열쇠"],
  [/^(credentials|client_secret.*|.*service[-_]?account.*)\.json$/i, "클라우드 열쇠 파일"],
  [/(비밀번호|비번|password|passwords|계정정보|accounts?)\.(txt|xlsx?|csv|docx?|hwp)$/i, "비밀번호를 적어 둔 파일"],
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
  const 묶음 = "④ 굴러다니는 비밀";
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
      if (걸린 && 걸린[1] === "열쇠 · 인증서 파일") {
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
        if (걸린[1] === ".env 파일" && g) {
          const 상대 = path.relative(g, p).split(path.sep).join("/");
          if (git물음(g, "ls-files", "--error-unmatch", 상대)) 적기("위험", 묶음, ".env 가 git 에 올라가 있어요", p, "열쇠가 든 .env 가 git 에 들어 있어요. GitHub 에 올리면 누구나 봐요 (지워도 기록에 남아요).", "git rm --cached 로 빼고 .gitignore 에 .env* — 안의 열쇠는 모두 새로 발급하세요.");
          else if (!git물음(g, "check-ignore", "-q", 상대)) 적기("높음", 묶음, ".env 가 .gitignore 에 없어요", p, "다음에 git add . 하면 열쇠가 같이 올라가요.", ".gitignore 에 .env* 를 넣으세요.");
          // .gitignore 에 든 .env 는 정상 — 안 적는다
        } else if (!g || 걸린[1] !== ".env 파일") {
          const 다운 = /[\\/]Downloads[\\/]/i.test(p);
          적기(걸린[1] === "비밀번호를 적어 둔 파일" ? "높음" : 다운 ? "보통" : "참고", 묶음, `${걸린[1]}이 굴러다녀요`, p, 걸린[1] === "비밀번호를 적어 둔 파일" ? "비밀번호를 글자 파일에 적어 두면 악성 프로그램이 통째로 가져가요." : "열쇠 파일이 프로젝트 밖에 놓여 있어요. 다 쓴 것이면 지우는 게 안전해요.", 걸린[1] === "비밀번호를 적어 둔 파일" ? "비밀번호 관리자(Bitwarden · 1Password · 크롬 비밀번호)로 옮기고 파일을 지우세요." : "필요 없으면 지우고, 필요하면 쓰는 프로젝트 폴더로 옮기세요.");
        }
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
        적기(올라감 ? "위험" : "높음", 묶음, `${무엇}가 파일 속에`, `${p}:${줄}`, 올라감 ? "열쇠가 든 파일이 git 에 올라가 있어요." : "열쇠가 글자 그대로 파일에 적혀 있어요. 이 파일을 공유하거나 올리면 열쇠도 같이 나가요.", "열쇠를 새로 발급하고, 코드에서는 .env · 환경 변수로 읽으세요.", 가려(m[0]));
        break;
      }
    }
  };
  for (const f of 폴더들) 돌기(f, f, 0);
  적기("참고", 묶음, `파일 ${본.toLocaleString()}개를 훑고, ${읽은.toLocaleString()}개를 읽었어요`, 폴더들.join(" · "), 멈춤 ? "시간 · 개수 한도(45초 · 30만 개)에 걸려 일부만 봤어요." : "정해진 폴더를 다 봤어요.");
}

/* ───────────────────────── ⑤ 바깥에서 TRIBE 사이트 검사 ───────────────────────── */

async function 가져오기(주소, 머리 = {}) {
  try {
    const r = await fetch(주소, { redirect: "manual", headers: { "user-agent": "TRIBE-shield-check/1.0", ...머리 }, signal: AbortSignal.timeout(10_000) });
    const 몸 = r.status === 200 ? (await r.text()).slice(0, 4000) : "";
    return { 상태: r.status, 머리: r.headers, 몸 };
  } catch (e) {
    return { 상태: 0, 머리: new Headers(), 몸: "", 탈: String(e.cause?.code || e.name) };
  }
}

const 새는곳 = [
  ["/.env", (b) => /^[A-Z_][A-Z0-9_]*=/m.test(b), "위험", ".env (열쇠 전부)"],
  ["/.git/HEAD", (b) => /^ref: refs\//.test(b), "위험", ".git (코드 기록 전부)"],
  ["/.git/config", (b) => /\[core\]/.test(b), "위험", ".git/config"],
  ["/wrangler.toml", (b) => /^name\s*=/m.test(b), "보통", "wrangler.toml (Cloudflare 설정)"],
  ["/package.json", (b) => /"dependencies"/.test(b), "참고", "package.json (쓰는 꾸러미 목록)"],
  ["/db-setup.mjs", (b) => /CREATE TABLE|import/i.test(b), "높음", "db-setup.mjs (창고 설계)"],
  ["/api/_db.js", (b) => /DATABASE_URL|neon/.test(b), "높음", "api/_db.js (서버 코드)"],
  ["/dev.db", (b) => /^SQLite format/.test(b), "위험", "dev.db (데이터베이스 통째로)"],
];

async function 사이트검사() {
  const 묶음 = "⑤ 바깥에서 본 TRIBE";
  const 사이트들 = TRIBE출처.filter((o) => o.endsWith(".pages.dev"));
  console.log(`\n🌐 바깥에서 TRIBE 사이트 ${사이트들.length}곳을 봐요 — 해커가 보는 그대로 (읽기만 해요)\n`);
  const 한곳 = async (o) => {
    const 이름 = new URL(o).hostname;
    const 첫 = await 가져오기(o + "/");
    if (!첫.상태) return 적기("참고", 묶음, "열리지 않아요", 이름, `연결 안 됨 (${첫.탈})`);
    const h = 첫.머리;
    const 빠진 = [];
    if (!h.get("x-content-type-options")) 빠진.push("nosniff");
    if (!/frame-ancestors/i.test(h.get("content-security-policy") || "") && !h.get("x-frame-options")) 빠진.push("iframe 막기");
    if (!h.get("referrer-policy")) 빠진.push("Referrer-Policy");
    if (빠진.length) 적기(빠진.includes("iframe 막기") ? "보통" : "참고", 묶음, "보안 머리글이 빠졌어요", 이름, `빠진 것: ${빠진.join(" · ")}. 「iframe 막기」가 없으면 남의 사이트가 TRIBE 를 투명하게 덮어 클릭을 훔칠 수 있어요(클릭재킹).`, "🛡 방패를 붙이면 자동으로 붙어요. 화면 파일은 public/_headers 로도 돼요.");
    if (h.get("x-powered-by")) 적기("참고", 묶음, "서버 이름표가 보여요", 이름, `x-powered-by: ${h.get("x-powered-by")} — 해커가 어떤 프로그램인지 알아요.`, "방패가 지워 줘요.");
    for (const [길, 맞나, 등, 무엇] of 새는곳) {
      const r = await 가져오기(o + 길);
      if (r.상태 === 200 && !/^\s*<!doctype html|^\s*<html/i.test(r.몸) && 맞나(r.몸)) 적기(등, 묶음, `${무엇}이 인터넷에 열려 있어요`, o + 길, "누구나 주소만 치면 내려받아요.", "그 파일을 배포 폴더에서 빼고, 안에 열쇠가 있었다면 새로 발급하세요.");
    }
    // CORS: 남의 사이트가 쿠키를 들고 /api/me 를 읽을 수 있나
    const c = await 가져오기(o + "/api/me", { origin: "https://evil.example" });
    const 허용 = c.머리.get("access-control-allow-origin");
    if (허용 && (허용 === "https://evil.example" || 허용 === "*") && c.머리.get("access-control-allow-credentials") === "true") 적기("높음", 묶음, "CORS 가 아무 사이트에나 열려 있어요", o + "/api/me", "남의 사이트가 로그인한 사람의 정보를 읽어 갈 수 있어요.", "허용할 주소를 목록으로 정하세요.");
    process.stdout.write(`  ${빠진.length ? "·" : "✓"} ${이름}\n`);
  };
  for (let i = 0; i < 사이트들.length; i += 4) await Promise.all(사이트들.slice(i, i + 4).map(한곳));
  if (!찾은것.some((f) => f.묶음 === 묶음 && ["위험", "높음"].includes(f.등급))) 적기("좋음", 묶음, "새는 파일 · 열린 CORS 가 없어요", `${사이트들.length}곳`, ".env · .git · 서버 코드가 인터넷에 안 보여요.");
}

/* ───────────────────────── 보고서 ───────────────────────── */

function 보고서(제목, 허락) {
  const 순서 = ["위험", "높음", "보통", "참고", "좋음"];
  찾은것.sort((a, b) => a.묶음.localeCompare(b.묶음) || 순서.indexOf(a.등급) - 순서.indexOf(b.등급));
  const 셈 = Object.fromEntries(순서.map((g) => [g, 찾은것.filter((f) => f.등급 === g).length]));
  const 깎은수 = {};
  const 점수 = Math.max(0, 100 - 찾은것.reduce((s, f) => ((깎은수[f.종류] = (깎은수[f.종류] || 0) + 1) <= 3 ? s + 등급[f.등급].점 : s), 0));
  console.log(`\n${셈.위험 ? "🚨 바로 고쳐야 할 것이 있어요" : 셈.높음 ? "⚠️ 고치면 좋은 것이 있어요" : "✅ 큰 구멍은 안 보여요"}  — ${제목} 점수 ${점수}/100`);
  console.log(순서.map((g) => `${등급[g].표} ${g} ${셈[g]}`).join("   "));
  let 묶음 = "";
  for (const f of 찾은것) {
    if (f.묶음 !== 묶음) console.log(`\n${(묶음 = f.묶음)}`);
    console.log(`  ${등급[f.등급].표} ${f.종류}${f.위치 ? "  ·  " + f.위치 : ""}${f.조각 ? "  ·  " + f.조각 : ""}`);
    if (f.고치기 && f.등급 !== "좋음" && f.등급 !== "참고") console.log(`       → ${f.고치기}`);
  }
  const 이스 = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>🖥 ${이스(제목)}</title>
<style>:root{color-scheme:dark}body{margin:0;background:#0b0f17;color:#e6edf3;font:14px/1.6 system-ui,"Malgun Gothic",sans-serif}.w{max-width:1100px;margin:auto;padding:28px 20px}
h1{margin:0;font-size:26px}h2{margin:28px 0 8px;font-size:18px}.s{color:#8b98a5}.n{font-size:44px;font-weight:800}.c{display:flex;gap:14px;flex-wrap:wrap;margin:12px 0}
.c div{background:#111823;border:1px solid #243041;border-radius:12px;padding:10px 16px}.r{display:grid;grid-template-columns:6em minmax(0,1fr);gap:4px 14px;padding:10px 0;border-bottom:1px solid #1d2633}
.t{border:1px solid var(--c);color:var(--c);border-radius:999px;padding:1px 8px;font-size:12px;height:fit-content;text-align:center}.l{color:#7cc4ff;font:12px ui-monospace,Consolas,monospace;word-break:break-all}.f{color:#9be9a8}</style></head><body><div class="w">
<h1>🖥 ${이스(제목)}</h1><div class="s">${이스(new Date().toLocaleString("ko-KR"))} · ${허락 ? "허락받고 컴퓨터를 훑었어요 (읽기만)" : "거절해서 컴퓨터는 안 보고, 바깥에서 TRIBE 사이트를 봤어요"}</div>
<div class="c"><div><div>점수</div><div class="n">${점수}</div></div>${순서.map((g) => `<div><div>${등급[g].표} ${g}</div><div class="n" style="color:${등급[g].색}">${셈[g]}</div></div>`).join("")}</div>
${[...new Set(찾은것.map((f) => f.묶음))].map((m) => `<h2>${이스(m)}</h2>` + 찾은것.filter((f) => f.묶음 === m).map((f) => `<div class="r"><span class="t" style="--c:${등급[f.등급].색}">${등급[f.등급].표} ${f.등급}</span><div><b>${이스(f.종류)}</b>${f.위치 ? `<div class="l">${이스(f.위치)}</div>` : ""}${f.조각 ? `<div class="l">${이스(f.조각)}</div>` : ""}${f.설명 ? `<div>${이스(f.설명)}</div>` : ""}${f.고치기 && f.등급 !== "좋음" ? `<div class="f">→ ${이스(f.고치기)}</div>` : ""}</div></div>`).join("")).join("")}
<p class="s">🛡 TRIBE 해킹 방지 프로그램 — 읽기만 했고, 아무것도 밖으로 보내지 않았어요. 열쇠는 앞 8글자만 보여요.</p></div></body></html>`;
  const 곳 = path.join(프로그램, "보고서");
  fs.mkdirSync(곳, { recursive: true });
  fs.writeFileSync(path.join(곳, "컴퓨터.html"), html);
  fs.writeFileSync(path.join(곳, "컴퓨터.json"), JSON.stringify({ 때: new Date().toISOString(), 허락, 점수, 셈, 찾은것 }, null, 2));
  console.log(`\n📄 보고서: ${path.join(곳, "컴퓨터.html")}`);
  process.exitCode = 셈.위험 ? 2 : 0;
}

/* ───────────────────────── 돌리기 ───────────────────────── */

const 허락 = await 물어보기();
if (허락) {
  console.log("\n🖥  고마워요! 컴퓨터를 훑어요 — 읽기만 해요.\n");
  if (할것.has(1) || 할것.has(2)) {
    console.log("  ① 윈도우 보안 · ② 열린 문 …");
    윈도우보안();
  }
  if (할것.has(3)) {
    console.log("  ③ 개발 도구 열쇠 …");
    개발열쇠();
  }
  if (할것.has(4)) {
    console.log("  ④ 굴러다니는 비밀 … (최대 45초)");
    굴러다니는비밀();
  }
  보고서("컴퓨터 훑기", true);
} else {
  console.log("\n🙆 알겠어요, 컴퓨터는 안 볼게요. 대신 바깥에서 TRIBE 사이트를 검사할게요.");
  await 사이트검사();
  보고서("바깥에서 본 TRIBE", false);
  console.log("💡 코드도 보려면: npm run scan");
}
