/* ═══════════════════════════════════════════════════════════════════════════
 * v4.3.117 — 첫 진입 5장 기능 가이드 + 화면별 [?] 1탭 도움말 (순수 드롭인 module)
 *
 *  · 원본 앱 코어(js/app · js/map 등) 무수정. 읽기용 훅만 사용:
 *      document.documentElement.dataset.ready / splashDone, #modal-root, #settings-body …
 *  · 첫 진입: localStorage[rider_guide_v43117_seen] 없음 → 스플래시·부팅 모달이 끝난 뒤
 *            5장 슬라이드 카드 1회 자동 노출(스와이프 + 버튼).
 *  · 각 화면/시트의 [?] 버튼 → 해당 화면 핵심 기능·꿀팁 미니 바텀시트.
 *  · Android 뒤로가기: window.__mxmBackHandler 래핑 + history popstate 둘 다 지원.
 *  · [설정] 맨 위에 [사용 가이드 다시 보기] 1줄 자동 삽입(재렌더 시 자동 복구).
 * ═══════════════════════════════════════════════════════════════════════════ */

const VERSION = '4.3.117';
const SEEN_KEY = 'rider_guide_v43117_seen';
const SLIDE_N = 5;

const $ = (sel, root) => (root || document).querySelector(sel);
const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

/* ─────────────────────────── 아이콘 (인라인 SVG) ─────────────────────────── */
const IC = {
  hud: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.4 19.2 20.2 12 16.6 4.8 20.2z"/><path d="M12 3.4v13.2"/></svg>',
  crew: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6.8A2.8 2.8 0 0 1 6.8 4h6.4A2.8 2.8 0 0 1 16 6.8v3.4a2.8 2.8 0 0 1-2.8 2.8H9.2L5.6 15.4V13H6.8A2.8 2.8 0 0 1 4 10.2z"/><path d="M17.2 8.6h.6A2.2 2.2 0 0 1 20 10.8v2.8a2.2 2.2 0 0 1-2.2 2.2h-.4v2.4L14.8 15.8h-3"/></svg>',
  ledger: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3.6h12v17l-2.4-1.6-2.4 1.6-1.2-1.2-1.2 1.2-2.4-1.6L6 20.6z"/><path d="M9 8.4h6M9 12h6M9 15.6h4"/></svg>',
  place: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4.5 20V6.2A1.7 1.7 0 0 1 6.2 4.5h6.6A1.7 1.7 0 0 1 14.5 6.2V20"/><path d="M3 20h13"/><path d="M7.4 8.4h4.2v3.6H7.4z"/><path d="M14.5 10h2.3a1.9 1.9 0 0 1 1.9 1.9v3.6a1.3 1.3 0 0 0 2.6 0v-5.2L18.9 7.4"/><path d="M16.5 20.2c2.4-1.9 3.6-3.3 3.6-4.7a3.5 3.5 0 0 0-7 0c0 1.4 1.2 2.8 3.4 4.7Z"/></svg>',
  fun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.4" y="8" width="17.2" height="11.6" rx="2.6"/><path d="M7.4 8 16.2 4"/><circle cx="8.6" cy="13.8" r="2"/><path d="M13.4 12.4h4.2M13.4 15.4h3"/></svg>',
};

/* ─────────────────────────── 5장 슬라이드 데이터 ─────────────────────────── */
const SLIDES = [
  {
    title: '운행 · 지도 · 내비 HUD',
    sub: '라이딩과 배달은 자동 전환 — 단속 카메라까지 한 화면',
    icon: IC.hud,
    items: [
      '<b>라이딩 · 배달 모드 자동 전환</b> — [운행 시작] 한 번이면 끝',
      '<b>오토바이는 후방만</b>, <b>자동차는 전방 · 후방 · 구간</b>까지 단속 카메라 알림',
      '과속하면 <b>붉은 비네팅</b>과 <b>단계별 비프음</b>으로 바로 경고',
      '<b>헤딩업</b>(주행 방향) 회전과 <b>큰 제한속도 표지판</b>으로 놓치지 않아요',
    ],
  },
  {
    title: '크루 · 커뮤니티 · 채팅',
    sub: '같은 지도 위에서 함께 달리는 라이더들',
    icon: IC.crew,
    items: [
      '같은 지도 위에 <b>크루 라이더 위치</b>가 함께 보여요',
      '<b>음성 통화 · 무전</b>으로 주행 중에도 안전하게 소통',
      '<b>지역 공용방은 글 전용</b> — 사진 · 위치 없이 깔끔하게',
      '<b>인증 크루방</b>은 사진 · 음성 · 라디오 같이 듣기까지',
      '<b>익명 0%</b> — 모든 활동이 프로필 · 칭호 · 뱃지로 이어져요',
    ],
  },
  {
    title: '자동 정산 · 장부 · 세무',
    sub: '배달 기록은 자동으로, 오차는 0원까지',
    icon: IC.ledger,
    items: [
      '<b>실시간 배달 카운팅</b> — 수락 · 픽업 · 완료 · 금액을 자동 집계',
      '<b>0원 오차 자동 검증</b>으로 정산 실수 걱정 없이',
      '<b>월별 장부</b> — 오늘 · 이번 달 수익과 영업일(06:00~05:59) 자동 정리',
      '<b>영수증 보관</b>과 <b>CSV · 엑셀 내보내기</b>까지 한 번에',
    ],
  },
  {
    title: '동네 · 주유 · 화장실 · 정비',
    sub: '라이더가 자주 찾는 곳을 지도에 그대로',
    icon: IC.place,
    items: [
      '주유 가격 <b>최저가 초록 · 최고가 빨강</b>으로 한눈에',
      '<b>개방화장실 29,000곳+</b> · <b>배터리 교환소 2,350곳+</b>',
      '<b>동네 맛집 · 장터 · 정비센터 5,880곳</b>을 한곳에서',
      '지도를 꾹 누르면 <b>내 단골집 · 화장실 핀</b> 저장',
    ],
  },
  {
    title: '라디오 · 맥시미샵 · 퀘스트',
    sub: '달리는 시간도, 쉬는 시간도 채워 주는 재미',
    icon: IC.fun,
    items: [
      '<b>무료 실시간 라디오</b> — 크루방에서 같이 듣기',
      '<b>맥시미샵</b> — 순정은 무료, 사제는 RPM으로 도색 · 슬라이드 짐대',
      '<b>매일 퀘스트</b>로 RPM과 <b>뱃지 250종+</b> 수집',
      '출석 체크만 해도 매일 <b>+30 RPM</b>',
    ],
    foot: '화면마다 [?] 버튼을 누르면 그 화면 도움말이 열려요 · 설정에서 언제든 다시 볼 수 있어요',
  },
];

/* ─────────────────────────── 화면별 [?] 도움말 데이터 ─────────────────────────── */
const TOPICS = {
  map: {
    title: '홈 · 지도 도움말', sub: '지도 한 장에 운행의 전부',
    lines: [
      '지도 위에 <b>같은 지역 라이더 · 단속카메라 · 주유소 · 화장실 · 정비센터</b>가 함께 보여요.',
      '맨 위 <b>현황판</b>: 오늘 매출 · 운행 시간 · 주행 km · 수락/픽업/완료 · 취소율.',
      '왼쪽 <b>[메뉴]</b>를 누르면 주유 · 화장실 · 핀업 · 과속 · 콜맵 · 음악 · 옵션 레이어를 켜고 꺼요.',
      '지도를 <b>꾹 누르면 핀 저장</b>, 오른쪽 [내비]는 길찾기 앱 연결, [맞춤]은 전체 보기 · 헤딩업 복귀.',
      '화면마다 <b>[?]</b>를 누르면 그 화면의 도움말이 바로 열려요.',
    ],
  },
  chat: {
    title: '커뮤니티 · 채팅 도움말', sub: '친구 · 채팅 · 게시판',
    lines: [
      '맨 위 탭에서 <b>친구 · 채팅 · 게시판</b>을 오가요.',
      '<b>지역 공용방은 글 전용</b> — 사진 · 위치 · 무전 없이 텍스트만.',
      '<b>인증 크루방</b>은 사진(24시간 자동 삭제) · 음성 통화 · 무전 · 라디오 같이 듣기까지.',
      '<b>익명 0%</b> — 모든 글과 댓글이 내 프로필 · 칭호로 이어져요.',
      '광고 · 외부 링크 · 도배는 자동 차단, 자세한 내용은 [운영정책].',
    ],
  },
  drive: {
    title: '장부 도움말', sub: '수익기록 · 차계부',
    lines: [
      '맨 위 <b>수익기록 · 차계부</b> 탭으로 오가요.',
      '영업일은 <b>06:00~05:59</b> — 달력의 날짜를 누르면 그날 상세 기록이 열려요.',
      '배달 <b>수락 · 픽업 · 완료</b>는 자동 카운팅 · <b>0원 오차 자동 검증</b>.',
      '달력 아래 <b>[지난 기록 출기]</b>로 최대 2주 기록도 꺼내 볼 수 있어요.',
      '설정 → 백업 · 데이터에서 <b>CSV · 엑셀 내보내기 · 가져오기</b>와 영수증 보관.',
    ],
  },
  neighborhood: {
    title: '동네 도움말', sub: '맛집 · 정비센터 · 장터',
    lines: [
      '맨 위 <b>맛집 · 정비센터 · 장터</b> 3개 탭.',
      '가게 등록 <b>+50 RPM</b> · 당일 영수증 후기 <b>+20 RPM</b> · 현장 확인 <b>+5 RPM</b>.',
      '<b>정비센터 5,880곳</b> — 거리순 목록, 전화 · 길찾기 · 리뷰.',
      '<b>장터</b>는 바이크 · 모빌리티 용품 직거래 — 키워드 알림을 걸어 둘 수 있어요.',
      '유료 제휴 가게는 맨 위 <b>VIP 추천 제휴(광고)</b> 섹션에 따로 표시돼요.',
    ],
  },
  restroom: {
    title: '화장실 도움말', sub: '개방화장실 · 현장 팁',
    lines: [
      '<b>개방화장실 29,000곳+</b> — 내 주변 1km · 3km · 전체로 골라 봐요.',
      '<b>[현위치 추가] · [+ 등록]</b>으로 화장실을 제보해요.',
      '<b>인증완료 · 확인대기 · 수정확인</b> 배지로 신뢰도를 표시해요.',
      '<b>현장 팁</b> 탭에서 비밀번호 · 이용 시간 같은 꿀팁을 나눠요.',
    ],
  },
  profile: {
    title: '내 프로필 도움말', sub: '맥시미 · 칭호 · 뱃지',
    lines: [
      '<b>맥시미 · 대표 칭호 · 뱃지 · 한 줄 방명록</b>을 한 화면에서.',
      '<b>매너 온도 · 누적 운행 · 안전점수</b>는 모든 활동에 그대로 이어져요.',
      '<b>[꾸미기]</b>에서 테마 테두리 · 말풍선 · 대표 칭호를 바꿔요.',
      '<b>익명 0%</b> — 실명 대신 별명으로 공개돼요.',
    ],
  },
  shop: {
    title: '맥시미샵 도움말', sub: '순정 무료 · 사제 RPM',
    lines: [
      '<b>순정 도색은 무료</b>, 사제 도색 · 슬라이드 짐대 · 조각은 <b>RPM</b>.',
      '<b>맥시미 조합 · 완성 세트 · 효과·꾸미기</b> 탭으로 골라요.',
      '맥시미 조합은 <b>내 맥시미(3부위)</b>와 프로필 · 공개방에 함께 적용돼요.',
      '<b>[지도에 표시]</b>로 지도 위 내 맥시미를 바로 바꿔요.',
      '이벤트 탭에서 <b>출석 체크 +30 RPM</b>, 7일 연속 <b>+200 RPM</b>.',
    ],
  },
  quest: {
    title: '퀘스트 도움말', sub: '일일 · 주간 · 업적 · 히든',
    lines: [
      '<b>전체 · 일일 · 주간 · 업적 · 히든</b> 퀘스트를 한 창에서.',
      '운행 · 배달 · 커뮤니티 활동으로 <b>자동 달성</b>돼요.',
      '보상은 <b>RPM</b>과 <b>뱃지 250종+</b>.',
      '지도 위 <b>퀘스트 칩</b>에서 무사고 콤보 · 동네 도장 · 악천후 버프를 확인해요.',
    ],
  },
  radio: {
    title: '라디오 도움말', sub: '100% 무료 실시간 라디오',
    lines: [
      '<b>100% 무료 실시간 라디오</b> — 광고도 결제도 없어요.',
      '<b>인기 · 장르 · 지역 채널</b>을 고르고 ★로 즐겨찾기.',
      '<b>크루방에서 같이 듣기</b> — 같은 방 라이더와 같은 방송을 들어요.',
      '재생 중에는 지도 위 <b>음악 버튼</b>으로 바로 조절해요.',
    ],
  },
};

/* ─────────────────────────── 내부 상태 ─────────────────────────── */
const st = {
  guideOpen: false,
  guideIdx: 0,
  helpOpen: false,
  helpKey: null,
  pushed: false,
  injected: false,
  autoTimer: 0,
  everOpened: false,
};
let guideEl = null;
let helpEl = null;

const escAttr = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function seenNow() { try { return localStorage.getItem(SEEN_KEY) === '1'; } catch (e) { return false; } }
function markSeen() { try { localStorage.setItem(SEEN_KEY, '1'); } catch (e) {} }

/* ─────────────────────────── 뒤로가기 가드 ─────────────────────────── */
function pushGuard() {
  if (st.pushed) return;
  try { history.pushState({ ogGuide117: 1 }, ''); st.pushed = true; } catch (e) {}
}
function dropGuard() {
  if (!st.pushed) return;
  st.pushed = false;
  try { history.back(); } catch (e) {}
}
window.addEventListener('popstate', () => {
  if (!st.pushed) return;
  st.pushed = false;
  if (st.helpOpen) hideHelpUi();
  else if (st.guideOpen) { hideGuideUi(); markSeen(); }
});

function installBackHook() {
  if (window.__og117BackWrapped) return;
  const prev = window.__mxmBackHandler;
  if (typeof prev !== 'function') return;
  window.__mxmBackHandler = function () {
    if (st.helpOpen) { hideHelpUi(); return 'closed'; }
    if (st.guideOpen) { hideGuideUi(); markSeen(); return 'closed'; }
    return prev.apply(this, arguments);
  };
  window.__og117BackWrapped = true;
}

/* ─────────────────────────── 첫 진입 5장 가이드 ─────────────────────────── */
function slideHTML(s, i) {
  return `<article class="og-slide" data-og-slide="${i}" aria-label="${i + 1} / ${SLIDE_N} ${escAttr(s.title)}">
  <div class="og-slide-top"><span class="og-slide-num">${i + 1} / ${SLIDE_N}</span></div>
  <div class="og-slide-ico" aria-hidden="true">${s.icon}</div>
  <h2 class="og-slide-title">${s.title}</h2>
  <p class="og-slide-sub">${s.sub}</p>
  <ul class="og-slide-list">${s.items.map((t, k) => `<li><span class="og-slide-dot" aria-hidden="true">${k + 1}</span><span>${t}</span></li>`).join('')}</ul>
  ${s.foot ? `<p class="og-slide-foot">${s.foot}</p>` : ''}
</article>`;
}

function buildGuide() {
  const root = document.createElement('div');
  root.id = 'og-guide';
  root.className = 'og-guide';
  root.hidden = true;
  root.innerHTML = `
  <div class="og-guide-scrim" data-og="scrim"></div>
  <section class="og-guide-card" role="dialog" aria-modal="true" aria-labelledby="og-guide-title" tabindex="-1">
    <button type="button" class="og-guide-close" data-og="close" aria-label="가이드 닫기"><span>닫기</span></button>
    <span id="og-guide-title" class="sr-only">맥시멈 라이더 첫 진입 기능 가이드</span>
    <div class="og-guide-viewport" id="og-guide-viewport">
      <div class="og-guide-track" id="og-guide-track">${SLIDES.map(slideHTML).join('')}</div>
    </div>
    <footer class="og-guide-foot">
      <div class="og-guide-prog">
        <div class="og-dots" id="og-dots" aria-hidden="true">${SLIDES.map((_, i) => `<i class="og-dot${i === 0 ? ' on' : ''}"></i>`).join('')}</div>
        <span class="og-count" aria-live="polite"><b id="og-count-num">1</b> / ${SLIDE_N}</span>
      </div>
      <div class="og-guide-actions">
        <button type="button" class="og-btn og-btn-ghost" data-og="skip">건너뛰기</button>
        <button type="button" class="og-btn og-btn-next" id="og-next-btn" data-og="next">다음</button>
      </div>
    </footer>
  </section>`;
  document.body.appendChild(root);
  bindGuide(root);
  return root;
}

function setTrack(i, animate) {
  const track = $('#og-guide-track', guideEl);
  if (!track) return;
  track.classList.toggle('og-dragging', animate === false);
  track.style.transform = `translateX(${-i * 100}%)`;
  if (animate === false) {
    // 다음 프레임에 트랜지션 복원
    requestAnimationFrame(() => track.classList.remove('og-dragging'));
  }
}

function goSlide(i) {
  const n = Math.max(0, Math.min(SLIDE_N - 1, i));
  st.guideIdx = n;
  setTrack(n, true);
  $$('.og-dot', guideEl).forEach((d, k) => d.classList.toggle('on', k === n));
  const cn = $('#og-count-num', guideEl);
  if (cn) cn.textContent = String(n + 1);
  const nb = $('#og-next-btn', guideEl);
  if (nb) {
    const last = n === SLIDE_N - 1;
    nb.textContent = last ? '시작하기' : '다음';
    nb.setAttribute('aria-label', last ? '가이드 마치고 시작하기' : `다음 장 (${n + 2} / ${SLIDE_N})`);
  }
  const slide = $('.og-slide[data-og-slide="' + n + '"]', guideEl);
  if (slide) slide.scrollTop = 0;
}

function bindGuide(root) {
  root.addEventListener('click', (e) => {
    const t = e.target.closest ? e.target.closest('[data-og]') : null;
    if (!t || !root.contains(t)) return;
    const act = t.getAttribute('data-og');
    if (act === 'close' || act === 'skip' || act === 'scrim') closeGuide(true);
    else if (act === 'next') {
      if (st.guideIdx >= SLIDE_N - 1) closeGuide(true);
      else goSlide(st.guideIdx + 1);
    }
  });

  /* 스와이프(포인터) */
  const vp = $('#og-guide-viewport', root);
  let sx = 0, sy = 0, pid = null, active = false, lock = null, dx = 0;
  vp.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    sx = e.clientX; sy = e.clientY; pid = e.pointerId; active = true; lock = null; dx = 0;
  });
  vp.addEventListener('pointermove', (e) => {
    if (!active || e.pointerId !== pid) return;
    const mx = e.clientX - sx, my = e.clientY - sy;
    if (!lock) {
      if (Math.abs(mx) < 8 && Math.abs(my) < 8) return;
      lock = Math.abs(mx) > Math.abs(my) ? 'x' : 'y';
      if (lock === 'x') { try { vp.setPointerCapture(pid); } catch (_) {} }
    }
    if (lock !== 'x') return;
    if (e.cancelable) e.preventDefault();
    dx = mx;
    const width = vp.getBoundingClientRect().width || 1;
    const base = -st.guideIdx * 100;
    const track = $('#og-guide-track', root);
    track.classList.add('og-dragging');
    track.style.transform = `translateX(calc(${base}% + ${dx}px))`;
  }, { passive: false });
  const finish = (e) => {
    if (!active || (e && e.pointerId !== pid)) return;
    active = false; pid = null;
    const track = $('#og-guide-track', root);
    track.classList.remove('og-dragging');
    if (lock === 'x') {
      const thr = Math.min(70, Math.max(36, (vp.getBoundingClientRect().width || 300) * 0.16));
      if (dx <= -thr) goSlide(st.guideIdx + 1);
      else if (dx >= thr) goSlide(st.guideIdx - 1);
      else goSlide(st.guideIdx);
    }
    lock = null; dx = 0;
  };
  vp.addEventListener('pointerup', finish);
  vp.addEventListener('pointercancel', finish);
}

function openGuide() {
  if (!guideEl) guideEl = buildGuide();
  st.guideIdx = 0;
  if (st.helpOpen) hideHelpUi();
  guideEl.hidden = false;
  st.guideOpen = true;
  st.everOpened = true;
  goSlide(0);
  setTrack(0, false);
  pushGuard();
  installBackHook();
  try { const card = $('.og-guide-card', guideEl); if (card) card.focus({ preventScroll: true }); } catch (e) {}
}

function hideGuideUi() {
  if (guideEl) guideEl.hidden = true;
  st.guideOpen = false;
}
function closeGuide(mark) {
  if (!st.guideOpen) return;
  hideGuideUi();
  if (mark) markSeen();
  dropGuard();
}

/* ─────────────────────────── [?] 미니 바텀시트 ─────────────────────────── */
function buildHelp() {
  const root = document.createElement('div');
  root.id = 'og-help';
  root.className = 'og-help';
  root.hidden = true;
  root.innerHTML = `
  <div class="og-help-backdrop" data-oghelp="scrim"></div>
  <section class="og-help-sheet" role="dialog" aria-modal="true" aria-labelledby="og-help-title" tabindex="-1">
    <button type="button" class="og-help-close" data-oghelp="close"><span>닫기</span></button>
    <div class="og-help-head">
      <span class="og-help-badge" aria-hidden="true">?</span>
      <div class="og-help-titles">
        <h2 class="og-help-title" id="og-help-title"></h2>
        <p class="og-help-sub" id="og-help-sub"></p>
      </div>
    </div>
    <ul class="og-help-list" id="og-help-list"></ul>
    <button type="button" class="og-help-ok" data-oghelp="close">확인</button>
  </section>`;
  document.body.appendChild(root);
  root.addEventListener('click', (e) => {
    const t = e.target.closest ? e.target.closest('[data-oghelp]') : null;
    if (!t || !root.contains(t)) return;
    const act = t.getAttribute('data-oghelp');
    if (act === 'close' || act === 'scrim') closeHelp();
  });
  return root;
}

function openHelp(key) {
  const topic = TOPICS[key];
  if (!topic) return;
  if (st.guideOpen) return;
  if (!helpEl) helpEl = buildHelp();
  const tEl = $('#og-help-title', helpEl);
  const sEl = $('#og-help-sub', helpEl);
  const lEl = $('#og-help-list', helpEl);
  if (tEl) tEl.textContent = topic.title;
  if (sEl) sEl.textContent = topic.sub || '';
  if (lEl) lEl.innerHTML = topic.lines.map((line, i) => `<li><span class="og-help-num" aria-hidden="true">${i + 1}</span><span>${line}</span></li>`).join('');
  helpEl.hidden = false;
  helpEl.dataset.topic = key;
  st.helpOpen = true;
  st.helpKey = key;
  pushGuard();
  installBackHook();
  try { const sh = $('.og-help-sheet', helpEl); if (sh) sh.focus({ preventScroll: true }); } catch (e) {}
}

function hideHelpUi() {
  if (helpEl) helpEl.hidden = true;
  st.helpOpen = false;
  st.helpKey = null;
}
function closeHelp() {
  if (!st.helpOpen) return;
  hideHelpUi();
  dropGuard();
}

/* ─────────────────────────── [?] 버튼 주입 ─────────────────────────── */
function mkQ(key, id, cls, label) {
  const b = document.createElement('button');
  b.type = 'button';
  b.id = id;
  b.className = cls;
  b.setAttribute('data-oghelp', key);
  b.setAttribute('aria-label', label);
  b.setAttribute('title', label);
  b.textContent = '?';
  return b;
}

function injectSeg(segId, key, id, label) {
  const seg = document.getElementById(segId);
  if (!seg) return false;
  seg.classList.add('og-seg');
  if (seg.querySelector('#' + id)) return true;
  const b = mkQ(key, id, 'og-qbtn og-qbtn-seg og-qb-' + key, label);
  b.classList.add('og-qb-seg');
  seg.appendChild(b);
  return true;
}

function injectAll() {
  if (st.injected) return;
  if (document.documentElement.dataset.ready !== '1') return;
  st.injected = true;

  const scrMap = document.getElementById('screen-map');
  if (scrMap && !document.getElementById('og-qb-map')) {
    scrMap.appendChild(mkQ('map', 'og-qb-map', 'og-qbtn og-qbtn-map', '홈 · 지도 도움말 보기'));
  }
  const ccHead = document.querySelector('#screen-chat .cc-head.cc-head-tabs');
  if (ccHead && !document.getElementById('og-qb-chat-list')) {
    ccHead.appendChild(mkQ('chat', 'og-qb-chat-list', 'og-qbtn og-qbtn-inline og-qb-chat-list', '커뮤니티 도움말 보기'));
  }
  const scrChat = document.getElementById('screen-chat');
  if (scrChat && !document.getElementById('og-qb-chat-room')) {
    scrChat.appendChild(mkQ('chat', 'og-qb-chat-room', 'og-qbtn og-qbtn-chat-room', '채팅 도움말 보기'));
  }
  injectSeg('drive-seg', 'drive', 'og-qb-drive', '장부 도움말 보기');
  injectSeg('hl-seg', 'neighborhood', 'og-qb-hood', '동네 도움말 보기');
  injectSeg('rest-seg', 'restroom', 'og-qb-rest', '화장실 도움말 보기');

  observeSheets();
  observeSettings();
  observeFabs();
  sync();
  setInterval(sync, 600);
}

/* 지도 메뉴(레이어 fab) 펼침 중에는 지도 [?] 숨김 — CSS :has() + JS 이중 안전장치 */
function observeFabs() {
  const fabs = document.getElementById('map-fabs');
  if (!fabs) return;
  new MutationObserver(sync).observe(fabs, { attributes: true, attributeFilter: ['class'] });
}
function sync() {
  const mapBtn = document.getElementById('og-qb-map');
  const fabs = document.getElementById('map-fabs');
  if (mapBtn && fabs) mapBtn.classList.toggle('og-hide', !fabs.classList.contains('collapsed'));
}

/* ── 바텀시트(프로필 · 맥시미샵 · 퀘스트 · 라디오) 머리에 [?] ── */
function sheetTopicOf(sheet) {
  const c = sheet.classList;
  if (c.contains('sheet-profile')) return 'profile';
  if (c.contains('sheet-questrpg')) return 'quest';
  if (c.contains('sheet-rqu') || c.contains('sheet-radio')) return 'radio';
  if (c.contains('sheet-fs') || (c.contains('sheet-econ') && sheet.querySelector('.fs-topbar'))) return 'shop';
  return null;
}

function makeTopBar(sheet, key, label) {
  const topClose = sheet.querySelector(':scope > .sheet-top-close');
  if (!topClose) return false;
  if (sheet.querySelector(':scope > .og-shop-bar')) return true;
  const bar = document.createElement('div');
  bar.className = 'og-shop-bar';
  sheet.insertBefore(bar, topClose);
  bar.appendChild(topClose);
  bar.appendChild(mkQ(key, 'og-qb-sheet-' + key, 'og-qbtn og-qbtn-shop', label));
  return true;
}

function decorateSheets() {
  const list = $$('#modal-root .sheet-backdrop');
  for (const bd of list) {
    const sheet = bd.querySelector('.sheet') || bd.firstElementChild;
    if (!sheet || !sheet.classList) continue;
    const key = sheetTopicOf(sheet);
    if (!key) continue;
    if (sheet.dataset.ogDeco === key) continue;

    if (key === 'shop') {
      if (makeTopBar(sheet, key, '맥시미샵 도움말 보기')) {
        sheet.classList.add('og-shop');
        sheet.dataset.ogDeco = key;
      }
      continue;
    }

    const head = sheet.querySelector(':scope > .sheet-head');
    if (head) {
      head.classList.add('og-head');
      if (!head.querySelector('.og-qbtn-sheet')) {
        const label = key === 'profile' ? '내 프로필 도움말 보기' : key === 'quest' ? '퀘스트 도움말 보기' : '라디오 도움말 보기';
        head.appendChild(mkQ(key, 'og-qb-sheet-' + key, 'og-qbtn og-qbtn-sheet', label));
      }
      sheet.dataset.ogDeco = key;
    } else if (makeTopBar(sheet, key, TOPICS[key].title + ' 보기')) {
      sheet.classList.add('og-shop');
      sheet.dataset.ogDeco = key;
    }
  }
}

function observeSheets() {
  const mr = document.getElementById('modal-root');
  if (!mr) return;
  new MutationObserver(() => decorateSheets()).observe(mr, { childList: true, subtree: true });
  decorateSheets();
}

/* ── [설정] — [사용 가이드 다시 보기] 1줄 ── */
function ensureSettingsCard() {
  const host = document.getElementById('settings-body');
  if (!host) return;
  if (host.querySelector(':scope > .og-set-card')) return;
  const card = document.createElement('div');
  card.className = 'og-set-card';
  card.innerHTML = '<div class="og-set-txt"><b>처음 진입 가이드</b><span>5장 카드 · 화면별 ? 도움말</span></div>'
    + '<button type="button" class="og-set-btn" data-og-reopen="1">사용 가이드 다시 보기</button>';
  host.prepend(card);
}

function observeSettings() {
  const host = document.getElementById('settings-body');
  if (!host) return;
  new MutationObserver(() => ensureSettingsCard()).observe(host, { childList: true });
  ensureSettingsCard();
}

/* ─────────────────────────── 전역 클릭(캡처) — [?] · 다시 보기 ─────────────────────────── */
document.addEventListener('click', (e) => {
  const t = e.target;
  if (!t || !t.closest) return;
  const q = t.closest('.og-qbtn[data-oghelp]');
  if (q) {
    e.preventDefault();
    e.stopPropagation();
    openHelp(q.getAttribute('data-oghelp'));
    return;
  }
  const r = t.closest('[data-og-reopen]');
  if (r) {
    e.preventDefault();
    e.stopPropagation();
    openGuide();
  }
}, true);

/* 키보드(데스크톱·접근성) */
document.addEventListener('keydown', (e) => {
  if (st.guideOpen) {
    if (e.key === 'ArrowRight') { e.preventDefault(); if (st.guideIdx < SLIDE_N - 1) goSlide(st.guideIdx + 1); else closeGuide(true); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); goSlide(st.guideIdx - 1); }
    else if (e.key === 'Escape') { e.preventDefault(); closeGuide(true); }
    else if (e.key === 'Tab' && guideEl) {
      // 가이드 안에 포커스 가둠
      const f = $$('button:not([disabled])', guideEl).filter((b) => b.offsetParent !== null);
      if (f.length) {
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    }
  } else if (st.helpOpen && e.key === 'Escape') {
    e.preventDefault();
    closeHelp();
  }
});

/* ─────────────────────────── 첫 진입 자동 노출 ─────────────────────────── */
function blockingOverlay() {
  const onb = document.getElementById('onboarding');
  if (onb && !onb.classList.contains('hidden')) return true;
  if (document.getElementById('boot-mode-picker')) return true;
  const pg = document.getElementById('perm-gate');
  if (pg && !pg.classList.contains('hidden')) return true;
  if (document.querySelector('#modal-root .sheet-backdrop')) return true;
  const ids = ['fortune-modal', 'attendance-modal', 'notice-modal', 'update-modal', 'dev-note-modal', 'exit-confirm', 'pg-disclosure'];
  for (const id of ids) {
    const m = document.getElementById(id);
    if (!m) continue;
    if (m.classList.contains('hidden')) continue;
    const cs = getComputedStyle(m);
    if (cs.display !== 'none' && cs.visibility !== 'hidden') {
      const r = m.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) return true;
    }
  }
  return false;
}

function autoPoll() {
  if (st.guideOpen || st.helpOpen || seenNow()) return;
  if (document.documentElement.dataset.splashDone !== '1') return;
  if (document.documentElement.dataset.ready !== '1') return;
  if (blockingOverlay()) return;
  if (st.autoTimer) { clearInterval(st.autoTimer); st.autoTimer = 0; }
  setTimeout(() => {
    if (st.guideOpen || seenNow()) return;
    if (blockingOverlay()) { if (!st.autoTimer) st.autoTimer = setInterval(autoPoll, 450); return; }
    openGuide();
  }, 380);
}

function boot() {
  try { installBackHook(); } catch (e) {}
  injectAll();
  if (!st.injected) {
    const t = setInterval(() => {
      injectAll();
      if (st.injected) clearInterval(t);
    }, 250);
    setTimeout(() => clearInterval(t), 30000);
  }
  if (!seenNow()) {
    st.autoTimer = setInterval(autoPoll, 450);
    setTimeout(() => { if (st.autoTimer) { clearInterval(st.autoTimer); st.autoTimer = 0; } }, 120000);
  }
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
else boot();

/* 테스트·검증용 핸들 */
window.__OG117 = {
  version: VERSION,
  openGuide,
  closeGuide: () => closeGuide(true),
  openHelp,
  closeHelp,
  slides: SLIDES.length,
  topics: Object.keys(TOPICS),
  state: () => ({ guideOpen: st.guideOpen, guideIdx: st.guideIdx, helpOpen: st.helpOpen, helpKey: st.helpKey, pushed: st.pushed, seen: seenNow(), injected: st.injected }),
};
