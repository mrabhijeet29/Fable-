/**
 * ============================================================
 *  AGK ENTERPRISES — QUANTUM CIRCUIT VISUALIZER
 *  quantum-circuit.js  |  v3.0.0
 *  Renders an interactive, animated 34-qubit quantum circuit
 *  on an HTML Canvas element.
 * ============================================================
 */

'use strict';

/* ─────────────────────────────────────────────
   CONSTANTS & LOOKUP TABLES
───────────────────────────────────────────── */

const CHAKRA_ZONES = [
  {
    name: 'Root',
    sanskrit: 'Mūlādhāra',
    qubits: [0, 1, 2, 3, 4],
    color: '#ef4444',
    glow: 'rgba(239,68,68,0.35)',
    symbol: '⊕',
  },
  {
    name: 'Sacral',
    sanskrit: 'Svādhiṣṭhāna',
    qubits: [5, 6, 7, 8, 9],
    color: '#f97316',
    glow: 'rgba(249,115,22,0.35)',
    symbol: '◎',
  },
  {
    name: 'Solar',
    sanskrit: 'Maṇipūra',
    qubits: [10, 11, 12, 13, 14],
    color: '#eab308',
    glow: 'rgba(234,179,8,0.35)',
    symbol: '✦',
  },
  {
    name: 'Heart',
    sanskrit: 'Anāhata',
    qubits: [15, 16, 17, 18, 19],
    color: '#22c55e',
    glow: 'rgba(34,197,94,0.35)',
    symbol: '♡',
  },
  {
    name: 'Throat',
    sanskrit: 'Viśuddha',
    qubits: [20, 21, 22, 23, 24],
    color: '#38bdf8',
    glow: 'rgba(56,189,248,0.35)',
    symbol: '◇',
  },
  {
    name: 'Third Eye',
    sanskrit: 'Ājñā',
    qubits: [25, 26, 27, 28, 29],
    color: '#818cf8',
    glow: 'rgba(129,140,248,0.35)',
    symbol: '⟁',
  },
  {
    name: 'Crown',
    sanskrit: 'Sahasrāra',
    qubits: [30, 31, 32, 33],
    color: '#d946ef',
    glow: 'rgba(217,70,239,0.35)',
    symbol: '✧',
  },
];

const GATE_COLORS = {
  H: { fill: '#1e40af', stroke: '#60a5fa', text: '#bfdbfe' },
  X: { fill: '#7f1d1d', stroke: '#f87171', text: '#fecaca' },
  Y: { fill: '#4c1d95', stroke: '#a78bfa', text: '#ddd6fe' },
  Z: { fill: '#1e3a5f', stroke: '#38bdf8', text: '#bae6fd' },
  S: { fill: '#14532d', stroke: '#4ade80', text: '#bbf7d0' },
  T: { fill: '#713f12', stroke: '#fbbf24', text: '#fef3c7' },
  RY: { fill: '#065f46', stroke: '#34d399', text: '#d1fae5' },
  RX: { fill: '#1c1917', stroke: '#a8a29e', text: '#e7e5e4' },
  RZ: { fill: '#1e1b4b', stroke: '#818cf8', text: '#e0e7ff' },
  CNOT: { control: '#f59e0b', target: '#f59e0b', line: '#f59e0baa' },
  CZ: { dot: '#38bdf8', line: '#38bdf8aa' },
  SWAP: { fill: '#ec4899', line: '#ec489988' },
  M: { fill: '#134e4a', stroke: '#2dd4bf', text: '#ccfbf1', arc: '#2dd4bf' },
  RESET: { fill: '#292524', stroke: '#78716c', text: '#e7e5e4' },
  BARRIER: { stroke: '#ffffff22' },
};

const QUBIT_STATES = {
  ground: '#475569',
  superposition: ['#06b6d4', '#8b5cf6'],
  entangled: '#f59e0b',
  measured: '#10b981',
  error: '#f43f5e',
};

/* ─────────────────────────────────────────────
   UTILITY HELPERS
───────────────────────────────────────────── */

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function hexToRgba(hex, alpha = 1) {
  const n = parseInt(hex.replace('#', ''), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function easeInOutQuad(t) {
  return t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
}

/* ─────────────────────────────────────────────
   MAIN CLASS
───────────────────────────────────────────── */

class QuantumCircuitRenderer {
  /**
   * @param {string} canvasId   – id of the <canvas> element
   * @param {Object} options    – configuration overrides
   */
  constructor(canvasId, options = {}) {
    this.canvasId = canvasId;
    this.canvas = document.getElementById(canvasId);

    if (!this.canvas) {
      console.error(`[QuantumCircuitRenderer] Canvas "#${canvasId}" not found.`);
      return;
    }

    this.ctx = this.canvas.getContext('2d');

    /* ── layout options ── */
    this.options = Object.assign(
      {
        width: 1400,
        height: 900,
        qubitCount: 34,
        qubitSpacing: 24,       // px between qubit lines
        leftPadding: 120,       // space for labels
        rightPadding: 80,       // space for measurement / right labels
        topPadding: 40,
        gateWidth: 38,
        gateHeight: 22,
        wireGlowWidth: 3,
        animationSpeed: 1,      // multiplier
        showGrid: true,
        showChakraBrackets: true,
        showMeasurements: true,
        darkBg: '#020408',
        gridColor: 'rgba(30,58,95,0.5)',
        labelFont: '11px "JetBrains Mono", "Fira Code", monospace',
        gateFont: 'bold 11px "JetBrains Mono", "Fira Code", monospace',
        titleFont: 'bold 13px "JetBrains Mono", "Fira Code", monospace',
      },
      options
    );

    /* ── state ── */
    this.qubitCount = this.options.qubitCount;
    this.qubitLines = Array.from({ length: this.qubitCount }, (_, i) => ({
      id: i,
      state: 'ground',
      color: QUBIT_STATES.ground,
      glowProgress: 0,
      glowPhase: Math.random() * Math.PI * 2,
    }));
    this.gateHistory = [];          // all placed gates
    this.activeGates = [];          // currently animating gates
    this.highlightedChakras = {};   // chakraName → opacity
    this.animationFrame = null;
    this._time = 0;
    this._lastTs = 0;
    this._animQueue = [];           // pending animation sequences
    this._animRunning = false;
    this._resizeObserver = null;

    /* ── computed geometry (recalculated on resize) ── */
    this._geo = {};
    this._computeGeometry();

    /* ── bind handlers ── */
    this._boundResize = this.resize.bind(this);
    this._boundLoop = this._loop.bind(this);
  }

  /* ════════════════════════════════════════════
     PUBLIC: init
  ════════════════════════════════════════════ */
  init() {
    this._applyCanvasSize();
    this._computeGeometry();
    window.addEventListener('resize', this._boundResize);

    if (window.ResizeObserver) {
      this._resizeObserver = new ResizeObserver(() => this.resize());
      this._resizeObserver.observe(this.canvas.parentElement || document.body);
    }

    this._startLoop();
    return this;
  }

  /* ════════════════════════════════════════════
     GEOMETRY
  ════════════════════════════════════════════ */
  _applyCanvasSize() {
    const parent = this.canvas.parentElement;
    if (parent) {
      const cs = getComputedStyle(parent);
      const w = parseFloat(cs.width) || this.options.width;
      this.canvas.width = Math.max(w, 800);
    } else {
      this.canvas.width = this.options.width;
    }
    this.canvas.height = this.options.height;
    this.canvas.style.display = 'block';
    this.canvas.style.width = '100%';
    this.canvas.style.height = `${this.canvas.height}px`;
  }

  _computeGeometry() {
    const o = this.options;
    const W = this.canvas.width || o.width;
    const H = this.canvas.height || o.height;

    // distribute qubit lines vertically
    const usableH = H - o.topPadding * 2;
    const spacing = Math.min(o.qubitSpacing, Math.floor(usableH / this.qubitCount));
    const totalH = spacing * (this.qubitCount - 1);
    const startY = o.topPadding + (usableH - totalH) / 2;

    const wireStart = o.leftPadding;
    const wireEnd = W - o.rightPadding - 60; // 60 px for right chakra labels

    this._geo = { W, H, spacing, startY, wireStart, wireEnd };
  }

  _qubitY(qubitIndex) {
    return this._geo.startY + qubitIndex * this._geo.spacing;
  }

  /* ════════════════════════════════════════════
     ANIMATION LOOP
  ════════════════════════════════════════════ */
  _startLoop() {
    if (this.animationFrame) return;
    this._lastTs = performance.now();
    this.animationFrame = requestAnimationFrame(this._boundLoop);
  }

  _loop(ts) {
    const dt = (ts - this._lastTs) / 1000;
    this._lastTs = ts;
    this._time += dt * this.options.animationSpeed;
    this._tickAnimations(dt);
    this.render();
    this.animationFrame = requestAnimationFrame(this._boundLoop);
  }

  _tickAnimations(dt) {
    // tick active gate entry animations
    this.activeGates = this.activeGates.filter(ag => {
      ag.progress = Math.min(1, ag.progress + dt * 4);
      return ag.progress < 1;
    });

    // tick highlighted chakras
    for (const name in this.highlightedChakras) {
      const h = this.highlightedChakras[name];
      if (h.sustain > 0) {
        h.sustain -= dt;
        h.opacity = Math.min(1, h.opacity + dt * 3);
      } else {
        h.opacity = Math.max(0, h.opacity - dt * 1.2);
        if (h.opacity <= 0) delete this.highlightedChakras[name];
      }
    }

    // tick qubit glow phases
    this.qubitLines.forEach(q => {
      q.glowPhase += dt * 2.5;
    });
  }

  /* ════════════════════════════════════════════
     PUBLIC: render (main draw)
  ════════════════════════════════════════════ */
  render() {
    const ctx = this.ctx;
    const { W, H, wireStart, wireEnd } = this._geo;
    if (!W) return;

    // ── 1. Background ──
    this._drawBackground(W, H);

    // ── 2. Chakra zone highlight backgrounds ──
    if (this.options.showChakraBrackets) {
      this._drawChakraHighlights(wireStart, wireEnd);
    }

    // ── 3. Grid ──
    if (this.options.showGrid) this._drawGrid(wireStart, wireEnd);

    // ── 4. Qubit wires ──
    this._drawWires(wireStart, wireEnd);

    // ── 5. Qubit labels (left) ──
    this._drawQubitLabels();

    // ── 6. Chakra brackets + names (right) ──
    if (this.options.showChakraBrackets) {
      this._drawChakraBrackets(wireEnd);
      this._drawChakraNames(wireEnd);
    }

    // ── 7. Gates ──
    this._drawAllGates();

    // ── 8. Entanglement connections ──
    this._drawEntanglements();

    // ── 9. Measurement symbols ──
    if (this.options.showMeasurements) {
      this._drawMeasurementColumn(wireEnd);
    }

    // ── 10. HUD / title ──
    this._drawHUD(W, H);
  }

  /* ─────────────────────────────────────────────
     DRAW: Background
  ───────────────────────────────────────────── */
  _drawBackground(W, H) {
    const ctx = this.ctx;
    ctx.fillStyle = this.options.darkBg;
    ctx.fillRect(0, 0, W, H);

    // subtle radial vignette glow in centre
    const cg = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.max(W, H) * 0.65);
    cg.addColorStop(0, 'rgba(6,11,40,0.0)');
    cg.addColorStop(1, 'rgba(2,4,8,0.85)');
    ctx.fillStyle = cg;
    ctx.fillRect(0, 0, W, H);

    // scanline effect
    ctx.fillStyle = 'rgba(0,0,0,0.04)';
    for (let y = 0; y < H; y += 4) {
      ctx.fillRect(0, y, W, 1);
    }
  }

  /* ─────────────────────────────────────────────
     DRAW: Grid
  ───────────────────────────────────────────── */
  _drawGrid(wireStart, wireEnd) {
    const ctx = this.ctx;
    const { W, H } = this._geo;
    const step = 50;

    ctx.save();
    ctx.strokeStyle = this.options.gridColor;
    ctx.lineWidth = 0.5;
    ctx.setLineDash([2, 8]);

    // vertical grid lines
    for (let x = wireStart; x <= wireEnd; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    ctx.restore();
  }

  /* ─────────────────────────────────────────────
     DRAW: Chakra zone highlight backgrounds
  ───────────────────────────────────────────── */
  _drawChakraHighlights(wireStart, wireEnd) {
    const ctx = this.ctx;

    CHAKRA_ZONES.forEach(zone => {
      const hl = this.highlightedChakras[zone.name];
      const baseOpacity = 0.04;
      const dynOpacity = hl ? hl.opacity * 0.22 : 0;
      const opacity = baseOpacity + dynOpacity;

      const firstQ = zone.qubits[0];
      const lastQ = zone.qubits[zone.qubits.length - 1];
      const y1 = this._qubitY(firstQ) - this._geo.spacing * 0.5;
      const y2 = this._qubitY(lastQ) + this._geo.spacing * 0.5;

      // alternating subtle zone stripes
      ctx.fillStyle = hexToRgba(zone.color, opacity);
      ctx.fillRect(wireStart, y1, wireEnd - wireStart, y2 - y1);

      // left accent bar
      ctx.fillStyle = hexToRgba(zone.color, 0.5 + (dynOpacity * 2));
      ctx.fillRect(wireStart - 4, y1, 3, y2 - y1);

      // animated glow when highlighted
      if (hl && hl.opacity > 0) {
        const grd = ctx.createLinearGradient(wireStart, 0, wireEnd, 0);
        grd.addColorStop(0, hexToRgba(zone.color, hl.opacity * 0.25));
        grd.addColorStop(0.5, hexToRgba(zone.color, hl.opacity * 0.08));
        grd.addColorStop(1, hexToRgba(zone.color, 0));
        ctx.fillStyle = grd;
        ctx.fillRect(wireStart, y1, wireEnd - wireStart, y2 - y1);
      }
    });
  }

  /* ─────────────────────────────────────────────
     DRAW: Qubit wires
  ───────────────────────────────────────────── */
  _drawWires(wireStart, wireEnd) {
    const ctx = this.ctx;

    this.qubitLines.forEach((q, i) => {
      const y = this._qubitY(i);
      const phase = this._time * 2.2 + q.glowPhase;

      let wireColor, glowColor, lineWidth;

      if (q.state === 'superposition') {
        // animated gradient
        const t = (Math.sin(phase) + 1) / 2;
        const c1 = QUBIT_STATES.superposition[0];
        const c2 = QUBIT_STATES.superposition[1];
        wireColor = this._lerpColor(c1, c2, t);
        glowColor = hexToRgba(wireColor, 0.5);
        lineWidth = 1.5;
      } else if (q.state === 'entangled') {
        const pulse = 0.5 + 0.5 * Math.sin(phase * 1.5);
        wireColor = QUBIT_STATES.entangled;
        glowColor = hexToRgba(wireColor, 0.4 * pulse + 0.1);
        lineWidth = 1.5;
      } else if (q.state === 'measured') {
        wireColor = QUBIT_STATES.measured;
        glowColor = hexToRgba(wireColor, 0.3);
        lineWidth = 1.8;
      } else {
        wireColor = QUBIT_STATES.ground;
        glowColor = 'rgba(71,85,105,0.15)';
        lineWidth = 1;
      }

      // glow layer
      if (q.state !== 'ground') {
        ctx.save();
        ctx.shadowColor = glowColor;
        ctx.shadowBlur = 8;
        ctx.strokeStyle = wireColor;
        ctx.lineWidth = lineWidth + 2;
        ctx.globalAlpha = 0.3;
        ctx.beginPath();
        ctx.moveTo(wireStart, y);
        ctx.lineTo(wireEnd, y);
        ctx.stroke();
        ctx.restore();
      }

      // main wire
      ctx.strokeStyle = wireColor;
      ctx.lineWidth = lineWidth;
      ctx.beginPath();
      ctx.moveTo(wireStart, y);
      ctx.lineTo(wireEnd, y);
      ctx.stroke();
    });
  }

  /* ─────────────────────────────────────────────
     DRAW: Qubit labels (left side)
  ───────────────────────────────────────────── */
  _drawQubitLabels() {
    const ctx = this.ctx;
    ctx.font = this.options.labelFont;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';

    this.qubitLines.forEach((q, i) => {
      const y = this._qubitY(i);
      const zone = CHAKRA_ZONES.find(z => z.qubits.includes(i));
      const color = zone ? zone.color : '#94a3b8';

      ctx.fillStyle = hexToRgba(color, 0.85);
      ctx.fillText(`Q${String(i).padStart(2, '0')}`, this._geo.wireStart - 8, y);

      // tiny state dot
      ctx.beginPath();
      ctx.arc(this._geo.wireStart - 3, y, 2.5, 0, Math.PI * 2);
      ctx.fillStyle = q.state === 'ground' ? '#334155' : q.color;
      ctx.fill();
    });
  }

  /* ─────────────────────────────────────────────
     DRAW: Chakra brackets (right of wires)
  ───────────────────────────────────────────── */
  _drawChakraBrackets(wireEnd) {
    const ctx = this.ctx;
    const bracketX = wireEnd + 8;
    const bracketW = 6;

    CHAKRA_ZONES.forEach(zone => {
      const firstQ = zone.qubits[0];
      const lastQ = zone.qubits[zone.qubits.length - 1];
      const y1 = this._qubitY(firstQ);
      const y2 = this._qubitY(lastQ);
      const midY = (y1 + y2) / 2;

      const pulse = this.highlightedChakras[zone.name]
        ? 0.7 + 0.3 * Math.sin(this._time * 5)
        : 0.6;

      ctx.strokeStyle = hexToRgba(zone.color, pulse);
      ctx.lineWidth = 1.5;

      // vertical bar
      ctx.beginPath();
      ctx.moveTo(bracketX, y1 - 4);
      ctx.lineTo(bracketX, y2 + 4);
      ctx.stroke();

      // top tick
      ctx.beginPath();
      ctx.moveTo(bracketX, y1 - 4);
      ctx.lineTo(bracketX + bracketW, y1 - 4);
      ctx.stroke();

      // bottom tick
      ctx.beginPath();
      ctx.moveTo(bracketX, y2 + 4);
      ctx.lineTo(bracketX + bracketW, y2 + 4);
      ctx.stroke();

      // mid tick
      ctx.beginPath();
      ctx.moveTo(bracketX, midY);
      ctx.lineTo(bracketX + bracketW + 2, midY);
      ctx.stroke();

      // symbol
      ctx.font = '12px serif';
      ctx.fillStyle = hexToRgba(zone.color, 0.9);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(zone.symbol, bracketX + bracketW + 4, midY);
    });
  }

  /* ─────────────────────────────────────────────
     DRAW: Chakra names (far right)
  ───────────────────────────────────────────── */
  _drawChakraNames(wireEnd) {
    const ctx = this.ctx;
    const nameX = wireEnd + 28;

    CHAKRA_ZONES.forEach(zone => {
      const firstQ = zone.qubits[0];
      const lastQ = zone.qubits[zone.qubits.length - 1];
      const midY = (this._qubitY(firstQ) + this._qubitY(lastQ)) / 2;

      const hl = this.highlightedChakras[zone.name];
      const glowAlpha = hl ? hl.opacity : 0;

      if (glowAlpha > 0.01) {
        ctx.shadowColor = zone.color;
        ctx.shadowBlur = 12 * glowAlpha;
      }

      ctx.font = this.options.titleFont;
      ctx.fillStyle = hexToRgba(zone.color, 0.5 + glowAlpha * 0.5);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(zone.name, nameX, midY - 7);

      // sanskrit sub-label
      ctx.font = `9px "JetBrains Mono", monospace`;
      ctx.fillStyle = hexToRgba(zone.color, 0.3 + glowAlpha * 0.3);
      ctx.fillText(zone.sanskrit, nameX, midY + 6);

      ctx.shadowBlur = 0;
    });
  }

  /* ─────────────────────────────────────────────
     DRAW: All gates in history
  ───────────────────────────────────────────── */
  _drawAllGates() {
    this.gateHistory.forEach(gate => {
      const prog = gate.animProgress !== undefined ? gate.animProgress : 1;
      if (prog <= 0) return;
      this._drawGate(gate, prog);
    });
  }

  _drawGate(gate, progress = 1) {
    const alpha = easeOutCubic(progress);
    const scale = 0.5 + 0.5 * easeOutCubic(progress);
    const ctx = this.ctx;

    ctx.save();
    ctx.globalAlpha = alpha;

    switch (gate.type) {
      case 'H':
        this.drawHGate(gate.x, this._qubitY(gate.qubits[0]), scale);
        break;
      case 'X':
        this.drawXGate(gate.x, this._qubitY(gate.qubits[0]), scale);
        break;
      case 'Y':
        this._drawSingleGate(gate.x, this._qubitY(gate.qubits[0]), 'Y', GATE_COLORS.Y, scale);
        break;
      case 'Z':
        this._drawSingleGate(gate.x, this._qubitY(gate.qubits[0]), 'Z', GATE_COLORS.Z, scale);
        break;
      case 'S':
        this._drawSingleGate(gate.x, this._qubitY(gate.qubits[0]), 'S', GATE_COLORS.S, scale);
        break;
      case 'T':
        this._drawSingleGate(gate.x, this._qubitY(gate.qubits[0]), 'T', GATE_COLORS.T, scale);
        break;
      case 'RY':
        this.drawRYGate(gate.x, this._qubitY(gate.qubits[0]), gate.params?.angle ?? 0, scale);
        break;
      case 'RX':
        this._drawAngledGate(gate.x, this._qubitY(gate.qubits[0]), 'RX', gate.params?.angle ?? 0, GATE_COLORS.RX, scale);
        break;
      case 'RZ':
        this._drawAngledGate(gate.x, this._qubitY(gate.qubits[0]), 'RZ', gate.params?.angle ?? 0, GATE_COLORS.RZ, scale);
        break;
      case 'CNOT':
        this.drawCNOTGate(gate.x, this._qubitY(gate.qubits[0]), this._qubitY(gate.qubits[1]), scale);
        break;
      case 'CZ':
        this.drawCZGate(gate.x, this._qubitY(gate.qubits[0]), this._qubitY(gate.qubits[1]), scale);
        break;
      case 'SWAP':
        this._drawSWAPGate(gate.x, this._qubitY(gate.qubits[0]), this._qubitY(gate.qubits[1]), scale);
        break;
      case 'M':
      case 'MEASURE':
        this.drawMeasurementGate(gate.x, this._qubitY(gate.qubits[0]), scale);
        break;
      case 'BARRIER':
        this._drawBarrier(gate.x, gate.qubits, scale);
        break;
      default:
        this._drawSingleGate(gate.x, this._qubitY(gate.qubits[0]), gate.type, GATE_COLORS.RESET, scale);
    }

    ctx.restore();
  }

  /* ─────────────────────────────────────────────
     GATE PRIMITIVES
  ───────────────────────────────────────────── */

  /** H gate – blue box with 'H' */
  drawHGate(x, qubitY, scale = 1) {
    const ctx = this.ctx;
    const gw = this.options.gateWidth * scale;
    const gh = this.options.gateHeight * scale;
    const c = GATE_COLORS.H;
    this._drawGateBox(x, qubitY, gw, gh, c.fill, c.stroke, 'H', c.text, 4);
  }

  /** X gate – red box with 'X' */
  drawXGate(x, qubitY, scale = 1) {
    const gw = this.options.gateWidth * scale;
    const gh = this.options.gateHeight * scale;
    const c = GATE_COLORS.X;
    this._drawGateBox(x, qubitY, gw, gh, c.fill, c.stroke, 'X', c.text, 4);
  }

  /** Generic single-qubit gate box */
  _drawSingleGate(x, qubitY, label, colors, scale = 1) {
    const gw = this.options.gateWidth * scale;
    const gh = this.options.gateHeight * scale;
    this._drawGateBox(x, qubitY, gw, gh, colors.fill, colors.stroke, label, colors.text, 4);
  }

  /** RY(θ) gate – green box with subscript angle */
  drawRYGate(x, qubitY, angle = 0, scale = 1) {
    const ctx = this.ctx;
    const c = GATE_COLORS.RY;
    const gw = (this.options.gateWidth + 8) * scale;
    const gh = this.options.gateHeight * scale;
    const θ = typeof angle === 'number' ? angle.toFixed(2) : angle;
    this._drawGateBox(x, qubitY, gw, gh, c.fill, c.stroke, `RY`, c.text, 4);

    ctx.font = `${8 * scale}px "JetBrains Mono", monospace`;
    ctx.fillStyle = hexToRgba(c.text, 0.75);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(`(${θ})`, x, qubitY + gh / 2 - 1);
  }

  /** Angled rotation gate helper */
  _drawAngledGate(x, qubitY, label, angle = 0, colors, scale = 1) {
    const ctx = this.ctx;
    const gw = (this.options.gateWidth + 8) * scale;
    const gh = this.options.gateHeight * scale;
    const θ = typeof angle === 'number' ? angle.toFixed(2) : angle;
    this._drawGateBox(x, qubitY, gw, gh, colors.fill, colors.stroke, label, colors.text, 4);
    ctx.font = `${8 * scale}px "JetBrains Mono", monospace`;
    ctx.fillStyle = hexToRgba(colors.text, 0.7);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(`(${θ})`, x, qubitY + gh / 2 - 1);
  }

  /** CNOT gate – control dot → target ⊕ circle */
  drawCNOTGate(x, controlY, targetY, scale = 1) {
    const ctx = this.ctx;
    const c = GATE_COLORS.CNOT;
    const r = 5 * scale;
    const cr = 9 * scale;

    // vertical connecting line
    ctx.save();
    ctx.strokeStyle = c.line;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(x, controlY);
    ctx.lineTo(x, targetY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // control – filled dot
    ctx.beginPath();
    ctx.arc(x, controlY, r, 0, Math.PI * 2);
    ctx.fillStyle = c.control;
    ctx.shadowColor = c.control;
    ctx.shadowBlur = 8;
    ctx.fill();
    ctx.shadowBlur = 0;

    // target – ⊕ symbol
    ctx.beginPath();
    ctx.arc(x, targetY, cr, 0, Math.PI * 2);
    ctx.strokeStyle = c.target;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x - cr, targetY);
    ctx.lineTo(x + cr, targetY);
    ctx.moveTo(x, targetY - cr);
    ctx.lineTo(x, targetY + cr);
    ctx.stroke();
  }

  /** CZ gate – both qubits get control dots, vertical line */
  drawCZGate(x, q1Y, q2Y, scale = 1) {
    const ctx = this.ctx;
    const c = GATE_COLORS.CZ;
    const r = 5 * scale;

    ctx.save();
    ctx.strokeStyle = c.line;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(x, q1Y);
    ctx.lineTo(x, q2Y);
    ctx.stroke();
    ctx.setLineDash([]);

    [q1Y, q2Y].forEach(y => {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = c.dot;
      ctx.shadowColor = c.dot;
      ctx.shadowBlur = 8;
      ctx.fill();
      ctx.shadowBlur = 0;
    });
    ctx.restore();
  }

  /** SWAP gate – two × symbols connected by line */
  _drawSWAPGate(x, q1Y, q2Y, scale = 1) {
    const ctx = this.ctx;
    const c = GATE_COLORS.SWAP;
    const d = 7 * scale;

    ctx.save();
    ctx.strokeStyle = c.line;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(x, q1Y);
    ctx.lineTo(x, q2Y);
    ctx.stroke();
    ctx.setLineDash([]);

    [q1Y, q2Y].forEach(y => {
      ctx.strokeStyle = c.fill;
      ctx.lineWidth = 2.5;
      ctx.shadowColor = c.fill;
      ctx.shadowBlur = 6;
      ctx.beginPath();
      ctx.moveTo(x - d, y - d);
      ctx.lineTo(x + d, y + d);
      ctx.moveTo(x + d, y - d);
      ctx.lineTo(x - d, y + d);
      ctx.stroke();
      ctx.shadowBlur = 0;
    });
    ctx.restore();
  }

  /** Measurement gate – meter symbol */
  drawMeasurementGate(x, qubitY, scale = 1) {
    const ctx = this.ctx;
    const c = GATE_COLORS.M;
    const gw = this.options.gateWidth * scale;
    const gh = this.options.gateHeight * scale;

    // box
    this._drawGateBox(x, qubitY, gw, gh, c.fill, c.stroke, '', c.text, 3);

    // meter arc
    const r = gh * 0.34;
    const mx = x;
    const my = qubitY + r * 0.3;

    ctx.save();
    ctx.strokeStyle = c.arc;
    ctx.lineWidth = 1.2 * scale;
    ctx.beginPath();
    ctx.arc(mx, my, r, Math.PI, 0);
    ctx.stroke();

    // needle
    const needleAngle = -Math.PI * 0.25;
    ctx.strokeStyle = c.arc;
    ctx.lineWidth = 1.5 * scale;
    ctx.beginPath();
    ctx.moveTo(mx, my);
    ctx.lineTo(mx + r * Math.cos(needleAngle), my + r * Math.sin(needleAngle));
    ctx.stroke();
    ctx.restore();

    // 'M' label tiny
    ctx.font = `bold ${8 * scale}px "JetBrains Mono", monospace`;
    ctx.fillStyle = hexToRgba(c.text, 0.6);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText('M', x, qubitY + gh / 2 - 1);
  }

  /** Barrier – dashed vertical line spanning listed qubits */
  _drawBarrier(x, qubits, scale = 1) {
    if (!qubits || qubits.length < 2) return;
    const ctx = this.ctx;
    const ys = qubits.map(q => this._qubitY(q));
    const y1 = Math.min(...ys);
    const y2 = Math.max(...ys);

    ctx.save();
    ctx.strokeStyle = GATE_COLORS.BARRIER.stroke;
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(x, y1);
    ctx.lineTo(x, y2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  /** Shared gate box renderer */
  _drawGateBox(cx, cy, gw, gh, fill, stroke, label, textColor, radius = 4) {
    const ctx = this.ctx;
    const x0 = cx - gw / 2;
    const y0 = cy - gh / 2;

    ctx.save();

    // glow
    ctx.shadowColor = stroke;
    ctx.shadowBlur = 10;

    // rounded rect fill
    ctx.fillStyle = fill;
    ctx.beginPath();
    this._roundRect(x0, y0, gw, gh, radius);
    ctx.fill();

    // border
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.shadowBlur = 0;

    // label
    if (label) {
      ctx.font = this.options.gateFont;
      ctx.fillStyle = textColor;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, cx, cy - 2);
    }

    ctx.restore();
  }

  /** polyfill for roundRect */
  _roundRect(x, y, w, h, r) {
    const ctx = this.ctx;
    if (ctx.roundRect) {
      ctx.roundRect(x, y, w, h, r);
    } else {
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
    }
  }

  /* ─────────────────────────────────────────────
     DRAW: Entanglement connections (CNOT/CZ arcs)
  ───────────────────────────────────────────── */
  _drawEntanglements() {
    // Entanglement is already drawn inline in drawCNOTGate / drawCZGate.
    // This method draws additional decorative arcs for entangled qubit pairs.
    const ctx = this.ctx;
    const { wireStart } = this._geo;

    this.qubitLines.forEach((q, i) => {
      if (q.state !== 'entangled') return;
      const y = this._qubitY(i);
      const pulse = 0.4 + 0.3 * Math.sin(this._time * 3 + q.glowPhase);

      ctx.save();
      ctx.strokeStyle = hexToRgba(QUBIT_STATES.entangled, pulse);
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 8]);
      ctx.beginPath();
      ctx.moveTo(wireStart, y + 3);
      ctx.lineTo(this._geo.wireEnd, y + 3);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    });
  }

  /* ─────────────────────────────────────────────
     DRAW: Measurement column (right edge)
  ───────────────────────────────────────────── */
  _drawMeasurementColumn(wireEnd) {
    const ctx = this.ctx;
    const mx = wireEnd + 2;

    this.qubitLines.forEach((q, i) => {
      if (q.state !== 'measured') return;
      this.drawMeasurementGate(mx + this.options.gateWidth / 2, this._qubitY(i));
    });
  }

  /* ─────────────────────────────────────────────
     DRAW: HUD / title bar
  ───────────────────────────────────────────── */
  _drawHUD(W, H) {
    const ctx = this.ctx;

    // top bar
    ctx.fillStyle = 'rgba(6,11,40,0.7)';
    ctx.fillRect(0, 0, W, 28);

    ctx.font = 'bold 11px "JetBrains Mono", monospace';
    ctx.fillStyle = '#60a5fa';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('AGK ENTERPRISES  ·  QUANTUM CIRCUIT VISUALIZER  v3.0', 12, 14);

    // qubit count
    ctx.fillStyle = '#334155';
    ctx.textAlign = 'right';
    ctx.fillText(`${this.qubitCount} QUBITS  |  ${this.gateHistory.length} GATES`, W - 12, 14);

    // time ticker
    const tStr = this._time.toFixed(2);
    ctx.fillStyle = '#1e3a5f';
    ctx.textAlign = 'right';
    ctx.fillText(`t=${tStr}s`, W - 12, H - 10);

    // bottom border line
    ctx.strokeStyle = 'rgba(30,58,95,0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, 27);
    ctx.lineTo(W, 27);
    ctx.stroke();
  }

  /* ════════════════════════════════════════════
     PUBLIC: addGate
  ════════════════════════════════════════════ */
  /**
   * Add a gate to the circuit and trigger animated placement.
   * @param {string} type   – gate type e.g. 'H', 'CNOT', 'RY', 'M'
   * @param {number[]} qubits – qubit indices [control, target, ...]
   * @param {Object} params  – { angle, label, ... }
   * @param {number} [xOverride] – explicit x pixel position
   */
  addGate(type, qubits = [], params = {}, xOverride) {
    const { wireStart, wireEnd } = this._geo;
    const step = this.options.gateWidth + 12;

    // auto-position: stack gate slots
    const col = params.column ?? this._nextColumn(qubits);
    const x = xOverride ?? wireStart + col * step;

    const gate = {
      id: `gate_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      type: type.toUpperCase(),
      qubits,
      params,
      x,
      column: col,
      animProgress: 0,
      placedAt: this._time,
    };

    this.gateHistory.push(gate);

    // kick off entry animation
    const animEntry = { gate, start: performance.now() };
    const tick = () => {
      const elapsed = (performance.now() - animEntry.start) / 1000;
      gate.animProgress = Math.min(1, elapsed * 5);
      if (gate.animProgress < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);

    // update qubit states based on gate type
    this._applyGateStateEffects(gate);

    return gate;
  }

  _nextColumn(qubits) {
    // find max column used by any of the involved qubits
    let maxCol = 0;
    this.gateHistory.forEach(g => {
      if (g.qubits.some(q => qubits.includes(q))) {
        maxCol = Math.max(maxCol, (g.column ?? 0) + 1);
      }
    });
    return maxCol;
  }

  _applyGateStateEffects(gate) {
    const type = gate.type;
    if (type === 'H') {
      gate.qubits.forEach(q => this.setQubitState(q, 'superposition'));
    } else if (type === 'CNOT' || type === 'CZ') {
      gate.qubits.forEach(q => this.setQubitState(q, 'entangled'));
    } else if (type === 'M' || type === 'MEASURE') {
      gate.qubits.forEach(q => this.setQubitState(q, 'measured'));
    } else if (type === 'RESET') {
      gate.qubits.forEach(q => this.setQubitState(q, 'ground'));
    }
  }

  /* ════════════════════════════════════════════
     PUBLIC: animateGateSequence
  ════════════════════════════════════════════ */
  /**
   * Animate gates appearing one by one.
   * @param {Array<{type, qubits, params}>} gates  – gate descriptors
   * @param {number} delay                          – ms between gates
   * @returns {Promise}
   */
  animateGateSequence(gates, delay = 300) {
    return new Promise(resolve => {
      let i = 0;
      const place = () => {
        if (i >= gates.length) { resolve(); return; }
        const g = gates[i++];
        this.addGate(g.type, g.qubits, g.params || {});
        setTimeout(place, delay);
      };
      place();
    });
  }

  /* ════════════════════════════════════════════
     PUBLIC: animateChakraActivation
  ════════════════════════════════════════════ */
  /**
   * Plays a full chakra initialisation sequence:
   * H gates on all qubits, then CNOTs, then measurement.
   * @param {string} chakraName
   * @param {Object} opts – { delay, withMeasurement }
   * @returns {Promise}
   */
  animateChakraActivation(chakraName, opts = {}) {
    const { delay = 180, withMeasurement = false } = opts;
    const zone = CHAKRA_ZONES.find(z => z.name === chakraName);
    if (!zone) return Promise.reject(new Error(`Unknown chakra: ${chakraName}`));

    // highlight the zone
    this.highlightChakraZone(chakraName, 2.5);

    const gates = [];

    // H on every qubit
    zone.qubits.forEach(q => gates.push({ type: 'H', qubits: [q] }));

    // Entangle adjacent pairs
    for (let i = 0; i < zone.qubits.length - 1; i++) {
      gates.push({ type: 'CNOT', qubits: [zone.qubits[i], zone.qubits[i + 1]] });
    }

    // RY rotation on first qubit
    gates.push({
      type: 'RY',
      qubits: [zone.qubits[0]],
      params: { angle: Math.PI / 4 },
    });

    // Optional measurements
    if (withMeasurement) {
      zone.qubits.forEach(q => gates.push({ type: 'M', qubits: [q] }));
    }

    return this.animateGateSequence(gates, delay);
  }

  /* ════════════════════════════════════════════
     PUBLIC: setQubitState
  ════════════════════════════════════════════ */
  /**
   * Update a qubit's visual state.
   * @param {number} qubitId
   * @param {'ground'|'superposition'|'entangled'|'measured'|'error'} state
   */
  setQubitState(qubitId, state) {
    if (qubitId < 0 || qubitId >= this.qubitCount) return;
    const q = this.qubitLines[qubitId];
    q.state = state;

    if (state === 'superposition') {
      q.color = QUBIT_STATES.superposition[0];
    } else if (state === 'entangled') {
      q.color = QUBIT_STATES.entangled;
    } else if (state === 'measured') {
      q.color = QUBIT_STATES.measured;
    } else if (state === 'error') {
      q.color = QUBIT_STATES.error;
    } else {
      q.color = QUBIT_STATES.ground;
    }
  }

  /* ════════════════════════════════════════════
     PUBLIC: highlightChakraZone
  ════════════════════════════════════════════ */
  /**
   * Highlight a chakra zone with a glow overlay.
   * @param {string} chakraName
   * @param {number} duration – seconds to sustain (default 2)
   */
  highlightChakraZone(chakraName, duration = 2) {
    const zone = CHAKRA_ZONES.find(z => z.name === chakraName);
    if (!zone) return;
    this.highlightedChakras[chakraName] = { opacity: 0, sustain: duration };
  }

  /* ════════════════════════════════════════════
     PUBLIC: getChakraColor
  ════════════════════════════════════════════ */
  /** @param {string} name @returns {string} hex color */
  getChakraColor(name) {
    const zone = CHAKRA_ZONES.find(z => z.name === name);
    return zone ? zone.color : '#94a3b8';
  }

  /* ════════════════════════════════════════════
     PUBLIC: resize
  ════════════════════════════════════════════ */
  resize() {
    this._applyCanvasSize();
    this._computeGeometry();
  }

  /* ════════════════════════════════════════════
     PUBLIC: exportImage
  ════════════════════════════════════════════ */
  /** @returns {string} PNG data URL of current canvas state */
  exportImage() {
    return this.canvas.toDataURL('image/png');
  }

  /* ════════════════════════════════════════════
     PUBLIC: reset
  ════════════════════════════════════════════ */
  /** Clear all gates and reset qubit states */
  reset() {
    this.gateHistory = [];
    this.activeGates = [];
    this.highlightedChakras = {};
    this.qubitLines.forEach((q, i) => {
      q.state = 'ground';
      q.color = QUBIT_STATES.ground;
    });
  }

  /* ════════════════════════════════════════════
     PUBLIC: destroy
  ════════════════════════════════════════════ */
  destroy() {
    if (this.animationFrame) {
      cancelAnimationFrame(this.animationFrame);
      this.animationFrame = null;
    }
    window.removeEventListener('resize', this._boundResize);
    if (this._resizeObserver) {
      this._resizeObserver.disconnect();
      this._resizeObserver = null;
    }
  }

  /* ════════════════════════════════════════════
     UTILITY: Color Lerp
  ════════════════════════════════════════════ */
  _lerpColor(hexA, hexB, t) {
    const parse = h => {
      const n = parseInt(h.replace('#', ''), 16);
      return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    };
    const [r1, g1, b1] = parse(hexA);
    const [r2, g2, b2] = parse(hexB);
    const r = Math.round(lerp(r1, r2, t));
    const g = Math.round(lerp(g1, g2, t));
    const b = Math.round(lerp(b1, b2, t));
    return `rgb(${r},${g},${b})`;
  }

  /* ════════════════════════════════════════════
     STATIC: fromConfig
  ════════════════════════════════════════════ */
  /**
   * Factory: create and initialise a renderer from a config block.
   * @param {string} canvasId
   * @param {Object} config
   * @returns {QuantumCircuitRenderer}
   */
  static fromConfig(canvasId, config = {}) {
    const renderer = new QuantumCircuitRenderer(canvasId, config);
    renderer.init();
    return renderer;
  }

  /* ════════════════════════════════════════════
     STATIC: CHAKRA_ZONES accessor
  ════════════════════════════════════════════ */
  static get CHAKRA_ZONES() {
    return CHAKRA_ZONES;
  }

  static get GATE_COLORS() {
    return GATE_COLORS;
  }

  static get QUBIT_STATES() {
    return QUBIT_STATES;
  }
}

/* ─────────────────────────────────────────────
   EXPORT
───────────────────────────────────────────── */
if (typeof window !== 'undefined') {
  window.QuantumCircuitRenderer = QuantumCircuitRenderer;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { QuantumCircuitRenderer, CHAKRA_ZONES, GATE_COLORS, QUBIT_STATES };
}
