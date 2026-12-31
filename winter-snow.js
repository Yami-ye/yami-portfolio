(function (global) {
  "use strict";

  const INTENSITY_PRESETS = {
    light: { heroCount: 28, forestCount: 18, speedScale: 0.85 },
    normal: { heroCount: 46, forestCount: 28, speedScale: 1.0 },
    heavy: { heroCount: 72, forestCount: 44, speedScale: 1.18 }
  };

  function resolveEl(target) {
    if (!target) return null;
    if (typeof target === "string") return document.querySelector(target);
    return target;
  }

  function clamp(val, min, max) {
    return Math.min(max, Math.max(min, val));
  }

  function snap(val, step) {
    return Math.round(val / step) * step;
  }

  /**
   * WinterSnowScene — Reusable Claude-inspired interactive winter snow module
   * Supports dual-zone snowfall (dark Hero + light Forest Stage), realistic depleting
   * pixel-art snowbank, snowball rolling, 2-ball minimalist & 3-ball dressed-up snowmen
   * (scarf + hat), 4th-ball shatter burst, reduced-motion, mobile graceful degradation,
   * and idle/visibility throttling.
   */
  class WinterSnowScene {
    constructor(options) {
      const opts = options || {};
      this.heroCanvas = resolveEl(opts.heroCanvas || "#hero-snow-canvas");
      this.heroSection = resolveEl(opts.heroSection || "#hero");
      this.forestCanvas = resolveEl(opts.forestCanvas || "#forest-snow-canvas");
      this.forestStage = resolveEl(opts.forestStage || "#forest-stage");
      this.toggleButton = resolveEl(opts.toggleButton || "#snow-toggle-btn");
      this.storageKey = opts.storageKey || "yami_winter_snow_enabled";
      this.pixelStyle = opts.pixelStyle !== false;

      // Resolve initial enabled state (default true, overridden by saved user choice if present)
      let initialEnabled = opts.enabled !== false;
      try {
        const saved = global.localStorage && global.localStorage.getItem(this.storageKey);
        if (saved === "0") initialEnabled = false;
        else if (saved === "1") initialEnabled = true;
      } catch (_) {}

      this.enabled = initialEnabled;
      this.intensity = INTENSITY_PRESETS[opts.intensity] ? opts.intensity : "normal";

      this.prefersReducedMotion = global.matchMedia("(prefers-reduced-motion: reduce)").matches;
      this.isMobile = global.innerWidth <= 768;

      this.heroCtx = this.heroCanvas ? this.heroCanvas.getContext("2d") : null;
      this.forestCtx = this.forestCanvas ? this.forestCanvas.getContext("2d") : null;

      this.heroW = 0;
      this.heroH = 0;
      this.forestW = 0;
      this.forestH = 0;
      this.dpr = Math.min(global.devicePixelRatio || 1, 2);

      this.heroFlakes = [];
      this.forestFlakes = [];

      // Forest ground snowbank height map (1D columns)
      this.colStep = 4;
      this.snowHeight = [];
      this.baseSnowHeight = [];
      this.groundOffset = 14; // aligns right on top of .ticket-main-road

      // Snow entities: standalone snowballs, stacked snowmen, shatter/spray particles
      this.snowballs = [];
      this.snowmen = [];
      this.particles = [];
      this.styleCounter = 0;

      // Pointer drag state for snow rolling & stacking
      this.drag = {
        active: false,
        pointerId: null,
        mode: null, // "scoop" | "carry"
        startX: 0,
        startY: 0,
        lastX: 0,
        lastY: 0,
        rolledDist: 0,
        scoopedMass: 0,
        ball: null
      };

      // Visibility & performance state
      this.heroVisible = true;
      this.forestVisible = true;
      this.tabVisible = !document.hidden;
      this.rafId = null;
      this.lastTick = performance.now();
      this.lastIdleDraw = 0;
      this.destroyed = false;

      // Bound listeners for clean destroy()
      this._onResize = this._handleResize.bind(this);
      this._onVisibility = this._handleVisibility.bind(this);
      this._onToggleClick = this._handleToggleClick.bind(this);
      this._onPointerDown = this._handlePointerDown.bind(this);
      this._onPointerMove = this._handlePointerMove.bind(this);
      this._onPointerUp = this._handlePointerUp.bind(this);
      this._onPointerLeave = this._handlePointerLeave.bind(this);
      this._tick = this._loop.bind(this);

      this._init();
    }

    _init() {
      this._bindEvents();
      this._setupObservers();
      this._handleResize();
      this._applyEnabledState(false);
    }

    _bindEvents() {
      global.addEventListener("resize", this._onResize, { passive: true });
      document.addEventListener("visibilitychange", this._onVisibility);
      if (this.toggleButton) {
        this.toggleButton.addEventListener("click", this._onToggleClick);
      }
      if (this.forestStage && this.forestCanvas) {
        this.forestStage.addEventListener("pointerdown", this._onPointerDown);
        this.forestStage.addEventListener("pointermove", this._onPointerMove);
        this.forestStage.addEventListener("pointerup", this._onPointerUp);
        this.forestStage.addEventListener("pointercancel", this._onPointerUp);
        this.forestStage.addEventListener("lostpointercapture", this._onPointerUp);
        this.forestStage.addEventListener("pointerleave", this._onPointerLeave);
      }
    }

    _setupObservers() {
      if (typeof IntersectionObserver === "undefined") return;
      if (this.heroSection) {
        this.heroObs = new IntersectionObserver(
          (entries) => {
            this.heroVisible = entries[0] ? entries[0].isIntersecting : false;
            if (this.heroVisible) this._startLoop();
          },
          { threshold: 0.01 }
        );
        this.heroObs.observe(this.heroSection);
      }
      if (this.forestStage) {
        this.forestObs = new IntersectionObserver(
          (entries) => {
            this.forestVisible = entries[0] ? entries[0].isIntersecting : false;
            if (this.forestVisible) this._startLoop();
          },
          { threshold: 0.01 }
        );
        this.forestObs.observe(this.forestStage);
      }
    }

    _handleToggleClick() {
      this.setEnabled(!this.enabled);
    }

    setEnabled(nextEnabled) {
      const val = Boolean(nextEnabled);
      if (this.enabled === val && document.body.classList.contains("snow-enabled") === val) return;
      this.enabled = val;
      try {
        if (global.localStorage) {
          global.localStorage.setItem(this.storageKey, val ? "1" : "0");
        }
      } catch (_) {}
      this._applyEnabledState(true);
    }

    setIntensity(level) {
      if (!INTENSITY_PRESETS[level]) return;
      this.intensity = level;
      this._seedHeroFlakes();
      this._seedForestFlakes();
    }

    resetForest() {
      this._buildSnowbank();
      this._seedDefaultSnowmen();
      this.snowballs = [];
      this.particles = [];
      if (this.enabled) this._drawForest(0);
    }

    _applyEnabledState(userTriggered) {
      document.body.classList.toggle("snow-enabled", this.enabled);
      if (this.toggleButton) {
        this.toggleButton.setAttribute("aria-pressed", String(this.enabled));
        this.toggleButton.classList.toggle("is-on", this.enabled);
        this.toggleButton.title = this.enabled ? "关闭冬日雪景" : "开启冬日雪景";
      }

      if (!this.enabled) {
        this._stopLoop();
        this._clearCanvases();
        this._cancelDrag();
        return;
      }

      if (userTriggered && this.snowmen.length === 0 && this.forestW > 0) {
        this._buildSnowbank();
        this._seedDefaultSnowmen();
      }

      if (this.prefersReducedMotion) {
        this._stopLoop();
        if (this.heroCtx) this.heroCtx.clearRect(0, 0, this.heroW, this.heroH);
        this._drawForest(0);
      } else {
        this._startLoop();
      }
    }

    _clearCanvases() {
      if (this.heroCtx) {
        this.heroCtx.clearRect(0, 0, this.heroW, this.heroH);
      }
      if (this.forestCtx) {
        this.forestCtx.clearRect(0, 0, this.forestW, this.forestH);
      }
    }

    _handleVisibility() {
      this.tabVisible = !document.hidden;
      if (this.tabVisible && this.enabled && !this.prefersReducedMotion) {
        this.lastTick = performance.now();
        this._startLoop();
      } else if (!this.tabVisible) {
        this._stopLoop();
      }
    }

    _handleResize() {
      this.isMobile = global.innerWidth <= 768;
      this.dpr = Math.min(global.devicePixelRatio || 1, 2);

      if (this.heroCanvas && this.heroSection && this.heroCtx) {
        const rect = this.heroSection.getBoundingClientRect();
        this.heroW = Math.max(1, Math.floor(rect.width));
        this.heroH = Math.max(1, Math.floor(rect.height));
        this.heroCanvas.width = Math.floor(this.heroW * this.dpr);
        this.heroCanvas.height = Math.floor(this.heroH * this.dpr);
        this.heroCtx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
        this._seedHeroFlakes();
      }

      if (this.forestCanvas && this.forestStage && this.forestCtx) {
        const prevW = this.forestW;
        const rect = this.forestStage.getBoundingClientRect();
        this.forestW = Math.max(1, Math.floor(rect.width));
        this.forestH = Math.max(1, Math.floor(rect.height));
        this.forestCanvas.width = Math.floor(this.forestW * this.dpr);
        this.forestCanvas.height = Math.floor(this.forestH * this.dpr);
        this.forestCtx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

        this.groundOffset = this.isMobile ? 11 : 14;
        this._seedForestFlakes();

        if (prevW === 0 || Math.abs(this.forestW - prevW) > 40) {
          this._buildSnowbank();
          this._seedDefaultSnowmen();
          this.snowballs = [];
        }
      }

      if (this.enabled) {
        if (this.prefersReducedMotion) {
          this._drawForest(0);
        }
      }
    }

    _seedHeroFlakes() {
      const preset = INTENSITY_PRESETS[this.intensity] || INTENSITY_PRESETS.normal;
      const count = this.isMobile ? Math.round(preset.heroCount * 0.58) : preset.heroCount;
      this.heroFlakes = Array.from({ length: count }, () => this._createFlake(this.heroW, this.heroH, true));
    }

    _seedForestFlakes() {
      const preset = INTENSITY_PRESETS[this.intensity] || INTENSITY_PRESETS.normal;
      const count = this.isMobile ? Math.round(preset.forestCount * 0.6) : preset.forestCount;
      this.forestFlakes = Array.from({ length: count }, () => this._createFlake(this.forestW, this.forestH, true));
    }

    _createFlake(w, h, randomY) {
      const preset = INTENSITY_PRESETS[this.intensity] || INTENSITY_PRESETS.normal;
      const sizeRoll = Math.random();
      const size = sizeRoll < 0.45 ? 2 : sizeRoll < 0.85 ? 3 : 4;
      return {
        x: Math.random() * Math.max(1, w),
        y: randomY ? Math.random() * Math.max(1, h) : -8 - Math.random() * 18,
        size,
        isCross: size >= 4 && Math.random() < 0.45,
        vy: (16 + Math.random() * 24) * preset.speedScale,
        driftAmp: 8 + Math.random() * 16,
        driftFreq: 0.45 + Math.random() * 0.75,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.48 + Math.random() * 0.44
      };
    }

    _buildSnowbank() {
      const cols = Math.ceil(this.forestW / this.colStep) + 2;
      this.snowHeight = new Array(cols);
      this.baseSnowHeight = new Array(cols);
      const minH = this.isMobile ? 5 : 8;
      const waveA = this.isMobile ? 2.2 : 3.6;
      const waveB = this.isMobile ? 1.4 : 2.4;

      for (let i = 0; i < cols; i++) {
        const u = i / Math.max(1, cols - 1);
        const raw =
          minH +
          Math.sin(u * Math.PI * 5.2 + 0.6) * waveA +
          Math.cos(u * Math.PI * 11.4 + 1.8) * waveB +
          Math.sin(u * Math.PI) * (this.isMobile ? 2 : 3.5);
        const h = clamp(snap(raw, 2), 4, this.isMobile ? 12 : 18);
        this.snowHeight[i] = h;
        this.baseSnowHeight[i] = h;
      }
    }

    _getSnowSurfaceY(x) {
      const groundY = this.forestH - this.groundOffset;
      if (this.snowHeight.length === 0) return groundY - 8;
      const idx = clamp(Math.round(x / this.colStep), 0, this.snowHeight.length - 1);
      return groundY - this.snowHeight[idx];
    }

    _scoopSnowAt(x, radius, depth) {
      if (this.snowHeight.length === 0) return 0;
      const centerIdx = Math.round(x / this.colStep);
      const span = Math.max(1, Math.ceil(radius / this.colStep));
      let totalScooped = 0;

      for (let i = centerIdx - span; i <= centerIdx + span; i++) {
        if (i < 0 || i >= this.snowHeight.length) continue;
        const dist = Math.abs(i - centerIdx) / (span + 0.5);
        const falloff = Math.cos(dist * Math.PI * 0.5);
        const remove = depth * falloff;
        const prev = this.snowHeight[i];
        if (prev <= 0) continue;
        let next = Math.max(0, prev - remove);
        if (next < 0.8) next = 0;
        totalScooped += prev - next;
        this.snowHeight[i] = next;
      }
      return totalScooped;
    }

    _depositSnowAt(x, amount, capToBase) {
      if (this.snowHeight.length === 0) return;
      const idx = clamp(Math.round(x / this.colStep), 0, this.snowHeight.length - 1);
      const maxH = this.isMobile ? 14 : 22;
      for (let offset = -2; offset <= 2; offset++) {
        const j = idx + offset;
        if (j < 0 || j >= this.snowHeight.length) continue;
        const factor = offset === 0 ? 1 : Math.abs(offset) === 1 ? 0.6 : 0.25;
        const limit = capToBase ? (this.baseSnowHeight[j] || maxH) : maxH;
        if (this.snowHeight[j] < limit) {
          this.snowHeight[j] = Math.min(limit, this.snowHeight[j] + amount * factor);
        }
      }
    }

    _nextSnowmanStyle() {
      const styles = ["beanie", "tophat"];
      const style = styles[this.styleCounter % styles.length];
      this.styleCounter += 1;
      return style;
    }

    _seedDefaultSnowmen() {
      this.snowmen = [];
      this.styleCounter = 0;
      if (this.forestW < 180) return;

      const scale = this.isMobile ? 0.72 : 1.0;
      // Place snowmen in clear visual gaps between trees (9%, 42%, 77%) and bushes (24%, 60%, 91%)
      const presets = this.isMobile
        ? [
            { pct: 0.33, balls: [9.5, 7], dir: 1, style: "beanie" },
            { pct: 0.69, balls: [9, 6.5], dir: -1, style: "tophat" }
          ]
        : [
            { pct: 0.335, balls: [12, 8.5], dir: 1, style: "beanie" },
            { pct: 0.685, balls: [13, 10, 7.5], dir: -1, style: "beanie" }
          ];

      presets.forEach((p) => {
        const x = Math.round(this.forestW * p.pct);
        this.snowmen.push({
          x,
          radii: p.balls.map((r) => Math.max(5, snap(r * scale, 1))),
          facing: p.dir,
          style: p.style,
          wobble: 0,
          wobbleVel: 0
        });
      });
      this.styleCounter = 1;
    }

    _isInteractiveForestEnabled() {
      return (
        this.enabled &&
        !this.prefersReducedMotion &&
        !document.body.classList.contains("is-pet-dragging")
      );
    }

    _getLocalPoint(e) {
      const rect = this.forestCanvas.getBoundingClientRect();
      return {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top
      };
    }

    _findBallAt(x, y, touch = false) {
      for (let i = this.snowballs.length - 1; i >= 0; i--) {
        const b = this.snowballs[i];
        const hitR = Math.max(b.r + 8, touch ? 24 : 16);
        if (Math.hypot(x - b.x, y - b.y) <= hitR) {
          return i;
        }
      }
      return -1;
    }

    _getSnowmanCenters(man) {
      const groundY = this._getSnowSurfaceY(man.x) + 2;
      const centers = [];
      let curBottom = groundY;
      for (let i = 0; i < man.radii.length; i++) {
        const r = man.radii[i];
        const cy = curBottom - r;
        centers.push({ x: man.x, y: cy, r });
        curBottom = cy - r * 0.72;
      }
      return centers;
    }

    _findSnowmanTopAt(x, y, touch = false) {
      for (let i = this.snowmen.length - 1; i >= 0; i--) {
        const centers = this._getSnowmanCenters(this.snowmen[i]);
        const top = centers[centers.length - 1];
        if (top && Math.hypot(x - top.x, y - top.y) <= Math.max(top.r + 7, touch ? 23 : 15)) {
          return { index: i, top };
        }
      }
      return null;
    }

    _handlePointerDown(e) {
      if (!this._isInteractiveForestEnabled()) return;
      if (this.drag.active || !e.isPrimary || e.button !== 0) return;
      const touch = e.pointerType === "touch";

      const pt = this._getLocalPoint(e);
      const groundY = this.forestH - this.groundOffset;

      // 1. Check if grabbing an existing standalone snowball
      const ballIdx = this._findBallAt(pt.x, pt.y, touch);
      if (ballIdx !== -1) {
        const ball = this.snowballs.splice(ballIdx, 1)[0];
        ball.vx = 0;
        ball.vy = 0;
        ball.grounded = false;
        this.drag = {
          active: true,
          pointerId: e.pointerId,
          touch,
          mode: "carry",
          startX: pt.x,
          startY: pt.y,
          lastX: pt.x,
          lastY: pt.y,
          rolledDist: 0,
          scoopedMass: 0,
          ball
        };
        try {
          this.forestStage.setPointerCapture(e.pointerId);
        } catch (_) {}
        return;
      }

      // 2. Check if grabbing the top ball off a snowman to reposition/restack
      const manHit = this._findSnowmanTopAt(pt.x, pt.y, touch);
      if (manHit) {
        const man = this.snowmen[manHit.index];
        const poppedR = man.radii.pop();
        if (man.radii.length === 1) {
          // Remaining single ball becomes a standalone snowball
          const baseR = man.radii[0];
          this.snowballs.push({
            x: man.x,
            y: this._getSnowSurfaceY(man.x) - baseR + 2,
            r: baseR,
            vx: 0,
            vy: 0,
            grounded: true
          });
          this.snowmen.splice(manHit.index, 1);
        } else if (man.radii.length === 0) {
          this.snowmen.splice(manHit.index, 1);
        } else {
          man.wobbleVel = (Math.random() < 0.5 ? -1 : 1) * 2.2;
        }

        const ball = {
          x: pt.x,
          y: pt.y,
          r: poppedR,
          vx: 0,
          vy: 0,
          grounded: false
        };
        this.drag = {
          active: true,
          pointerId: e.pointerId,
          touch,
          mode: "carry",
          startX: pt.x,
          startY: pt.y,
          lastX: pt.x,
          lastY: pt.y,
          rolledDist: 0,
          scoopedMass: 0,
          ball
        };
        try {
          this.forestStage.setPointerCapture(e.pointerId);
        } catch (_) {}
        return;
      }

      // 3. Otherwise, if pressing near the snowbank zone, start scooping/rolling a new snowball
      if (pt.y >= (touch ? this.forestH - 60 : groundY - 46) && pt.y <= this.forestH) {
        this.drag = {
          active: true,
          pointerId: e.pointerId,
          touch,
          mode: "scoop",
          startX: pt.x,
          startY: pt.y,
          lastX: pt.x,
          lastY: pt.y,
          rolledDist: 0,
          scoopedMass: 0,
          ball: null
        };
        try {
          this.forestStage.setPointerCapture(e.pointerId);
        } catch (_) {}
      }
    }

    _handlePointerMove(e) {
      if (!this._isInteractiveForestEnabled()) return;
      const pt = this._getLocalPoint(e);

      // Update cursor hint class when hovering interactive snow zone
      if (!this.drag.active) {
        if (e.pointerType === "touch") return;
        const groundY = this.forestH - this.groundOffset;
        const colIdx = clamp(Math.round(pt.x / this.colStep), 0, Math.max(0, this.snowHeight.length - 1));
        const hasSnowHere = (this.snowHeight[colIdx] || 0) >= 1.2;
        const overInteractive =
          this._findBallAt(pt.x, pt.y) !== -1 ||
          Boolean(this._findSnowmanTopAt(pt.x, pt.y)) ||
          (pt.y >= groundY - 38 && hasSnowHere);
        this.forestStage.classList.toggle("is-snow-hot", overInteractive);
        return;
      }

      if (e.pointerId !== this.drag.pointerId) return;

      const dx = pt.x - this.drag.lastX;
      const dy = pt.y - this.drag.lastY;
      const stepDist = Math.hypot(dx, dy);
      this.drag.lastX = pt.x;
      this.drag.lastY = pt.y;

      const clampedX = clamp(pt.x, 18, this.forestW - 18);
      const groundY = this.forestH - this.groundOffset;

      if (this.drag.mode === "scoop") {
        this.drag.rolledDist += stepDist;
        const surfaceY = this._getSnowSurfaceY(clampedX);
        let scooped = 0;

        // Scoop real snow from the snowbank underneath (clears down to 0 bare ground)
        if (pt.y >= groundY - 56 && stepDist > 0.5) {
          scooped = this._scoopSnowAt(clampedX, 16, clamp(stepDist * 0.24, 0.85, 3.0));
          this.drag.scoopedMass += scooped;
          if (scooped > 0.1 && Math.random() < 0.55) {
            this._spawnSpray(clampedX, surfaceY, dx, 2);
          }
        }

        // Only conjure a snowball once real snow has been scooped
        if (!this.drag.ball && this.drag.scoopedMass >= 6) {
          this.drag.ball = {
            x: clampedX,
            y: surfaceY - 5,
            r: 5.5,
            vx: 0,
            vy: 0,
            grounded: false
          };
        }

        if (this.drag.ball) {
          const b = this.drag.ball;
          b.x = clampedX;
          // If dragging along the snowbank, roll & grow only when real snow is picked up; if lifting, carry!
          if (pt.y < surfaceY - b.r - 22) {
            this.drag.mode = "carry";
            b.y = clamp(pt.y - (this.drag.touch ? 24 : 0), b.r + 6, groundY - b.r);
          } else {
            if (scooped > 0.1) {
              b.r = Math.min(16, b.r + Math.min(stepDist * 0.065, scooped * 0.14));
            }
            b.y = this._getSnowSurfaceY(clampedX) - b.r + 2;
          }
        }
      } else if (this.drag.mode === "carry" && this.drag.ball) {
        const b = this.drag.ball;
        b.x = clampedX;
        b.y = clamp(pt.y - (this.drag.touch ? 24 : 0), b.r + 6, groundY - b.r + 2);
        // Rolling on ground while carrying also scoops real snow & grows only where snow exists
        const surfaceY = this._getSnowSurfaceY(b.x);
        if (Math.abs(b.y + b.r - surfaceY) < 6 && Math.abs(dx) > 1.5) {
          const scooped = this._scoopSnowAt(b.x, b.r, clamp(Math.abs(dx) * 0.18, 0.5, 2.2));
          if (scooped > 0.1) {
            b.r = Math.min(16, b.r + Math.min(Math.abs(dx) * 0.045, scooped * 0.12));
            if (Math.random() < 0.4) this._spawnSpray(b.x, surfaceY, dx, 1);
          }
        }
      }
    }

    _handlePointerUp(e) {
      if (!this.drag.active || (this.drag.pointerId !== null && e.pointerId !== this.drag.pointerId)) return;
      try {
        this.forestStage.releasePointerCapture(this.drag.pointerId);
      } catch (_) {}

      const ball = this.drag.ball;
      this.drag.active = false;
      this.drag.pointerId = null;
      this.drag.mode = null;
      this.drag.scoopedMass = 0;
      this.drag.ball = null;

      if (!ball) return;

      // Attempt to stack onto an existing snowman or standalone snowball
      if (e.type === "pointerup" && this._tryStackBall(ball, this.drag.touch)) {
        return;
      }

      // Otherwise release as a standalone snowball with gravity
      this.snowballs.push(ball);
      // Keep scene tidy (max 10 loose snowballs)
      if (this.snowballs.length > 10) {
        this.snowballs.shift();
      }
    }

    _handlePointerLeave() {
      if (!this.drag.active && this.forestCanvas) {
        this.forestStage.classList.remove("is-snow-hot");
      }
    }

    _cancelDrag() {
      if (this.drag.active && this.drag.ball) {
        this.snowballs.push(this.drag.ball);
      }
      this.drag.active = false;
      this.drag.pointerId = null;
      this.drag.mode = null;
      this.drag.scoopedMass = 0;
      this.drag.ball = null;
    }

    _tryStackBall(ball, touch) {
      // 1. Check stacking onto an existing snowman
      for (let i = 0; i < this.snowmen.length; i++) {
        const man = this.snowmen[i];
        const centers = this._getSnowmanCenters(man);
        const top = centers[centers.length - 1];
        const horizDist = Math.abs(ball.x - man.x);
        const vertDist = top ? Math.abs(ball.y - (top.y - top.r)) : 999;

        if (horizDist <= Math.max(top.r + ball.r * 0.85, touch ? 33 : 24) && vertDist <= 58) {
          if (man.radii.length >= 3) {
            // 4th snowball shatters into a burst of pixel snow particles!
            this._spawnShatterBurst(man.x, top.y - top.r - 2, ball.r);
            man.wobbleVel = (ball.x >= man.x ? -1 : 1) * 4.5;
            return true;
          }
          // Stack as 3rd ball (upgrades snowman into dressed-up scarf + hat look!)
          const prevTopR = man.radii[man.radii.length - 1];
          const nextR = clamp(Math.min(ball.r, prevTopR * 0.92), 6, 13);
          man.radii.push(snap(nextR, 1));
          if (!man.style) man.style = this._nextSnowmanStyle();
          man.wobbleVel = (ball.x >= man.x ? -1 : 1) * 3.0;
          this._spawnSnapPuff(man.x, top.y - top.r);
          return true;
        }
      }

      // 2. Check stacking onto a standalone snowball -> becomes a 2-ball snowman!
      for (let i = 0; i < this.snowballs.length; i++) {
        const target = this.snowballs[i];
        const horizDist = Math.abs(ball.x - target.x);
        const vertDist = Math.abs(ball.y - target.y);

        if (horizDist <= Math.max(target.r + ball.r * 0.85, touch ? 31 : 22) && vertDist <= target.r + ball.r + (touch ? 48 : 36)) {
          this.snowballs.splice(i, 1);
          const baseR = clamp(Math.max(target.r, ball.r), 8, 16);
          const headR = clamp(Math.min(target.r, ball.r, baseR * 0.85), 6, 12.5);
          const newMan = {
            x: target.x,
            radii: [snap(baseR, 1), snap(headR, 1)],
            facing: ball.x >= target.x ? 1 : -1,
            style: this._nextSnowmanStyle(),
            wobble: 0,
            wobbleVel: (ball.x >= target.x ? -1 : 1) * 3.2
          };
          this.snowmen.push(newMan);
          // Cap total snowmen at 6 so the forest stays airy and clean
          if (this.snowmen.length > 6) {
            this.snowmen.shift();
          }
          this._spawnSnapPuff(target.x, target.y - target.r);
          return true;
        }
      }

      return false;
    }

    _spawnSpray(x, y, dirX, count) {
      for (let i = 0; i < count; i++) {
        this.particles.push({
          x: x + (Math.random() - 0.5) * 10,
          y: y - 2,
          vx: -dirX * 0.4 + (Math.random() - 0.5) * 44,
          vy: -28 - Math.random() * 48,
          size: Math.random() < 0.6 ? 2 : 3,
          life: 1,
          decay: 1.8 + Math.random() * 0.8,
          deposit: false
        });
      }
      if (this.particles.length > 140) {
        this.particles.splice(0, this.particles.length - 140);
      }
    }

    _spawnSnapPuff(x, y) {
      for (let i = 0; i < 10; i++) {
        const ang = (Math.PI * 2 * i) / 10 + (Math.random() - 0.5) * 0.3;
        const spd = 28 + Math.random() * 42;
        this.particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 16,
          size: Math.random() < 0.5 ? 2 : 3,
          life: 1,
          decay: 1.7 + Math.random() * 0.6,
          deposit: false
        });
      }
    }

    _spawnShatterBurst(x, y, radius) {
      const count = Math.round(18 + radius * 0.6);
      for (let i = 0; i < count; i++) {
        const ang = -Math.PI * 0.95 + Math.random() * Math.PI * 0.9;
        const spd = 45 + Math.random() * 110;
        this.particles.push({
          x: x + (Math.random() - 0.5) * radius,
          y: y + (Math.random() - 0.5) * 6,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 24,
          size: Math.random() < 0.45 ? 4 : Math.random() < 0.8 ? 3 : 2,
          life: 1,
          decay: 0.72 + Math.random() * 0.45,
          deposit: true
        });
      }
      if (this.particles.length > 160) {
        this.particles.splice(0, this.particles.length - 160);
      }
    }

    _startLoop() {
      if (this.rafId || this.destroyed || !this.enabled || this.prefersReducedMotion || !this.tabVisible) return;
      this.lastTick = performance.now();
      this.rafId = requestAnimationFrame(this._tick);
    }

    _stopLoop() {
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    }

    _isForestActive() {
      if (this.drag.active || this.particles.length > 0) return true;
      for (let i = 0; i < this.snowballs.length; i++) {
        if (!this.snowballs[i].grounded) return true;
      }
      for (let i = 0; i < this.snowmen.length; i++) {
        if (Math.abs(this.snowmen[i].wobble) > 0.01 || Math.abs(this.snowmen[i].wobbleVel) > 0.01) {
          return true;
        }
      }
      return false;
    }

    _loop(now) {
      if (!this.enabled || this.destroyed || !this.tabVisible || (!this.heroVisible && !this.forestVisible)) {
        this.rafId = null;
        return;
      }

      const active = this.forestVisible && this._isForestActive();
      // Idle throttling: ~33fps when calm snowfall only, full 60fps during interactive dragging/physics
      if (!active && now - this.lastIdleDraw < 30) {
        this.rafId = requestAnimationFrame(this._tick);
        return;
      }
      this.lastIdleDraw = now;

      const dt = Math.min(0.05, (now - this.lastTick) / 1000);
      this.lastTick = now;

      if (this.heroVisible && this.heroCtx) {
        this._updateFlakes(this.heroFlakes, this.heroW, this.heroH, dt, now, false);
        this._drawHero();
      }

      if (this.forestVisible && this.forestCtx) {
        this._updateFlakes(this.forestFlakes, this.forestW, this.forestH, dt, now, true);
        this._updateForestPhysics(dt);
        this._drawForest(dt);
      }

      this.rafId = requestAnimationFrame(this._tick);
    }

    _updateFlakes(list, w, h, dt, now, depositOnLand) {
      const landY = depositOnLand ? h - this.groundOffset : h + 6;
      for (let i = 0; i < list.length; i++) {
        const f = list[i];
        f.y += f.vy * dt;
        f.x += Math.sin(now * 0.001 * f.driftFreq + f.phase) * f.driftAmp * dt;

        if (f.y >= landY) {
          if (depositOnLand) {
            // Cleared patches only slowly accumulate fresh dusting where snowflakes actually land
            this._depositSnowAt(f.x, 0.16, true);
          }
          f.y = -6 - Math.random() * 14;
          f.x = Math.random() * w;
        } else if (f.x < -8) {
          f.x = w + 6;
        } else if (f.x > w + 8) {
          f.x = -6;
        }
      }
    }

    _updateForestPhysics(dt) {
      // Update loose snowballs (gravity & settling)
      for (let i = 0; i < this.snowballs.length; i++) {
        const b = this.snowballs[i];
        if (b.grounded) continue;
        b.vy += 860 * dt;
        b.x = clamp(b.x + b.vx * dt, b.r + 6, this.forestW - b.r - 6);
        b.y += b.vy * dt;

        const floorY = this._getSnowSurfaceY(b.x) - b.r + 2;
        if (b.y >= floorY) {
          b.y = floorY;
          if (Math.abs(b.vy) > 120) {
            b.vy = -b.vy * 0.22;
            b.vx *= 0.6;
          } else {
            b.vy = 0;
            b.vx = 0;
            b.grounded = true;
          }
        }
      }

      // Update snowman spring wobble
      for (let i = 0; i < this.snowmen.length; i++) {
        const m = this.snowmen[i];
        if (Math.abs(m.wobble) > 0.002 || Math.abs(m.wobbleVel) > 0.002) {
          m.wobbleVel += -m.wobble * 75 * dt;
          m.wobbleVel *= Math.pow(0.08, dt);
          m.wobble += m.wobbleVel * dt;
        } else {
          m.wobble = 0;
          m.wobbleVel = 0;
        }
      }

      // Update shatter / spray snow particles
      const groundY = this.forestH - this.groundOffset;
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.vy += 380 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.985;
        p.life -= p.decay * dt;

        if (p.y >= groundY - 4) {
          if (p.deposit) {
            this._depositSnowAt(p.x, 0.35, false);
          }
          this.particles.splice(i, 1);
          continue;
        }
        if (p.life <= 0) {
          this.particles.splice(i, 1);
        }
      }
    }

    _drawHero() {
      const ctx = this.heroCtx;
      ctx.clearRect(0, 0, this.heroW, this.heroH);

      for (let i = 0; i < this.heroFlakes.length; i++) {
        const f = this.heroFlakes[i];
        const px = snap(f.x, 2);
        const py = snap(f.y, 2);
        ctx.globalAlpha = f.alpha;
        ctx.fillStyle = f.size >= 4 ? "#ffffff" : "#eaf2ff";
        if (f.isCross) {
          ctx.fillRect(px - 2, py, 6, 2);
          ctx.fillRect(px, py - 2, 2, 6);
        } else {
          ctx.fillRect(px, py, f.size, f.size);
        }
      }
      ctx.globalAlpha = 1;
    }

    _drawForest() {
      const ctx = this.forestCtx;
      ctx.clearRect(0, 0, this.forestW, this.forestH);

      // 1. Falling light-pixel snowflakes (with cool subtle outline so visible on warm-white #f6f3ec)
      if (!this.prefersReducedMotion) {
        for (let i = 0; i < this.forestFlakes.length; i++) {
          const f = this.forestFlakes[i];
          const px = snap(f.x, 2);
          const py = snap(f.y, 2);
          ctx.globalAlpha = f.alpha * 0.92;
          // Subtle cool-ice pixel halo
          ctx.fillStyle = "#b8c7d9";
          ctx.fillRect(px - 1, py - 1, f.size + 2, f.size + 2);
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(px, py, f.size, f.size);
        }
        ctx.globalAlpha = 1;
      }

      // 2. Irregular pixel-stepped snowbank along the ground edge (leaves bare road where cleared)
      this._drawSnowbank(ctx);

      // 3. Standalone snowballs
      for (let i = 0; i < this.snowballs.length; i++) {
        const b = this.snowballs[i];
        this._drawPixelSnowball(ctx, b.x, b.y, b.r);
      }

      // 4. Stacked snowmen (2-ball minimalist; 3-ball dressed up with pixel scarf & hat)
      for (let i = 0; i < this.snowmen.length; i++) {
        this._drawSnowman(ctx, this.snowmen[i]);
      }

      // 5. Currently dragged/rolling snowball on top
      if (this.drag.active && this.drag.ball) {
        this._drawPixelSnowball(ctx, this.drag.ball.x, this.drag.ball.y, this.drag.ball.r);
      }

      // 6. Snow spray & shatter burst particles
      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];
        const px = snap(p.x, 2);
        const py = snap(p.y, 2);
        ctx.globalAlpha = clamp(p.life, 0, 1);
        ctx.fillStyle = "#9fb2c7";
        ctx.fillRect(px - 1, py - 1, p.size + 2, p.size + 2);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(px, py, p.size, p.size);
      }
      ctx.globalAlpha = 1;
    }

    _drawSnowbank(ctx) {
      const groundY = this.forestH - this.groundOffset;
      const step = this.colStep;

      for (let i = 0; i < this.snowHeight.length; i++) {
        const rawH = this.snowHeight[i];
        // Cleared spots genuinely disappear to reveal the bare pixel road underneath
        if (rawH < 1.2) continue;

        const h = Math.max(2, snap(rawH, 2));
        const x = i * step;
        const topY = groundY - h;

        // Top crisp cool-ice pixel edge
        ctx.fillStyle = "#b4c4d6";
        ctx.fillRect(x, topY - 2, step, 2);

        // Main pure white snow body
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(x, topY, step, h);

        // Soft icy shadow band right above the pixel road
        if (h >= 6) {
          ctx.fillStyle = "#e4edf7";
          ctx.fillRect(x, groundY - 3, step, 3);
        }

        // Crisp 2px vertical cool-ice cutout borders where snow meets a cleared bare gap
        const leftCleared = i > 0 && this.snowHeight[i - 1] < 1.2;
        const rightCleared = i < this.snowHeight.length - 1 && this.snowHeight[i + 1] < 1.2;
        if (leftCleared) {
          ctx.fillStyle = "#b4c4d6";
          ctx.fillRect(x, topY, 2, h);
        }
        if (rightCleared) {
          ctx.fillStyle = "#b4c4d6";
          ctx.fillRect(x + step - 2, topY, 2, h);
        }
      }
    }

    _drawPixelSnowball(ctx, cx, cy, r) {
      const px = this.pixelStyle ? 2 : 1;
      const scx = snap(cx, px);
      const scy = snap(cy, px);
      const sr = Math.max(4, Math.round(r));

      // Draw pixel-stepped circle scanlines (outline + white body + subtle cool bottom shading)
      for (let dy = -sr - px; dy <= sr + px; dy += px) {
        const rowY = scy + dy;
        const normY = dy / (sr + 0.5);
        if (Math.abs(normY) > 1.05) continue;

        const outerHalf = Math.floor(Math.sqrt(Math.max(0, (sr + px) * (sr + px) - dy * dy)) / px) * px;
        if (outerHalf <= 0) continue;

        // Cool dark pixel outline for legibility against warm off-white
        ctx.fillStyle = "#7a899e";
        ctx.fillRect(scx - outerHalf, rowY, outerHalf * 2 + px, px);
      }

      for (let dy = -sr; dy <= sr; dy += px) {
        const rowY = scy + dy;
        const innerHalf = Math.floor(Math.sqrt(Math.max(0, sr * sr - dy * dy)) / px) * px;
        if (innerHalf <= 0) continue;

        ctx.fillStyle = "#ffffff";
        ctx.fillRect(scx - innerHalf, rowY, innerHalf * 2 + px, px);

        // Soft cool-ice shading along lower-right crescent
        if (dy > sr * 0.25) {
          ctx.fillStyle = "#dce7f3";
          const shadeStart = scx - Math.floor(innerHalf * 0.45);
          ctx.fillRect(shadeStart, rowY, innerHalf + Math.floor(innerHalf * 0.45) + px, px);
        }
      }

      // Tiny crisp top-left highlight pixel
      if (sr >= 6) {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(scx - Math.round(sr * 0.45), scy - Math.round(sr * 0.45), px, px);
      }
    }

    _drawSnowman(ctx, man) {
      const centers = this._getSnowmanCenters(man);
      if (centers.length === 0) return;

      const base = centers[0];
      const isThreeBall = centers.length >= 3;
      const style = man.style || "beanie";
      const dir = man.facing || 1;

      ctx.save();
      ctx.translate(base.x, base.y + base.r);
      ctx.rotate(man.wobble * 0.08);
      ctx.translate(-base.x, -(base.y + base.r));

      // Twig arms behind/beside torso (index 0 for 2-ball, index 1 for 3-ball)
      const torsoIdx = isThreeBall ? 1 : 0;
      const torso = centers[torsoIdx];
      if (torso) {
        this._drawTwigArms(ctx, torso.x, torso.y, torso.r);
      }

      // Draw stacked balls from bottom to top
      for (let i = 0; i < centers.length; i++) {
        const c = centers[i];
        this._drawPixelSnowball(ctx, c.x, c.y, c.r);
      }

      const head = centers[centers.length - 1];

      // 3-ball snowmen get a distinct dressed-up look: coal buttons + pixel scarf + winter hat
      if (isThreeBall && torso) {
        ctx.fillStyle = "#2e2522";
        const bx = snap(torso.x, 2);
        const by = snap(torso.y, 2);
        ctx.fillRect(bx - 1, by, 2, 2);
        ctx.fillRect(bx - 1, by + 5, 2, 2);
      }

      if (isThreeBall && head && torso) {
        this._drawPixelScarf(ctx, head, torso, dir, style);
      }

      // Head details: 2 black pixel-dot eyes + orange pixel carrot nose
      if (head) {
        const hx = snap(head.x, 2);
        const hy = snap(head.y, 2);
        const eyeOff = Math.max(2, snap(head.r * 0.34, 2));

        // Eyes
        ctx.fillStyle = "#2e2522";
        ctx.fillRect(hx - eyeOff - 1 + dir, hy - 3, 2, 2);
        ctx.fillRect(hx + eyeOff - 1 + dir, hy - 3, 2, 2);

        // Orange pixel carrot nose (stepped triangle)
        const noseY = hy;
        ctx.fillStyle = "#e8641c";
        if (dir >= 0) {
          ctx.fillRect(hx, noseY, 4, 3);
          ctx.fillRect(hx + 4, noseY + 1, 3, 2);
          ctx.fillStyle = "#ff9d47";
          ctx.fillRect(hx + 1, noseY, 3, 1);
        } else {
          ctx.fillRect(hx - 3, noseY, 4, 3);
          ctx.fillRect(hx - 6, noseY + 1, 3, 2);
          ctx.fillStyle = "#ff9d47";
          ctx.fillRect(hx - 3, noseY, 3, 1);
        }

        // Pixel winter hat on 3-ball snowman
        if (isThreeBall) {
          this._drawPixelHat(ctx, head, style);
        }
      }

      ctx.restore();
    }

    _drawPixelScarf(ctx, head, torso, dir, style) {
      const px = 2;
      const hx = snap(head.x, px);
      const neckY = snap(head.y + head.r - 2, px);
      const halfW = Math.max(6, snap(head.r * 0.95, px));

      const mainColor = style === "tophat" ? "#7e6bc4" : "#d94b4b";
      const darkColor = style === "tophat" ? "#5a4999" : "#a83232";
      const stripeColor = style === "tophat" ? "#f5b935" : "#f8f4ec";

      // Neck wrap shadow/outline
      ctx.fillStyle = darkColor;
      ctx.fillRect(hx - halfW, neckY + 2, halfW * 2 + px, px);

      // Main neck wrap band
      ctx.fillStyle = mainColor;
      ctx.fillRect(hx - halfW, neckY - 2, halfW * 2 + px, 4);

      // Crisp pixel stripes across neck wrap
      ctx.fillStyle = stripeColor;
      for (let sx = hx - halfW + 2; sx <= hx + halfW - 2; sx += 6) {
        ctx.fillRect(sx, neckY - 2, 2, 4);
      }

      // Dangling scarf tail on the facing side
      const tailX = dir >= 0 ? hx + halfW - 4 : hx - halfW;
      const tailLen = Math.max(8, snap(torso.r * 0.85, px));
      ctx.fillStyle = darkColor;
      ctx.fillRect(tailX + (dir >= 0 ? 2 : -2), neckY + 2, 4, tailLen);
      ctx.fillStyle = mainColor;
      ctx.fillRect(tailX, neckY + 2, 4, tailLen);
      // Stripe & fringe near the bottom of the tail
      ctx.fillStyle = stripeColor;
      ctx.fillRect(tailX, neckY + tailLen - 2, 4, 2);
      ctx.fillRect(tailX, neckY + tailLen + 2, 2, 2);
      ctx.fillRect(tailX + 2, neckY + tailLen + 2, 2, 2);
    }

    _drawPixelHat(ctx, head, style) {
      const px = 2;
      const hx = snap(head.x, px);
      const topY = snap(head.y - head.r, px);
      const halfW = Math.max(6, snap(head.r * 0.88, px));

      if (style === "tophat") {
        // Charcoal pixel top hat with golden ribbon band
        const brimW = halfW + 4;
        const crownW = Math.max(4, halfW - 1);
        const crownH = 10;

        // Brim
        ctx.fillStyle = "#26211f";
        ctx.fillRect(hx - brimW, topY - 1, brimW * 2 + px, 3);
        // Crown body
        ctx.fillStyle = "#332d2b";
        ctx.fillRect(hx - crownW, topY - crownH, crownW * 2 + px, crownH);
        // Subtle left highlight
        ctx.fillStyle = "#524946";
        ctx.fillRect(hx - crownW + 2, topY - crownH + 2, 2, crownH - 4);
        // Golden pixel ribbon band
        ctx.fillStyle = "#f5b935";
        ctx.fillRect(hx - crownW, topY - 3, crownW * 2 + px, 2);
        return;
      }

      // Berry-red pixel knit beanie with white ribbed cuff & pom-pom
      const domeW = halfW;
      // Red knit crown (stepped dome)
      ctx.fillStyle = "#b43333";
      ctx.fillRect(hx - domeW, topY - 6, domeW * 2 + px, 6);
      ctx.fillStyle = "#d94b4b";
      ctx.fillRect(hx - domeW + 2, topY - 8, (domeW - 2) * 2 + px, 6);
      ctx.fillRect(hx - domeW + 4, topY - 10, Math.max(4, (domeW - 4) * 2 + px), 2);

      // White ribbed cuff sitting on forehead
      ctx.fillStyle = "#f8f4ec";
      ctx.fillRect(hx - domeW - 2, topY - 2, (domeW + 2) * 2 + px, 4);
      ctx.fillStyle = "#d8d1c5";
      for (let cx = hx - domeW; cx <= hx + domeW; cx += 4) {
        ctx.fillRect(cx, topY - 2, 2, 4);
      }

      // Cute pixel pom-pom on top
      ctx.fillStyle = "#d8d1c5";
      ctx.fillRect(hx - 2, topY - 13, 6, 4);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(hx - 2, topY - 14, 4, 4);
    }

    _drawTwigArms(ctx, cx, cy, r) {
      const px = 2;
      const sx = snap(cx, px);
      const sy = snap(cy, px);
      const armLen = Math.max(8, snap(r * 0.95, px));

      ctx.fillStyle = "#6b4730";
      // Left twig arm stepping up-left
      for (let i = 0; i < armLen; i += px) {
        const x = sx - r - i + 2;
        const y = sy - Math.floor(i * 0.55);
        ctx.fillRect(snap(x, px), snap(y, px), px, px);
      }
      // Small fork on left twig
      ctx.fillRect(snap(sx - r - armLen + 4, px), snap(sy - Math.floor(armLen * 0.55) - px, px), px, px);

      // Right twig arm stepping up-right
      for (let i = 0; i < armLen; i += px) {
        const x = sx + r + i - 2;
        const y = sy - Math.floor(i * 0.55);
        ctx.fillRect(snap(x, px), snap(y, px), px, px);
      }
      // Small fork on right twig
      ctx.fillRect(snap(sx + r + armLen - 4, px), snap(sy - Math.floor(armLen * 0.55) - px, px), px, px);
    }

    destroy() {
      this.destroyed = true;
      this._stopLoop();
      this._clearCanvases();
      document.body.classList.remove("snow-enabled");
      global.removeEventListener("resize", this._onResize);
      document.removeEventListener("visibilitychange", this._onVisibility);
      if (this.toggleButton) {
        this.toggleButton.removeEventListener("click", this._onToggleClick);
      }
      if (this.forestStage && this.forestCanvas) {
        this.forestStage.removeEventListener("pointerdown", this._onPointerDown);
        this.forestStage.removeEventListener("pointermove", this._onPointerMove);
        this.forestStage.removeEventListener("pointerup", this._onPointerUp);
        this.forestStage.removeEventListener("pointercancel", this._onPointerUp);
        this.forestStage.removeEventListener("lostpointercapture", this._onPointerUp);
        this.forestStage.removeEventListener("pointerleave", this._onPointerLeave);
      }
      if (this.heroObs) this.heroObs.disconnect();
      if (this.forestObs) this.forestObs.disconnect();
    }
  }

  global.WinterSnowScene = WinterSnowScene;

  // Auto-mount on DOM ready with default config (enabled: true, intensity: "normal")
  function autoMount() {
    if (global.yamiWinterSnow) return;
    global.yamiWinterSnow = new WinterSnowScene({
      heroCanvas: "#hero-snow-canvas",
      heroSection: "#hero",
      forestCanvas: "#forest-snow-canvas",
      forestStage: "#forest-stage",
      toggleButton: "#snow-toggle-btn",
      enabled: true,
      intensity: "normal",
      pixelStyle: true
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", autoMount);
  } else {
    autoMount();
  }
})(window);
