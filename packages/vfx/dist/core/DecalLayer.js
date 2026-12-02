export class DecalLayer {
    ctx;
    constructor(canvas) {
        this.ctx = canvas ? canvas.getContext('2d') : null;
    }
    stamp(kind, pos, angle, radius) {
        if (!this.ctx)
            return;
        const ctx = this.ctx;
        ctx.save();
        ctx.translate(pos.x, pos.y);
        ctx.rotate(angle);
        switch (kind) {
            case 'scorch': {
                const grad = ctx.createRadialGradient(0, 0, radius * 0.1, 0, 0, radius);
                grad.addColorStop(0, 'rgba(18, 15, 13, 0.72)');
                grad.addColorStop(0.55, 'rgba(32, 26, 22, 0.38)');
                grad.addColorStop(1, 'rgba(18, 15, 13, 0)');
                ctx.fillStyle = grad;
                ctx.beginPath();
                ctx.arc(0, 0, radius, 0, Math.PI * 2);
                ctx.fill();
                break;
            }
            case 'frost': {
                ctx.strokeStyle = 'rgba(215, 226, 232, 0.48)';
                ctx.lineWidth = 1.25;
                for (let i = 0; i < 7; i++) {
                    const a = (i / 7) * Math.PI * 2;
                    const len = radius * (0.55 + (i % 3) * 0.2);
                    ctx.beginPath();
                    ctx.moveTo(0, 0);
                    ctx.lineTo(Math.cos(a) * len, Math.sin(a) * len);
                    ctx.stroke();
                }
                break;
            }
            case 'crater': {
                ctx.strokeStyle = 'rgba(24, 22, 20, 0.55)';
                ctx.lineWidth = 1.5;
                for (let i = 0; i < 6; i++) {
                    const a = (i / 6) * Math.PI * 2 + 0.2;
                    ctx.beginPath();
                    ctx.moveTo(Math.cos(a) * radius * 0.2, Math.sin(a) * radius * 0.2);
                    ctx.lineTo(Math.cos(a + 0.15) * radius, Math.sin(a + 0.15) * radius);
                    ctx.stroke();
                }
                break;
            }
            case 'necrotic': {
                // Dark core stain paired with pale corpse-wax ash rim for dark map visibility
                const grad = ctx.createRadialGradient(0, 0, radius * 0.15, 0, 0, radius);
                grad.addColorStop(0, 'rgba(22, 26, 20, 0.75)');
                grad.addColorStop(0.7, 'rgba(178, 184, 168, 0.32)');
                grad.addColorStop(1, 'rgba(178, 184, 168, 0)');
                ctx.fillStyle = grad;
                ctx.beginPath();
                ctx.arc(0, 0, radius, 0, Math.PI * 2);
                ctx.fill();
                break;
            }
            case 'slash': {
                ctx.strokeStyle = 'rgba(42, 16, 16, 0.65)';
                ctx.lineWidth = 2.5;
                ctx.beginPath();
                ctx.moveTo(-radius * 0.8, 0);
                ctx.lineTo(radius * 0.8, 0);
                ctx.stroke();
                break;
            }
            case 'stain':
            default: {
                ctx.fillStyle = 'rgba(54, 24, 20, 0.42)';
                for (let i = 0; i < 5; i++) {
                    const ox = Math.cos(i * 1.4) * radius * 0.35;
                    const oy = Math.sin(i * 1.4) * radius * 0.35;
                    ctx.beginPath();
                    ctx.arc(ox, oy, radius * (0.15 + (i % 3) * 0.08), 0, Math.PI * 2);
                    ctx.fill();
                }
                break;
            }
        }
        ctx.restore();
    }
    clear() {
        if (!this.ctx)
            return;
        this.ctx.clearRect(0, 0, this.ctx.canvas.width, this.ctx.canvas.height);
    }
}
