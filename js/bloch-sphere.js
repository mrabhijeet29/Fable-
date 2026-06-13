class BlochSphereRenderer {
  constructor(canvasId, options) {
    this.canvas = document.getElementById(canvasId);
    if (!this.canvas) return;
    this.ctx = this.canvas.getContext('2d');
    this.size = options.size || 300;
    this.canvas.width = this.size;
    this.canvas.height = this.size;
    
    this.theta = 0;
    this.phi = 0;
    this.spinAngle = 0;
    this.isAnimating = false;
  }

  setFromBloch(x, y, z) {
    this.theta = Math.acos(z);
    this.phi = Math.atan2(y, x);
  }
  
  animateTo(theta, phi, duration) {
    this.theta = theta;
    this.phi = phi;
  }

  startAnimation() {
    this.isAnimating = true;
    this.loop();
  }
  
  stopAnimation() {
    this.isAnimating = false;
  }

  loop() {
    if (!this.isAnimating || !this.ctx) return;
    
    this.ctx.clearRect(0, 0, this.size, this.size);
    const cx = this.size / 2;
    const cy = this.size / 2;
    const r = this.size * 0.4;

    this.spinAngle += 0.01;

    // Draw sphere outline
    this.ctx.beginPath();
    this.ctx.arc(cx, cy, r, 0, 2 * Math.PI);
    this.ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
    this.ctx.lineWidth = 1;
    this.ctx.stroke();

    // Draw equator
    this.ctx.beginPath();
    this.ctx.ellipse(cx, cy, r, r * 0.3, 0, 0, 2 * Math.PI);
    this.ctx.strokeStyle = 'rgba(124, 58, 237, 0.5)';
    this.ctx.stroke();
    
    // Draw state vector
    const x = r * Math.sin(this.theta) * Math.cos(this.phi + this.spinAngle);
    const y = r * Math.cos(this.theta); // simplistic 3d mapping
    const z = r * Math.sin(this.theta) * Math.sin(this.phi + this.spinAngle);
    
    this.ctx.beginPath();
    this.ctx.moveTo(cx, cy);
    this.ctx.lineTo(cx + x, cy - y); // Negative Y for canvas
    this.ctx.strokeStyle = '#06b6d4';
    this.ctx.lineWidth = 3;
    this.ctx.stroke();
    
    // Draw tip dot
    this.ctx.beginPath();
    this.ctx.arc(cx + x, cy - y, 5, 0, 2 * Math.PI);
    this.ctx.fillStyle = '#f59e0b';
    this.ctx.fill();

    requestAnimationFrame(() => this.loop());
  }
}

window.BlochSphereRenderer = BlochSphereRenderer;
