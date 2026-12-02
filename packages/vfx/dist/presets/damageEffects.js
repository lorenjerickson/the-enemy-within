const randRange = (min, max) => min + Math.random() * (max - min);
export const DAMAGE_IMPACT_HANDLERS = {
    bludgeoning: ({ target, angle, unit, intensity, particles, decals }) => {
        decals.stamp('crater', target, angle, unit * 0.45 * intensity);
        const count = Math.round(14 * intensity);
        for (let i = 0; i < count; i++) {
            const a = randRange(0, Math.PI * 2);
            const spd = randRange(0.8, 2.4) * unit;
            particles.spawn({
                x: target.x,
                y: target.y,
                vx: Math.cos(a) * spd,
                vy: Math.sin(a) * spd,
                life: randRange(0.35, 0.65),
                sizeStart: unit * 0.08,
                sizeEnd: unit * 0.22,
                color: '#8c857b',
                alphaStart: 0.55,
                shape: 'smoke',
            });
        }
    },
    piercing: ({ target, angle, unit, intensity, particles, decals }) => {
        decals.stamp('stain', target, angle, unit * 0.3 * intensity);
        const count = Math.round(10 * intensity);
        for (let i = 0; i < count; i++) {
            const spread = angle + randRange(-0.35, 0.35);
            const spd = randRange(1.8, 4.2) * unit;
            particles.spawn({
                x: target.x,
                y: target.y,
                vx: Math.cos(spread) * spd,
                vy: Math.sin(spread) * spd,
                life: randRange(0.2, 0.4),
                sizeStart: 2.2,
                sizeEnd: 0.5,
                color: '#7a221d',
                shape: 'spark',
            });
        }
    },
    slashing: ({ target, angle, unit, intensity, particles, decals }) => {
        decals.stamp('slash', target, angle + Math.PI * 0.5, unit * 0.5 * intensity);
        const count = Math.round(12 * intensity);
        for (let i = 0; i < count; i++) {
            const a = angle + randRange(-1.1, 1.1);
            const spd = randRange(1.2, 3.0) * unit;
            particles.spawn({
                x: target.x,
                y: target.y,
                vx: Math.cos(a) * spd,
                vy: Math.sin(a) * spd,
                life: randRange(0.25, 0.45),
                sizeStart: 2.5,
                sizeEnd: 0.5,
                color: '#b8b2a6',
                shape: 'spark',
            });
        }
    },
    fire: ({ target, angle, unit, intensity, particles, decals }) => {
        decals.stamp('scorch', target, angle, unit * 0.55 * intensity);
        const count = Math.round(18 * intensity);
        for (let i = 0; i < count; i++) {
            const a = randRange(0, Math.PI * 2);
            const spd = randRange(0.6, 2.2) * unit;
            particles.spawn({
                x: target.x,
                y: target.y,
                vx: Math.cos(a) * spd,
                vy: Math.sin(a) * spd - unit * 0.3,
                life: randRange(0.4, 0.8),
                sizeStart: unit * 0.06,
                sizeEnd: unit * 0.24,
                color: i % 3 === 0 ? '#d97b29' : '#262220',
                alphaStart: 0.75,
                shape: 'smoke',
            });
        }
    },
    lightning: ({ target, unit, intensity, particles }) => {
        const count = Math.round(16 * intensity);
        for (let i = 0; i < count; i++) {
            const a = randRange(0, Math.PI * 2);
            const spd = randRange(2.2, 5.0) * unit;
            particles.spawn({
                x: target.x,
                y: target.y,
                vx: Math.cos(a) * spd,
                vy: Math.sin(a) * spd,
                life: randRange(0.15, 0.32),
                sizeStart: 2.4,
                sizeEnd: 0.4,
                color: '#c7dcff',
                composite: 'screen',
                shape: 'spark',
            });
        }
    },
    cold: ({ target, angle, unit, intensity, particles, decals }) => {
        decals.stamp('frost', target, angle, unit * 0.55 * intensity);
        const count = Math.round(14 * intensity);
        for (let i = 0; i < count; i++) {
            const a = randRange(0, Math.PI * 2);
            const spd = randRange(0.5, 1.6) * unit;
            particles.spawn({
                x: target.x,
                y: target.y,
                vx: Math.cos(a) * spd,
                vy: Math.sin(a) * spd,
                life: randRange(0.45, 0.85),
                sizeStart: unit * 0.09,
                sizeEnd: unit * 0.26,
                color: '#cfdbe0',
                alphaStart: 0.45,
                shape: 'smoke',
            });
        }
    },
    acid: ({ target, angle, unit, intensity, particles, decals }) => {
        decals.stamp('scorch', target, angle, unit * 0.42 * intensity);
        const count = Math.round(15 * intensity);
        for (let i = 0; i < count; i++) {
            const a = randRange(0, Math.PI * 2);
            const spd = randRange(0.6, 1.9) * unit;
            particles.spawn({
                x: target.x,
                y: target.y,
                vx: Math.cos(a) * spd,
                vy: Math.sin(a) * spd,
                life: randRange(0.35, 0.65),
                sizeStart: 3.2,
                sizeEnd: 0.8,
                color: i % 2 === 0 ? '#7d8c3a' : '#4e6338',
                alphaStart: 0.8,
                shape: 'circle',
            });
        }
    },
    poison: ({ target, unit, intensity, particles }) => {
        const count = Math.round(14 * intensity);
        for (let i = 0; i < count; i++) {
            const a = randRange(0, Math.PI * 2);
            const spd = randRange(0.4, 1.4) * unit;
            particles.spawn({
                x: target.x,
                y: target.y,
                vx: Math.cos(a) * spd,
                vy: Math.sin(a) * spd,
                life: randRange(0.5, 0.9),
                sizeStart: unit * 0.08,
                sizeEnd: unit * 0.22,
                color: '#5f7349',
                alphaStart: 0.55,
                shape: 'smoke',
            });
        }
    },
    necrotic: ({ target, angle, unit, intensity, particles, decals }) => {
        decals.stamp('necrotic', target, angle, unit * 0.5 * intensity);
        const count = Math.round(16 * intensity);
        for (let i = 0; i < count; i++) {
            const a = randRange(0, Math.PI * 2);
            const spd = randRange(0.4, 1.5) * unit;
            particles.spawn({
                x: target.x,
                y: target.y,
                vx: Math.cos(a) * spd,
                vy: Math.sin(a) * spd - unit * 0.15,
                life: randRange(0.55, 0.95),
                sizeStart: unit * 0.05,
                sizeEnd: unit * 0.18,
                color: i % 3 === 0 ? '#d8dec8' : '#9ca38e',
                alphaStart: 0.72,
                shape: 'smoke',
            });
        }
    },
    radiant: ({ target, unit, intensity, particles }) => {
        particles.spawn({
            x: target.x,
            y: target.y,
            vx: 0,
            vy: 0,
            life: 0.22,
            sizeStart: unit * 0.1,
            sizeEnd: unit * 0.65 * intensity,
            color: '#f5ebd6',
            alphaStart: 0.85,
            composite: 'screen',
            shape: 'ring',
        });
        const count = Math.round(14 * intensity);
        for (let i = 0; i < count; i++) {
            const a = randRange(0, Math.PI * 2);
            const spd = randRange(1.5, 3.8) * unit;
            particles.spawn({
                x: target.x,
                y: target.y,
                vx: Math.cos(a) * spd,
                vy: Math.sin(a) * spd,
                life: randRange(0.25, 0.5),
                sizeStart: 2.2,
                sizeEnd: 0.3,
                color: '#f0dfb4',
                composite: 'screen',
                shape: 'spark',
            });
        }
    },
    thunder: ({ target, unit, intensity, particles }) => {
        for (let r = 0; r < 2; r++) {
            particles.spawn({
                x: target.x,
                y: target.y,
                vx: 0,
                vy: 0,
                life: 0.32 + r * 0.1,
                sizeStart: unit * 0.08,
                sizeEnd: unit * (0.75 + r * 0.25) * intensity,
                color: '#b8c2c7',
                alphaStart: 0.65,
                shape: 'ring',
            });
        }
    },
    force: ({ target, unit, intensity, particles }) => {
        particles.spawn({
            x: target.x,
            y: target.y,
            vx: 0,
            vy: 0,
            life: 0.28,
            sizeStart: unit * 0.12,
            sizeEnd: unit * 0.8 * intensity,
            color: '#9aa7b0',
            alphaStart: 0.7,
            shape: 'ring',
        });
    },
    psychic: ({ target, unit, intensity, particles }) => {
        for (let i = 0; i < 3; i++) {
            const ox = randRange(-6, 6);
            const oy = randRange(-6, 6);
            particles.spawn({
                x: target.x + ox,
                y: target.y + oy,
                vx: -ox * 2,
                vy: -oy * 2,
                life: 0.45,
                sizeStart: unit * 0.25,
                sizeEnd: unit * 0.45 * intensity,
                color: i % 2 === 0 ? '#a89eb0' : '#4a4152',
                alphaStart: 0.55,
                shape: 'ring',
            });
        }
    },
};
