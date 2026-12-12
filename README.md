# 🛡 TRIBE 해킹 방지 프로그램

TRIBE(TRIBE BLOG · CODE · TV · MUSIC · ART · EDITOR · VIDEO · STUDIO · 게임토피아) 전용 보안 도구입니다.
세 가지로 되어 있어요.

| | 하는 일 | 파일 |
|---|---|---|
| 🛡 **TRIBE 방패** | 사이트 입구(Cloudflare Worker)에서 해킹 요청을 **막는다** | `방패/shield.js` |
| 🔍 **TRIBE 검사기** | TRIBE 코드를 훑어서 구멍을 **찾아 보고서로 낸다** | `검사기/scan.mjs` |
| 🖥 **컴퓨터 훑기** | **허락을 받고** TRIBE 를 만드는 컴퓨터를 본다 · 거절하면 바깥에서 TRIBE 사이트를 본다 | `컴퓨터/훑기.mjs` |

설치할 꾸러미가 없습니다. Node 18 이상만 있으면 돼요.

```powershell
npm test          # 방패 시험 (108가지)
npm run scan      # ../블로그 (TRIBE) 검사 → 보고서/보고서.html
npm run pc        # 컴퓨터 훑기 (먼저 물어봐요) → 보고서/컴퓨터.html
```

### 🌐 9개 말

세 도구 모두 TRIBE 와 같은 9개 말로 돌아요 — 한국어 · English · 日本語 · 中文 · Français · Deutsch · Русский · Português · العربية.
말은 `--lang` → 환경 변수 `TRIBE_LANG` → 컴퓨터 말 → 한국어 순서로 골라요. 보고서 HTML 도 그 말로 나오고, 아랍어는 오른쪽→왼쪽이에요.

```powershell
node 검사기/scan.mjs --lang en
node 컴퓨터/훑기.mjs --lang ja      # 물을 때 「はい」 라고 답해도 돼요 (yes · oui · ja · да · sim · نعم …)
node 말/확인.mjs                    # 9개 말 사전에 빠진 열쇠 · {자리}가 없나 확인
```

보이는 글은 모두 `말/<말>.json` 에 있어요 (`ko.json` 이 바탕 — 다른 말에 빠진 글은 한국어로 나와요).
아티팩트 화면에도 말 고르기가 있어요 (`?lang=en` 도 돼요).

---

## 🛡 TRIBE 방패

요청이 들어오면 위에서부터 차례로 봅니다. 하나라도 걸리면 거기서 막아요.

| 순서 | 막는 것 | 예 |
|---|---|---|
| ① | 갇힌 IP | 공격을 10분에 8번 하면 15분 가둠 · `SHIELD_BLOCK_IPS` 로 영영 막기 |
| ② | 이상한 요청 방식 | `TRACE` · `PROPFIND` … |
| ③ | 해킹 도구 | `sqlmap` · `nikto` · `nuclei` · `gobuster` … |
| ④ | 숨은 · 위험 파일 | `/.env` · `/.git/config` · `/wp-admin` · `*.php` · `*.sql` · `/dev.db` |
| ⑤ | 경로 넘기 · 끼우기 | `../../etc/passwd` · `%00` · 줄바꿈(CRLF) |
| ⑥ | 주소 속 공격 글 | SQL 주입 `' OR 1=1` · XSS `<script>` · 명령 주입 · Log4Shell · SSRF |
| ⑦ | 남의 사이트 요청 (CSRF) | 로그인 쿠키를 들고 TRIBE 밖 사이트에서 보낸 POST |
| ⑧ | 너무 큰 몸통 | 올리기 창구가 아닌데 8MB 넘음 |
| ⑨ | 횟수 제한 | IP 하나당 1분 1200번 · **로그인 · 가입 10분 60번** (비밀번호 찍어보기 막기) |

막힌 사람에게는 **그 사람의 말로** 알려 줘요 — TRIBE 와 같은 9개 말(한국어 · English · 日本語 · 中文 · Français · Deutsch · Русский · Português · العربية, 아랍어는 오른쪽→왼쪽). 말은 `?lang=` → 블로그 쿠키 `geulbeot.lang` → 브라우저 말(Accept-Language) → 한국어 순서로 골라요. api 는 JSON `{ error(그 말로), kind, 사건번호 }`.

그리고 나가는 답에 보안 머리글을 붙여요: `nosniff` · `HSTS` · `frame-ancestors`(TRIBE 끼리만 iframe) · `Referrer-Policy` · 쿠키 `Secure`.

### 일부러 안 막는 것

TRIBE 는 **글 · 코드 본문에 `<script>` 나 SQL 이 정상으로 들어가는** 곳이 많아요
(게임토피아 게임 올리기 · TRIBE CODE · STUDIO · 블로그 코드 블록 · EDITOR 자막).
그래서 방패는 **몸통은 안 보고 주소만** 봅니다. 몸통 속 SQL 주입은 창구가 이미 막고 있어요
(SQL 이 전부 `` db()`… ${값}` `` 꼴이라 값이 따로 갑니다).

그 밖에 지나가게 시험해 둔 것: 업로드 20MB 조각 · `/f/…` 파일 · 로그인 창문(tribe-login · tribe-signup) ·
케이브빌드 허브(korean568.github.io) · 크론(`/api/cavebuild/scan`) · `/u/console` 같은 사람 이름 ·
`cat 영상` · `"고양이" #동물` 같은 검색.

### 사이트에 붙이는 법

> 2026-12-07: TRIBE 12곳과 블로그 Worker 에 붙었어요 — 처음엔 지켜보기였고, 지금은 **막기**예요. `SHIELD_PROXY_KEY` 도 tribeblog · tribe-login · tribe-signup 에 들어갔어요.
> Pages 화면 파일은 `_routes.json` 때문에 방패를 안 거치고 `/api/*` · `/f/*` 만 거쳐요. 그래서 `/.env` 는 403 이 아니라 첫 화면(200)이 나와요 — 새는 건 없어요.

`shield.js` 를 `블로그/cloudflare/shield.js` 로 복사한 뒤

**① 사이트들 (`cloudflare/build.mjs` 가 만드는 `_worker.js`)** — 만들어지는 글에서

```js
import { 감싸기 } from "../../../shield.js";          // 맨 위에 한 줄
export default 감싸기({ async fetch(request, env, ctx) { … } }, { 사이트: "tribetv" });  // { … } 를 감싸기( … ) 로
```

로그인 창문(tribe-login · tribe-signup)은 블로그로 넘길 머리글에 `창문머리(request, env, 머리)` 를 한 줄 더해 주세요.
그래야 블로그가 진짜 IP 로 로그인 횟수를 셉니다 (둘 다 `SHIELD_PROXY_KEY` 를 같은 값으로).

**② TRIBE BLOG (`web/cloudflare-worker.mjs`)**

```js
import { 감싸기 } from "../cloudflare/shield.js";
export default 감싸기({ fetch(…) { … }, async scheduled(…) { … } }, { 사이트: "tribeblog" });
```

`scheduled`(🤖 수위 봇 크론) 같은 다른 것은 그대로 지나갑니다.

> 💡 처음 며칠은 `SHIELD_MODE=지켜보기` 로 두세요. 막지 않고 기록만 해서, 잘못 막히는 게 있는지 먼저 볼 수 있어요.
> Pages 사이트는 `_routes.json` 에 있는 주소(`/api/*` · `/f/*`)만 Worker 를 거쳐요. 화면 파일까지 지키려면 `"/.env*", "/.git/*", "/wp-*"` 도 넣으면 훑개를 잡아 가둡니다.

### 바꿀 수 있는 것 (Cloudflare 환경 변수 · `wrangler secret`)

| 이름 | 뜻 |
|---|---|
| `SHIELD_MODE` | `막기`(기본) · `지켜보기`(기록만) |
| `SHIELD_OFF` | `1` 이면 방패 끄기 (급할 때) |
| `SHIELD_BLOCK_IPS` | 영영 막을 IP (쉼표로) |
| `SHIELD_ALLOW_ORIGINS` | POST 를 받아 줄 주소 더하기 (쉼표로) |
| `SHIELD_WEBHOOK` | 디스코드 웹훅 — 막을 때마다 알림 (30초에 한 번 모아서) |
| `SHIELD_PROXY_KEY` | 로그인 창문 ↔ 블로그 사이 비밀 (진짜 IP 넘기기) |
| `SHIELD_RL` | Cloudflare `ratelimits` 묶음 — 있으면 여러 Worker 에 걸쳐 정확히 셈 |

막힌 요청은 `wrangler tail` 에 `{"🛡":"TRIBE 방패", 사건번호, 종류, ip, 경로 …}` 로 찍혀요.
막힌 사람 화면에도 **사건 번호**가 나오니, 잘못 막혔다는 신고가 오면 그 번호로 찾으면 됩니다.

### 알아 둘 것

- 횟수는 Worker 한 개 안에서만 세요. Cloudflare 는 요청을 여러 곳으로 나누니 「대충」입니다.
  정확히 세려면 `SHIELD_RL` 을 묶으세요.
- 학교 와이파이처럼 여러 명이 IP 하나를 쓰면 같이 세져요. 그래서 한도를 넉넉하게 잡았어요.
- 방패는 **문 앞 경비**예요. 창구 안의 로그인 확인 · SQL 태그 템플릿 · escape 를 대신하지 않습니다.

---

## ☑ 해커가 아닙니다

TRIBE 에 처음 들어오면 「☐ 해커가 아닙니다」 체크박스가 떠요. 누르면 브라우저와 접속으로 보이는 것만 몇 초 살펴봐요 (파일 · 개인 정보는 안 봐요).

| 살피는 것 | 수상하면 |
|---|---|
| ① 공격 기록 — 방패에 막힌 적이 있나 | 1~2번: 다른 방법 · 3번 넘게 / 갇힘: 거절 |
| ② 해킹 도구 — sqlmap · curl · 자동 조종 이름표 | 해킹 도구: 거절 · 그 밖: 다른 방법 |
| ③ 꾸민 브라우저 — 이름표와 머리글 · webdriver · 머리 없는 브라우저 | 다른 방법 |
| ④ 숨은 길 — Tor · 데이터센터 망 | 다른 방법 |

- 통과하면 방패가 서명한 **증표**를 받아요(보통 30일). 다음부터는 아무것도 안 떠요.
- **다른 방법**은 오래 걸리는 계산 문제(작업 증명)예요. 사람은 기다리면 되지만, 봇을 수천 개 돌리는 해커에게는 비싸요. 이렇게 받은 증표는 하루만 가요. 누구나 「다른 방법으로 확인」을 눌러 이 길로 갈 수 있어요.
- 말: 페이지가 넘긴 `data-lang` → TRIBE 에서 고른 말(`tribe.<사이트>.lang` · `geulbeot.lang`) → 브라우저 말 → 9개 말에 없으면 영어. (형이 정함: 고른 말 → 브라우저 말)
- iframe 안에서는 안 떠요 (바깥 페이지가 이미 했어요).

붙이기 — 페이지 `<head>` 에 한 줄:

```html
<script src="/shield-gate.js" data-issuer="https://tribeblog.pages.dev" data-site="tv"></script>
```

- `방패/gate.js` 를 `shield-gate.js` 로 올려요. 고칠 때는 `방패/gate.src.js` 를 고치고 `npm run gate` 로 다시 만들어요.
- 증표는 방패가 줘요: `GET /api/_shield/challenge` → `POST /api/_shield/pass`. 서명 열쇠는 `SHIELD_PASS_KEY` 이고, 없으면 `SHIELD_PROXY_KEY` 를 써요. 둘 다 없으면 창구가 꺼지고, 화면은 막지 않고 들여보내요.
- **진짜 막기는 서버에서 해요.** `SHIELD_REQUIRE_PASS=1` 이면 `/api` 쓰기(POST · PUT · PATCH · DELETE)에 증표(`x-tribe-pass`)가 있어야 해요. 화면 체크박스는 해커가 건너뛸 수 있지만, 증표 없이는 글을 못 써요. 봇 · 웹훅 창구는 `증표면제` 로 빼요.
- gate.js 는 같은 사이트로 가는 `fetch` 에 증표를 붙여요. 방패가 「증표 없음 · 공격」으로 막으면 증표를 버리고 체크박스를 다시 띄워요.

## 🔍 TRIBE 검사기

```powershell
node 검사기/scan.mjs                 # ../블로그
node 검사기/scan.mjs ../CAVEBUILD    # 다른 폴더
node 검사기/scan.mjs --npm           # 알려진 구멍 있는 꾸러미(npm audit)도
```

코드는 **읽기만** 합니다. 비밀 열쇠는 보고서에 앞 8글자만 찍어요.

| 찾는 것 | 등급 |
|---|---|
| 코드 · 배포 파일에 박힌 비밀 열쇠 (Claude · OpenAI · AWS · GitHub · Discord · DB 주소 · 결제 …) | 🔴 위험 |
| 배포 폴더(`cloudflare/out/*/public`)에 들어간 `.env` · `.db` · `.pem` | 🔴 위험 |
| git 에 올라간 비밀 파일 · `.gitignore` 에 `.env` 없음 | 🔴 / 🟠 |
| SQL 주입 꼴 (`$queryRawUnsafe` + 이어 붙이기 · `.query(\`…${}\`)`) | 🟠 높음 |
| 로그인 확인 없이 POST · DELETE 받는 창구 | 🟠 높음 |
| 로그인 표를 `Math.random` 으로 · CORS 모두 허용 + 쿠키 | 🟠 높음 |
| `innerHTML` 에 변수 · `document.write` · 열린 이동 · 찍어보기 막기 없음 · 방패 안 달림 | 🟡 보통 |
| `eval` · `new Function` | 🔵 참고 |

### ✔ 사람이 확인함

검사기는 꼴만 보고 찾아서, 사람이 읽어 보면 괜찮은 것도 잡아요 (예: escape 한 값을 넣는 `innerHTML`).
읽어 보고 괜찮으면 `검사기/확인함.json` 에 까닭과 함께 넣어요. 그런 곳은 **점수에서 빼고** 보고서에 「✔ 사람이 확인함」으로 따로 보여요.

```powershell
node 검사기/scan.mjs --확인함 games3d/home.js --까닭 "사람 글은 GB.esc 를 거쳐요" --누가 "이름"
node 검사기/scan.mjs --확인함 index.html --종류 hardcoded_secret --까닭 "가짜 예시"   # 한 종류만
```

줄 번호가 아니라 **그 줄의 글**로 맞춰요. 그래서 줄이 밀려도 그대로 맞고, 같은 파일에 **새로 생긴 것은 다시 걸려요**.
고쳐서 안 나오게 된 것은 「이제 안 나오는 것 n곳」으로 알려 줘요.

결과는 화면과 `보고서/보고서.html` (등급별로 걸러 볼 수 있음) · `보고서/보고서.json` 에 나옵니다.
보고서 폴더는 TRIBE 코드 조각이 들어 있어서 git 에 안 올립니다.

### 2026-12-07 TRIBE 검사 결과 — 100점 (74 → 방패 78 → 로그인 잠금 82 → 남은 구멍 고침 88 → 사람이 확인한 28곳 빼기 100)

- 🔴 위험 0 — 코드 · 배포 파일 · git 에 비밀 열쇠 없음 ✅
- ✅ ~~TRIBE BLOG 로그인에 비밀번호 찍어보기 막기가 없음~~ → 고침: `web/lib/login-lock.ts` (같은 아이디 5번 틀리면 10분 쉼 · 블로그와 케이브빌드 로그인이 같이 셈 · 없는 아이디도 똑같이 셈). 검사기는 이제 「부르는 쪽」에 잠금이 있는지도 봐요.
- ✅ ~~번역 창구 `web/app/api/mt` 가 아무 글이나 받음~~ → 고침: 이제 `{ postId, part, to }` 만 받고 글은 서버가 꺼내요.
- ✅ 게임토피아 `games3d/community.js` 의 `innerHTML` 28곳 — 블로그 세션이 다 읽어 봤어요. 사람이 쓴 글은 원래 다 escape 돼 있었고, 더 튼튼하게 `num()` · `url()` 을 더했어요. `home.js` · `pvai.html` 등 나머지도 읽어 봤어요 → 27곳 모두 `확인함.json` 에.
- ✔ 첫 시제품 `index.html` 의 뻔한 가짜 예시 사용자 비밀번호예요 (어느 사이트에도 안 올라가요). 형 본명이 든 예시는 지웠어요.

---

## ⏱ 수시 검사 (GitHub Actions)

`.github/workflows/tribe-check.yml` 이 TRIBE 사이트 12곳을 밖에서 찔러 봐요 (`node 컴퓨터/훑기.mjs --ci`).

- 보는 것: 보안 머리글 · `/.env` · `/.git` · 서버 코드가 새는지 · CORS. `/api` 를 거치는 검사(Worker 를 부름)는 **한 시간에 한 번만** 해요.
- 알림은 **바뀔 때만** 해요 (`검사기/알림.mjs`). 🔴 · 🟠 가 새로 생기면 이슈를 열어요(메일 1통). 그대로면 조용하고, 바뀌면 댓글을 달고, 다 고쳐지면 저절로 닫아요.
- 열쇠는 `node 방패/검사열쇠.mjs github` → (형이) `node 방패/검사열쇠.mjs cloudflare` 로 넣어요.
- 우리 검사가 `/.env` 를 찔러도 가짜 사건이 쌓이지 않게 해요. GitHub 저장소 secret `TRIBE_SCAN_KEY` 와 방패 Worker 의 `SHIELD_SCAN_KEY` 에 **같은 값**을 넣으면, 방패는 막는 건 그대로 하되 사건 기록 · 디스코드 알림 · 가두기에서 빼요.
- ⏰ **시계는 Cloudflare 예약이에요** (`예약/worker.js` · Worker 이름 `tribe-check`). 5분마다 GitHub 검사를 깨우기만 해요. GitHub 자기 예약은 14시간 넘게 한 번도 안 돌아서 옮겼고, 한 시간마다 한 번만 보조로 남겼어요.
- 시계에 필요한 비밀값은 `GITHUB_TOKEN` 하나예요: fine-grained 토큰, 저장소는 `tribe-shield` 하나만, 권한은 Actions 읽기와 쓰기만. `예약` 폴더에서 올린 뒤 `npx.cmd wrangler secret put GITHUB_TOKEN --name tribe-check` 로 넣어요. 토큰이 만료되면 시계가 멈추니 새로 넣어야 해요.
- 코드 검사(`scan.mjs`)는 비공개 코드라 여기서 안 해요. TRIBE 코드 저장소의 워크플로가 이 저장소를 받아서 돌려요 (`--대상 블로그` 로 확인함 목록과 맞춰요).

## 🖥 컴퓨터 훑기

TRIBE 를 만드는 컴퓨터가 털리면 Cloudflare · GitHub 열쇠도 같이 털려요. 그래서 컴퓨터도 봐요.
**먼저 물어봅니다.** 무엇을 읽는지 보여 주고, 「예」라고 해야 시작해요.

```powershell
npm run pc                                  # 물어보고 시작
node 컴퓨터/훑기.mjs --예 --만 1,2           # 윈도우 보안 · 열린 문만
node 컴퓨터/훑기.mjs --예 --폴더 D:\작업      # 훑을 폴더를 정해서
```

| 허락하면 | 보는 것 |
|---|---|
| ① 윈도우 보안 | 백신 · 실시간 보호 · 방화벽 · UAC · 윈도우 업데이트 · 화면 잠금 · 와이파이가 「개인」인지 |
| ② 열린 문 | 같은 와이파이의 남이 들어올 수 있는 개발 서버 · DB · 디버거 · 원격 데스크톱 |
| ③ 개발 도구 열쇠 | Cloudflare(wrangler) 로그인 · `.git-credentials` · GitHub CLI · npm · AWS · 비밀번호 없는 SSH 열쇠 |
| ④ 굴러다니는 비밀 | 바탕화면 · 문서 · 다운로드의 `.env`(git 에 올라갔나 · .gitignore 에 있나) · 열쇠 파일 · 「비밀번호.txt」 · 글 속 API 열쇠 |

- 읽기만 해요. 아무것도 안 바꾸고, 아무것도 밖으로 안 보내요.
- 브라우저 비밀번호 · 사진 · 메일은 안 봐요. 찾은 열쇠는 앞 8글자만 보여요.
- 보고서(`보고서/컴퓨터.html`)는 이 컴퓨터에만 남아요 (git 에 안 올라가요).
- 물어볼 수 없는 곳(자동 실행)에서는 거절한 것으로 해요.

**거절하면** 컴퓨터는 안 보고 **⑤ 바깥에서 TRIBE 사이트 검사**를 해요. 해커가 보는 그대로
TRIBE 사이트 12곳에 보안 머리글이 있는지, `/.env` · `/.git` · 서버 코드가 새는지, CORS 가 열렸는지 봐요.

> 2026-12-07 바깥 검사: 새는 파일 · 열린 CORS 없음 ✅ · **12곳 모두 iframe 막기(클릭재킹 막기)가 없음** → 방패를 붙이면 붙어요.
