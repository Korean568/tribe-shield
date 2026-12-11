/**
 * 🛡 TRIBE 「☐ 해커가 아닙니다」 — 페이지마다 <head> 에 한 줄.
 *
 *   <script src="/shield-gate.js" data-issuer="https://tribeblog.pages.dev" data-site="tv"></script>
 *
 *   data-issuer  증표를 주는 방패 (기본 tribeblog · "" 이면 이 사이트 자신)
 *   data-site    말 고르기에 쓰는 i18n.js STORE 이름 (tv · art · games … → localStorage tribe.<site>.lang)
 *   data-lang    (있으면 제일 먼저) 페이지가 아는 그 사람의 말 — 예: 블로그가 로그인한 사람의 User.lang 을 넘김
 *
 * 처음 들어오면 체크박스를 띄우고, 누르면 브라우저 · 접속으로 보이는 것을 몇 초 살펴본다.
 *   ① 공격 기록 ② 해킹 도구 ③ 꾸민 브라우저 ④ 숨은 길(Tor · 데이터센터) + 작은 계산 문제(작업 증명)
 * 통과하면 방패가 서명한 증표를 localStorage 에 두고, 다음부터는 아무것도 안 띄운다.
 * 수상한 점이 있거나 「다른 방법으로 확인」을 누르면 오래 걸리는 문제를 푼다 (증표는 하루만).
 * 파일 · 개인 정보는 안 본다. 이 사이트에 보내는 요청에는 증표를 x-tribe-pass 로 붙인다.
 * 방패가 「증표 없음 · 공격」으로 막으면 증표를 버리고 다시 띄운다.
 * (만들기: node 방패/gate-build.mjs → 방패/gate.js — 이 파일을 직접 고치고 다시 만든다)
 */
(() => {
  "use strict";
  if (window.top !== window || window.__tribeGate) return; // iframe 안 (TRIBE 끼리 띄운 게임 등) 은 바깥이 이미 했다
  window.__tribeGate = true;
  const 말모음 = /*__TEXT__*/ {};
  const 나 = document.currentScript;
  const 발급 = (나 && 나.dataset.issuer != null ? 나.dataset.issuer : "https://tribeblog.pages.dev").replace(/\/$/, "");
  const 사이트 = (나 && 나.dataset.site) || location.hostname.split(".")[0];
  const 열쇠 = "tribe.shield.pass";
  const 원래fetch = window.fetch.bind(window);

  /* ── 말: 고른 말 → 브라우저 말 → 영어 ── */
  const 맞 = (v) => {
    v = String(v || "").slice(0, 2).toLowerCase();
    return 말모음[v] ? v : null;
  };
  let 말 = 맞(나 && 나.dataset.lang); // 페이지가 알려 준 말 (블로그: 로그인한 사람의 User.lang)
  try {
    말 = 말 || 맞(localStorage.getItem(`tribe.${사이트}.lang`)) || 맞(localStorage.getItem("tribe.lang"));
    if (!말) for (const k of Object.keys(localStorage)) if (/^tribe\.[\w-]+\.lang$/.test(k) && (말 = 맞(localStorage.getItem(k)))) break;
  } catch {}
  말 = 말 || 맞((/(?:^|;\s*)geulbeot\.lang=([a-z]{2})/i.exec(document.cookie) || [])[1]);
  말 = 말 || (navigator.languages || [navigator.language]).map(맞).find(Boolean) || "en";
  const T = (k, 값 = {}) => String((말모음[말] && 말모음[말][k]) || 말모음.en[k] || k).replace(/\{(\w+)\}/g, (_, n) => (값[n] ?? ""));

  /* ── 증표 ── */
  const 보관 = (() => {
    try {
      localStorage.setItem("tribe.t", "1");
      localStorage.removeItem("tribe.t");
      return localStorage;
    } catch {
      return sessionStorage;
    }
  })();
  const 증표읽기 = () => {
    try {
      const x = JSON.parse(보관.getItem(열쇠) || "null");
      return x && x.exp > Date.now() ? x : null;
    } catch {
      return null;
    }
  };
  const 증표버리기 = () => {
    try {
      보관.removeItem(열쇠);
    } catch {}
  };

  /* ── 이 사이트로 가는 요청에 증표를 붙이고, 막히면 다시 띄운다 ── */
  window.fetch = async (입력, 설정 = {}) => {
    let 주소;
    try {
      주소 = new URL(입력 instanceof Request ? 입력.url : String(입력), location.href);
    } catch {}
    const 우리 = 주소 && 주소.origin === location.origin;
    const 증표 = 우리 && 증표읽기();
    if (증표 && 증표.pass) {
      const 머리 = new Headers(설정.headers || (입력 instanceof Request ? 입력.headers : undefined));
      머리.set("x-tribe-pass", 증표.pass);
      설정 = { ...설정, headers: 머리 };
    }
    const 답 = await 원래fetch(입력, 설정);
    if (우리 && 답.status === 403 && (답.headers.get("content-type") || "").includes("json")) {
      답.clone().json().then((j) => {
        if (j && /^(pass_required|attack_blocked|ip_blocked)$/.test(j.kind)) {
          증표버리기();
          if (j.kind === "pass_required") 띄우기();
        }
      }, () => {});
    }
    return 답;
  };

  /* ── 작업 증명: sha256(c + ":" + x) 의 앞 d 비트가 0 인 x 찾기 (Web Worker, 안 되면 화면에서 조금씩) ── */
  function 일꾼() {
    const K = new Uint32Array([0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2]);
    const w = new Uint32Array(64);
    const H = new Uint32Array(8);
    const r = (x, n) => (x >>> n) | (x << (32 - n));
    /** 앞 32비트(H0)만 돌려준다 — d 는 32 아래라 이것으로 충분 */
    function 첫말(b, l) {
      const n = ((l + 9 + 63) >> 6) << 6;
      b.fill(0, l, n);
      b[l] = 0x80;
      const bits = l * 8;
      b[n - 4] = bits >>> 24;
      b[n - 3] = (bits >>> 16) & 255;
      b[n - 2] = (bits >>> 8) & 255;
      b[n - 1] = bits & 255;
      H.set([0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19]);
      for (let o = 0; o < n; o += 64) {
        for (let i = 0; i < 16; i++) w[i] = (b[o + 4 * i] << 24) | (b[o + 4 * i + 1] << 16) | (b[o + 4 * i + 2] << 8) | b[o + 4 * i + 3];
        for (let i = 16; i < 64; i++) {
          const s0 = r(w[i - 15], 7) ^ r(w[i - 15], 18) ^ (w[i - 15] >>> 3);
          const s1 = r(w[i - 2], 17) ^ r(w[i - 2], 19) ^ (w[i - 2] >>> 10);
          w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
        }
        let [a, bb, c, d, e, f, g, h] = H;
        for (let i = 0; i < 64; i++) {
          const t1 = (h + (r(e, 6) ^ r(e, 11) ^ r(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0;
          const t2 = ((r(a, 2) ^ r(a, 13) ^ r(a, 22)) + ((a & bb) ^ (a & c) ^ (bb & c))) | 0;
          h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = bb; bb = a; a = (t1 + t2) | 0;
        }
        H[0] += a; H[1] += bb; H[2] += c; H[3] += d; H[4] += e; H[5] += f; H[6] += g; H[7] += h;
      }
      return H[0];
    }
    /** x = 시작부터 몇 개를 해 본다 — 찾으면 x, 못 찾으면 -1 */
    function 풀기(c, d, 시작, 몇) {
      const 앞 = new TextEncoder().encode(c + ":");
      const b = new Uint8Array(앞.length + 16 + 72);
      b.set(앞);
      for (let x = 시작; x < 시작 + 몇; x++) {
        const s = String(x);
        for (let i = 0; i < s.length; i++) b[앞.length + i] = s.charCodeAt(i);
        if (Math.clz32(첫말(b, 앞.length + s.length)) >= d) return x;
      }
      return -1;
    }
    return { 풀기, 첫말 };
  }
  const 일꾼글 = `const 일=(${일꾼.toString()})();onmessage=(m)=>{const{c,d}=m.data;for(let x=0;;x+=65536){const r=일.풀기(c,d,x,65536);if(r>=0){postMessage({x:r});return}postMessage({n:x+65536})}}`;
  function 작업증명(c, d, 진행) {
    return new Promise((끝) => {
      try {
        const 일 = new Worker(URL.createObjectURL(new Blob([일꾼글], { type: "text/javascript" })));
        일.onmessage = (m) => {
          if (m.data.x != null) {
            일.terminate();
            끝(m.data.x);
          } else 진행(m.data.n);
        };
        일.onerror = (e) => {
          e.preventDefault();
          일.terminate();
          화면에서();
        };
        일.postMessage({ c, d });
      } catch {
        화면에서();
      }
      function 화면에서() {
        const 일 = 일꾼();
        let x = 0;
        const 조금 = () => {
          const r = 일.풀기(c, d, x, 8192);
          if (r >= 0) return 끝(r);
          x += 8192;
          진행(x);
          setTimeout(조금, 0);
        };
        조금();
      }
    });
  }
  window.__tribeGateWork = 일꾼; // 시험용

  /* ── 브라우저 신호 (자동 조종 · 머리 없는 브라우저 흔적) ── */
  function 신호() {
    const ua = navigator.userAgent || "";
    const 크롬 = /Chrome\/\d+/.test(ua) && !/Edge\/\d+/.test(ua);
    const 폰 = /Mobile|Android|iPhone|iPad/.test(ua);
    return {
      webdriver: navigator.webdriver === true,
      headless: /HeadlessChrome|PhantomJS/.test(ua) || (크롬 && !폰 && navigator.plugins && navigator.plugins.length === 0),
      noLang: !(navigator.languages && navigator.languages.length),
      uaMismatch: (크롬 && !폰 && typeof window.chrome === "undefined") || (/Windows/.test(ua) && /^Linux/.test(navigator.platform || "")) || (/Macintosh/.test(ua) && /^Win/.test(navigator.platform || "")),
    };
  }

  /* ── 화면 ── */
  const 겉 = document.createElement("style");
  겉.textContent = `html.tribe-gate-on body>*:not(#tribe-gate){visibility:hidden!important}html.tribe-gate-on,html.tribe-gate-on body{overflow:hidden!important}
#tribe-gate{position:fixed;inset:0;z-index:2147483647;display:grid;place-items:center;background:#0b0f17;color:#e6edf3;font:15px/1.6 system-ui,-apple-system,"Malgun Gothic","Apple SD Gothic Neo","Hiragino Sans","Microsoft YaHei","Noto Sans","Noto Sans Arabic",sans-serif;visibility:visible!important}
#tribe-gate *{box-sizing:border-box}#tribe-gate [hidden]{display:none!important}#tribe-gate .k{width:min(420px,calc(100vw - 32px));padding:28px;border:1px solid #30363d;border-radius:16px;background:#111823;box-shadow:0 20px 60px #0008}
#tribe-gate .h{display:flex;align-items:center;gap:10px;font-weight:700;font-size:18px}#tribe-gate .h span{font-size:28px}
#tribe-gate .s{color:#9aa7b4;font-size:13px;margin:6px 0 18px}
#tribe-gate label.b{display:flex;align-items:center;gap:14px;padding:16px;border:1px solid #30363d;border-radius:12px;background:#0d1420;cursor:pointer;font-size:17px;font-weight:600;user-select:none}
#tribe-gate label.b:hover{border-color:#4a5a70}#tribe-gate input{appearance:none;-webkit-appearance:none;width:30px;height:30px;margin:0;border:2px solid #7cc4ff;border-radius:6px;background:#0b0f17;display:grid;place-items:center;cursor:pointer;flex:none}
#tribe-gate input:focus-visible{outline:3px solid #7cc4ff;outline-offset:2px}#tribe-gate input:checked{background:#2ea043;border-color:#2ea043}#tribe-gate input:checked::after{content:"✓";color:#fff;font-size:20px;font-weight:800}
#tribe-gate input:disabled{cursor:default}#tribe-gate .w{width:30px;height:30px;border:3px solid #30363d;border-top-color:#7cc4ff;border-radius:50%;animation:tg 0.8s linear infinite;flex:none}@keyframes tg{to{transform:rotate(360deg)}}
#tribe-gate ul{list-style:none;padding:0;margin:16px 0 0;display:grid;gap:6px;font-size:14px}#tribe-gate li{display:flex;gap:10px;align-items:center;color:#9aa7b4}#tribe-gate li i{font-style:normal;width:20px;text-align:center}
#tribe-gate li.ok i{color:#3fb950}#tribe-gate li.warn i{color:#d29922}#tribe-gate li.bad i{color:#f85149}
#tribe-gate .m{margin-top:14px;font-size:14px}#tribe-gate .m.bad{color:#ffa198}#tribe-gate .m.ok{color:#7ee787}#tribe-gate .p{height:6px;border-radius:3px;background:#1f2937;margin-top:10px;overflow:hidden}#tribe-gate .p div{height:100%;width:0;background:#7cc4ff;transition:width .2s}
#tribe-gate .f{display:flex;justify-content:space-between;gap:10px;margin-top:18px;font-size:12px;color:#6e7b88}#tribe-gate button.l{background:none;border:0;padding:0;color:#7cc4ff;font:inherit;cursor:pointer;text-decoration:underline}
#tribe-gate code{direction:ltr;unicode-bidi:isolate;background:#1f2937;padding:1px 6px;border-radius:4px}
@media (prefers-reduced-motion:reduce){#tribe-gate .w{animation-duration:3s}}`;
  (document.head || document.documentElement).appendChild(겉);

  let 창 = null;
  const 이스 = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

  function 띄우기() {
    if (창) return;
    document.documentElement.classList.add("tribe-gate-on");
    const 붙이기 = () => {
      창 = document.createElement("div");
      창.id = "tribe-gate";
      창.setAttribute("role", "dialog");
      창.setAttribute("aria-modal", "true");
      창.setAttribute("aria-labelledby", "tribe-gate-t");
      창.lang = 말;
      창.dir = 말 === "ar" ? "rtl" : "ltr";
      창.innerHTML = `<div class="k"><div class="h" id="tribe-gate-t"><span aria-hidden="true">🛡</span>${이스(T("title"))}</div>
<div class="s">${이스(T("sub"))}</div>
<label class="b"><input type="checkbox" id="tribe-gate-c"><span class="w" hidden></span><span>${이스(T("check"))}</span></label>
<ul hidden>${["attack", "tool", "spoof", "hidden"].map((k) => `<li data-k="${k}"><i aria-hidden="true">·</i><span>${이스(T("c_" + k))}</span></li>`).join("")}</ul>
<div class="m" aria-live="polite"></div><div class="p" hidden><div></div></div>
<div class="f"><span>${이스(T("privacy"))}</span><button type="button" class="l" id="tribe-gate-o">${이스(T("other"))}</button></div></div>`;
      document.body.appendChild(창);
      const 상자 = 창.querySelector("#tribe-gate-c");
      상자.addEventListener("change", () => 상자.checked && 살펴보기("normal"));
      창.querySelector("#tribe-gate-o").addEventListener("click", () => 살펴보기("slow"));
      상자.focus();
    };
    if (document.body) 붙이기();
    else document.addEventListener("DOMContentLoaded", 붙이기, { once: true });
  }
  function 닫기() {
    if (창) 창.remove();
    창 = null;
    document.documentElement.classList.remove("tribe-gate-on");
  }

  let 하는중 = false;
  async function 살펴보기(방법) {
    if (하는중 || !창) return;
    하는중 = true;
    const 상자 = 창.querySelector("#tribe-gate-c");
    const 돌기 = 창.querySelector(".w");
    const 목록 = 창.querySelector("ul");
    const 글 = 창.querySelector(".m");
    const 막대 = 창.querySelector(".p");
    const 다른 = 창.querySelector("#tribe-gate-o");
    상자.hidden = true;
    돌기.hidden = false;
    목록.hidden = false;
    다른.hidden = true;
    글.className = "m";
    글.textContent = T("checking");
    막대.hidden = true;
    const 표 = (checks = {}) => {
      for (const li of 목록.children) {
        const v = checks[li.dataset.k];
        li.className = v || "";
        li.querySelector("i").textContent = v === "ok" ? "✓" : v === "warn" ? "!" : v === "bad" ? "✕" : "·";
      }
    };
    표();
    const 끝내기 = (성공) => {
      하는중 = false;
      돌기.hidden = true;
      if (!성공) {
        상자.hidden = false;
        상자.checked = false;
        다른.hidden = false;
      }
    };
    try {
      for (let 번 = 0; 번 < 2; 번++) {
        const r = await 원래fetch(`${발급}/api/_shield/challenge?mode=${방법}`, { credentials: "omit", cache: "no-store" });
        const j = await r.json().catch(() => ({}));
        if (j.off || r.status === 404) {
          // 이 방패에는 증표 창구가 없다 — 막지 않고 들여보낸다 (한 시간 뒤 다시)
          보관.setItem(열쇠, JSON.stringify({ exp: Date.now() + 3600_000, skip: true }));
          return 닫기();
        }
        if (j.deny) {
          표(j.checks);
          글.className = "m bad";
          글.innerHTML = `${이스(T("deny"))}<br>${이스(T("deny_help"))}<code>${이스(j.incident || "")}</code>`;
          return 끝내기(false);
        }
        if (!j.c) throw new Error("no challenge");
        표(j.checks);
        if (j.mode === "slow") {
          글.textContent = (방법 === "slow" ? T("slow_title") : T("slow_why"));
          막대.hidden = false;
        }
        const 몫 = 2 ** j.d;
        const x = await 작업증명(j.c, j.d, (n) => {
          if (j.mode === "slow") {
            const pct = Math.min(99, Math.round((1 - Math.exp(-n / 몫)) * 100));
            막대.firstChild.style.width = pct + "%";
            글.textContent = T("slow_wait", { pct });
          }
        });
        const p = await 원래fetch(`${발급}/api/_shield/pass`, { method: "POST", credentials: "omit", headers: { "content-type": "text/plain" }, body: JSON.stringify({ c: j.c, x: String(x), s: 신호() }) });
        const q = await p.json().catch(() => ({}));
        if (q.deny) {
          표(q.checks);
          글.className = "m bad";
          글.innerHTML = `${이스(T("deny"))}<br>${이스(T("deny_help"))}<code>${이스(q.incident || "")}</code>`;
          return 끝내기(false);
        }
        if (q.need === "slow") {
          표(q.checks);
          방법 = "slow";
          continue;
        }
        if (!q.pass) throw new Error(q.error || "no pass");
        표(q.checks);
        보관.setItem(열쇠, JSON.stringify({ pass: q.pass, exp: q.exp, mode: q.mode }));
        막대.hidden = true;
        글.className = "m ok";
        글.textContent = T("ok");
        끝내기(true);
        return setTimeout(닫기, 700);
      }
      throw new Error("loop");
    } catch {
      // 확인 서버에 닿지 않음 — 사람을 가두지 않는다 (진짜 막기는 방패가 서버에서 한다). 10분 뒤 다시.
      글.className = "m";
      글.textContent = T("error");
      보관.setItem(열쇠, JSON.stringify({ exp: Date.now() + 600_000, skip: true }));
      끝내기(true);
      setTimeout(닫기, 1500);
    }
  }

  if (!증표읽기()) 띄우기();
  window.TRIBEGate = { 띄우기, 증표버리기, 말: () => 말 };
})();
