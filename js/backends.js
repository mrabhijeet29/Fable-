class QuantumBackendManager {
  constructor() {
    this.backends = [
      { id: 'ibm_sherbrooke', name: 'IBM Sherbrooke', provider: 'IBM Quantum', qubits: 127, type: 'Superconducting', status: 'online', queue: 42, fidelity: 99.1, location: 'New York, USA', logo: '⚛' },
      { id: 'ibm_eagle', name: 'IBM Eagle r3', provider: 'IBM Quantum', qubits: 127, type: 'Superconducting', status: 'online', queue: 18, fidelity: 98.7, location: 'New York, USA', logo: '⚛' },
      { id: 'ionq_aria', name: 'IonQ Aria', provider: 'IonQ', qubits: 25, type: 'Trapped Ion', status: 'online', queue: 5, fidelity: 99.9, location: 'Maryland, USA', logo: '🔬' },
      { id: 'ionq_forte', name: 'IonQ Forte', provider: 'IonQ', qubits: 35, type: 'Trapped Ion', status: 'online', queue: 12, fidelity: 99.8, location: 'Maryland, USA', logo: '🔬' },
      { id: 'google_willow', name: 'Google Willow', provider: 'Google Quantum AI', qubits: 105, type: 'Superconducting', status: 'maintenance', queue: 0, fidelity: 99.5, location: 'Santa Barbara, USA', logo: '🌊' },
      { id: 'quantinuum_h2', name: 'Quantinuum H2', provider: 'Quantinuum', qubits: 32, type: 'Trapped Ion', status: 'online', queue: 8, fidelity: 99.9, location: 'Cambridge, UK', logo: '🏺' },
      { id: 'rigetti_aspen', name: 'Rigetti Aspen-M-3', provider: 'Rigetti', qubits: 79, type: 'Superconducting', status: 'online', queue: 23, fidelity: 97.2, location: 'Berkeley, USA', logo: '🔭' },
      { id: 'aws_sv1', name: 'AWS SV1 Simulator', provider: 'Amazon Braket', qubits: 34, type: 'Simulator', status: 'online', queue: 0, fidelity: 100, location: 'US-East-1', logo: '☁' },
      { id: 'dwave_advantage', name: 'D-Wave Advantage', provider: 'D-Wave', qubits: 5000, type: 'Quantum Annealer', status: 'online', queue: 3, fidelity: 95.0, location: 'Burnaby, Canada', logo: '🌊' },
      { id: 'xanadu_x8', name: 'Xanadu X8', provider: 'Xanadu', qubits: 8, type: 'Photonic', status: 'online', queue: 1, fidelity: 98.5, location: 'Toronto, Canada', logo: '💡' },
      { id: 'agk_maya', name: 'AGK MAYA Q-OS', provider: 'AGK Enterprises', qubits: 34, type: 'Chakra-Quantum', status: 'online', queue: 0, fidelity: 100, location: 'India', logo: '🕉' },
      { id: 'world_quantum_network', name: 'World Quantum Server', provider: 'Global Entangled Lattice', qubits: '∞', type: 'Omniscient Orchestrator', status: 'online', queue: 0, fidelity: 100, location: 'Multiverse', logo: '🌌' }
    ];
    this.activeBackendId = 'agk_maya';
    this.listeners = {};
    
    setInterval(() => this.simulateStatusChanges(), 10000);
  }

  getAll() {
    return this.backends;
  }

  selectBackend(id) {
    this.activeBackendId = id;
    this.emit('backend-selected', id);
  }

  on(event, cb) {
    if (!this.listeners[event]) this.listeners[event] = [];
    this.listeners[event].push(cb);
  }

  emit(event, data) {
    if (this.listeners[event]) {
      this.listeners[event].forEach(cb => cb(data));
    }
  }

  simulateStatusChanges() {
    let changed = false;
    this.backends.forEach(b => {
      if (Math.random() > 0.7) {
        b.queue = Math.max(0, b.queue + Math.floor(Math.random() * 11) - 5);
        changed = true;
      }
    });
    if (changed) this.emit('status-changed', null);
  }
}

window.QuantumBackendManager = QuantumBackendManager;
