# MAXIMUM MOBILITY — official site (core business only · 100% 한국어)

**https://yg8bae-beep.github.io/**

이 저장소는 **본업(핵심 사업) 전용** 사이트입니다: 가락동 정비센터와 전국 협력 지사 네트워크를
기반으로 한 바이크 B2B 리스·렌탈, 그리고 마플샵의 공식 모토 어패럴 굿즈.
2026-12-20 전면 개편으로 **모든 페이지가 100% 한국어 + 원(₩ / 원)** 으로 통일되었습니다
(해외 판매·디지털 스튜디오 노출은 이 도메인에 섞지 않습니다).

## Pages

- `/` — 루트 홈 (100% 한국어 · 100% 본업)
  - 히어로: **바이크 B2B 리스·렌탈** (배달 지사·사업자용) · ① 바이크 B2B 리스·렌탈 → `/mobility/`,
    ② 공식 모토 어패럴 굿즈 (마플샵), ③ 100% 텍스트 문의 → `/issues/`
  - 헤더 내비: `01 바이크 B2B` → `/mobility/`, `02 공식 굿즈` → `#supply`, `00 취급 품목` → `#index`,
    `03 문의` → `#contact`. 헤더 CTA·히어로 첫 버튼 → `/mobility/`.
  - 섹션 순서: 히어로 → 01 `#mobility` (가락동 정비센터 · 전국 협력 지사 네트워크) → 02 `#supply`
    (공식 모토 어패럴 굿즈, 마플샵 라이브 10종, 가격 원 표기) → 00 `#index` (취급 품목 3개 항목)
    → 03 문의 (`/issues/` + GitHub Issues) → 푸터.
  - 디지털 도구·계산기·웹앱 데모·파트너 카탈로그·해외 판매 링크 없음.
- `/mobility/` — 바이크 B2B 리스·렌탈 전용 사이트 (ko): 핵심 원칙 3축, 2트랙 프로세스, 가락동 정비센터,
  2026 손익 시뮬레이터(입력값은 브라우저 localStorage에만 저장), FAQ, GitHub Issues 문의.
  다크 `#0F1114` / 골드 `#E5B935`, 진짜 원본 스텐실 로고.
- `/issues/` — 문의 채널 허브 (공개 GitHub Issues 트래커, 100% 텍스트 문의).
- `/privacy/` — 개인정보처리방침 (한국어 · 계정·쿠키·분석·제3자 요청 없음).
- `/terms/` — 이용약관 (한국어 · B2B 정보 제공, 청약·견적 아님, 시뮬레이터 추정치).
- `/404.html` — 없는 페이지 안내 (한국어, 홈·`/mobility/`·`/issues/` 링크만).

## Separation lock (2026-12-20 — "완전 이원화" + 언어·통화 분리)

- 이 도메인에서 디지털 스튜디오(`/mxm-lab-tools/`, `/partners/`, `/b2b/` — 무료 웹툴, B2B 웹앱 데모,
  OS 카탈로그)는 **저장소에서 제거**되었고, 별도 브랜드 **MXM Systems**의 독립 사이트
  (`downloads/independent_digital_studio/site/`)로 재구축되었습니다.
- 이 사이트에는 `/mxm-lab-tools/`, `/partners/`, `/b2b/`, Gumroad, Redbubble·TeePublic 등 해외 판매나
  디지털 도구 링크·언급이 **0건**입니다. 다시 추가하지 마세요.
- 언어·통화 원칙: **국내 노출 = 100% 한국어 + 원(₩)**, **해외 노출 = 100% 영어 + 달러($)**.

## Technical

- 손으로 쓴 정적 HTML/CSS/JS. 프레임워크·쿠키·분석·제3자 요청 없음.
- 한글 타이포그래피: Pretendard → Apple SD Gothic Neo → Noto Sans KR → Malgun Gothic 시스템 폰트 스택,
  `word-break: keep-all`, 본문 라인하이트 1.7 (외부 웹폰트 요청 없음).
- 파비콘: 진짜 원본 스텐실 로고 아이콘 세트(`favicon.svg`, `favicon-16/32/48.png`, `favicon.ico`,
  `apple-touch-icon.png`, `icon-192/512.png`), `TRUE_ORIGINAL_HEX_KNOCKOUT_4500x4500.png`에서 생성.
- 굿즈 쇼케이스는 앞가슴 대형 프린트 + 진짜 원본 헥사곤 크레스트만 사용
  (`goods-lookbook-crest.jpg`, `logo-card.jpg`, `comic-poster-01/10/11/12.jpg`).
- 마플샵 라이브 10종 (`26228355`, `26228340`, `26228321`, `26228313`, `26227952`,
  `26227801`, `26227681`, `26227645`, `26227621`, `26227588`), 가격 원 표기.
- 개인 이름·전화번호·개인 이메일은 게시하지 않습니다. 문의: https://github.com/yg8bae-beep/yg8bae-beep.github.io/issues
