/* ============================================================================
 * 초등학교 사회 지역화 교재(여수) 공통 필기 & 우측 슬라이드 탐구 메모장 모듈
 * (assets/social-notes.js)
 * - 1) 우측 슬라이드 탐구 메모장 패널 (모눈 / 줄노트 / 백지 전환)
 * - 2) 교과서 본문 위 직접 필기 오버레이 (1280x860 좌표계 · 데스크톱/모바일 완벽 호환)
 * - 3) 필기 중 손가락 스와이프로 페이지 넘김
 * - 4) 펼침면(장)별 자동 기록 & 복원 (localStorage)
 * ============================================================================ */
(() => {
  if (window.__SOCIAL_NOTES_LOADED__) return;
  window.__SOCIAL_NOTES_LOADED__ = true;

  const LOGICAL_BOOK_W = 1280;
  const LOGICAL_BOOK_H = 860;
  const PAD_W = 420;
  const PAD_H = 680;
  const STORAGE_PREFIX = 'social_yeosu_notes_v1:';

  const state = {
    spreadId: '0',
    pageMode: false,
    padOpen: false,
    penDetected: false,
    paper: 'grid',
    tool: 'pen',
    color: '#1e2433',
    size: 'md',
    pageStrokes: [],
    pageRedo: [],
    padStrokes: [],
    padRedo: []
  };

  const COLORS = [
    { id: 'ink',   hex: '#1e2433', label: '검정' },
    { id: 'teal',  hex: '#0F7B8A', label: '청록' },
    { id: 'coral', hex: '#E05A4F', label: '빨강' },
    { id: 'blue',  hex: '#2563eb', label: '파랑' },
    { id: 'amber', hex: '#d97706', label: '주황' }
  ];

  const SIZES = {
    pen: { sm: 2.2, md: 3.6, lg: 6.0 },
    hl:  { sm: 14,  md: 20,  lg: 28  },
    er:  { sm: 14,  md: 24,  lg: 38  }
  };

  const SVG = {
    pen: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z"/></svg>',
    hl: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 11-6 6v3h9l3-3"/><path d="m22 12-4.6 4.6a2 2 0 0 1-2.8 0l-5.2-5.2a2 2 0 0 1 0-2.8L14 4"/></svg>',
    eraser: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m7 21-4.3-4.3c-1-1-1-2.5 0-3.4l9.6-9.6c1-1 2.5-1 3.4 0l5.6 5.6c1 1 1 2.5 0 3.4L13 21"/><path d="M22 21H7"/><path d="m5 11 9 9"/></svg>',
    undo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7v6h6"/><path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13"/></svg>',
    redo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 7v6h-6"/><path d="M3 17a9 9 0 0 1 9-9 9 9 0 0 1 6 2.3l3 2.7"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>',
    pad: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 7h8"/><path d="M8 11h8"/><path d="M8 15h5"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>',
    prev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>',
    next: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>'
  };

  function injectStyles() {
    const style = document.createElement('style');
    style.id = 'social-notes-style';
    style.textContent = `
      .sn-top-btn {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        border: 1px solid #c8dddd;
      }
      .sn-top-btn svg { width: 15px; height: 15px; flex: none; }
      .sn-top-btn.sn-on {
        background: var(--brand-deep, #0B4F5A) !important;
        border-color: var(--brand-deep, #0B4F5A) !important;
        color: #fff !important;
      }

      .sn-page-canvas {
        position: absolute;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        z-index: 42;
        pointer-events: none;
        touch-action: none;
        user-select: none;
        -webkit-user-select: none;
        transition: opacity 0.15s ease;
      }
      #book.closed .sn-page-canvas {
        opacity: 0;
        pointer-events: none !important;
      }
      body.sn-page-active #book:not(.closed) .sn-page-canvas {
        pointer-events: auto;
        cursor: crosshair;
      }
      body.sn-page-active.sn-tool-er #book:not(.closed) .sn-page-canvas {
        cursor: cell;
      }

      .sn-float-bar {
        position: fixed;
        top: 60px;
        left: 50%;
        transform: translateX(-50%) translateY(-10px);
        z-index: 1150;
        display: flex;
        align-items: center;
        gap: 6px;
        padding: 6px 10px;
        background: rgba(255, 255, 255, 0.96);
        backdrop-filter: blur(10px);
        border: 1.5px solid #bdd5d6;
        border-radius: 999px;
        box-shadow: 0 10px 28px rgba(11, 79, 90, 0.16);
        opacity: 0;
        pointer-events: none;
        transition: opacity 0.18s ease, transform 0.18s ease;
        max-width: calc(100vw - 20px);
        overflow-x: auto;
        scrollbar-width: none;
      }
      .sn-float-bar::-webkit-scrollbar { display: none; }
      body.sn-page-active .sn-float-bar {
        opacity: 1;
        pointer-events: auto;
        transform: translateX(-50%) translateY(0);
      }
      .sn-sep { width: 1px; height: 20px; background: #cde0e1; flex: none; margin: 0 2px; }

      .sn-ico-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 4px;
        min-width: 30px;
        height: 30px;
        padding: 0 7px;
        border: 1px solid transparent;
        border-radius: 8px;
        background: transparent;
        color: #36575d;
        font: 700 12px/1 var(--round, sans-serif);
        cursor: pointer;
        flex: none;
      }
      .sn-ico-btn svg { width: 15px; height: 15px; flex: none; }
      .sn-ico-btn:hover { background: var(--brand-soft, #DCF3F6); color: var(--brand-deep, #0B4F5A); }
      .sn-ico-btn.active {
        background: var(--brand-soft, #DCF3F6);
        border-color: var(--brand, #0F7B8A);
        color: var(--brand-deep, #0B4F5A);
      }
      .sn-ico-btn:disabled { opacity: 0.35; cursor: default; }

      .sn-color-dot {
        width: 20px; height: 20px; border-radius: 50%;
        border: 2px solid #fff;
        box-shadow: 0 0 0 1.5px rgba(11, 79, 90, 0.25);
        cursor: pointer; flex: none; padding: 0;
        transition: transform 0.12s, box-shadow 0.12s;
      }
      .sn-color-dot.active {
        transform: scale(1.14);
        box-shadow: 0 0 0 2px var(--brand, #0F7B8A);
      }

      .sn-size-btn {
        width: 26px; height: 26px; border-radius: 7px;
        border: 1px solid transparent; background: transparent;
        display: inline-flex; align-items: center; justify-content: center;
        cursor: pointer; flex: none; padding: 0;
      }
      .sn-size-btn.active {
        background: var(--brand-soft, #DCF3F6);
        border-color: var(--brand, #0F7B8A);
      }
      .sn-size-btn i { display: block; border-radius: 50%; background: #213e44; }

      .sn-pad-tab {
        position: fixed;
        right: 0;
        top: 22%;
        transform: translateY(-50%);
        z-index: 1180;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 6px;
        padding: 13px 8px;
        background: #fff;
        color: var(--brand-deep, #0B4F5A);
        border: 1.5px solid var(--brand, #0F7B8A);
        border-right: none;
        border-radius: 14px 0 0 14px;
        box-shadow: -4px 6px 20px rgba(11, 79, 90, 0.15);
        cursor: pointer;
        font: 800 12px/1.15 var(--round, sans-serif);
        transition: right 0.26s cubic-bezier(0.22, 1, 0.36, 1), background 0.15s;
      }
      .sn-pad-tab:hover { background: var(--brand-soft, #DCF3F6); }
      .sn-pad-tab svg { width: 18px; height: 18px; }
      .sn-pad-tab .sn-tab-label { writing-mode: vertical-rl; text-orientation: upright; letter-spacing: 1px; }
      .sn-pad-tab .sn-badge-dot { width: 8px; height: 8px; border-radius: 50%; background: var(--accent, #E05A4F); display: none; }
      .sn-pad-tab.has-ink .sn-badge-dot { display: block; }
      body.sn-pad-open .sn-pad-tab {
        right: min(440px, 92vw);
        background: var(--brand, #0F7B8A);
        color: #fff;
      }
      body.sn-pad-open .sn-pad-tab .sn-badge-dot { background: #fde047; }

      .sn-pad-drawer {
        position: fixed;
        top: 0; right: 0; bottom: 0;
        width: min(440px, 92vw);
        z-index: 1200;
        background: #fcfbf7;
        border-left: 1.5px solid #bdd5d6;
        box-shadow: -12px 0 36px rgba(11, 79, 90, 0.18);
        display: flex;
        flex-direction: column;
        transform: translateX(100%);
        transition: transform 0.26s cubic-bezier(0.22, 1, 0.36, 1);
      }
      body.sn-pad-open .sn-pad-drawer { transform: translateX(0); }

      .sn-pad-head {
        display: flex; align-items: center; justify-content: space-between;
        gap: 8px; padding: 11px 14px;
        background: var(--brand-soft, #DCF3F6);
        border-bottom: 1px solid #bdd5d6;
        flex-shrink: 0;
      }
      .sn-pad-title-wrap { display: flex; align-items: center; gap: 7px; }
      .sn-pad-title { font: 800 14px var(--round, sans-serif); color: var(--brand-deep, #0B4F5A); }
      .sn-pad-spread-badge {
        font: 700 11px var(--round, sans-serif);
        color: #fff; background: var(--brand, #0F7B8A);
        padding: 2px 8px; border-radius: 99px;
      }
      .sn-pad-nav { display: inline-flex; align-items: center; gap: 2px; }

      .sn-pad-tools {
        display: flex; flex-direction: column; gap: 6px;
        padding: 8px 12px; background: #fff;
        border-bottom: 1px solid #cde0e1; flex-shrink: 0;
      }
      .sn-tool-row { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 5px; }
      .sn-tool-cluster { display: inline-flex; align-items: center; gap: 4px; }

      .sn-paper-group {
        display: inline-flex; background: #eef6f7;
        border-radius: 8px; padding: 2px; gap: 2px;
      }
      .sn-paper-btn {
        border: none; background: transparent; color: #36575d;
        font: 700 11px/1 var(--round, sans-serif);
        padding: 5px 8px; border-radius: 6px; cursor: pointer;
      }
      .sn-paper-btn.active {
        background: #fff; color: var(--brand-deep, #0B4F5A);
        box-shadow: 0 1px 3px rgba(11, 79, 90, 0.14);
      }

      .sn-pad-stage {
        position: relative; flex: 1; min-height: 0;
        overflow: hidden; background-color: #fffef9;
      }
      .sn-pad-stage[data-paper="grid"] {
        background-image:
          linear-gradient(to right, rgba(15, 123, 138, 0.20) 1px, transparent 1px),
          linear-gradient(to bottom, rgba(15, 123, 138, 0.20) 1px, transparent 1px),
          linear-gradient(to right, rgba(15, 123, 138, 0.09) 1px, transparent 1px),
          linear-gradient(to bottom, rgba(15, 123, 138, 0.09) 1px, transparent 1px);
        background-size: 100px 100px, 100px 100px, 20px 20px, 20px 20px;
      }
      .sn-pad-stage[data-paper="lined"] {
        background-image: linear-gradient(to bottom, transparent 29px, rgba(15, 123, 138, 0.20) 30px);
        background-size: 100% 30px;
      }
      .sn-pad-stage[data-paper="blank"] { background-image: none; }
      .sn-pad-canvas { display: block; width: 100%; height: 100%; touch-action: none; cursor: crosshair; }
      body.sn-tool-er .sn-pad-canvas { cursor: cell; }

      .sn-pad-foot {
        padding: 7px 14px; font-size: 11px; color: #537177;
        background: #f1f7f8; border-top: 1px solid #cde0e1;
        display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-shrink: 0;
      }

      .sn-toast {
        position: fixed; bottom: 68px; left: 50%;
        transform: translateX(-50%) translateY(8px);
        z-index: 1250; background: rgba(11, 79, 90, 0.92); color: #fff;
        font: 700 12px/1.3 var(--round, sans-serif);
        padding: 7px 14px; border-radius: 999px;
        opacity: 0; pointer-events: none;
        transition: opacity 0.18s ease, transform 0.18s ease;
        white-space: nowrap;
      }
      .sn-toast.show { opacity: 1; transform: translateX(-50%) translateY(0); }

      @media (max-width: 860px) {
        #book.closed ~ .sn-pad-tab,
        body:has(#book.closed) .sn-pad-tab { display: none; }
        .sn-pad-tab {
          top: auto;
          bottom: 62px;
          right: 10px;
          transform: none;
          flex-direction: row;
          padding: 8px 12px;
          border-right: 1.5px solid var(--brand, #0F7B8A);
          border-radius: 999px;
          font-size: 12px;
          box-shadow: 0 4px 14px rgba(11, 79, 90, 0.22);
        }
        .sn-pad-tab .sn-tab-label { writing-mode: horizontal-tb; letter-spacing: 0; }
        body.sn-pad-open .sn-pad-tab { right: 10px; bottom: 62px; opacity: 0; pointer-events: none; }
        .sn-float-bar { top: auto; bottom: 62px; }
        .sn-toast { bottom: 116px; }
      }
    `;
    document.head.appendChild(style);
  }

  function storageKey(spreadId) {
    return `${STORAGE_PREFIX}${spreadId}`;
  }

  function saveCurrentSpread() {
    const key = storageKey(state.spreadId);
    const hasData = state.pageStrokes.length > 0 || state.padStrokes.length > 0;
    try {
      if (!hasData) localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify({ page: state.pageStrokes, pad: state.padStrokes, paper: state.paper }));
    } catch {}
    updateBadgesAndButtons();
  }

  function loadSpread(spreadId) {
    state.spreadId = String(spreadId ?? '0');
    state.pageStrokes = [];
    state.pageRedo = [];
    state.padStrokes = [];
    state.padRedo = [];
    try {
      const raw = localStorage.getItem(storageKey(state.spreadId));
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.page)) state.pageStrokes = parsed.page;
        if (Array.isArray(parsed.pad)) state.padStrokes = parsed.pad;
        if (parsed.paper && ['grid', 'lined', 'blank'].includes(parsed.paper)) state.paper = parsed.paper;
      }
    } catch {}
    redrawCanvas(pageCanvas, state.pageStrokes, LOGICAL_BOOK_W, LOGICAL_BOOK_H);
    redrawCanvas(padCanvas, state.padStrokes, PAD_W, PAD_H);
    syncPaperUI();
    updateSpreadLabel();
    updateBadgesAndButtons();
  }

  function drawStroke(ctx, s) {
    if (!s || !s.p || !s.p.length) return;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = s.w;
    if (s.t === 'er') {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.strokeStyle = 'rgba(0,0,0,1)';
    } else if (s.t === 'hl') {
      ctx.globalCompositeOperation = 'multiply';
      ctx.globalAlpha = 0.36;
      ctx.strokeStyle = s.c;
    } else {
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = s.c;
    }
    ctx.beginPath();
    const pts = s.p;
    if (pts.length === 1) {
      ctx.moveTo(pts[0][0], pts[0][1]);
      ctx.lineTo(pts[0][0] + 0.1, pts[0][1] + 0.1);
    } else {
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length - 1; i++) {
        const mx = (pts[i][0] + pts[i + 1][0]) / 2;
        const my = (pts[i][1] + pts[i + 1][1]) / 2;
        ctx.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
      }
      ctx.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]);
    }
    ctx.stroke();
    ctx.restore();
  }

  function redrawCanvas(canvas, strokes, logicalW, logicalH) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.scale(canvas.width / logicalW, canvas.height / logicalH);
    for (let i = 0; i < strokes.length; i++) drawStroke(ctx, strokes[i]);
    ctx.restore();
  }

  function turnPage(dir) {
    const navBtns = document.querySelectorAll('nav button');
    if (!navBtns.length) return false;
    const btn = dir < 0 ? navBtns[0] : navBtns[navBtns.length - 1];
    if (btn && !btn.disabled) {
      btn.click();
      return true;
    }
    return false;
  }

  let toastTimer = null;
  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 1800);
  }

  function attachInkSurface(canvas, targetName, logicalW, logicalH) {
    const activeTouches = new Map();
    let drawing = null;
    let swipeMode = null;

    const getStrokes = () => (targetName === 'page' ? state.pageStrokes : state.padStrokes);
    const getRedo = () => (targetName === 'page' ? state.pageRedo : state.padRedo);

    function toLogical(e) {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return [0, 0];
      return [
        Math.round(((e.clientX - rect.left) / rect.width) * logicalW * 10) / 10,
        Math.round(((e.clientY - rect.top) / rect.height) * logicalH * 10) / 10
      ];
    }

    function cancelActiveStroke() {
      if (!drawing) return;
      const strokes = getStrokes();
      if (strokes[strokes.length - 1] === drawing.stroke) {
        strokes.pop();
        redrawCanvas(canvas, strokes, logicalW, logicalH);
      }
      drawing = null;
    }

    canvas.addEventListener('pointerdown', (e) => {
      if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
      if (e.pointerType === 'pen') state.penDetected = true;

      if (e.pointerType === 'touch') {
        activeTouches.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (state.penDetected) {
          swipeMode = { startX: e.clientX, startY: e.clientY, lastX: e.clientX, lastY: e.clientY };
          return;
        }
        if (activeTouches.size >= 2) {
          cancelActiveStroke();
          const pts = [...activeTouches.values()];
          const ax = pts.reduce((a, b) => a + b.x, 0) / pts.length;
          const ay = pts.reduce((a, b) => a + b.y, 0) / pts.length;
          swipeMode = { startX: ax, startY: ay, lastX: ax, lastY: ay };
          return;
        }
        if (targetName === 'page') {
          const rect = canvas.getBoundingClientRect();
          if (Math.min(e.clientX - rect.left, rect.right - e.clientX) <= 28) {
            swipeMode = { startX: e.clientX, startY: e.clientY, lastX: e.clientX, lastY: e.clientY };
            return;
          }
        }
      }

      try { canvas.setPointerCapture(e.pointerId); } catch {}
      const stroke = {
        t: state.tool,
        c: state.tool === 'hl' && state.color === '#1e2433' ? '#facc15' : state.color,
        w: SIZES[state.tool][state.size],
        p: [toLogical(e)]
      };
      const strokes = getStrokes();
      strokes.push(stroke);
      getRedo().length = 0;
      drawing = { pointerId: e.pointerId, stroke };
      redrawCanvas(canvas, strokes, logicalW, logicalH);
    });

    canvas.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch' && activeTouches.has(e.pointerId)) {
        const t = activeTouches.get(e.pointerId);
        t.x = e.clientX; t.y = e.clientY;
        if (swipeMode) {
          const pts = [...activeTouches.values()];
          swipeMode.lastX = pts.reduce((a, b) => a + b.x, 0) / pts.length;
          swipeMode.lastY = pts.reduce((a, b) => a + b.y, 0) / pts.length;
          return;
        }
      }
      if (!drawing || drawing.pointerId !== e.pointerId) return;
      const pt = toLogical(e);
      const pts = drawing.stroke.p;
      const prev = pts[pts.length - 1];
      if ((pt[0] - prev[0]) ** 2 + (pt[1] - prev[1]) ** 2 < 1.8) return;
      pts.push(pt);
      redrawCanvas(canvas, getStrokes(), logicalW, logicalH);
    });

    function finishPointer(e) {
      if (e.pointerType === 'touch') {
        activeTouches.delete(e.pointerId);
        if (swipeMode && activeTouches.size === 0) {
          const dx = swipeMode.lastX - swipeMode.startX;
          const dy = swipeMode.lastY - swipeMode.startY;
          swipeMode = null;
          if (Math.abs(dx) >= 52 && Math.abs(dx) > Math.abs(dy) * 1.25) {
            if (turnPage(dx < 0 ? 1 : -1)) showToast(dx < 0 ? '다음 장으로 이동' : '이전 장으로 이동');
          }
          return;
        }
      }
      if (!drawing || drawing.pointerId !== e.pointerId) return;
      drawing = null;
      saveCurrentSpread();
    }

    canvas.addEventListener('pointerup', finishPointer);
    canvas.addEventListener('pointercancel', (e) => {
      if (e.pointerType === 'touch') activeTouches.delete(e.pointerId);
      if (drawing && drawing.pointerId === e.pointerId) { drawing = null; saveCurrentSpread(); }
      if (activeTouches.size === 0) swipeMode = null;
    });
  }

  let pageCanvas, padCanvas, padStage, padTab, padSpreadBadge, toastEl, topInkBtn;

  function setTool(toolId) {
    state.tool = toolId;
    document.body.classList.toggle('sn-tool-er', toolId === 'er');
    syncToolUI();
  }

  function syncToolUI() {
    document.querySelectorAll('[data-sn-tool]').forEach((el) => el.classList.toggle('active', el.dataset.snTool === state.tool));
    document.querySelectorAll('[data-sn-color]').forEach((el) => el.classList.toggle('active', el.dataset.snColor === state.color && state.tool !== 'er'));
    document.querySelectorAll('[data-sn-size]').forEach((el) => el.classList.toggle('active', el.dataset.snSize === state.size));
  }

  function syncPaperUI() {
    if (padStage) padStage.dataset.paper = state.paper;
    document.querySelectorAll('[data-sn-paper]').forEach((el) => el.classList.toggle('active', el.dataset.snPaper === state.paper));
  }

  function doUndo(targetName) {
    const strokes = targetName === 'page' ? state.pageStrokes : state.padStrokes;
    const redo = targetName === 'page' ? state.pageRedo : state.padRedo;
    if (!strokes.length) return;
    redo.push(strokes.pop());
    if (targetName === 'page') redrawCanvas(pageCanvas, strokes, LOGICAL_BOOK_W, LOGICAL_BOOK_H);
    else redrawCanvas(padCanvas, strokes, PAD_W, PAD_H);
    saveCurrentSpread();
  }

  function doRedo(targetName) {
    const strokes = targetName === 'page' ? state.pageStrokes : state.padStrokes;
    const redo = targetName === 'page' ? state.pageRedo : state.padRedo;
    if (!redo.length) return;
    strokes.push(redo.pop());
    if (targetName === 'page') redrawCanvas(pageCanvas, strokes, LOGICAL_BOOK_W, LOGICAL_BOOK_H);
    else redrawCanvas(padCanvas, strokes, PAD_W, PAD_H);
    saveCurrentSpread();
  }

  function doClear(targetName) {
    const strokes = targetName === 'page' ? state.pageStrokes : state.padStrokes;
    if (!strokes.length) return;
    strokes.length = 0;
    if (targetName === 'page') {
      state.pageRedo.length = 0;
      redrawCanvas(pageCanvas, strokes, LOGICAL_BOOK_W, LOGICAL_BOOK_H);
    } else {
      state.padRedo.length = 0;
      redrawCanvas(padCanvas, strokes, PAD_W, PAD_H);
    }
    saveCurrentSpread();
    showToast(targetName === 'page' ? '이 장의 본문 필기를 지웠습니다' : '이 장의 메모장을 비웠습니다');
  }

  function togglePageMode(force) {
    const book = document.getElementById('book');
    const next = typeof force === 'boolean' ? force : !state.pageMode;
    if (next && book && book.classList.contains('closed')) {
      showToast('표지에서는 본문으로 이동한 뒤 필기할 수 있습니다');
      return;
    }
    state.pageMode = next;
    document.body.classList.toggle('sn-page-active', state.pageMode);
    if (topInkBtn) {
      topInkBtn.classList.toggle('sn-on', state.pageMode);
      topInkBtn.setAttribute('aria-pressed', String(state.pageMode));
    }
    if (state.pageMode) showToast('본문 필기 켜짐 — 손가락으로 밀어 페이지를 넘길 수 있어요');
  }

  function togglePad(force) {
    state.padOpen = typeof force === 'boolean' ? force : !state.padOpen;
    document.body.classList.toggle('sn-pad-open', state.padOpen);
    if (padTab) padTab.setAttribute('aria-expanded', String(state.padOpen));
    if (state.padOpen) resizePadCanvas();
  }

  function resizePadCanvas() {
    if (!padCanvas || !padStage) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = padStage.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    padCanvas.width = Math.round(rect.width * dpr);
    padCanvas.height = Math.round(rect.height * dpr);
    redrawCanvas(padCanvas, state.padStrokes, PAD_W, PAD_H);
  }

  function getActiveSpreadIndex() {
    const spreads = [...document.querySelectorAll('#book .spread')];
    const idx = spreads.findIndex((s) => s.classList.contains('show'));
    return idx >= 0 ? String(idx) : '0';
  }

  function updateSpreadLabel() {
    if (!padSpreadBadge) return;
    const out = document.querySelector('nav output');
    if (out && out.textContent.trim()) {
      padSpreadBadge.textContent = out.textContent.trim();
    } else {
      padSpreadBadge.textContent = state.spreadId === '0' ? '표지' : `${state.spreadId}장`;
    }
  }

  function updateBadgesAndButtons() {
    if (padTab) padTab.classList.toggle('has-ink', state.padStrokes.length > 0 || state.pageStrokes.length > 0);
    const setDis = (act, dis) => document.querySelectorAll(`[data-sn-action="${act}"]`).forEach((b) => { b.disabled = dis; });
    setDis('undo-page', state.pageStrokes.length === 0);
    setDis('redo-page', state.pageRedo.length === 0);
    setDis('clear-page', state.pageStrokes.length === 0);
    setDis('undo-pad', state.padStrokes.length === 0);
    setDis('redo-pad', state.padRedo.length === 0);
    setDis('clear-pad', state.padStrokes.length === 0);
  }

  function makeToolButtons(targetName) {
    const penCluster = document.createElement('div');
    penCluster.className = 'sn-tool-cluster';
    [
      { id: 'pen', label: '펜', svg: SVG.pen },
      { id: 'hl', label: '형광', svg: SVG.hl },
      { id: 'er', label: '지우개', svg: SVG.eraser }
    ].forEach((t) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'sn-ico-btn';
      b.dataset.snTool = t.id; b.title = t.label; b.setAttribute('aria-label', t.label);
      b.innerHTML = t.svg;
      b.addEventListener('click', () => setTool(t.id));
      penCluster.appendChild(b);
    });

    const styleCluster = document.createElement('div');
    styleCluster.className = 'sn-tool-cluster';
    COLORS.forEach((c) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'sn-color-dot';
      b.dataset.snColor = c.hex; b.style.background = c.hex;
      b.title = c.label; b.setAttribute('aria-label', c.label);
      b.addEventListener('click', () => { state.color = c.hex; if (state.tool === 'er') state.tool = 'pen'; syncToolUI(); });
      styleCluster.appendChild(b);
    });
    const sep = document.createElement('span'); sep.className = 'sn-sep'; styleCluster.appendChild(sep);
    [{ id: 'sm', px: 4, label: '얇게' }, { id: 'md', px: 7, label: '보통' }, { id: 'lg', px: 11, label: '굵게' }].forEach((sz) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'sn-size-btn';
      b.dataset.snSize = sz.id; b.title = sz.label; b.setAttribute('aria-label', sz.label);
      b.innerHTML = `<i style="width:${sz.px}px;height:${sz.px}px"></i>`;
      b.addEventListener('click', () => { state.size = sz.id; syncToolUI(); });
      styleCluster.appendChild(b);
    });

    const actCluster = document.createElement('div');
    actCluster.className = 'sn-tool-cluster';
    [
      { action: `undo-${targetName}`, label: '실행 취소', svg: SVG.undo, fn: () => doUndo(targetName) },
      { action: `redo-${targetName}`, label: '다시 실행', svg: SVG.redo, fn: () => doRedo(targetName) },
      { action: `clear-${targetName}`, label: '이 장 모두 지우기', svg: SVG.trash, fn: () => doClear(targetName) }
    ].forEach((a) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'sn-ico-btn';
      b.dataset.snAction = a.action; b.title = a.label; b.setAttribute('aria-label', a.label);
      b.innerHTML = a.svg;
      b.addEventListener('click', a.fn);
      actCluster.appendChild(b);
    });

    return { penCluster, styleCluster, actCluster };
  }

  function mountUI() {
    const book = document.getElementById('book');
    const header = document.querySelector('header');
    if (!book) return;

    injectStyles();

    if (header) {
      topInkBtn = document.createElement('button');
      topInkBtn.type = 'button';
      topInkBtn.id = 'snPageToggle';
      topInkBtn.className = 'sn-top-btn';
      topInkBtn.setAttribute('aria-pressed', 'false');
      topInkBtn.title = '교과서 본문 위 직접 필기';
      topInkBtn.innerHTML = `${SVG.pen}<span>필기</span>`;
      topInkBtn.addEventListener('click', () => togglePageMode());
      const firstBtn = header.querySelector('button');
      if (firstBtn) header.insertBefore(topInkBtn, firstBtn);
      else header.appendChild(topInkBtn);
    }

    pageCanvas = document.createElement('canvas');
    pageCanvas.className = 'sn-page-canvas';
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    pageCanvas.width = LOGICAL_BOOK_W * dpr;
    pageCanvas.height = LOGICAL_BOOK_H * dpr;
    book.appendChild(pageCanvas);
    attachInkSurface(pageCanvas, 'page', LOGICAL_BOOK_W, LOGICAL_BOOK_H);

    book.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'pen' && !state.pageMode && !book.classList.contains('closed')) {
        state.penDetected = true;
        togglePageMode(true);
      }
    }, true);

    const floatBar = document.createElement('div');
    floatBar.className = 'sn-float-bar';
    floatBar.setAttribute('role', 'toolbar');
    floatBar.setAttribute('aria-label', '본문 필기 도구');
    const pageCtrls = makeToolButtons('page');
    const s1 = document.createElement('span'); s1.className = 'sn-sep';
    const s2 = document.createElement('span'); s2.className = 'sn-sep';
    const closeInkBtn = document.createElement('button');
    closeInkBtn.type = 'button'; closeInkBtn.className = 'sn-ico-btn';
    closeInkBtn.title = '필기 모드 끄기';
    closeInkBtn.innerHTML = `${SVG.close}<span>닫기</span>`;
    closeInkBtn.addEventListener('click', () => togglePageMode(false));
    floatBar.append(pageCtrls.penCluster, s1, pageCtrls.styleCluster, s2, pageCtrls.actCluster, closeInkBtn);
    document.body.appendChild(floatBar);

    padTab = document.createElement('button');
    padTab.type = 'button'; padTab.id = 'snPadTab'; padTab.className = 'sn-pad-tab';
    padTab.setAttribute('aria-expanded', 'false'); padTab.setAttribute('aria-controls', 'snPadDrawer');
    padTab.title = '탐구 메모장 열기/닫기';
    padTab.innerHTML = `<span class="sn-badge-dot" aria-hidden="true"></span>${SVG.pad}<span class="sn-tab-label">메모장</span>`;
    padTab.addEventListener('click', () => togglePad());
    document.body.appendChild(padTab);

    const padDrawer = document.createElement('aside');
    padDrawer.id = 'snPadDrawer'; padDrawer.className = 'sn-pad-drawer';
    padDrawer.setAttribute('aria-label', '여수 탐구 메모장');

    const head = document.createElement('div'); head.className = 'sn-pad-head';
    const titleWrap = document.createElement('div'); titleWrap.className = 'sn-pad-title-wrap';
    titleWrap.innerHTML = '<span class="sn-pad-title">탐구 메모장</span>';
    padSpreadBadge = document.createElement('span'); padSpreadBadge.className = 'sn-pad-spread-badge'; padSpreadBadge.textContent = '표지';
    titleWrap.appendChild(padSpreadBadge);

    const navWrap = document.createElement('div'); navWrap.className = 'sn-pad-nav';
    const prevMini = document.createElement('button'); prevMini.type = 'button'; prevMini.className = 'sn-ico-btn'; prevMini.title = '이전 장'; prevMini.innerHTML = SVG.prev; prevMini.addEventListener('click', () => turnPage(-1));
    const nextMini = document.createElement('button'); nextMini.type = 'button'; nextMini.className = 'sn-ico-btn'; nextMini.title = '다음 장'; nextMini.innerHTML = SVG.next; nextMini.addEventListener('click', () => turnPage(1));
    const closePadBtn = document.createElement('button'); closePadBtn.type = 'button'; closePadBtn.className = 'sn-ico-btn'; closePadBtn.title = '메모장 닫기'; closePadBtn.innerHTML = SVG.close; closePadBtn.addEventListener('click', () => togglePad(false));
    navWrap.append(prevMini, nextMini, closePadBtn);
    head.append(titleWrap, navWrap);

    const toolsBar = document.createElement('div'); toolsBar.className = 'sn-pad-tools';
    const padCtrls = makeToolButtons('pad');
    const row1 = document.createElement('div'); row1.className = 'sn-tool-row';
    row1.append(padCtrls.penCluster, padCtrls.actCluster);
    const row2 = document.createElement('div'); row2.className = 'sn-tool-row';
    const paperGroup = document.createElement('div'); paperGroup.className = 'sn-paper-group';
    [{ id: 'grid', label: '모눈' }, { id: 'lined', label: '줄노트' }, { id: 'blank', label: '백지' }].forEach((p) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'sn-paper-btn';
      b.dataset.snPaper = p.id; b.textContent = p.label;
      b.addEventListener('click', () => { state.paper = p.id; syncPaperUI(); saveCurrentSpread(); });
      paperGroup.appendChild(b);
    });
    row2.append(padCtrls.styleCluster, paperGroup);
    toolsBar.append(row1, row2);

    padStage = document.createElement('div'); padStage.className = 'sn-pad-stage'; padStage.dataset.paper = state.paper;
    padCanvas = document.createElement('canvas'); padCanvas.className = 'sn-pad-canvas';
    padStage.appendChild(padCanvas);
    attachInkSurface(padCanvas, 'pad', PAD_W, PAD_H);

    const foot = document.createElement('div'); foot.className = 'sn-pad-foot';
    foot.innerHTML = '<span>장마다 자동 저장</span><span>지도 경로와 답사 메모 자유 필기</span>';

    padDrawer.append(head, toolsBar, padStage, foot);
    document.body.appendChild(padDrawer);

    toastEl = document.createElement('div');
    toastEl.className = 'sn-toast'; toastEl.setAttribute('role', 'status'); toastEl.setAttribute('aria-live', 'polite');
    document.body.appendChild(toastEl);

    new ResizeObserver(() => { if (state.padOpen) resizePadCanvas(); }).observe(padStage);

    function syncActiveSpread() {
      const id = getActiveSpreadIndex();
      if (id !== state.spreadId) loadSpread(id);
      else updateSpreadLabel();
    }

    const observer = new MutationObserver(syncActiveSpread);
    document.querySelectorAll('#book .spread').forEach((sp) => {
      observer.observe(sp, { attributes: true, attributeFilter: ['class'] });
    });

    window.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        if (state.padOpen || state.pageMode) {
          e.preventDefault();
          const target = state.padOpen ? 'pad' : 'page';
          if (e.shiftKey) doRedo(target); else doUndo(target);
        }
      } else if (e.key === 'Escape') {
        if (state.padOpen) togglePad(false);
        else if (state.pageMode) togglePageMode(false);
      }
    });

    syncToolUI();
    loadSpread(getActiveSpreadIndex());
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountUI);
  else mountUI();
})();
