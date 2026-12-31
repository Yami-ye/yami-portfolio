(function () {
  "use strict";

  const config = window.YAMI_SITE_CONFIG || {
    gameUrl: "",
    email: "待填写公开求职邮箱",
    phone: "待填写公开联系电话"
  };

  const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const isTouchLike = window.matchMedia("(hover: none)").matches || window.matchMedia("(pointer: coarse)").matches;


  /* =========================================================================
     0. 写入页尾纯文本联系方式 & 轻量提示条
     ========================================================================= */
  const emailEl = document.getElementById("contact-email-text");
  const phoneEl = document.getElementById("contact-phone-text");
  if (emailEl && config.email) emailEl.textContent = config.email;
  if (phoneEl && config.phone) phoneEl.textContent = config.phone;

  function bindQuickCopy(el, label) {
    if (!el) return;
    el.addEventListener("click", () => {
      const sel = window.getSelection && window.getSelection().toString();
      if (sel && sel.trim().length > 0) return;
      const text = (el.textContent || "").trim();
      if (!text) return;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(() => showToast(`已复制${label}：${text}`)).catch(() => {});
      }
    });
  }
  bindQuickCopy(emailEl, "邮箱");
  bindQuickCopy(phoneEl, "电话");

  const toastEl = document.getElementById("site-toast");
  let toastTimer = null;
  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.hidden = true;
    }, 3200);
  }

  function openGameInNewTab() {
    const url = (config.gameUrl || "").trim();
    if (!url) {
      showToast("上线前请在 config.js 中填入小游戏的实际独立网址（gameUrl）。");
      return;
    }
    window.open(url, "_blank", "noopener,noreferrer");
  }

  // 只为可见场景安排下一帧。
  function animateWhenVisible(element, draw) {
    let frame = null;
    function tick(now) {
      draw(now);
      frame = requestAnimationFrame(tick);
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        if (frame === null) frame = requestAnimationFrame(tick);
      } else {
        cancelAnimationFrame(frame);
        frame = null;
      }
    });
    observer.observe(element);
  }

  /* =========================================================================
     2. 强化版魔法像素星空画布（闪烁星空 + 彩色星云点阵 + 流星 + 魔杖光晕星尘拖尾 + 点击星爆）
     ========================================================================= */
  function initNightSkyCanvas(canvasId, sectionEl, theme) {
    const canvas = document.getElementById(canvasId);
    if (!canvas || !sectionEl || prefersReducedMotion) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let nebula = [];
    let mouseX = -9999;
    let mouseY = -9999;
    let mouseActive = false;

    let stars = [];
    const sparkles = [];
    const ripples = [];
    const shootingStars = [];
    let lastTrailAt = 0;
    let lastRippleAt = 0;
    let nextMeteorAt = performance.now() + 1200 + Math.random() * 1800;

    function seedParticles() {
      const starCount = Math.min(135, Math.max(72, Math.floor((width * height) / 9200)));
      const palette = theme === "hero"
        ? ["#fffdf4", "#dec9ff", "#ffe285", "#9ad2ff", "#ffbae0"]
        : ["#fffdf4", "#ffe285", "#dec9ff", "#ffb58a", "#9ad2ff"];

      stars = Array.from({ length: starCount }, () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        size: Math.random() < 0.25 ? 4 : Math.random() < 0.65 ? 3 : 2,
        isPlus: Math.random() < 0.28,
        plusArm: Math.random() < 0.4 ? 5 : 3,
        phase: Math.random() * Math.PI * 2,
        speed: 1.1 + Math.random() * 2.1,
        color: palette[Math.floor(Math.random() * palette.length)]
      }));
    }

    function resize() {
      const rect = sectionEl.getBoundingClientRect();
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      canvas.width = width;
      canvas.height = height;
      seedParticles();
      nebula = cacheNebula();
    }

    resize();
    window.addEventListener("resize", resize, { passive: true });

    function spawnSparkleBurst(x, y, count) {
      const colors = ["#ffe285", "#d9bfff", "#7dd3fc", "#ffb3dc", "#fffdf4"];
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
        const spd = 55 + Math.random() * 135;
        sparkles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          size: Math.random() < 0.55 ? 5 : 4,
          isPlus: Math.random() < 0.65,
          life: 1,
          decay: 0.9 + Math.random() * 0.55,
          color: colors[Math.floor(Math.random() * colors.length)]
        });
      }
      if (sparkles.length > 80) sparkles.splice(0, sparkles.length - 80);
    }

    sectionEl.addEventListener("mousemove", (e) => {
      const rect = sectionEl.getBoundingClientRect();
      mouseX = e.clientX - rect.left;
      mouseY = e.clientY - rect.top;
      mouseActive = true;

      const now = performance.now();
      if (now - lastTrailAt > 28) {
        lastTrailAt = now;
        const colors = ["#ffe285", "#d6b8ff", "#88d4ff", "#ffb8e0", "#fffdf4"];
        for (let k = 0; k < 2; k++) {
          sparkles.push({
            x: mouseX + (Math.random() - 0.5) * 20,
            y: mouseY + (Math.random() - 0.5) * 20,
            vx: (Math.random() - 0.5) * 42,
            vy: -18 - Math.random() * 36,
            size: Math.random() < 0.5 ? 5 : 3,
            isPlus: Math.random() < 0.55,
            life: 1,
            decay: 0.95 + Math.random() * 0.45,
            color: colors[Math.floor(Math.random() * colors.length)]
          });
        }
        if (sparkles.length > 80) sparkles.splice(0, sparkles.length - 80);
      }

      if (now - lastRippleAt > 125) {
        lastRippleAt = now;
        ripples.push({ x: mouseX, y: mouseY, r: 12, maxR: 225, alpha: 0.82 });
        if (ripples.length > 4) ripples.shift();
      }
    }, { passive: true });

    sectionEl.addEventListener("mouseleave", () => {
      mouseActive = false;
      mouseX = -9999;
      mouseY = -9999;
    });

    sectionEl.addEventListener("click", (e) => {
      if (e.target && e.target.closest && e.target.closest("button, a, .contact-value")) return;
      const rect = sectionEl.getBoundingClientRect();
      const cx = e.clientX - rect.left;
      const cy = e.clientY - rect.top;
      spawnSparkleBurst(cx, cy, 20);
      ripples.push({ x: cx, y: cy, r: 8, maxR: 280, alpha: 0.96 });
      if (ripples.length > 4) ripples.shift();
    });

    function drawPixelPlus(x, y, arm, color, alpha) {
      const px = Math.round(x);
      const py = Math.round(y);
      ctx.globalAlpha = alpha * 0.32;
      ctx.fillStyle = color;
      ctx.fillRect(px - arm - 1, py - 1, (arm + 1) * 2 + 2, 4);
      ctx.fillRect(px - 1, py - arm - 1, 4, (arm + 1) * 2 + 2);
      ctx.globalAlpha = alpha;
      ctx.fillRect(px - arm, py, arm * 2 + 2, 2);
      ctx.fillRect(px, py - arm, 2, arm * 2 + 2);
    }

    function cacheNebula() {
      const clusters = theme === "hero"
        ? [
            { x: width * 0.13, y: height * 0.25, r: 220, rgb: "136, 108, 255" },
            { x: width * 0.87, y: height * 0.22, r: 190, rgb: "96, 168, 255" },
            { x: width * 0.84, y: height * 0.76, r: 230, rgb: "245, 178, 72" }
          ]
        : [
            { x: width * 0.14, y: height * 0.72, r: 230, rgb: "94, 164, 255" },
            { x: width * 0.86, y: height * 0.28, r: 235, rgb: "238, 118, 178" },
            { x: width * 0.18, y: height * 0.24, r: 175, rgb: "245, 192, 82" }
          ];
      const step = 15;
      return clusters.map((cl) => {
        const x0 = Math.max(0, Math.floor((cl.x - cl.r) / step) * step);
        const x1 = Math.min(width, cl.x + cl.r);
        const y0 = Math.max(0, Math.floor((cl.y - cl.r) / step) * step);
        const y1 = Math.min(height, cl.y + cl.r);
        const tile = document.createElement("canvas");
        tile.width = Math.ceil(x1 - x0) + 7;
        tile.height = Math.ceil(y1 - y0) + 7;
        const brush = tile.getContext("2d");
        brush.fillStyle = `rgb(${cl.rgb})`;
        for (let y = y0; y <= y1; y += step) {
          for (let x = x0; x <= x1; x += step) {
            const d = Math.hypot(x - cl.x, y - cl.y);
            if (d > cl.r) continue;
            const norm = 1 - d / cl.r;
            const dot = Math.max(2, Math.round(norm * 6.5));
            brush.globalAlpha = norm * norm * 0.58;
            brush.fillRect(x - x0, y - y0, dot, dot);
          }
        }
        return { tile, x0, y0 };
      });
    }

    function drawNebulaDots(t) {
      nebula.forEach(({ tile, x0, y0 }, idx) => {
        ctx.globalAlpha = 0.76 + Math.sin(t * 0.0014 + idx * 1.9) * 0.24;
        ctx.drawImage(tile, x0, y0);
      });
      ctx.globalAlpha = 1;
    }

    let lastTime = performance.now();
    function tick(now) {
      const active = sparkles.length || ripples.length || shootingStars.length;
      if (now - lastTime < (active ? 15 : 32)) return;
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      ctx.clearRect(0, 0, width, height);

      // 1) 四角饱满彩色星云点阵
      drawNebulaDots(now);

      // 2) 光标柔和魔法光晕（鼠标移到哪夜空就亮到哪）
      if (mouseActive) {
        const glow = ctx.createRadialGradient(mouseX, mouseY, 0, mouseX, mouseY, 165);
        glow.addColorStop(0, "rgba(214, 184, 255, 0.24)");
        glow.addColorStop(0.45, "rgba(245, 198, 92, 0.1)");
        glow.addColorStop(1, "rgba(0, 0, 0, 0)");
        ctx.fillStyle = glow;
        ctx.fillRect(mouseX - 165, mouseY - 165, 330, 330);
      }

      // 3) 常驻闪烁像素星空
      for (let i = 0; i < stars.length; i++) {
        const st = stars[i];
        const a = 0.3 + (0.5 + 0.5 * Math.sin(now * 0.001 * st.speed + st.phase)) * 0.7;
        if (st.isPlus) {
          drawPixelPlus(st.x, st.y, st.plusArm, st.color, a * 0.92);
        } else {
          ctx.globalAlpha = a;
          ctx.fillStyle = st.color;
          ctx.fillRect(Math.round(st.x), Math.round(st.y), st.size, st.size);
        }
      }
      ctx.globalAlpha = 1;

      // 4) 更清晰的高亮像素流星
      if (now > nextMeteorAt) {
        nextMeteorAt = now + 2200 + Math.random() * 2400;
        shootingStars.push({
          x: width * (0.28 + Math.random() * 0.65),
          y: height * (0.05 + Math.random() * 0.28),
          vx: -540 - Math.random() * 200,
          vy: 190 + Math.random() * 90,
          life: 1
        });
      }
      for (let i = shootingStars.length - 1; i >= 0; i--) {
        const m = shootingStars[i];
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        m.life -= dt * 1.05;
        if (m.life <= 0) {
          shootingStars.splice(i, 1);
          continue;
        }
        drawPixelPlus(m.x, m.y, 5, "#fff2b2", m.life);
        for (let k = 1; k < 14; k++) {
          const frac = 1 - k / 14;
          const tx = m.x - m.vx * 0.013 * k;
          const ty = m.y - m.vy * 0.013 * k;
          const sz = Math.max(2, Math.round(5 * frac));
          ctx.fillStyle = k < 4
            ? `rgba(255, 232, 148, ${(m.life * frac * 0.95).toFixed(3)})`
            : `rgba(195, 164, 255, ${(m.life * frac * 0.85).toFixed(3)})`;
          ctx.fillRect(Math.round(tx), Math.round(ty), sz, sz);
        }
      }
      ctx.globalAlpha = 1;

      // 5) 高亮三色渐变像素涟漪
      const CELL = 24;
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        rp.r += 276 * dt;
        rp.alpha *= 0.945 ** (dt * 60);
        if (rp.r >= rp.maxR || rp.alpha < 0.015) {
          ripples.splice(i, 1);
          continue;
        }
        const minCol = Math.max(0, Math.floor((rp.x - rp.r - CELL) / CELL));
        const maxCol = Math.min(Math.ceil(width / CELL), Math.ceil((rp.x + rp.r + CELL) / CELL));
        const minRow = Math.max(0, Math.floor((rp.y - rp.r - CELL) / CELL));
        const maxRow = Math.min(Math.ceil(height / CELL), Math.ceil((rp.y + rp.r + CELL) / CELL));
        for (let row = minRow; row <= maxRow; row++) {
          for (let col = minCol; col <= maxCol; col++) {
            const cx = col * CELL + CELL * 0.5;
            const cy = row * CELL + CELL * 0.5;
            const dist = Math.hypot(cx - rp.x, cy - rp.y);
            const band = Math.abs(dist - rp.r);
            if (band < 20) {
              const strength = (1 - band / 20) * rp.alpha;
              const ratio = rp.r / rp.maxR;
              const rgb = ratio < 0.35
                ? "255, 214, 102"
                : ratio < 0.7
                  ? "198, 158, 255"
                  : "110, 198, 255";
              ctx.fillStyle = `rgba(${rgb}, ${strength.toFixed(3)})`;
              ctx.fillRect(col * CELL + 4, row * CELL + 4, CELL - 8, CELL - 8);
            }
          }
        }
      }

      // 6) 浓郁星尘像素拖尾 & 点击星花爆发
      for (let i = sparkles.length - 1; i >= 0; i--) {
        const sp = sparkles[i];
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.vx *= 0.98;
        sp.vy *= 0.98;
        sp.life -= sp.decay * dt;
        if (sp.life <= 0) {
          sparkles.splice(i, 1);
          continue;
        }
        if (sp.isPlus) {
          drawPixelPlus(sp.x, sp.y, sp.size >= 5 ? 4 : 3, sp.color, sp.life);
        } else {
          ctx.globalAlpha = sp.life;
          ctx.fillStyle = sp.color;
          ctx.fillRect(Math.round(sp.x), Math.round(sp.y), sp.size, sp.size);
        }
      }
      ctx.globalAlpha = 1;
    }

    animateWhenVisible(sectionEl, tick);
  }

  initNightSkyCanvas("hero-ripple-canvas", document.getElementById("hero"), "hero");
  initNightSkyCanvas("footer-ripple-canvas", document.getElementById("contact"), "footer");

  /* =========================================================================
     3. 首屏错峰弹跳（Ya/mi 跳出 + 人物带手脚动作跳上魔法光环 + 气泡弹出）& 隐藏掌机
     ========================================================================= */
  const heroEl = document.getElementById("hero");
  const heroCharBtn = document.getElementById("hero-character-btn");
  const heroMiniConsoleBtn = document.getElementById("hero-mini-console-btn");
  const heroBubble = document.getElementById("hero-bubble");
  const heroBubbleText = document.getElementById("hero-bubble-text");
  const heroModal = document.getElementById("hero-handheld-modal");
  const heroBackdrop = document.getElementById("hero-handheld-backdrop");
  const heroCloseBtn = document.getElementById("hero-handheld-close");
  const heroBtnA = document.getElementById("hero-handheld-btn-a");

  if (heroEl && !prefersReducedMotion) {
    heroEl.classList.add("is-entering", "is-jumping");
    setTimeout(() => {
      heroEl.classList.remove("is-jumping");
      heroEl.classList.add("is-entered");
    }, 1020);
  } else if (heroEl) {
    heroEl.classList.add("is-entered");
  }

  const GREETING_HTML = 'Hi，我是 Yami <span class="bubble-heart" aria-hidden="true">✦</span>';
  const TEASE_HTML = "给你看个好玩的？";

  let heroHandheldOpen = false;
  let savedScrollY = 0;

  if (isTouchLike && heroBubbleText && heroBubble) {
    heroBubbleText.textContent = TEASE_HTML;
    heroBubble.classList.add("is-tease");
  }

  if (heroCharBtn && heroBubbleText && heroBubble) {
    const showTease = () => {
      if (isTouchLike) return;
      heroBubbleText.textContent = TEASE_HTML;
      heroBubble.classList.add("is-tease");
    };

    const restoreGreeting = () => {
      if (isTouchLike || heroHandheldOpen) return;
      heroBubbleText.innerHTML = GREETING_HTML;
      heroBubble.classList.remove("is-tease");
    };

    heroCharBtn.addEventListener("mouseenter", showTease);
    heroCharBtn.addEventListener("focus", showTease);
    heroCharBtn.addEventListener("mouseleave", restoreGreeting);
    heroCharBtn.addEventListener("blur", restoreGreeting);

    if (heroMiniConsoleBtn) {
      heroMiniConsoleBtn.addEventListener("mouseenter", showTease);
      heroMiniConsoleBtn.addEventListener("focus", showTease);
      heroMiniConsoleBtn.addEventListener("mouseleave", restoreGreeting);
      heroMiniConsoleBtn.addEventListener("blur", restoreGreeting);
    }
  }

  const footerGameNudge = document.getElementById("footer-game-nudge");
  let hasDiscoveredGame = false;
  function markGameDiscovered() {
    hasDiscoveredGame = true;
    if (footerGameNudge) footerGameNudge.hidden = true;
  }
  if (footerGameNudge) {
    footerGameNudge.addEventListener("click", () => {
      markGameDiscovered();
      openHeroHandheld();
    });
  }

  function openHeroHandheld() {
    if (!heroModal || heroHandheldOpen) return;
    markGameDiscovered();
    heroHandheldOpen = true;
    savedScrollY = window.scrollY;
    heroModal.hidden = false;
    if (heroCharBtn) {
      heroCharBtn.setAttribute("aria-expanded", "true");
      heroCharBtn.classList.add("is-smiling");
    }
    document.body.style.overflow = "hidden";

    if (heroBtnA) {
      heroBtnA.classList.remove("is-flashing");
      void heroBtnA.offsetWidth;
      if (!prefersReducedMotion) {
        heroBtnA.classList.add("is-flashing");
      }
      requestAnimationFrame(() => heroBtnA.focus());
    }
  }

  function closeHeroHandheld() {
    if (!heroModal || !heroHandheldOpen) return;
    heroHandheldOpen = false;
    heroModal.hidden = true;
    if (heroCharBtn) {
      heroCharBtn.setAttribute("aria-expanded", "false");
      heroCharBtn.classList.remove("is-smiling");
    }
    document.body.style.overflow = "";

    if (!isTouchLike && heroBubbleText && heroBubble) {
      heroBubbleText.innerHTML = GREETING_HTML;
      heroBubble.classList.remove("is-tease");
    }

    window.scrollTo({ top: savedScrollY, behavior: "instant" });
    if (heroCharBtn) {
      heroCharBtn.focus({ preventScroll: true });
    }
  }

  if (heroCharBtn) heroCharBtn.addEventListener("click", openHeroHandheld);
  if (heroMiniConsoleBtn) heroMiniConsoleBtn.addEventListener("click", openHeroHandheld);
  if (heroCloseBtn) heroCloseBtn.addEventListener("click", closeHeroHandheld);
  if (heroBackdrop) heroBackdrop.addEventListener("click", closeHeroHandheld);
  if (heroBtnA) heroBtnA.addEventListener("click", openGameInNewTab);

  /* =========================================================================
     4. 滚动联动：首屏后退景深（Recede）+ 暖白卡票幕布上滑覆盖 + 导航明暗切换
     ========================================================================= */
  const ticketSheet = document.getElementById("ticket-sheet");
  const siteNav = document.getElementById("site-nav");
  const navExpLink = document.getElementById("nav-exp-link");
  const navContactLink = document.getElementById("nav-contact-link");
  const footerSection = document.getElementById("contact");

  function onScrollUpdate() {
    if (!ticketSheet) return;
    const sheetRect = ticketSheet.getBoundingClientRect();

    if (heroEl && !prefersReducedMotion) {
      const startY = window.innerHeight - 44;
      const raw = (startY - sheetRect.top) / (window.innerHeight * 0.85);
      const progress = Math.min(1, Math.max(0, raw));
      heroEl.style.setProperty("--recede", progress.toFixed(3));
    }

    let footerReveal = 0;
    if (footerSection) {
      const footerH = Math.max(320, footerSection.offsetHeight || window.innerHeight * 0.75);
      const rawReveal = (window.innerHeight - sheetRect.bottom) / (footerH * 0.92);
      footerReveal = Math.min(1, Math.max(0, rawReveal));
      if (!prefersReducedMotion) {
        footerSection.style.setProperty("--reveal", footerReveal.toFixed(3));
      }
      if (footerGameNudge && !hasDiscoveredGame && footerReveal > 0.65 && footerGameNudge.hidden) {
        footerGameNudge.hidden = false;
      }
    }

    if (siteNav) {
      const inLightWorld = sheetRect.top <= 64 && sheetRect.bottom > 64;
      siteNav.classList.toggle("is-light", inLightWorld);
    }

    // 导航高亮联动：首屏不高亮，进入经历高亮「经历」，滑入页尾高亮「联系」
    const inContact = footerReveal > 0.35;
    const inExperience = !inContact && sheetRect.top <= window.innerHeight * 0.45;
    if (navExpLink) navExpLink.classList.toggle("is-current", inExperience);
    if (navContactLink) navContactLink.classList.toggle("is-current", inContact);
  }

  window.addEventListener("scroll", onScrollUpdate, { passive: true });
  onScrollUpdate();

  // 修复粘滞首屏(#hero)与粘滞页尾(#contact)的锚点跳转（防止浏览器误判已在视口内而不滚动）
  document.querySelectorAll('a[href="#contact"]').forEach((link) => {
    link.addEventListener("click", (e) => {
      e.preventDefault();
      window.scrollTo({
        top: Math.max(document.body.scrollHeight, document.documentElement.scrollHeight),
        behavior: prefersReducedMotion ? "auto" : "smooth"
      });
    });
  });

  document.querySelectorAll('a[href="#hero"]').forEach((link) => {
    link.addEventListener("click", (e) => {
      e.preventDefault();
      window.scrollTo({
        top: 0,
        behavior: prefersReducedMotion ? "auto" : "smooth"
      });
    });
  });

  // 修复点击「经历」或首屏向下箭头时精准落位，不卡在两屏中间或被顶部导航遮挡
  document.querySelectorAll('a[href="#experience"]').forEach((link) => {
    link.addEventListener("click", (e) => {
      e.preventDefault();
      const isMobile = window.innerWidth <= 768;
      const targetEl = isMobile ? ticketSheet : document.getElementById("experience");
      if (!targetEl) return;
      const navOffset = isMobile ? 0 : (siteNav ? siteNav.offsetHeight : 56);
      const targetTop = targetEl.getBoundingClientRect().top + window.scrollY - navOffset;
      window.scrollTo({
        top: Math.max(0, targetTop),
        behavior: prefersReducedMotion ? "auto" : "smooth"
      });
    });
  });

  /* =========================================================================
     5. 三段实习站点：首次入屏自动播一次 + 点击独立重播（防叠加） + Avia 换台
     ========================================================================= */
  const stickyBox = document.getElementById("sticky-character-box");
  const railTag = document.getElementById("rail-station-tag");
  const stationCards = Array.from(document.querySelectorAll(".station-card"));

  const propKuaishou = document.getElementById("prop-kuaishou");
  const propDidi = document.getElementById("prop-didi");
  const aviaConsoleGroup = document.getElementById("avia-console-group");
  const aviaStage = document.getElementById("avia-handheld-stage");
  const aviaScreenBtn = document.getElementById("avia-screen-btn");
  const aviaChannelBtn = document.getElementById("avia-channel-btn");
  const aviaChannelLabel = document.getElementById("avia-channel-label");
  const aviaBtnA = document.getElementById("avia-btn-a");
  const aviaHint = document.getElementById("avia-hint");

  const stationState = {
    kuaishou: { playedOnce: false, playing: false },
    didi: { playedOnce: false, playing: false },
    avia: { playedOnce: false, playing: false, switching: false, channel: "cards" }
  };

  if (aviaStage) {
    aviaStage.dataset.channel = "cards";
  }

  function triggerRailReact(labelText) {
    if (railTag && labelText) railTag.textContent = labelText;
    window.dispatchEvent(new CustomEvent("yami-station-switch"));
  }

  function playKuaishou(forceReplay) {
    if (!propKuaishou) return;
    const st = stationState.kuaishou;
    if (st.playing) return;
    if (!forceReplay && st.playedOnce) return;
    st.playedOnce = true;

    if (prefersReducedMotion) {
      propKuaishou.classList.remove("is-playing");
      propKuaishou.classList.add("is-done");
      return;
    }

    st.playing = true;
    propKuaishou.classList.remove("is-done", "is-playing");
    void propKuaishou.offsetWidth;
    propKuaishou.classList.add("is-playing");

    setTimeout(() => {
      propKuaishou.classList.remove("is-playing");
      propKuaishou.classList.add("is-done");
      st.playing = false;
    }, 1780);
  }

  function playDidi(forceReplay) {
    if (!propDidi) return;
    const st = stationState.didi;
    if (st.playing) return;
    if (!forceReplay && st.playedOnce) return;
    st.playedOnce = true;

    if (prefersReducedMotion) {
      propDidi.classList.remove("is-playing");
      propDidi.classList.add("is-done");
      return;
    }

    st.playing = true;
    propDidi.classList.remove("is-done", "is-playing");
    void propDidi.offsetWidth;
    propDidi.classList.add("is-playing");

    setTimeout(() => {
      propDidi.classList.remove("is-playing");
      propDidi.classList.add("is-done");
      st.playing = false;
    }, 1220);
  }

  function playAviaBoot(forceReplay) {
    if (!aviaStage) return;
    const st = stationState.avia;
    if (st.playing || st.switching) return;
    if (!forceReplay && st.playedOnce) return;
    st.playedOnce = true;

    if (prefersReducedMotion) {
      aviaStage.classList.remove("is-booting");
      aviaStage.classList.add("is-done");
      return;
    }

    st.playing = true;
    aviaStage.classList.remove("is-done", "is-booting");
    void aviaStage.offsetWidth;
    aviaStage.classList.add("is-booting");

    setTimeout(() => {
      aviaStage.classList.remove("is-booting");
      aviaStage.classList.add("is-done");
      st.playing = false;
    }, 680);
  }

  function toggleAviaChannel() {
    if (!aviaStage || !aviaChannelBtn || !aviaBtnA) return;
    const st = stationState.avia;
    if (st.playing || st.switching) return;

    const nextChannel = st.channel === "cards" ? "brain" : "cards";
    st.channel = nextChannel;
    st.playedOnce = true;
    if (nextChannel === "brain") markGameDiscovered();

    const applyChannelState = () => {
      aviaStage.dataset.channel = nextChannel;
      aviaStage.classList.add("is-done");
      const isBrain = nextChannel === "brain";
      aviaChannelBtn.setAttribute("aria-pressed", String(isBrain));
      if (aviaChannelLabel) aviaChannelLabel.textContent = isBrain ? "换台 · 切回纸牌" : "换台";
      if (aviaHint) {
        aviaHint.textContent = isBrain
          ? "按掌机 A 键或键盘 A 开玩"
          : "点屏幕重播 · 点换台看彩蛋";
      }
      aviaBtnA.disabled = !isBrain;
      aviaBtnA.tabIndex = isBrain ? 0 : -1;
      if (isBrain && !prefersReducedMotion) {
        aviaBtnA.classList.remove("is-flashing");
        void aviaBtnA.offsetWidth;
        aviaBtnA.classList.add("is-flashing");
      }
    };

    if (prefersReducedMotion) {
      applyChannelState();
      return;
    }

    st.switching = true;
    aviaStage.classList.remove("is-switching");
    void aviaStage.offsetWidth;
    aviaStage.classList.add("is-switching");

    setTimeout(() => {
      applyChannelState();
    }, 140);

    setTimeout(() => {
      aviaStage.classList.remove("is-switching");
      st.switching = false;
    }, 320);
  }

  if (propKuaishou) propKuaishou.addEventListener("click", () => playKuaishou(true));
  if (propDidi) propDidi.addEventListener("click", () => playDidi(true));
  if (aviaScreenBtn) aviaScreenBtn.addEventListener("click", () => playAviaBoot(true));
  if (aviaChannelBtn) aviaChannelBtn.addEventListener("click", toggleAviaChannel);
  if (aviaBtnA) aviaBtnA.addEventListener("click", openGameInNewTab);

  if (prefersReducedMotion) {
    playKuaishou(false);
    playDidi(false);
    playAviaBoot(false);
  }

  function playStationByKey(key, replay) {
    if (key === "kuaishou") playKuaishou(replay);
    if (key === "didi") playDidi(replay);
    if (key === "avia") playAviaBoot(replay);
  }

  /* =========================================================================
     6. 浅绿色运动包交互（首屏左侧，独立于年糕；防连续点击叠加）
     ========================================================================= */
  const gymZone = document.getElementById("gym-zone");
  const gymBagBtn = document.getElementById("gym-bag-btn");

  let gymOpen = false;
  let gymBusy = false;

  if (gymBagBtn && gymZone) {
    gymBagBtn.addEventListener("click", () => {
      if (gymBusy) return;

      gymOpen = !gymOpen;
      gymBagBtn.setAttribute("aria-expanded", String(gymOpen));

      if (prefersReducedMotion) {
        gymZone.classList.toggle("is-open", gymOpen);
        return;
      }

      gymBusy = true;
      gymZone.classList.remove("is-unzipping");
      void gymZone.offsetWidth;
      gymZone.classList.add("is-unzipping");
      gymZone.classList.toggle("is-open", gymOpen);

      const lockMs = gymOpen ? 1560 : 420;
      setTimeout(() => {
        gymZone.classList.remove("is-unzipping");
        gymBusy = false;
      }, lockMs);
    });
  }

  /* =========================================================================
     7. 灰白猫年糕（首屏右侧）：点一次陪年糕醒一会儿（含离屏/切标签页取消待播踩奶）
     ========================================================================= */
  const catZone = document.getElementById("cat-zone");
  const niangaoBtn = document.getElementById("niangao-btn");
  const catBubble = document.getElementById("cat-bubble");
  const catFrameEls = Array.from(document.querySelectorAll(".cat-img"));

  let catAwake = false;
  let catAnimating = false;
  let catInView = true;
  let pendingTimers = [];
  let waitingForKnead = false;

  function setCatFrame(frameName) {
    catFrameEls.forEach((img) => {
      img.classList.toggle("is-active", img.dataset.frame === frameName);
    });
  }

  function clearCatTimers() {
    pendingTimers.forEach((id) => clearTimeout(id));
    pendingTimers = [];
  }

  function scheduleCat(fn, ms) {
    const id = setTimeout(fn, ms);
    pendingTimers.push(id);
    return id;
  }

  function cancelPendingKnead() {
    if (!waitingForKnead) return;
    waitingForKnead = false;
    clearCatTimers();
    catAnimating = false;
    setCatFrame("awake");
  }

  if (catZone) {
    const catObserver = new IntersectionObserver(
      (entries) => {
        catInView = entries[0] ? entries[0].isIntersecting : false;
        if (!catInView) {
          cancelPendingKnead();
        }
      },
      { threshold: 0.2 }
    );
    catObserver.observe(catZone);
  }

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      cancelPendingKnead();
    }
  });

  function playKneadTwoRounds() {
    if (prefersReducedMotion) {
      setCatFrame("awake");
      catAnimating = false;
      return;
    }

    catAnimating = true;
    waitingForKnead = false;
    const step = 360;
    setCatFrame("knead1");
    scheduleCat(() => setCatFrame("knead2"), step);
    scheduleCat(() => setCatFrame("knead1"), step * 2);
    scheduleCat(() => setCatFrame("knead2"), step * 3);
    scheduleCat(() => {
      setCatFrame("awake");
      catAnimating = false;
    }, step * 4);
  }

  if (niangaoBtn && catZone && catBubble) {
    niangaoBtn.addEventListener("click", () => {
      if (catAnimating) return;

      if (!catAwake) {
        catAwake = true;
        catZone.classList.add("is-awake");
        niangaoBtn.setAttribute("aria-label", "灰白猫年糕已清醒，再次点击陪它踩奶");

        if (prefersReducedMotion) {
          setCatFrame("awake");
          catBubble.hidden = false;
          return;
        }

        catAnimating = true;
        setCatFrame("awake");
        scheduleCat(() => {
          setCatFrame("yawn");
          catBubble.hidden = false;
        }, 420);
        scheduleCat(() => {
          setCatFrame("awake");
          waitingForKnead = true;
          scheduleCat(() => {
            if (!waitingForKnead) return;
            if (!catInView || document.hidden) {
              cancelPendingKnead();
              return;
            }
            playKneadTwoRounds();
          }, 1450);
        }, 1260);
      } else {
        playKneadTwoRounds();
      }
    });
  }

  /* =========================================================================
     8. 键盘操作：Esc 收起首页掌机；A 键仅在对应游戏封面有焦点时生效
     ========================================================================= */
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (heroHandheldOpen) {
        e.preventDefault();
        closeHeroHandheld();
        return;
      }
      for (const modalId of ["cert-modal", "wechat-modal", "cat-modal"]) {
        const m = document.getElementById(modalId);
        if (m && !m.hidden) {
          e.preventDefault();
          m.hidden = true;
          document.body.style.overflow = "";
          return;
        }
      }
    }

    if (e.key === "a" || e.key === "A") {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const active = document.activeElement;

      if (heroHandheldOpen && heroModal && active && heroModal.contains(active)) {
        e.preventDefault();
        openGameInNewTab();
        return;
      }

      if (
        aviaConsoleGroup &&
        stationState.avia.channel === "brain" &&
        active &&
        aviaConsoleGroup.contains(active)
      ) {
        e.preventDefault();
        openGameInNewTab();
      }
    }
  });

  /* =========================================================================
     9. 卡票像素森林互动：1 只奶油小白兔（遇鼠标跑进最近树/草丛，鼠标走后再出来）
     ========================================================================= */
  (function initForestRabbit() {
    const stage = document.getElementById("forest-stage");
    const rabbitEl = document.getElementById("forest-rabbit");
    const dustLayer = document.getElementById("forest-dust-layer");
    if (!stage || !rabbitEl) return;

    const shelters = Array.from(stage.querySelectorAll("[data-shelter]"));
    const flowers = Array.from(stage.querySelectorAll(".forest-flower"));

    let stageW = stage.clientWidth || 800;
    let x = stageW * 0.52;
    let facing = 1; // 1 = 右, -1 = 左
    let hopY = 0;
    let hopPhase = 0;

    // 状态机: wander | pause | flee | hiding | peek
    let state = "wander";
    let targetX = stageW * 0.34;
    let targetShelter = null;
    let stateTimer = 0;
    let safeTimer = 0;
    let dustCooldown = 0;

    let mouseX = -9999;
    let mouseY = -9999;
    let mouseInside = false;
    let tapThreatUntil = 0;

    function updateDims() {
      stageW = stage.clientWidth || 800;
      x = Math.min(stageW - 36, Math.max(36, x));
    }
    window.addEventListener("resize", updateDims, { passive: true });

    function renderRabbit() {
      rabbitEl.style.transform = `translate3d(${(x - 21).toFixed(1)}px, ${(-hopY).toFixed(1)}px, 0) scaleX(${facing})`;
    }

    if (prefersReducedMotion) {
      x = stageW * 0.5;
      renderRabbit();
      return;
    }

    function getShelterCenterX(el) {
      const rect = el.getBoundingClientRect();
      const sRect = stage.getBoundingClientRect();
      return rect.left - sRect.left + rect.width * 0.5;
    }

    function pickBestShelter(threatX) {
      let best = null;
      let bestScore = Infinity;
      shelters.forEach((el) => {
        const sx = getShelterCenterX(el);
        const distFromRabbit = Math.abs(sx - x);
        const distFromThreat = Math.abs(sx - threatX);
        // 优先选择离自己近且远离鼠标的树/草丛，避免迎面撞向鼠标
        const penalty = distFromThreat < 115 ? 420 : 0;
        const score = distFromRabbit + penalty;
        if (score < bestScore) {
          bestScore = score;
          best = { el, x: sx };
        }
      });
      return best;
    }

    function rustleShelter(el) {
      if (!el) return;
      el.classList.remove("is-rustling");
      void el.offsetWidth;
      el.classList.add("is-rustling");
    }

    function spawnDust(px, dir) {
      if (!dustLayer) return;
      const dot = document.createElement("span");
      dot.className = "forest-dust";
      dot.style.left = `${px - dir * 10}px`;
      dot.style.bottom = "16px";
      dot.style.setProperty("--dx", `${-dir * (10 + Math.random() * 10)}px`);
      dustLayer.appendChild(dot);
      setTimeout(() => dot.remove(), 440);
    }

    function triggerFlee(threatX) {
      const chosen = pickBestShelter(threatX);
      if (!chosen) return;
      targetShelter = chosen.el;
      targetX = chosen.x;
      state = "flee";
      safeTimer = 0;
      rabbitEl.classList.remove("is-hiding", "is-peeking");
    }

    // 桌面鼠标追踪 + 路边小花轻晃
    stage.addEventListener("mousemove", (e) => {
      const rect = stage.getBoundingClientRect();
      mouseX = e.clientX - rect.left;
      mouseY = e.clientY - rect.top;
      mouseInside = true;

      flowers.forEach((fl) => {
        const fRect = fl.getBoundingClientRect();
        const fx = fRect.left - rect.left + fRect.width * 0.5;
        const dx = mouseX - fx;
        if (Math.abs(dx) < 46 && mouseY > rect.height - 76) {
          fl.classList.toggle("sway-left", dx > 0);
          fl.classList.toggle("sway-right", dx <= 0);
        } else {
          fl.classList.remove("sway-left", "sway-right");
        }
      });
    }, { passive: true });

    stage.addEventListener("mouseleave", () => {
      mouseInside = false;
      mouseX = -9999;
      mouseY = -9999;
      flowers.forEach((fl) => fl.classList.remove("sway-left", "sway-right"));
    });

    // 手机触屏轻点：惊动小白兔跑去躲进最近树/草丛，约 2 秒后再出来
    stage.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse") return;
      const rect = stage.getBoundingClientRect();
      mouseX = e.clientX - rect.left;
      mouseY = e.clientY - rect.top;
      mouseInside = true;
      tapThreatUntil = performance.now() + 1800;
      triggerFlee(mouseX);
    }, { passive: true });

    let lastTime = performance.now();

    function tick(now) {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      if (tapThreatUntil && now > tapThreatUntil) {
        tapThreatUntil = 0;
        mouseInside = false;
        mouseX = -9999;
      }

      const distToMouse = mouseInside ? Math.abs(mouseX - x) : Infinity;

      if (state === "wander" || state === "pause") {
        if (distToMouse < 155) {
          triggerFlee(mouseX);
        } else if (state === "wander") {
          const dx = targetX - x;
          if (Math.abs(dx) < 8) {
            state = "pause";
            hopY = 0;
            hopPhase = 0;
            stateTimer = 1.1 + Math.random() * 1.4;
          } else {
            const dir = dx > 0 ? 1 : -1;
            facing = dir;
            x += dir * 56 * dt;
            hopPhase += dt * 8.5;
            hopY = Math.abs(Math.sin(hopPhase)) * 10;
          }
        } else {
          hopY = 0;
          stateTimer -= dt;
          if (stateTimer <= 0) {
            state = "wander";
            targetX = stageW * (0.14 + Math.random() * 0.72);
          }
        }
      } else if (state === "flee") {
        if (targetShelter) {
          targetX = getShelterCenterX(targetShelter);
        }
        const dx = targetX - x;
        if (Math.abs(dx) < 10) {
          x = targetX;
          hopY = 0;
          state = "hiding";
          safeTimer = 0;
          rabbitEl.classList.add("is-hiding");
          rustleShelter(targetShelter);
        } else {
          const dir = dx > 0 ? 1 : -1;
          facing = dir;
          x += dir * 245 * dt;
          hopPhase += dt * 18;
          hopY = Math.abs(Math.sin(hopPhase)) * 17;
          dustCooldown -= dt;
          if (dustCooldown <= 0 && hopY < 4) {
            spawnDust(x, dir);
            dustCooldown = 0.14;
          }
        }
      } else if (state === "hiding") {
        hopY = 0;
        if (mouseInside && distToMouse < 68) {
          // 鼠标追到当前树/草丛正上方了，换另一处掩体继续躲
          triggerFlee(mouseX);
        } else if (!mouseInside || distToMouse > 200) {
          safeTimer += dt;
          if (safeTimer >= 0.95) {
            state = "peek";
            stateTimer = 0.65;
            rabbitEl.classList.add("is-peeking");
          }
        } else {
          safeTimer = 0;
        }
      } else if (state === "peek") {
        if (mouseInside && distToMouse < 165) {
          state = "hiding";
          safeTimer = 0;
          rabbitEl.classList.remove("is-peeking");
        } else {
          stateTimer -= dt;
          if (stateTimer <= 0) {
            rabbitEl.classList.remove("is-hiding", "is-peeking");
            rustleShelter(targetShelter);
            state = "wander";
            const goRight = x < stageW * 0.5;
            targetX = Math.min(stageW * 0.85, Math.max(stageW * 0.15, x + (goRight ? 110 : -110)));
          }
        }
      }

      renderRabbit();
    }

    // 桌宠 Yami 掉进森林小路时，惊动小白兔跑进最近的树/草丛
    window.addEventListener("yami-pet-forest-land", (e) => {
      const petX = e && e.detail && typeof e.detail.x === "number" ? e.detail.x : stageW * 0.5;
      mouseX = petX;
      mouseInside = true;
      tapThreatUntil = performance.now() + 2000;
      triggerFlee(petX);
    });

    renderRabbit();
    animateWhenVisible(stage, tick);
  })();

  /* =========================================================================
     10. 实习经历 · OLIVERA 风格 3D 透视滚筒展柜（桌面上下滚筒 · 手机左右轮播）
     ========================================================================= */
  (function initOliveraCarousel() {
    const expEl = document.getElementById("experience");
    const stageEl = document.getElementById("olivera-stage");
    const copyPanel = document.getElementById("olivera-copy-panel");
    const eyebrowEl = document.getElementById("olivera-eyebrow");
    const companyEl = document.getElementById("olivera-company");
    const roleEl = document.getElementById("olivera-role");
    const descEl = document.getElementById("olivera-desc");
    const counterDesktop = document.getElementById("olivera-counter");
    const counterMobile = document.getElementById("olivera-counter-m");
    const nextBtn = document.getElementById("exp-next-btn");
    const prevBtn = document.getElementById("exp-prev-btn");
    const nextBtnM = document.getElementById("exp-next-btn-m");
    const prevBtnM = document.getElementById("exp-prev-btn-m");
    if (!expEl || !stageEl || stationCards.length === 0) return;

    const total = stationCards.length;
    let activeIdx = 0;
    let hasEnteredView = false;

    function getPos(idx, active) {
      const diff = (idx - active + total) % total;
      if (diff === 0) return "0";
      if (diff === 1) return "1";
      if (diff === total - 1) return "-1";
      return "hidden";
    }

    function formatCounter(idx) {
      const cur = String(idx + 1).padStart(2, "0");
      const all = String(total).padStart(2, "0");
      return `<strong>${cur}</strong> <span class="counter-sep">/ ${all}</span>`;
    }

    function setActiveSlide(nextIdx, options) {
      const opts = options || {};
      const animateCopy = opts.animateCopy !== false;
      const playProp = opts.playProp !== false;
      const reactYami = opts.reactYami !== false;

      activeIdx = ((nextIdx % total) + total) % total;
      const activeCard = stationCards[activeIdx];

      stationCards.forEach((card, i) => {
        const pos = getPos(i, activeIdx);
        card.dataset.pos = pos;
        card.querySelectorAll("button").forEach(btn => btn.tabIndex = pos === "0" ? 0 : -1);
        card.classList.toggle("is-active", pos === "0");
        card.setAttribute("aria-hidden", String(pos !== "0"));
      });

      if (activeCard) {
        if (eyebrowEl && activeCard.dataset.eyebrow) eyebrowEl.textContent = activeCard.dataset.eyebrow;
        if (companyEl && activeCard.dataset.company) companyEl.textContent = activeCard.dataset.company;
        if (roleEl && activeCard.dataset.role) roleEl.textContent = activeCard.dataset.role;
        if (descEl && activeCard.dataset.desc) descEl.textContent = activeCard.dataset.desc;
      }

      renderJournal(activeIdx);
      const counterHTML = formatCounter(activeIdx);
      if (counterDesktop) counterDesktop.innerHTML = counterHTML;
      if (counterMobile) counterMobile.innerHTML = counterHTML;

      const routeDotBtns = Array.from(document.querySelectorAll(".route-dot-btn"));
      routeDotBtns.forEach((btn, idx) => {
        btn.classList.toggle("is-active", idx === activeIdx);
        btn.classList.toggle("is-passed", idx < activeIdx);
        btn.setAttribute("aria-selected", String(idx === activeIdx));
      });

      if (animateCopy && copyPanel && !prefersReducedMotion) {
        copyPanel.classList.remove("is-swapping");
        void copyPanel.offsetWidth;
        copyPanel.classList.add("is-swapping");
      }

      if (reactYami) {
        triggerRailReact();
      }

      if (playProp && activeCard && activeCard.dataset.station) {
        playStationByKey(activeCard.dataset.station, Boolean(opts.forceReplay));
      }
    }

    function stepSlide(delta) {
      setActiveSlide(activeIdx + delta, {
        animateCopy: true,
        playProp: true,
        forceReplay: false,
        reactYami: true
      });
    }

    // 5 站路线进度点点击直达对应站点
    document.querySelectorAll(".route-dot-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const targetIdx = Number(btn.dataset.jump);
        if (!Number.isNaN(targetIdx) && targetIdx !== activeIdx) {
          setActiveSlide(targetIdx, { animateCopy: true, playProp: true, forceReplay: false, reactYami: true });
        }
      });
    });

    // 初始定位到第 1 站，等区块首次进入视口后再自动播放第 1 站道具动画
    setActiveSlide(0, { animateCopy: false, playProp: false, reactYami: false });

    const expObserver = new IntersectionObserver(
      (entries) => {
        if (entries[0] && entries[0].isIntersecting && !hasEnteredView) {
          hasEnteredView = true;
          const card = stationCards[activeIdx];
          if (card && card.dataset.station) {
            playStationByKey(card.dataset.station, false);
          }
        }
      },
      { threshold: 0.28 }
    );
    expObserver.observe(expEl);

    // 桌面端 ↓ ↑ 按钮 & 手机端 ← → 按钮
    if (nextBtn) nextBtn.addEventListener("click", () => stepSlide(1));
    if (prevBtn) prevBtn.addEventListener("click", () => stepSlide(-1));
    if (nextBtnM) nextBtnM.addEventListener("click", () => stepSlide(1));
    if (prevBtnM) prevBtnM.addEventListener("click", () => stepSlide(-1));

    // 点击上下/左右露出一截的相邻展柜，直接平滑旋切到该站
    stationCards.forEach((card) => {
      card.addEventListener("click", (e) => {
        const pos = card.dataset.pos;
        if (pos === "1") {
          e.preventDefault();
          e.stopPropagation();
          stepSlide(1);
        } else if (pos === "-1") {
          e.preventDefault();
          e.stopPropagation();
          stepSlide(-1);
        }
      });
    });

    // 手机端触屏左右滑动切换 3D 轮播
    let touchStartX = 0;
    let touchStartY = 0;
    stageEl.addEventListener(
      "touchstart",
      (e) => {
        if (e.target.closest("#cat-gallery-wrap") || e.touches.length !== 1) return;
        touchStartX = e.touches[0].clientX;
        touchStartY = e.touches[0].clientY;
      },
      { passive: true }
    );

    stageEl.addEventListener(
      "touchend",
      (e) => {
        if (e.target.closest("#cat-gallery-wrap") || e.changedTouches.length !== 1) return;
        const dx = e.changedTouches[0].clientX - touchStartX;
        const dy = e.changedTouches[0].clientY - touchStartY;
        if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.2) {
          stepSlide(dx < 0 ? 1 : -1);
        }
      },
      { passive: true }
    );

    // 焦点在实习经历区域内时支持方向键切换
    expEl.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown" || e.key === "ArrowRight") {
        e.preventDefault();
        stepSlide(1);
      } else if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
        e.preventDefault();
        stepSlide(-1);
      }
    });
  })();

  /* =========================================================================
     11. 可拖拽像素桌宠 Yami（隐藏手光标 · 坐大字/展柜双坐姿 · 三站差异彩蛋 · 切站滑落）
     ========================================================================= */
  (function initDraggableYamiPet() {
    const sheet = document.getElementById("ticket-sheet");
    const anchor = document.getElementById("sticky-character-box");
    const companyEl = document.getElementById("olivera-company");
    const pet = document.getElementById("yami-pet");
    const petBody = document.getElementById("yami-pet-body");
    const bubble = document.getElementById("yami-pet-bubble");
    const forestStage = document.getElementById("forest-stage");
    if (!sheet || !anchor || !pet || !petBody) return;

    // 脚底中心坐标（相对于 .ticket-sheet），切换不同宽高的姿势图时脚底始终稳稳对齐
    let cx = 200;
    let bottomY = 520;
    let isAtHome = true;
    let mode = "idle"; // idle | dragging | falling | sit-edge | sit-floor | dizzy | happy
    let perchTarget = null; // null | "company" | "showcase"
    let perchTopY = 0;
    let inShowcase = false;

    let isPointerDown = false;
    let hasMoved = false;
    let pointerId = null;
    let downClientX = 0;
    let downClientY = 0;
    let grabOffsetX = 0;
    let grabOffsetY = 0;
    let lastClientX = 0;
    let swingAngle = 0;
    let targetSwing = 0;

    // 摇晃眩晕检测
    let lastDir = 0;
    let shakeFlips = 0;
    let lastFlipAt = 0;
    let wasShaken = false;

    // 下落物理
    let fallVy = 0;
    let fallTargetY = 520;
    let fallStartY = 520;
    let fallOnLand = null;
    let fallRaf = null;

    // 计时器
    let bubbleTimer = null;
    let poseTimer = null;
    let idleSitTimer = null;
    let clickLineIdx = 0;
    let lastClickAt = 0;

    const CLICK_LINES = [
      "可以拎我走哦",
      "试试放我去字顶上",
      "右边展柜都能点"
    ];

    function isMobileViewport() {
      return window.innerWidth <= 960;
    }

    function getPerchEdgeOffset() {
      return isMobileViewport() ? 34 : 58;
    }

    function getPerchFloorOffset() {
      return isMobileViewport() ? 5 : 8;
    }

    function getHomePos() {
      const sRect = sheet.getBoundingClientRect();
      if (isMobileViewport()) {
        const mobileCtrls = document.querySelector(".olivera-controls-mobile");
        if (mobileCtrls) {
          const mRect = mobileCtrls.getBoundingClientRect();
          return {
            x: Math.max(46, Math.min(84, sRect.width * 0.14)),
            y: mRect.bottom - sRect.top + 6
          };
        }
      }
      const aRect = anchor.getBoundingClientRect();
      return {
        x: aRect.left - sRect.left + aRect.width * 0.5,
        y: aRect.bottom - sRect.top
      };
    }

    function renderPos() {
      pet.style.left = `${cx.toFixed(1)}px`;
      pet.style.top = `${bottomY.toFixed(1)}px`;
      pet.style.transform = "translate3d(-50%, -100%, 0)";
    }

    function setPose(poseName) {
      pet.dataset.pose = poseName;
      pet.classList.toggle("is-dragging", poseName === "drag");
      pet.classList.toggle("is-sitting-edge", poseName === "sit-edge");
      pet.classList.toggle("is-sitting-floor", poseName === "sit-floor");
      pet.classList.toggle("is-dizzy", poseName === "dizzy");
      pet.classList.toggle("is-perched", Boolean(perchTarget));
    }

    function clearDropHighlights() {
      if (companyEl) companyEl.classList.remove("is-drop-perch");
      stationCards.forEach((c) => c.classList.remove("is-drop-perch", "is-drop-zone"));
    }

    function showBubble(text, duration) {
      if (!bubble) return;
      bubble.textContent = text;
      bubble.hidden = false;
      clearTimeout(bubbleTimer);
      bubbleTimer = setTimeout(() => {
        bubble.hidden = true;
      }, duration || 2200);
    }

    function clearTimers() {
      clearTimeout(poseTimer);
      clearTimeout(idleSitTimer);
    }

    function scheduleIdleFloorSit() {
      clearTimeout(idleSitTimer);
      if (prefersReducedMotion) return;
      idleSitTimer = setTimeout(() => {
        if (mode !== "idle" || isPointerDown || perchTarget) return;
        mode = "sit-floor";
        setPose("sit-floor");
        showBubble("盘腿歇会儿", 1900);
      }, 6200);
    }

    function schedulePerchAutoTuck() {
      clearTimeout(idleSitTimer);
      if (prefersReducedMotion) return;
      idleSitTimer = setTimeout(() => {
        if (!perchTarget || mode !== "sit-edge" || isPointerDown) return;
        mode = "sit-floor";
        bottomY = perchTopY + getPerchFloorOffset();
        renderPos();
        setPose("sit-floor");
        showBubble("盘腿歇会儿", 1800);
      }, 4500);
    }

    function triggerLandingSquash() {
      if (prefersReducedMotion) return;
      pet.classList.remove("is-landing");
      void pet.offsetWidth;
      pet.classList.add("is-landing");
      setTimeout(() => pet.classList.remove("is-landing"), 380);
    }

    function triggerHappyJump(text, duration, afterFn) {
      clearTimers();
      mode = "happy";
      setPose("happy");
      if (text) showBubble(text, duration || 2100);
      if (!prefersReducedMotion) {
        pet.classList.remove("is-reacting");
        void pet.offsetWidth;
        pet.classList.add("is-reacting");
        setTimeout(() => pet.classList.remove("is-reacting"), 480);
      }
      poseTimer = setTimeout(() => {
        if (mode === "happy") {
          if (afterFn) {
            afterFn();
          } else {
            mode = "idle";
            setPose("idle");
            scheduleIdleFloorSit();
          }
        }
      }, 1350);
    }

    function triggerDizzy(text) {
      clearTimers();
      mode = "dizzy";
      perchTarget = null;
      inShowcase = false;
      setPose("dizzy");
      showBubble(text || "帽子差点飞了", 2100);
      poseTimer = setTimeout(() => {
        if (mode === "dizzy") {
          mode = "idle";
          setPose("idle");
          scheduleIdleFloorSit();
        }
      }, 2000);
    }

    function stopFall() {
      if (fallRaf) {
        cancelAnimationFrame(fallRaf);
        fallRaf = null;
      }
    }

    function startFallTo(targetY, onLand) {
      stopFall();
      if (prefersReducedMotion || bottomY >= targetY - 2) {
        bottomY = targetY;
        renderPos();
        if (onLand) onLand(0);
        return;
      }
      mode = "falling";
      fallVy = 80;
      fallTargetY = targetY;
      fallStartY = bottomY;
      fallOnLand = onLand;
      let prev = performance.now();

      function step(now) {
        if (mode !== "falling") return;
        const dt = Math.min(0.04, (now - prev) / 1000);
        prev = now;
        fallVy += 2100 * dt;
        bottomY += fallVy * dt;
        if (bottomY >= fallTargetY) {
          bottomY = fallTargetY;
          renderPos();
          fallRaf = null;
          const dropH = Math.max(0, fallTargetY - fallStartY);
          triggerLandingSquash();
          if (fallOnLand) fallOnLand(dropH);
          return;
        }
        renderPos();
        fallRaf = requestAnimationFrame(step);
      }
      fallRaf = requestAnimationFrame(step);
    }

    function syncHomePosition() {
      const home = getHomePos();
      if (home.y < 80) return;
      cx = home.x;
      bottomY = home.y;
      isAtHome = true;
      perchTarget = null;
      inShowcase = false;
      renderPos();
    }

    function detectDropCandidate() {
      const sRect = sheet.getBoundingClientRect();
      const seatY = bottomY - getPerchEdgeOffset();

      // 1) 左侧公司大标题顶边
      if (companyEl) {
        const cRect = companyEl.getBoundingClientRect();
        const cLeft = cRect.left - sRect.left;
        const cRight = cRect.right - sRect.left;
        const cTop = cRect.top - sRect.top + 6;
        if (cx >= cLeft - 8 && cx <= cRight + 8 && Math.abs(seatY - cTop) <= 52) {
          return { type: "company-perch", topY: cTop, el: companyEl };
        }
      }

      // 2) 右侧当前 3D 展柜顶边或内部
      const activeSlide = document.querySelector('.showcase-slide[data-pos="0"]');
      if (activeSlide) {
        const slRect = activeSlide.getBoundingClientRect();
        const slLeft = slRect.left - sRect.left;
        const slRight = slRect.right - sRect.left;
        const slTop = slRect.top - sRect.top;
        const slBottom = slRect.bottom - sRect.top;
        const insideX = cx >= slLeft + 24 && cx <= slRight - 24;

        if (insideX && Math.abs(seatY - slTop) <= 58) {
          return { type: "showcase-perch", topY: slTop, el: activeSlide };
        }
        if (insideX && bottomY > slTop + 44 && bottomY <= slBottom + 36) {
          return {
            type: "showcase-inside",
            el: activeSlide,
            slLeft,
            slRight,
            slBottom
          };
        }
      }

      return null;
    }

    // 等待首帧布局稳定后对齐初始位置
    requestAnimationFrame(() => {
      syncHomePosition();
      scheduleIdleFloorSit();
    });
    window.addEventListener("resize", () => {
      if (isAtHome && mode !== "dragging") {
        syncHomePosition();
      }
    }, { passive: true });

    // 悬停微笑（仅在静止站立时）
    pet.addEventListener("mouseenter", () => {
      if (mode === "idle" && !isPointerDown && !perchTarget) {
        setPose("smile");
      }
    });
    pet.addEventListener("mouseleave", () => {
      if (mode === "idle" && !isPointerDown && !perchTarget) {
        setPose("idle");
      }
    });

    // 切站联动（方案 B）：坐在大字/展柜顶边或在展柜里时，切站会「哎呀滑下来了」落回地面
    window.addEventListener("yami-station-switch", () => {
      if (isPointerDown) return;
      if (perchTarget || inShowcase) {
        clearTimers();
        perchTarget = null;
        inShowcase = false;
        setPose("drag");
        showBubble("哎呀滑下来了", 1800);
        const home = getHomePos();
        startFallTo(home.y, () => {
          mode = "idle";
          setPose("smile");
          poseTimer = setTimeout(() => {
            if (mode === "idle") {
              setPose("idle");
              scheduleIdleFloorSit();
            }
          }, 600);
        });
      } else if (mode === "idle" || mode === "sit-floor") {
        clearTimers();
        mode = "idle";
        setPose("smile");
        if (!prefersReducedMotion) {
          pet.classList.remove("is-reacting");
          void pet.offsetWidth;
          pet.classList.add("is-reacting");
          setTimeout(() => pet.classList.remove("is-reacting"), 460);
        }
        poseTimer = setTimeout(() => {
          if (mode === "idle") {
            setPose("idle");
            scheduleIdleFloorSit();
          }
        }, 620);
      }
    });

    // 拖拽摆动阻尼循环
    function swingLoop() {
      if (!isPointerDown || !hasMoved) {
        petBody.style.transform = "";
        return;
      }
      swingAngle += (targetSwing - swingAngle) * 0.2;
      targetSwing *= 0.86;
      petBody.style.transform = `rotate(${swingAngle.toFixed(2)}deg)`;
      requestAnimationFrame(swingLoop);
    }

    pet.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      e.preventDefault();
      stopFall();
      clearTimers();

      isPointerDown = true;
      hasMoved = false;
      pointerId = e.pointerId;
      downClientX = e.clientX;
      downClientY = e.clientY;
      lastClientX = e.clientX;
      swingAngle = 0;
      targetSwing = 0;
      lastDir = 0;
      shakeFlips = 0;
      wasShaken = false;

      const sRect = sheet.getBoundingClientRect();
      const ptrX = e.clientX - sRect.left;
      const ptrY = e.clientY - sRect.top;
      grabOffsetX = cx - ptrX;
      grabOffsetY = bottomY - ptrY;

      try {
        pet.setPointerCapture(pointerId);
      } catch (_) {}
    });

    pet.addEventListener("pointermove", (e) => {
      if (!isPointerDown || e.pointerId !== pointerId) return;
      const dist = Math.hypot(e.clientX - downClientX, e.clientY - downClientY);
      if (!hasMoved && dist > 6) {
        hasMoved = true;
        isAtHome = false;
        perchTarget = null;
        inShowcase = false;
        mode = "dragging";
        setPose("drag");
        // 隐藏自定义像素手光标，并把图片里拎衣领的手指精准对准鼠标/手指尖端
        document.body.classList.add("is-pet-dragging");
        grabOffsetX = isMobileViewport() ? -8 : -14;
        grabOffsetY = isMobileViewport() ? 94 : 164;
        if (!prefersReducedMotion) {
          requestAnimationFrame(swingLoop);
        }
      }
      if (!hasMoved) return;

      const sRect = sheet.getBoundingClientRect();
      const minX = 48;
      const maxX = Math.max(120, sRect.width - 48);
      const minY = 160;
      const maxY = Math.max(300, sRect.height - 28);

      cx = Math.min(maxX, Math.max(minX, e.clientX - sRect.left + grabOffsetX));
      bottomY = Math.min(maxY, Math.max(minY, e.clientY - sRect.top + grabOffsetY));
      renderPos();

      // 实时落点微光提示
      clearDropHighlights();
      const cand = detectDropCandidate();
      if (cand) {
        if (cand.type === "company-perch" || cand.type === "showcase-perch") {
          cand.el.classList.add("is-drop-perch");
        } else if (cand.type === "showcase-inside") {
          cand.el.classList.add("is-drop-zone");
        }
      }

      const vx = e.clientX - lastClientX;
      lastClientX = e.clientX;
      targetSwing = Math.max(-26, Math.min(26, -vx * 1.15));

      // 快速左右狂甩触发眩晕提示
      if (Math.abs(vx) > 13) {
        const dir = vx > 0 ? 1 : -1;
        const now = performance.now();
        if (lastDir !== 0 && dir !== lastDir && now - lastFlipAt < 420) {
          shakeFlips += 1;
          if (shakeFlips >= 4 && !wasShaken) {
            wasShaken = true;
            showBubble("别甩啦好晕", 1700);
          }
        } else if (now - lastFlipAt > 650) {
          shakeFlips = 0;
        }
        lastDir = dir;
        lastFlipAt = now;
      }
    });

    function finishPointer(e) {
      if (!isPointerDown || (pointerId !== null && e.pointerId !== pointerId)) return;
      isPointerDown = false;
      petBody.style.transform = "";
      document.body.classList.remove("is-pet-dragging");
      clearDropHighlights();
      try {
        pet.releasePointerCapture(pointerId);
      } catch (_) {}
      pointerId = null;

      // 1) 短按点击（含双击回原位 & 坐高处时切换垂腿/盘腿）
      if (!hasMoved) {
        const now = performance.now();
        if (now - lastClickAt < 340 && !isAtHome) {
          lastClickAt = 0;
          syncHomePosition();
          triggerHappyJump("回岗就位", 1700);
          return;
        }
        lastClickAt = now;

        // 坐在大字或展柜顶边时：单击自由切换「垂腿 ↔ 盘腿」
        if (perchTarget) {
          clearTimers();
          if (mode === "sit-edge") {
            mode = "sit-floor";
            bottomY = perchTopY + getPerchFloorOffset();
            renderPos();
            setPose("sit-floor");
            showBubble("盘腿歇会儿", 1700);
          } else {
            mode = "sit-edge";
            bottomY = perchTopY + getPerchEdgeOffset();
            renderPos();
            setPose("sit-edge");
            showBubble("晃晃脚", 1600);
            schedulePerchAutoTuck();
          }
          return;
        }

        if (mode === "sit-floor") {
          triggerHappyJump("歇好啦", 1700);
        } else {
          const line = CLICK_LINES[clickLineIdx % CLICK_LINES.length];
          clickLineIdx += 1;
          triggerHappyJump(line, 2100);
        }
        return;
      }

      // 2) 拖拽松手：判定落点区域
      const sRect = sheet.getBoundingClientRect();
      const home = getHomePos();

      // 若刚被狂甩，直接落回地面进入眩晕抓帽姿势
      if (wasShaken) {
        startFallTo(home.y, () => {
          triggerDizzy("帽子差点飞了");
        });
        return;
      }

      const cand = detectDropCandidate();

      // 区域 A：磁吸坐上大标题或右侧 3D 展柜顶边（默认垂腿，4.5秒后自动盘腿，点击可互换）
      if (cand && (cand.type === "company-perch" || cand.type === "showcase-perch")) {
        perchTarget = cand.type === "company-perch" ? "company" : "showcase";
        perchTopY = cand.topY;
        inShowcase = false;
        bottomY = perchTopY + getPerchEdgeOffset();
        renderPos();
        mode = "sit-edge";
        setPose("sit-edge");
        showBubble("这里视野真好", 2000);
        schedulePerchAutoTuck();
        return;
      }

      // 区域 B：扔进当前 3D 展柜内部 → 自动靠边落位（不挡道具）并触发三站差异化彩蛋
      if (cand && cand.type === "showcase-inside") {
        const stationKey = cand.el.dataset.station;
        const cardCenterX = (cand.slLeft + cand.slRight) * 0.5;
        cx = cx < cardCenterX ? cand.slLeft + 68 : cand.slRight - 68;
        inShowcase = true;
        perchTarget = null;
        renderPos();

        startFallTo(cand.slBottom - 10, () => {
          if (stationKey === "kuaishou") {
            playKuaishou(true);
            triggerHappyJump("激励到位，快投稿！", 2300);
          } else if (stationKey === "didi") {
            playDidi(true);
            triggerHappyJump("精准发券，下单吧！", 2300, () => {
              // 滴滴站发完券后，乖乖在外卖袋旁边盘腿坐下
              mode = "sit-floor";
              setPose("sit-floor");
            });
          } else if (stationKey === "avia") {
            if (stationState.avia.channel === "cards") {
              toggleAviaChannel();
              triggerHappyJump("偷偷切到我的游戏了", 2400);
            } else {
              playAviaBoot(true);
              triggerHappyJump("按 A 可以直接玩", 2200);
            }
          } else if (stationKey === "sanchuang") {
            const certBtn = document.getElementById("cert-preview-btn");
            if (certBtn) {
              certBtn.classList.add("is-shining");
              setTimeout(() => certBtn.classList.remove("is-shining"), 900);
            }
            triggerHappyJump("带队拿下国一！", 2300);
          } else if (stationKey === "cats") {
            window.dispatchEvent(new CustomEvent("yami-cat-next-photo"));
            triggerHappyJump("吸一口猫充充电", 2200, () => {
              mode = "sit-floor";
              setPose("sit-floor");
            });
          }
        });
        return;
      }

      // 区域 C：拖进上方像素森林 → 落到森林小路惊动小白兔
      if (forestStage) {
        const fRect = forestStage.getBoundingClientRect();
        const fTop = fRect.top - sRect.top;
        const fBottom = fRect.bottom - sRect.top;
        const fLeft = fRect.left - sRect.left;
        if (bottomY >= fTop - 20 && bottomY <= fBottom + 36) {
          inShowcase = false;
          perchTarget = null;
          startFallTo(fBottom - 12, () => {
            window.dispatchEvent(new CustomEvent("yami-pet-forest-land", { detail: { x: cx - fLeft } }));
            const forestLine = document.body.classList.contains("snow-enabled")
              ? "下雪啦，一起堆雪人！"
              : "小兔子别跑呀";
            triggerHappyJump(forestLine, 2100);
          });
          return;
        }
      }

      // 区域 D：普通空地松手 → 重力落回经历区地面（高空坠落会短暂眩晕）
      inShowcase = false;
      perchTarget = null;
      startFallTo(home.y, (dropH) => {
        if (dropH > 220) {
          triggerDizzy("帽子差点飞了");
        } else {
          mode = "idle";
          setPose("idle");
          scheduleIdleFloorSit();
        }
      });
    }

    pet.addEventListener("pointerup", finishPointer);
    pet.addEventListener("pointercancel", finishPointer);

    // 键盘 Enter / Space 也能触发开心跳跃互动
    pet.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        const line = CLICK_LINES[clickLineIdx % CLICK_LINES.length];
        clickLineIdx += 1;
        triggerHappyJump(line, 2100);
      }
    });
  })();

  /* =========================================================================
     12. 第 4 站三创赛证书放大弹层 & 第 5 站 17 张猫咪拍立得照片翻牌堆
     ========================================================================= */
  (function initCertAndCatDeck() {
    // 1) 三创赛证书高清放大查看
    const certBtn = document.getElementById("cert-preview-btn");
    const certModal = document.getElementById("cert-modal");
    const certClose = document.getElementById("cert-modal-close");
    const certBackdrop = document.getElementById("cert-modal-backdrop");

    function openCertModal() {
      if (!certModal) return;
      certModal.hidden = false;
      document.body.style.overflow = "hidden";
      if (certClose) requestAnimationFrame(() => certClose.focus());
    }

    function closeCertModal() {
      if (!certModal || certModal.hidden) return;
      certModal.hidden = true;
      document.body.style.overflow = "";
      if (certBtn) certBtn.focus({ preventScroll: true });
    }

    if (certBtn) certBtn.addEventListener("click", openCertModal);
    if (certClose) certClose.addEventListener("click", closeCertModal);
    if (certBackdrop) certBackdrop.addEventListener("click", closeCertModal);

    // 2) 微信二维码弹窗
    const wechatBtn = document.getElementById("wechat-qr-btn");
    const wechatModal = document.getElementById("wechat-modal");
    const wechatClose = document.getElementById("wechat-modal-close");
    const wechatBackdrop = document.getElementById("wechat-modal-backdrop");
    function openWechatModal() {
      if (!wechatModal) return;
      wechatModal.hidden = false;
      document.body.style.overflow = "hidden";
      if (wechatClose) requestAnimationFrame(() => wechatClose.focus());
    }
    function closeWechatModal() {
      if (!wechatModal || wechatModal.hidden) return;
      wechatModal.hidden = true;
      document.body.style.overflow = "";
      if (wechatBtn) wechatBtn.focus({ preventScroll: true });
    }
    if (wechatBtn) wechatBtn.addEventListener("click", openWechatModal);
    if (wechatClose) wechatClose.addEventListener("click", closeWechatModal);
    if (wechatBackdrop) wechatBackdrop.addEventListener("click", closeWechatModal);

    // 3) 猫咪美照主理人：18 张 35mm 幻灯片横向景深画廊 + 点正中放大高清大图
    const wrapEl = document.getElementById("cat-gallery-wrap");
    const cfStage = document.getElementById("cat-cf-stage");
    const cfCounter = document.getElementById("cat-cf-counter");
    const cfPrev = document.getElementById("cat-cf-prev");
    const cfNext = document.getElementById("cat-cf-next");
    const catModal = document.getElementById("cat-modal");
    const catModalImg = document.getElementById("cat-modal-img");
    const catModalBadge = document.getElementById("cat-modal-badge");
    const catModalClose = document.getElementById("cat-modal-close");
    const catModalBackdrop = document.getElementById("cat-modal-backdrop");
    if (!wrapEl || !cfStage) return;

    const CAT_TOTAL = 18;
    const catPaths = Array.from({ length: CAT_TOTAL }, (_, i) => `cats/cat-${String(i + 1).padStart(2, "0")}.jpg`);
    const template = document.getElementById("cat-card-template");
    const wrap = i => (i % CAT_TOTAL + CAT_TOTAL) % CAT_TOTAL;
    const frameLabel = i => "#" + String(i + 1).padStart(2, "0");
    // 每张底片始终使用自己的图片和编号，只改变它在画廊中的位置。
    const cfCards = catPaths.map((src, i) => {
      const card = template.content.firstElementChild.cloneNode(true);
      const img = card.querySelector("img");
      card.querySelector(".cat-cf-stamp").textContent = frameLabel(i);
      cfStage.append(card);
      let ready;
      function load() {
        if (!ready) {
          img.src = src;
          ready = img.decode().catch(() => {
            ready = null;
            return false;
          });
        }
        return ready;
      }
      return { card, img, load };
    });
    let catIdx = 0;
    let requested = 0;
    let revision = 0;

    function openCatLightbox(idx) {
      if (!catModal || !catModalImg) return;
      catModalImg.src = catPaths[idx];
      catModalImg.alt = `猫咪美照第 ${idx + 1} 张高清大图`;
      if (catModalBadge) {
        catModalBadge.textContent = `35MM · #${String(idx + 1).padStart(2, "0")} / ${CAT_TOTAL}`;
      }
      catModal.hidden = false;
      document.body.style.overflow = "hidden";
      if (catModalClose) requestAnimationFrame(() => catModalClose.focus());
    }

    function closeCatLightbox() {
      if (!catModal || catModal.hidden) return;
      catModal.hidden = true;
      document.body.style.overflow = "";
    }
    if (catModalClose) catModalClose.addEventListener("click", closeCatLightbox);
    if (catModalBackdrop) catModalBackdrop.addEventListener("click", closeCatLightbox);

    async function showFrame(index) {
      requested = wrap(index);
      const turn = ++revision;
      const slots = [-2, -1, 0, 1, 2].map(offset => wrap(requested + offset));
      const loaded = await Promise.all(slots.map(i => cfCards[i].load()));
      // 连续输入按目标位置累加，过期的加载结果不能覆盖最后一次操作。
      if (turn !== revision) return;
      if (loaded.includes(false)) {
        requested = catIdx;
        if (cfCounter) cfCounter.textContent = "加载失败，点击箭头重试";
        return;
      }
      catIdx = requested;
      cfCards.forEach(({ card, img }, i) => {
        const pos = slots.indexOf(i);
        if (pos === -1) {
          delete card.dataset.slot;
        } else {
          card.dataset.slot = String(pos - 2);
          img.alt = pos === 2 ? `Yami 收集的猫咪美照第 ${i + 1} 张` : "";
        }
      });
      if (cfCounter) cfCounter.textContent = `${frameLabel(catIdx)} / ${CAT_TOTAL}`;
      // 只提前解码两侧即将进入画面的照片。
      cfCards[wrap(catIdx - 3)].load();
      cfCards[wrap(catIdx + 3)].load();
    }

    function stepCoverflow(delta) {
      showFrame(requested + delta);
    }

    let pointer = null;
    let startX = 0;
    let dragged = false;
    cfCards.forEach(({ card }, i) => {
      card.addEventListener("click", () => {
        if (dragged) return;
        if (i === catIdx) openCatLightbox(i);
        else showFrame(i);
      });
    });
    if (cfPrev) cfPrev.addEventListener("click", () => stepCoverflow(-1));
    if (cfNext) cfNext.addEventListener("click", () => stepCoverflow(1));

    cfStage.addEventListener("pointerdown", (e) => {
      if (!e.isPrimary || e.button !== 0 || pointer !== null) return;
      pointer = e.pointerId;
      dragged = false;
      startX = e.clientX;
      const target = e.target.closest(".cat-cf-card") || cfStage;
      target.setPointerCapture(pointer);
      e.stopPropagation();
    });

    cfStage.addEventListener("pointermove", (e) => {
      if (pointer !== e.pointerId) return;
      const dx = e.clientX - startX;
      if (!dragged && Math.abs(dx) <= 6) return;
      dragged = true;
      cfStage.classList.add("is-dragging");
      cfStage.style.setProperty("--drag-x", `${Math.max(-120, Math.min(120, dx))}px`);
    });

    function finishCfDrag(e) {
      if (pointer !== e.pointerId) return;
      pointer = null;
      cfStage.classList.remove("is-dragging");
      cfStage.style.removeProperty("--drag-x");
      const dx = e.clientX - startX;
      if (e.type === "pointerup" && Math.abs(dx) > 36) {
        dragged = true;
        stepCoverflow(dx < 0 ? 1 : -1);
      }
    }

    cfStage.addEventListener("pointerup", finishCfDrag);
    cfStage.addEventListener("pointercancel", finishCfDrag);
    cfStage.addEventListener("lostpointercapture", finishCfDrag);

    window.addEventListener("yami-cat-next-photo", () => stepCoverflow(1));
    const nearby = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      nearby.disconnect();
      if (!revision) showFrame(0);
    }, { rootMargin: "350px" });
    nearby.observe(cfStage);
  })();
})();
