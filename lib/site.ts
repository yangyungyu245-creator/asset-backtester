/**
 * 사이트 이름과 주소는 여기 한 곳에서만 정한다.
 * 도메인을 바꾸면 이 파일만 고치면 사이트맵·canonical·공유 카드·robots가 같이 바뀐다.
 */
export const SITE_NAME = "파이어족";
export const SITE_NAME_EN = "FIREZOK";
export const SITE_HOST = "firezok.kr";
export const SITE_URL = `https://${SITE_HOST}`;
/** 예전 주소. next.config.js에서 여기로 들어온 요청을 SITE_URL로 영구 이동시킨다. */
export const LEGACY_HOST = "firelife.vercel.app";
