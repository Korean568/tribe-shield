/**
 * ⏰ TRIBE 검사 깨우기 — Cloudflare 예약으로 GitHub Actions 「TRIBE 바깥 검사」를 5분마다 돌린다.
 *
 * GitHub 자기 예약(schedule)은 14시간 넘게 한 번도 안 돌았다 (2026-12-12 확인). 그래서 시계만 Cloudflare 로 옮겼다.
 * 검사와 이슈 알림은 그대로 GitHub 이 한다 (.github/workflows/tribe-check.yml).
 *
 *   · 바깥에서 부르는 주소가 없다 (fetch 없음 · workers_dev 꺼짐) — 예약만 받는다
 *   · 비밀값 GITHUB_TOKEN 하나: fine-grained 토큰 · 저장소 tribe-shield 하나만 · Actions 읽기와 쓰기만
 *   · /api 까지 보는 검사는 한 시간에 한 번 (매시 0~4분 차례)
 */
const 저장소 = "Korean568/tribe-shield";
const 워크플로 = "tribe-check.yml";

async function 깃허브(env, 방식, 길, 몸) {
  return fetch(`https://api.github.com/repos/${저장소}/actions/workflows/${워크플로}/${길}`, {
    method: 방식,
    headers: {
      authorization: `Bearer ${env.GITHUB_TOKEN}`,
      accept: "application/vnd.github+json",
      "x-github-api-version": "2022-11-28",
      "user-agent": "tribe-check-clock",
      ...(몸 ? { "content-type": "application/json" } : {}),
    },
    body: 몸 ? JSON.stringify(몸) : undefined,
    signal: AbortSignal.timeout(15_000),
  });
}

/** 검사 한 번 깨우기. 안 되면 던진다 — Cloudflare 예약 기록에 실패로 남게 */
export async function 깨우기(env, 때 = Date.now()) {
  if (!env.GITHUB_TOKEN) throw new Error("GITHUB_TOKEN 이 없어요");
  const api = new Date(때).getUTCMinutes() < 5;
  const 부르기 = () => 깃허브(env, "POST", "dispatches", { ref: "main", inputs: { api: String(api) } });
  let r = await 부르기();
  // 60일 동안 커밋이 없으면 GitHub 이 예약 있는 워크플로를 꺼 버린다 → 다시 켜고 한 번 더
  if (r.status === 403 || r.status === 422) {
    const 켜기 = await 깃허브(env, "PUT", "enable");
    if (켜기.ok) r = await 부르기();
  }
  if (!r.ok) throw new Error(`GitHub 이 안 받았어요: ${r.status} ${(await r.text()).slice(0, 200)}`);
  console.log(JSON.stringify({ "⏰": "검사 깨움", api }));
  return { api };
}

export default {
  async scheduled(event, env) {
    await 깨우기(env, event.scheduledTime);
  },
};
