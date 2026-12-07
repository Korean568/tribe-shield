/**
 * 🌐 말 — TRIBE 와 같은 9개 말 (web/lib/i18n/lang.ts 의 LANGS).
 * 사전은 이 폴더의 <말>.json (모두 평평한 「열쇠 → 글」). 빠진 열쇠는 한국어(ko.json)로 채운다.
 * 글 속 {이름} 은 값으로 바뀐다.
 *
 * 말 고르기:  --lang en  →  환경 변수 TRIBE_LANG  →  컴퓨터 말(Intl · LANG)  →  한국어
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const 말들 = ["ko", "en", "ja", "zh", "fr", "de", "ru", "pt", "ar"];
export const 말이름 = { ko: "한국어", en: "English", ja: "日本語", zh: "中文", fr: "Français", de: "Deutsch", ru: "Русский", pt: "Português", ar: "العربية" };
export const 지역 = { ko: "ko-KR", en: "en-US", ja: "ja-JP", zh: "zh-CN", fr: "fr-FR", de: "de-DE", ru: "ru-RU", pt: "pt-BR", ar: "ar" };

const 여기 = path.dirname(fileURLToPath(import.meta.url));

export function 사전읽기(말) {
  try {
    return JSON.parse(fs.readFileSync(path.join(여기, 말 + ".json"), "utf8"));
  } catch {
    return {};
  }
}

/** 인자에서 --lang 을 꺼내 말을 정하고, --lang 과 그 값은 인자에서 지운다 */
export function 말정하기(인자) {
  let 고른 = "";
  const i = 인자.findIndex((a) => a === "--lang" || a.startsWith("--lang="));
  if (i >= 0) {
    if (인자[i].includes("=")) {
      고른 = 인자[i].split("=")[1];
      인자.splice(i, 1);
    } else {
      고른 = 인자[i + 1] || "";
      인자.splice(i, 2);
    }
  }
  let 컴퓨터 = "";
  try {
    컴퓨터 = Intl.DateTimeFormat().resolvedOptions().locale;
  } catch {}
  for (const c of [고른, process.env.TRIBE_LANG, 컴퓨터, process.env.LANG]) {
    const l = String(c || "").slice(0, 2).toLowerCase();
    if (말들.includes(l)) return l;
  }
  return "ko";
}

/** t(열쇠, 값) — 그 말의 글. t.말 · t.rtl · t.지역 도 같이 */
export function 옮기개(말) {
  const ko = 사전읽기("ko");
  const 사전 = 말 === "ko" ? ko : { ...ko, ...사전읽기(말) };
  // 값이 "@열쇠" 꼴이면 그것도 옮긴다 (예: { what: "@key.aws" } → "AWS 열쇠")
  const t = (열쇠, 값 = {}) =>
    String(사전[열쇠] ?? 열쇠).replace(/\{(\w+)\}/g, (m, n) => {
      if (값[n] === undefined) return m;
      const v = String(값[n]);
      return v.startsWith("@") ? String(사전[v.slice(1)] ?? v.slice(1)) : v;
    });
  t.말 = 말;
  t.rtl = 말 === "ar";
  t.지역 = 지역[말] || "ko-KR";
  t.있나 = (열쇠) => 열쇠 in 사전;
  return t;
}

/** 등급 (코드 안에서는 한국어 이름 그대로 쓰고, 보여 줄 때만 옮긴다) */
export const 등급열쇠 = { 위험: "level.critical", 높음: "level.high", 보통: "level.medium", 참고: "level.info", 좋음: "level.good" };
