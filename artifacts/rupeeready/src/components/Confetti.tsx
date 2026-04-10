import { useEffect, useRef, useCallback } from "react";

const COLORS = ["#7c3aed", "#4f46e5", "#10b981", "#f59e0b", "#ec4899", "#06b6d4", "#8b5cf6", "#34d399"];

interface Particle {
  x: number; y: number;
  vx: number; vy: number;
  size: number; color: string;
  rotation: number; rotationSpeed: number;
  opacity: number;
}

export function useConfetti() {
  const fireRef = useRef<() => void>(() => {});
  const fire = useCallback(() => fireRef.current?.(), []);
  return { fire, fireRef };
}

export function ConfettiCanvas({ fireRef }: { fireRef: React.MutableRefObject<() => void> }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let particles: Particle[] = [];
    let animId = 0;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener("resize", resize);

    const launch = () => {
      cancelAnimationFrame(animId);
      particles = Array.from({ length: 180 }, () => ({
        x: Math.random() * canvas.width,
        y: -20 - Math.random() * 100,
        vx: (Math.random() - 0.5) * 8,
        vy: Math.random() * 6 + 1,
        size: Math.random() * 9 + 5,
        color: COLORS[Math.floor(Math.random() * COLORS.length)],
        rotation: Math.random() * Math.PI * 2,
        rotationSpeed: (Math.random() - 0.5) * 0.25,
        opacity: 1,
      }));

      const draw = () => {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        let alive = false;
        particles.forEach(p => {
          p.x += p.vx;
          p.y += p.vy;
          p.vy += 0.12;
          p.vx *= 0.99;
          p.rotation += p.rotationSpeed;
          p.opacity -= 0.007;
          if (p.opacity > 0 && p.y < canvas.height + 30) {
            alive = true;
            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate(p.rotation);
            ctx.globalAlpha = Math.max(0, p.opacity);
            ctx.fillStyle = p.color;
            ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
            ctx.restore();
          }
        });
        if (alive) animId = requestAnimationFrame(draw);
        else ctx.clearRect(0, 0, canvas.width, canvas.height);
      };
      draw();
    };

    fireRef.current = launch;
    return () => { cancelAnimationFrame(animId); window.removeEventListener("resize", resize); };
  }, [fireRef]);

  return <canvas ref={canvasRef} className="fixed inset-0 pointer-events-none z-[999]" style={{ width: "100vw", height: "100vh" }} />;
}
