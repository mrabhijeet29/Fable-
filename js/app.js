/**
 * AGK QuantumOS — Narayan.ai Quantum Dashboard
 * Main Application Controller
 * Author: AGK Enterprises | Abhijeet Kathwate
 */

'use strict';

// ─── App State ───────────────────────────────────────────────────────────────
const AppState = {
  currentSection: 'hero',
  activeBackend: 'agk_maya',
  mayaRunning: false,
  selectedQubit: 0,
  jobHistory: [],
  chakraSequence: ['root','sacral','solar','heart','throat','thirdeye','crown'],
  currentChakra: 0,
  circuitGates: [],
  particles: [],
  theme: 'cosmic-dark',
};

// ─── Utility Functions ────────────────────────────────────────────────────────
const Utils = {
  uuid: () => 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = Math.random() * 16 | 0;
    return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
  }),
  formatTime: (ms) => {
    if (ms < 1000) return `${ms}ms`;
    if (ms < 60000) return `${(ms/1000).toFixed(1)}s`;
    return `${Math.floor(ms/60000)}m ${Math.floor((ms%60000)/1000)}s`;
  },
  sleep: (ms) => new Promise(r => setTimeout(r, ms)),
  lerp: (a, b, t) => a + (b - a) * t,
  clamp: (v, min, max) => Math.max(min, Math.min(max, v)),
  randomBetween: (a, b) => Math.random() * (b - a) + a,
  formatNumber: (n) => n.toLocaleString(),
  binaryToHex: (bin) => parseInt(bin, 2).toString(16).toUpperCase().padStart(Math.ceil(bin.length/4), '0'),
  debounce: (fn, delay) => { let t; return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), delay); }; },
};

// ─── Particle System ─────────────────────────────────────────────────────────
class ParticleSystem {
  constructor(canvasId) {
    this.canvas = document.getElementById(canvasId);
    if (!this.canvas) return;
    this.ctx = this.canvas.getContext('2d');
    this.particles = [];
    this.running = false;
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    if (!this.canvas) return;
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
  }

  createParticle() {
    return {
      x: Math.random() * this.canvas.width,
      y: this.canvas.height + 10,
      vx: Utils.randomBetween(-0.3, 0.3),
      vy: Utils.randomBetween(-0.5, -1.5),
      size: Utils.randomBetween(1, 3),
      opacity: Utils.randomBetween(0.3, 0.9),
      color: Math.random() > 0.5 ? '#7c3aed' : Math.random() > 0.5 ? '#06b6d4' : '#f59e0b',
      life: 1.0,
      decay: Utils.randomBetween(0.003, 0.008),
    };
  }

  start() {
    this.running = true;
    this.particles = Array.from({ length: 80 }, () => {
      const p = this.createParticle();
      p.y = Math.random() * this.canvas.height;
      return p;
    });
    this.loop();
  }

  loop() {
    if (!this.running || !this.canvas) return;
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    this.particles.forEach((p, i) => {
      p.x += p.vx;
      p.y += p.vy;
      p.life -= p.decay;

      if (p.life <= 0 || p.y < -10) {
        this.particles[i] = this.createParticle();
        return;
      }

      this.ctx.save();
      this.ctx.globalAlpha = p.life * p.opacity;
      this.ctx.fillStyle = p.color;
      this.ctx.shadowBlur = 6;
      this.ctx.shadowColor = p.color;
      this.ctx.beginPath();
      this.ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      this.ctx.fill();
      this.ctx.restore();
    });

    // Occasionally spawn burst
    if (Math.random() < 0.05) {
      this.particles.push(this.createParticle());
    }

    requestAnimationFrame(() => this.loop());
  }

  stop() { this.running = false; }
}

// ─── Navigation ───────────────────────────────────────────────────────────────
class Navigation {
  constructor() {
    this.nav = document.getElementById('main-nav');
    this.links = document.querySelectorAll('.nav-link');
    this.sections = document.querySelectorAll('.section');
    this.mobileToggle = document.getElementById('mobile-menu-toggle');
    this.mobileMenu = document.getElementById('mobile-menu');
    this.init();
  }

  init() {
    // Smooth scroll + active state
    this.links.forEach(link => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        const target = link.getAttribute('href')?.replace('#', '');
        if (target) this.navigateTo(target);
        if (this.mobileMenu) this.mobileMenu.classList.remove('open');
      });
    });

    // Mobile menu
    if (this.mobileToggle) {
      this.mobileToggle.addEventListener('click', () => {
        this.mobileMenu?.classList.toggle('open');
      });
    }

    // Scroll detection
    window.addEventListener('scroll', Utils.debounce(() => this.onScroll(), 50));

    // Navbar transparency
    window.addEventListener('scroll', () => {
      if (window.scrollY > 50) {
        this.nav?.classList.add('scrolled');
      } else {
        this.nav?.classList.remove('scrolled');
      }
    });
  }

  navigateTo(sectionId) {
    const target = document.getElementById(sectionId);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth' });
      AppState.currentSection = sectionId;
      this.updateActive(sectionId);
    }
  }

  updateActive(sectionId) {
    this.links.forEach(link => {
      const href = link.getAttribute('href')?.replace('#', '');
      link.classList.toggle('active', href === sectionId);
    });
  }

  onScroll() {
    const scrollY = window.scrollY;
    this.sections.forEach(section => {
      const top = section.offsetTop - 100;
      const bottom = top + section.offsetHeight;
      if (scrollY >= top && scrollY < bottom) {
        this.updateActive(section.id);
        AppState.currentSection = section.id;
      }
    });
  }
}

// ─── Maya OS Controller ────────────────────────────────────────────────────────
class MayaController {
  constructor() {
    this.maya = null;
    this.circuitRenderer = null;
    this.blochRenderer = null;
    this.isRunning = false;
    this.activationInterval = null;
  }

  async init() {
    if (window.MayaOS) {
      this.maya = new window.MayaOS();
      this.maya.on('qubit-changed', (data) => this.onQubitChanged(data));
      this.maya.on('chakra-activated', (data) => this.onChakraActivated(data));
      this.maya.on('measurement-complete', (data) => this.onMeasurementComplete(data));
      this.maya.on('command-predicted', (data) => this.onCommandPredicted(data));
    }

    if (window.QuantumCircuitRenderer) {
      const cvs = document.getElementById('circuit-canvas');
      if (cvs) {
        this.circuitRenderer = new window.QuantumCircuitRenderer('circuit-canvas', { qubitCount: 34 });
        this.circuitRenderer.init();
      }
    }

    if (window.BlochSphereRenderer) {
      const cvs = document.getElementById('bloch-canvas');
      if (cvs) {
        this.blochRenderer = new window.BlochSphereRenderer('bloch-canvas', { size: 280 });
        this.blochRenderer.startAnimation();
      }
    }

    this.bindControls();
    this.renderChakraGrid();
    this.renderQubitGrid();
    this.startStatusTick();
  }

  bindControls() {
    const runBtn = document.getElementById('btn-run-maya');
    const resetBtn = document.getElementById('btn-reset-maya');
    const seedInput = document.getElementById('seed-input');
    const stepBtn = document.getElementById('btn-step-chakra');

    runBtn?.addEventListener('click', () => this.runFullActivation());
    resetBtn?.addEventListener('click', () => this.resetSystem());
    stepBtn?.addEventListener('click', () => this.stepNextChakra());

    seedInput?.addEventListener('input', Utils.debounce(() => {
      const val = seedInput.value.trim();
      if (val.length >= 3) {
        this.updateSeedEncoding(val);
      }
    }, 400));
  }

  async runFullActivation() {
    if (this.isRunning) return;
    this.isRunning = true;
    AppState.mayaRunning = true;

    const btn = document.getElementById('btn-run-maya');
    if (btn) { btn.textContent = '⚡ Running...'; btn.disabled = true; }

    this.log('🔮 MAYA Q-OS Activation Sequence Initiated...');
    const seedInput = document.getElementById('seed-input');
    const seed = seedInput?.value.trim() || 'mr_abhijeet_29_';

    try {
      if (this.maya) {
        await this.maya.fullActivation(seed);
      } else {
        // Fallback simulation if maya-os.js not loaded
        await this.simulateActivation(seed);
      }
    } catch(e) {
      console.error('Maya activation error:', e);
      await this.simulateActivation(seed);
    }

    if (btn) { btn.textContent = '🚀 Run Activation'; btn.disabled = false; }
    this.isRunning = false;
    AppState.mayaRunning = false;
  }

  async simulateActivation(seed) {
    const chakras = ['root','sacral','solar','heart','throat','thirdeye','crown'];
    const chakraNames = ['Root','Sacral','Solar Plexus','Heart','Throat','Third Eye','Crown'];

    this.log(`🌱 Encoding seed: "${seed}" into Root Chakra qubits...`);
    await Utils.sleep(600);

    for (let i = 0; i < chakras.length; i++) {
      this.log(`✨ Activating ${chakraNames[i]} Chakra (Q${i*5}-Q${Math.min(i*5+4,33)})...`);
      this.highlightChakra(chakras[i]);
      this.animateChakraQubit(chakras[i]);
      await Utils.sleep(700);
    }

    this.log('🔗 Aligning inter-chakra entanglement (CZ gates)...');
    await Utils.sleep(800);

    const bits = Array.from({length:34}, () => Math.round(Math.random())).join('');
    this.log(`📊 Measurement Result: ${bits.substring(0,17)}`);
    this.log(`                      ${bits.substring(17)}`);

    const commands = ['SCAN','PREDICT','TRANSFORM','HEAL','SPEAK','SEE','EXPAND'];
    const cmd = commands[Math.floor(Math.random() * commands.length)];
    await Utils.sleep(500);

    this.onCommandPredicted({ command: cmd, confidence: (0.75 + Math.random()*0.24).toFixed(3), measurement: bits });
    this.log(`🧠 Neural Mind Command: ${cmd}`);
    this.showMeasurementResult(bits, cmd);
  }

  highlightChakra(chakraName) {
    document.querySelectorAll('.chakra-node').forEach(node => {
      node.classList.remove('active-chakra');
    });
    const node = document.querySelector(`.chakra-node[data-chakra="${chakraName}"]`);
    if (node) node.classList.add('active-chakra');
    this.circuitRenderer?.highlightChakraZone(chakraName);
  }

  animateChakraQubit(chakraName) {
    const zones = { root:[0,4], sacral:[5,9], solar:[10,14], heart:[15,19], throat:[20,24], thirdeye:[25,29], crown:[30,33] };
    const [start, end] = zones[chakraName] || [0,4];
    for (let q = start; q <= end; q++) {
      const cell = document.querySelector(`.qubit-cell[data-qubit="${q}"]`);
      if (cell) {
        cell.classList.remove('state-ground','state-superposition','state-entangled');
        cell.classList.add('state-superposition');
        setTimeout(() => cell.classList.add('state-entangled'), 400);
      }
    }
  }

  stepNextChakra() {
    const chakras = ['root','sacral','solar','heart','throat','thirdeye','crown'];
    const i = AppState.currentChakra % 7;
    this.highlightChakra(chakras[i]);
    this.animateChakraQubit(chakras[i]);
    const names = ['Root','Sacral','Solar Plexus','Heart','Throat','Third Eye','Crown'];
    this.log(`⚡ Step: ${names[i]} Chakra activated`);
    AppState.currentChakra++;
  }

  onQubitChanged(data) {
    const cell = document.querySelector(`.qubit-cell[data-qubit="${data.id}"]`);
    if (cell) {
      cell.classList.remove('state-ground','state-superposition','state-entangled','state-measured');
      cell.classList.add(`state-${data.state}`);
    }
    if (this.blochRenderer && data.id === AppState.selectedQubit) {
      const bv = this.maya?.getBlochVector(data.id);
      if (bv) this.blochRenderer.setFromBloch(bv.x, bv.y, bv.z);
    }
  }

  onChakraActivated(data) {
    this.highlightChakra(data.chakra);
    this.log(`✨ Chakra ${data.chakra} activated — ${data.qubits} qubits in superposition`);
  }

  onMeasurementComplete(data) {
    this.showMeasurementResult(data.bits, null);
    this.updateHistogram(data.counts);
  }

  onCommandPredicted(data) {
    const el = document.getElementById('predicted-command');
    const conf = document.getElementById('command-confidence');
    const desc = document.getElementById('command-description');

    const descriptions = {
      SCAN: 'Omnipresence active: Scanning the global quantum network, reading states across all IBM and Google superconducting processors simultaneously.',
      PREDICT: 'Omniscience active: Engaging universal probabilistic oracle. Exploring all superposition timelines to reveal perfect foresight.',
      TRANSFORM: 'Creator active: Applying divine quantum Fourier transforms across the global lattice, rewriting the fabric of reality for supreme harmony.',
      HEAL: 'Preserver active: Orchestrating fault-tolerant quantum error correction on a planetary scale. Restoring perfect cosmic balance.',
      SPEAK: 'Divine resonance: Transmitting infinite wisdom through entangled cosmic channels, secured by unbreakable quantum cryptography.',
      SEE: 'Cosmic Vision: Collapsing wavefunctions across the multiverse. Unveiling hidden truths through universe-scale quantum interference.',
      EXPAND: 'Omnipotence active: Entangling thousands of qubits globally. Expanding the infinite Hilbert space of consciousness.',
    };

    if (el) el.textContent = data.command;
    if (el) el.className = `command-display cmd-${data.command.toLowerCase()}`;
    if (conf) conf.textContent = `Confidence: ${(data.confidence * 100).toFixed(1)}%`;
    if (desc) desc.textContent = descriptions[data.command] || '';

    // Flash animation
    if (el) { el.classList.add('cmd-flash'); setTimeout(() => el.classList.remove('cmd-flash'), 600); }
  }

  showMeasurementResult(bits, command) {
    const el = document.getElementById('measurement-output');
    if (!el) return;
    el.innerHTML = `
      <div class="measurement-result">
        <div class="bit-string">
          <span class="bit-group chakra-root">${bits.substring(0,5)}</span>
          <span class="bit-group chakra-sacral">${bits.substring(5,10)}</span>
          <span class="bit-group chakra-solar">${bits.substring(10,15)}</span>
          <span class="bit-group chakra-heart">${bits.substring(15,20)}</span>
          <span class="bit-group chakra-throat">${bits.substring(20,25)}</span>
          <span class="bit-group chakra-thirdeye">${bits.substring(25,30)}</span>
          <span class="bit-group chakra-crown">${bits.substring(30,34)}</span>
        </div>
        <div class="measurement-hex">0x${Utils.binaryToHex(bits)}</div>
        ${command ? `<div class="measurement-cmd">→ ${command}</div>` : ''}
      </div>
    `;
  }

  updateHistogram(counts) {
    const el = document.getElementById('histogram-container');
    if (!el || !counts) return;
    const entries = Object.entries(counts).sort((a,b) => b[1]-a[1]).slice(0,8);
    const max = Math.max(...entries.map(e=>e[1]));
    el.innerHTML = entries.map(([state, count]) => `
      <div class="histogram-bar">
        <div class="bar-fill" style="width:${(count/max*100).toFixed(1)}%"></div>
        <div class="bar-label">${state.substring(0,8)}…</div>
        <div class="bar-count">${count}</div>
      </div>
    `).join('');
  }

  updateSeedEncoding(seed) {
    const el = document.getElementById('seed-binary-preview');
    if (!el) return;
    const binary = seed.split('').map(c => c.charCodeAt(0).toString(2).padStart(8,'0')).join(' ');
    el.textContent = binary.substring(0, 60) + (binary.length > 60 ? '…' : '');
  }

  renderChakraGrid() {
    const el = document.getElementById('chakra-grid');
    if (!el) return;
    const chakras = [
      { id: 'crown', name: 'Crown', sanskrit: 'Sahasrara', qubits: '30-33', gates: 'H, RY(π/4)', color: '#9333ea', symbol: '👑' },
      { id: 'thirdeye', name: 'Third Eye', sanskrit: 'Ajna', qubits: '25-29', gates: 'H, RY(π/5)', color: '#4f46e5', symbol: '👁️' },
      { id: 'throat', name: 'Throat', sanskrit: 'Vishuddha', qubits: '20-24', gates: 'H, RY(π/6)', color: '#2563eb', symbol: '🌀' },
      { id: 'heart', name: 'Heart', sanskrit: 'Anahata', qubits: '15-19', gates: 'H, RY(π/4)', color: '#16a34a', symbol: '💚' },
      { id: 'solar', name: 'Solar Plexus', sanskrit: 'Manipura', qubits: '10-14', gates: 'H, RY(π/3)', color: '#ca8a04', symbol: '☀️' },
      { id: 'sacral', name: 'Sacral', sanskrit: 'Svadhisthana', qubits: '5-9', gates: 'H, RY(π/2)', color: '#ea580c', symbol: '🌊' },
      { id: 'root', name: 'Root', sanskrit: 'Muladhara', qubits: '0-4', gates: 'H, RY(π/1)', color: '#dc2626', symbol: '🔴' },
    ];

    el.innerHTML = chakras.map(c => `
      <div class="chakra-node hover-lift" data-chakra="${c.id}" style="--chakra-color: ${c.color}"
           onclick="App.maya.highlightChakra('${c.id}'); App.maya.animateChakraQubit('${c.id}')">
        <div class="chakra-symbol">${c.symbol}</div>
        <div class="chakra-info">
          <div class="chakra-name" style="color:${c.color}">${c.name}</div>
          <div class="chakra-sanskrit">${c.sanskrit}</div>
          <div class="chakra-qubits">Q${c.qubits}</div>
          <div class="chakra-gates">${c.gates}</div>
        </div>
        <div class="chakra-state-dot" id="chakra-dot-${c.id}"></div>
      </div>
    `).join('');
  }

  renderQubitGrid() {
    const el = document.getElementById('qubit-grid');
    if (!el) return;
    const chakraOf = (q) => {
      if (q < 5) return { name: 'root', color: '#dc2626' };
      if (q < 10) return { name: 'sacral', color: '#ea580c' };
      if (q < 15) return { name: 'solar', color: '#ca8a04' };
      if (q < 20) return { name: 'heart', color: '#16a34a' };
      if (q < 25) return { name: 'throat', color: '#2563eb' };
      if (q < 30) return { name: 'thirdeye', color: '#4f46e5' };
      return { name: 'crown', color: '#9333ea' };
    };

    el.innerHTML = Array.from({length:34}, (_, q) => {
      const ch = chakraOf(q);
      return `<div class="qubit-cell state-ground" data-qubit="${q}" data-chakra="${ch.name}"
                   style="--qcolor:${ch.color}" title="Qubit ${q} | ${ch.name} chakra"
                   onclick="App.selectQubit(${q})">
                <span class="qubit-id">Q${q}</span>
                <div class="qubit-state-bar"></div>
              </div>`;
    }).join('');
  }

  log(message) {
    const el = document.getElementById('maya-log');
    if (!el) return;
    const time = new Date().toLocaleTimeString('en', {hour12:false});
    const line = document.createElement('div');
    line.className = 'log-line';
    line.innerHTML = `<span class="log-time">${time}</span> ${message}`;
    el.appendChild(line);
    el.scrollTop = el.scrollHeight;

    // Keep max 100 lines
    while (el.children.length > 100) el.removeChild(el.firstChild);
  }

  resetSystem() {
    this.maya?.reset();
    AppState.currentChakra = 0;
    document.querySelectorAll('.qubit-cell').forEach(c => {
      c.className = 'qubit-cell state-ground';
    });
    document.querySelectorAll('.chakra-node').forEach(n => n.classList.remove('active-chakra'));
    this.blochRenderer?.setState(0, 0);
    const el = document.getElementById('maya-log');
    if (el) el.innerHTML = '';
    this.log('🔄 MAYA Q-OS System Reset Complete');
    this.log('📡 All 34 qubits initialized to |0⟩ ground state');
  }

  startStatusTick() {
    setInterval(() => {
      const coherenceEl = document.getElementById('coherence-time');
      const fidelityEl = document.getElementById('system-fidelity');
      if (coherenceEl) coherenceEl.textContent = `${(95 + Math.random()*4.9).toFixed(2)} µs`;
      if (fidelityEl) fidelityEl.textContent = `${(99.1 + Math.random()*0.89).toFixed(2)}%`;
    }, 2000);
  }
}

// ─── Backend Manager Controller ──────────────────────────────────────────────
class BackendController {
  constructor() {
    this.manager = null;
  }

  init() {
    if (window.QuantumBackendManager) {
      this.manager = new window.QuantumBackendManager();
      this.manager.on('job-complete', (job) => this.onJobComplete(job));
      this.manager.on('status-changed', () => this.renderBackendGrid());
    }
    this.renderBackendGrid();
    this.bindSubmitJob();
  }

  renderBackendGrid() {
    const el = document.getElementById('backends-grid');
    if (!el) return;

    const backends = this.manager?.getAll() || this.getDefaultBackends();
    el.innerHTML = backends.map(b => `
      <div class="backend-card quantum-card hover-lift ${AppState.activeBackend === b.id ? 'selected' : ''}"
           onclick="App.backend.selectBackend('${b.id}')">
        <div class="backend-header">
          <span class="backend-logo">${b.logo}</span>
          <div>
            <div class="backend-name">${b.name}</div>
            <div class="backend-provider">${b.provider}</div>
          </div>
          <div class="backend-status status-${b.status}">
            <span class="status-dot"></span>${b.status}
          </div>
        </div>
        <div class="backend-stats">
          <div class="bstat"><span class="bstat-val">${b.qubits}</span><span class="bstat-label">Qubits</span></div>
          <div class="bstat"><span class="bstat-val">${b.fidelity}%</span><span class="bstat-label">Fidelity</span></div>
          <div class="bstat"><span class="bstat-val">${b.queue}</span><span class="bstat-label">Queue</span></div>
        </div>
        <div class="backend-type">${b.type}</div>
        <div class="backend-location">📍 ${b.location}</div>
      </div>
    `).join('');
  }

  getDefaultBackends() {
    return [
      { id:'agk_maya', name:'AGK MAYA Q-OS', provider:'AGK Enterprises', qubits:34, type:'Chakra-Quantum', status:'online', queue:0, fidelity:100, location:'India', logo:'🕉' },
      { id:'world_quantum_network', name:'World Quantum Server', provider:'Global Entangled Lattice', qubits:'∞', type:'Omniscient Orchestrator', status:'online', queue:0, fidelity:100, location:'Multiverse', logo:'🌌' },
      { id:'ibm_sherbrooke', name:'IBM Sherbrooke', provider:'IBM Quantum', qubits:127, type:'Superconducting', status:'online', queue:42, fidelity:99.1, location:'New York, USA', logo:'⚛' },
      { id:'ionq_forte', name:'IonQ Forte', provider:'IonQ', qubits:35, type:'Trapped Ion', status:'online', queue:12, fidelity:99.8, location:'Maryland, USA', logo:'🔬' },
      { id:'google_willow', name:'Google Willow', provider:'Google Quantum AI', qubits:105, type:'Superconducting', status:'maintenance', queue:0, fidelity:99.5, location:'Santa Barbara, USA', logo:'🌊' },
      { id:'quantinuum_h2', name:'Quantinuum H2', provider:'Quantinuum', qubits:32, type:'Trapped Ion', status:'online', queue:8, fidelity:99.9, location:'Cambridge, UK', logo:'🏺' },
      { id:'rigetti_aspen', name:'Rigetti Aspen-M3', provider:'Rigetti', qubits:79, type:'Superconducting', status:'online', queue:23, fidelity:97.2, location:'Berkeley, USA', logo:'🔭' },
      { id:'aws_sv1', name:'AWS SV1 Simulator', provider:'Amazon Braket', qubits:34, type:'Simulator', status:'online', queue:0, fidelity:100, location:'US-East-1', logo:'☁' },
      { id:'dwave_advantage', name:'D-Wave Advantage', provider:'D-Wave', qubits:5000, type:'Quantum Annealer', status:'online', queue:3, fidelity:95.0, location:'Burnaby, Canada', logo:'🌀' },
      { id:'xanadu_x8', name:'Xanadu X8', provider:'Xanadu', qubits:8, type:'Photonic', status:'online', queue:1, fidelity:98.5, location:'Toronto, Canada', logo:'💡' },
      { id:'nvidia_cudaq', name:'NVIDIA CUDA-Q', provider:'NVIDIA', qubits:1000, type:'GPU Simulator', status:'online', queue:0, fidelity:100, location:'Santa Clara, USA', logo:'🎮' },
      { id:'classiq_cloud', name:'Classiq Cloud', provider:'Classiq', qubits:50, type:'Hybrid', status:'online', queue:4, fidelity:98.0, location:'Tel Aviv, Israel', logo:'⚙' },
    ];
  }

  selectBackend(id) {
    AppState.activeBackend = id;
    this.manager?.selectBackend(id);
    this.renderBackendGrid();
    const backends = this.getDefaultBackends();
    const b = backends.find(x => x.id === id);
    if (b) {
      document.getElementById('active-backend-name')?.setAttribute('data-name', b.name);
      this.showNotification(`✅ Connected to ${b.name}`, 'success');
    }
  }

  bindSubmitJob() {
    const btn = document.getElementById('btn-submit-job');
    btn?.addEventListener('click', () => this.submitJob());
  }

  async submitJob() {
    const shots = parseInt(document.getElementById('job-shots')?.value || '1024');
    const backend = AppState.activeBackend;

    const jobId = Utils.uuid().substring(0, 8);
    const job = {
      id: jobId,
      backend,
      shots,
      status: 'queued',
      submitted: new Date().toLocaleTimeString(),
      circuit: '34-qubit Chakra Circuit',
      estimated: `${Math.floor(Math.random()*30+10)}s`,
    };

    AppState.jobHistory.unshift(job);
    this.renderJobQueue();
    this.showNotification(`📤 Job ${jobId} submitted to ${backend}`, 'info');

    // Simulate job progression
    setTimeout(() => {
      job.status = 'running';
      this.renderJobQueue();
    }, 2000);

    setTimeout(() => {
      job.status = 'completed';
      job.result = { counts: this.generateMockCounts(34, shots), fidelity: (98+Math.random()*2).toFixed(2) };
      this.renderJobQueue();
      this.onJobComplete(job);
    }, 5000 + Math.random() * 5000);
  }

  async submitCustomJob(circuitName, targetBackend, shots) {
    const jobId = Utils.uuid().substring(0, 8);
    const job = {
      id: jobId,
      backend: targetBackend,
      shots,
      status: 'queued',
      submitted: new Date().toLocaleTimeString(),
      circuit: circuitName,
      estimated: `${Math.floor(Math.random()*10+2)}s`,
    };

    AppState.jobHistory.unshift(job);
    this.renderJobQueue();

    setTimeout(() => {
      job.status = 'running';
      this.renderJobQueue();
    }, 1000);

    setTimeout(() => {
      job.status = 'completed';
      job.result = { fidelity: '100.00' };
      this.renderJobQueue();
      this.showNotification(`🌌 Omniscient execution of "${circuitName}" complete on World Quantum Server`, 'success');
    }, 4000 + Math.random() * 2000);
  }

  generateMockCounts(qubits, shots) {
    const counts = {};
    let remaining = shots;
    const states = Math.min(Math.floor(Math.random() * 8) + 4, 16);
    for (let i = 0; i < states - 1; i++) {
      const state = Array.from({length:qubits}, ()=>Math.round(Math.random())).join('');
      const count = Math.floor(Math.random() * remaining / (states - i));
      if (count > 0) { counts[state] = count; remaining -= count; }
    }
    if (remaining > 0) {
      const state = Array.from({length:qubits}, ()=>Math.round(Math.random())).join('');
      counts[state] = remaining;
    }
    return counts;
  }

  onJobComplete(job) {
    this.showNotification(`✅ Job ${job.id} complete on ${job.backend}`, 'success');
    if (job.result?.counts) App.maya.updateHistogram(job.result.counts);
  }

  renderJobQueue() {
    const el = document.getElementById('job-queue-table');
    if (!el) return;
    el.innerHTML = AppState.jobHistory.slice(0,10).map(job => `
      <tr class="job-row status-${job.status}">
        <td class="job-id">#${job.id}</td>
        <td>${job.backend}</td>
        <td>${job.circuit}</td>
        <td>${job.shots}</td>
        <td><span class="status-badge badge-${job.status}">${job.status}</span></td>
        <td>${job.submitted}</td>
        <td>${job.estimated || job.result?.fidelity+'% fidelity' || '-'}</td>
      </tr>
    `).join('') || '<tr><td colspan="7" class="no-jobs">No jobs submitted yet</td></tr>';
  }

  showNotification(msg, type='info') {
    window.App?.showNotification(msg, type);
  }
}

// ─── Quantum Cryptography Panel ───────────────────────────────────────────────
class CryptoPanel {
  init() {
    this.renderKeyGenDemo();
    this.bindButtons();
  }

  bindButtons() {
    document.getElementById('btn-gen-key')?.addEventListener('click', () => this.generateQKD());
    document.getElementById('btn-bb84')?.addEventListener('click', () => this.runBB84());
    document.getElementById('btn-grover')?.addEventListener('click', () => this.runGrover());
    document.getElementById('btn-shor')?.addEventListener('click', () => this.runShor());
  }

  renderKeyGenDemo() {
    const el = document.getElementById('qkd-visual');
    if (!el) return;
    el.innerHTML = `
      <div class="qkd-nodes">
        <div class="qkd-node" id="alice-node">
          <div class="node-icon">👤 Alice</div>
          <div class="node-label">Quantum Sender</div>
        </div>
        <div class="qkd-channel" id="quantum-channel">
          <div class="photon-stream"></div>
          <div class="channel-label">Quantum Channel (BB84)</div>
        </div>
        <div class="qkd-node" id="bob-node">
          <div class="node-icon">👤 Bob</div>
          <div class="node-label">Quantum Receiver</div>
        </div>
        <div class="qkd-eavesdrop" id="eve-node" style="display:none">
          <div class="node-icon">🕵️ Eve</div>
          <div class="node-label">Eavesdropper Detected!</div>
        </div>
      </div>
      <div class="qkd-result" id="qkd-result"></div>
    `;
  }

  async generateQKD() {
    const resultEl = document.getElementById('qkd-result');
    if (!resultEl) return;

    resultEl.innerHTML = '<div class="crypto-log">🔐 Initializing BB84 Quantum Key Distribution...</div>';
    await Utils.sleep(400);

    const steps = [
      '📡 Alice prepares 256 random qubits in {|0⟩, |1⟩, |+⟩, |-⟩} basis...',
      '🌊 Photons transmitted through quantum channel...',
      '🔬 Bob measures using random basis {Z, X}...',
      '📞 Basis sifting via classical channel...',
      '🔒 Error correction + Privacy amplification...',
      '✅ Secure key established: 128-bit quantum key',
    ];

    for (const step of steps) {
      await Utils.sleep(500);
      resultEl.innerHTML += `<div class="crypto-log">${step}</div>`;
    }

    const key = Array.from({length:32}, () => Math.floor(Math.random()*16).toString(16)).join('');
    resultEl.innerHTML += `<div class="crypto-key">🔑 KEY: <span class="hex-key">${key.match(/.{4}/g).join(' ')}</span></div>`;
    resultEl.innerHTML += `<div class="crypto-success">🛡️ QBER: ${(0.8+Math.random()*1.2).toFixed(2)}% — Channel Secure</div>`;
  }

  async runBB84() { await this.generateQKD(); }

  async runGrover() {
    const resultEl = document.getElementById('qkd-result');
    if (!resultEl) return;
    resultEl.innerHTML = '';
    const N = 1024;
    const steps = Math.ceil(Math.PI/4 * Math.sqrt(N));
    resultEl.innerHTML = `<div class="crypto-log">🔍 Grover's Search Algorithm — N=${N} items</div>`;
    await Utils.sleep(300);
    resultEl.innerHTML += `<div class="crypto-log">⚛️ Classical complexity: O(${N}) = 1,024 steps</div>`;
    resultEl.innerHTML += `<div class="crypto-log">⚡ Quantum complexity: O(√${N}) = ${steps} steps</div>`;
    resultEl.innerHTML += `<div class="crypto-log">🎯 Speedup: ${Math.floor(N/steps)}× faster than classical</div>`;
    await Utils.sleep(400);
    for (let i = 1; i <= steps; i++) {
      await Utils.sleep(100);
      const amp = Math.sin(i * Math.PI / (2*steps));
      resultEl.innerHTML += `<div class="crypto-log">  Iteration ${i}: target amplitude → ${amp.toFixed(4)}</div>`;
    }
    resultEl.innerHTML += `<div class="crypto-success">✅ Target found with probability: ${(Math.sin(steps * Math.PI/(2*steps))**2 * 100).toFixed(1)}%</div>`;
  }

  async runShor() {
    const resultEl = document.getElementById('qkd-result');
    if (!resultEl) return;
    resultEl.innerHTML = '';
    const N = 2048;
    resultEl.innerHTML = `<div class="crypto-log">⚠️ Shor's Factoring Algorithm — N=${N}-bit RSA</div>`;
    await Utils.sleep(300);
    resultEl.innerHTML += `<div class="crypto-log">🔒 Classical: ~10<sup>28</sup> operations (millions of years)</div>`;
    resultEl.innerHTML += `<div class="crypto-log">⚛️ Quantum: O(n³) = manageable</div>`;
    await Utils.sleep(400);
    resultEl.innerHTML += `<div class="crypto-log">💡 Implication: All RSA encryption broken by quantum computers!</div>`;
    resultEl.innerHTML += `<div class="crypto-log">🛡️ Solution: Post-Quantum Cryptography (PQC - NIST standards)</div>`;
    resultEl.innerHTML += `<div class="crypto-log">   • CRYSTALS-Kyber (KEM) — AGK Recommended</div>`;
    resultEl.innerHTML += `<div class="crypto-log">   • CRYSTALS-Dilithium (Signatures)</div>`;
    resultEl.innerHTML += `<div class="crypto-log">   • SPHINCS+ (Hash-based)</div>`;
    resultEl.innerHTML += `<div class="crypto-success">🔐 AGK QNu-style encryption: Quantum-Safe for 2050+</div>`;
  }
}

// ─── Vision Panel ─────────────────────────────────────────────────────────────
class VisionPanel {
  init() {
    this.render100Things();
  }

  render100Things() {
    const el = document.getElementById('vision-grid');
    if (!el) return;

    const items = [
      { cat: 'Science', icon: '🧬', title: 'Simulate protein folding', desc: 'Model molecular interactions at quantum level' },
      { cat: 'Science', icon: '💊', title: 'Drug discovery', desc: 'Simulate drug-molecule interactions' },
      { cat: 'Science', icon: '⚗️', title: 'New materials design', desc: 'High-temperature superconductors' },
      { cat: 'Science', icon: '🌌', title: 'Dark matter simulation', desc: 'Model quantum gravity effects' },
      { cat: 'Science', icon: '🧪', title: 'Chemistry simulation', desc: 'Exact molecular quantum states' },
      { cat: 'AI', icon: '🧠', title: 'Quantum neural networks', desc: 'Exponentially faster ML training' },
      { cat: 'AI', icon: '📊', title: 'Quantum ML classification', desc: 'Amplitude encoding of datasets' },
      { cat: 'AI', icon: '🔮', title: 'Quantum generative AI', desc: 'Quantum GANs and VAEs' },
      { cat: 'AI', icon: '🤖', title: 'Quantum reinforcement learning', desc: 'Faster policy optimization' },
      { cat: 'AI', icon: '👁️', title: 'Quantum computer vision', desc: 'Quantum Fourier image analysis' },
      { cat: 'Crypto', icon: '🔐', title: 'Unbreakable encryption', desc: 'QKD quantum key distribution' },
      { cat: 'Crypto', icon: '🛡️', title: 'Post-quantum security', desc: 'NIST PQC algorithms' },
      { cat: 'Crypto', icon: '🔑', title: 'Blockchain security', desc: 'Quantum-resistant ledgers' },
      { cat: 'Finance', icon: '📈', title: 'Portfolio optimization', desc: 'VQE for risk minimization' },
      { cat: 'Finance', icon: '💹', title: 'Option pricing', desc: 'Quantum Monte Carlo methods' },
      { cat: 'Finance', icon: '🏦', title: 'Fraud detection', desc: 'Quantum anomaly detection' },
      { cat: 'Logistics', icon: '🚚', title: 'Route optimization', desc: 'Quantum TSP solutions' },
      { cat: 'Logistics', icon: '✈️', title: 'Air traffic control', desc: 'Quantum scheduling algorithms' },
      { cat: 'Energy', icon: '⚡', title: 'Grid optimization', desc: 'Quantum power flow analysis' },
      { cat: 'Energy', icon: '☀️', title: 'Solar cell design', desc: 'Quantum photovoltaic simulation' },
      { cat: 'Space', icon: '🚀', title: 'Orbital mechanics', desc: 'Quantum trajectory optimization' },
      { cat: 'Space', icon: '🛸', title: 'Alien signal detection', desc: 'Quantum signal processing' },
      { cat: 'Medicine', icon: '🏥', title: 'Personalized medicine', desc: 'Quantum genomic analysis' },
      { cat: 'Medicine', icon: '🧬', title: 'Cancer diagnosis', desc: 'Quantum pattern recognition' },
      { cat: 'Consciousness', icon: '🕉️', title: 'Quantum consciousness model', desc: 'Penrose-Hameroff simulation (QCRS)' },
      { cat: 'Consciousness', icon: '🧘', title: 'Chakra energy simulation', desc: 'MAYA Q-OS 34-qubit model' },
      { cat: 'Consciousness', icon: '✨', title: 'Quantum healing protocols', desc: 'Quantum biofeedback systems' },
      { cat: 'Climate', icon: '🌍', title: 'Climate modeling', desc: 'Quantum atmospheric simulation' },
      { cat: 'Climate', icon: '🌊', title: 'Ocean current prediction', desc: 'Quantum fluid dynamics' },
      { cat: 'Quantum Comms', icon: '📡', title: 'Quantum internet', desc: 'Entanglement-based networking' },
    ];

    el.innerHTML = items.map((item, i) => `
      <div class="vision-card quantum-card hover-lift animate-fadeInUp" style="animation-delay:${i*0.05}s">
        <div class="vision-num">${String(i+1).padStart(2,'0')}</div>
        <div class="vision-icon">${item.icon}</div>
        <div class="vision-cat badge">${item.cat}</div>
        <div class="vision-title">${item.title}</div>
        <div class="vision-desc">${item.desc}</div>
      </div>
    `).join('');
  }
}

// ─── Stats Counters ────────────────────────────────────────────────────────────
class StatsCounter {
  init() {
    this.animateCounters();
  }

  animateCounters() {
    const counters = document.querySelectorAll('[data-count]');
    counters.forEach(el => {
      const target = parseFloat(el.dataset.count);
      const suffix = el.dataset.suffix || '';
      const duration = 2000;
      const start = performance.now();

      const tick = (now) => {
        const elapsed = now - start;
        const progress = Math.min(elapsed / duration, 1);
        const ease = 1 - Math.pow(1 - progress, 3); // ease-out-cubic
        const current = target * ease;
        el.textContent = (Number.isInteger(target) ? Math.floor(current).toLocaleString() : current.toFixed(1)) + suffix;
        if (progress < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  }
}

// ─── Notification System ───────────────────────────────────────────────────────
class NotificationSystem {
  constructor() {
    this.container = this.createContainer();
  }

  createContainer() {
    const div = document.createElement('div');
    div.id = 'notification-container';
    div.style.cssText = 'position:fixed;top:80px;right:20px;z-index:9999;display:flex;flex-direction:column;gap:10px;pointer-events:none;';
    document.body.appendChild(div);
    return div;
  }

  show(message, type = 'info', duration = 4000) {
    const colors = { success: '#10b981', info: '#06b6d4', error: '#ef4444', warning: '#f59e0b' };
    const icons = { success: '✅', info: 'ℹ️', error: '❌', warning: '⚠️' };

    const notif = document.createElement('div');
    notif.style.cssText = `
      background: rgba(7,15,30,0.95);
      border: 1px solid ${colors[type]}40;
      border-left: 3px solid ${colors[type]};
      color: #f0f4ff;
      padding: 12px 16px;
      border-radius: 8px;
      font-family: 'JetBrains Mono', monospace;
      font-size: 13px;
      backdrop-filter: blur(12px);
      pointer-events: all;
      animation: fadeInUp 0.3s ease;
      box-shadow: 0 4px 20px ${colors[type]}20;
      max-width: 320px;
    `;
    notif.textContent = `${icons[type]} ${message}`;
    this.container.appendChild(notif);

    setTimeout(() => {
      notif.style.opacity = '0';
      notif.style.transform = 'translateX(100%)';
      notif.style.transition = 'all 0.3s ease';
      setTimeout(() => notif.remove(), 300);
    }, duration);
  }
}

// ─── Main App ──────────────────────────────────────────────────────────────────
class QuantumApp {
  constructor() {
    this.particles = null;
    this.nav = null;
    this.maya = null;
    this.backend = null;
    this.crypto = null;
    this.vision = null;
    this.stats = null;
    this.notifications = null;
  }

  async init() {
    console.log('🕉️ AGK QuantumOS — Narayan.ai Quantum Dashboard Initializing...');

    this.notifications = new NotificationSystem();
    this.particles = new ParticleSystem('particle-canvas');
    this.particles.start();

    this.nav = new Navigation();
    this.maya = new MayaController();
    this.backend = new BackendController();
    this.crypto = new CryptoPanel();
    this.vision = new VisionPanel();
    this.stats = new StatsCounter();

    await this.maya.init();
    this.backend.init();
    this.crypto.init();
    this.vision.init();
    this.stats.init();

    this.updateClock();
    setInterval(() => this.updateClock(), 1000);

    this.setupIntersectionObserver();

    console.log('✅ AGK QuantumOS Ready — God-Level Quantum Software Active');
    setTimeout(() => {
      this.showNotification('🕉️ AGK QuantumOS initialized — All systems online', 'success');
    }, 1000);
  }

  selectQubit(id) {
    AppState.selectedQubit = id;
    document.querySelectorAll('.qubit-cell').forEach(c => c.classList.remove('selected'));
    document.querySelector(`.qubit-cell[data-qubit="${id}"]`)?.classList.add('selected');
    if (this.maya?.blochRenderer) {
      const theta = Math.random() * Math.PI;
      const phi = Math.random() * 2 * Math.PI;
      this.maya.blochRenderer.animateTo(theta, phi, 800);
    }
    document.getElementById('selected-qubit-label')?.setAttribute('data-qubit', `Q${id}`);
  }

  updateClock() {
    const el = document.getElementById('quantum-clock');
    if (el) el.textContent = new Date().toLocaleTimeString('en', { hour12: false });
  }

  showNotification(msg, type) {
    this.notifications?.show(msg, type);
  }

  setupIntersectionObserver() {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
        }
      });
    }, { threshold: 0.1 });

    document.querySelectorAll('.animate-on-scroll').forEach(el => observer.observe(el));
  }
}

// ─── Bootstrap ────────────────────────────────────────────────────────────────
const App = new QuantumApp();
document.addEventListener('DOMContentLoaded', () => App.init());

// Global reference for HTML onclick handlers
window.App = App;
