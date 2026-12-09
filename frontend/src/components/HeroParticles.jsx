import { useEffect, useRef } from 'react';

const LINK_DISTANCE = 130;
const REPEL_RADIUS = 140;
const MAX_PARTICLES = 60;
const AREA_PER_PARTICLE = 18000;

/**
 * Lightweight interactive hero background: drifting dots joined by faint lines,
 * pushed away from the cursor. Plain canvas, no library.
 *
 * Renders nothing for reduced motion; pauses when off-screen or in a hidden tab.
 * Colour follows the theme's --color-accent.
 */
const HeroParticles = () => {
    const canvasRef = useRef(null);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;
        const ctx = canvas.getContext('2d');
        if (!ctx) return undefined;

        let width = 0;
        let height = 0;
        let particles = [];
        let frame = 0;
        let running = false;
        let visible = true;
        let color = '15, 118, 110';
        const pointer = { x: -9999, y: -9999 };

        const readColor = () => {
            const value = getComputedStyle(document.documentElement).getPropertyValue('--color-accent').trim();
            const hex = value.match(/^#([0-9a-f]{6})$/i);
            if (hex) {
                const n = parseInt(hex[1], 16);
                color = `${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}`;
            }
        };

        const resize = () => {
            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            const rect = canvas.getBoundingClientRect();
            width = rect.width;
            height = rect.height;
            canvas.width = Math.round(width * dpr);
            canvas.height = Math.round(height * dpr);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            const count = Math.min(MAX_PARTICLES, Math.round((width * height) / AREA_PER_PARTICLE));
            particles = Array.from({ length: count }, () => ({
                x: Math.random() * width,
                y: Math.random() * height,
                vx: (Math.random() - 0.5) * 0.35,
                vy: (Math.random() - 0.5) * 0.35,
                r: 1 + Math.random() * 1.6,
            }));
        };

        const step = () => {
            ctx.clearRect(0, 0, width, height);
            for (const p of particles) {
                const dx = p.x - pointer.x;
                const dy = p.y - pointer.y;
                const dist = Math.hypot(dx, dy);
                if (dist < REPEL_RADIUS && dist > 0) {
                    const force = (1 - dist / REPEL_RADIUS) * 1.6;
                    p.x += (dx / dist) * force;
                    p.y += (dy / dist) * force;
                }
                p.x += p.vx;
                p.y += p.vy;
                if (p.x < 0 || p.x > width) p.vx *= -1;
                if (p.y < 0 || p.y > height) p.vy *= -1;
                p.x = Math.max(0, Math.min(width, p.x));
                p.y = Math.max(0, Math.min(height, p.y));
            }
            for (let i = 0; i < particles.length; i += 1) {
                const a = particles[i];
                for (let j = i + 1; j < particles.length; j += 1) {
                    const b = particles[j];
                    const d = Math.hypot(a.x - b.x, a.y - b.y);
                    if (d < LINK_DISTANCE) {
                        ctx.strokeStyle = `rgba(${color}, ${(1 - d / LINK_DISTANCE) * 0.35})`;
                        ctx.lineWidth = 1;
                        ctx.beginPath();
                        ctx.moveTo(a.x, a.y);
                        ctx.lineTo(b.x, b.y);
                        ctx.stroke();
                    }
                }
            }
            ctx.fillStyle = `rgba(${color}, 0.7)`;
            for (const p of particles) {
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
                ctx.fill();
            }
            frame = requestAnimationFrame(step);
        };

        const start = () => {
            if (running || !visible || document.hidden) return;
            running = true;
            frame = requestAnimationFrame(step);
        };
        const stop = () => {
            running = false;
            cancelAnimationFrame(frame);
        };

        const onPointerMove = (event) => {
            const rect = canvas.getBoundingClientRect();
            pointer.x = event.clientX - rect.left;
            pointer.y = event.clientY - rect.top;
        };
        const onPointerLeave = () => {
            pointer.x = -9999;
            pointer.y = -9999;
        };
        const onVisibility = () => (document.hidden ? stop() : start());

        readColor();
        resize();
        const host = canvas.parentElement;
        host?.addEventListener('pointermove', onPointerMove, { passive: true });
        host?.addEventListener('pointerleave', onPointerLeave);
        document.addEventListener('visibilitychange', onVisibility);
        const resizeObserver = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
        resizeObserver?.observe(canvas);
        // Theme toggles change --color-accent via an attribute/class on <html>.
        const themeObserver = new MutationObserver(readColor);
        themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme', 'style'] });
        const io =
            typeof IntersectionObserver !== 'undefined'
                ? new IntersectionObserver(([entry]) => {
                      visible = entry.isIntersecting;
                      if (visible) start();
                      else stop();
                  })
                : null;
        io?.observe(canvas);
        start();

        return () => {
            stop();
            host?.removeEventListener('pointermove', onPointerMove);
            host?.removeEventListener('pointerleave', onPointerLeave);
            document.removeEventListener('visibilitychange', onVisibility);
            resizeObserver?.disconnect();
            themeObserver.disconnect();
            io?.disconnect();
        };
    }, []);

    return (
        <canvas
            ref={canvasRef}
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -z-10 h-full w-full [mask-image:radial-gradient(ellipse_at_70%_40%,black_30%,transparent_75%)]"
        />
    );
};

export default HeroParticles;
