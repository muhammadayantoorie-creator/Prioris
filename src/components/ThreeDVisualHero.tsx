import React, { useEffect, useRef } from 'react';
import { useTheme } from '../lib/theme';

interface Point3D {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  radius: number;
}

export const ThreeDVisualHero: React.FC<{
  title?: string;
  subtitle?: string;
  badge?: string;
  children?: React.ReactNode;
}> = ({
  title = "Next-Gen Educational Intelligence",
  subtitle = "100% Air-Gapped Local Gemma 4 Engine & Cloud Synthesis with 3D Visual Field",
  badge = "AIR-GAPPED 3D ENGINE",
  children
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { isDark, themePalette } = useTheme();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animationFrameId: number;
    let width = (canvas.width = canvas.parentElement?.clientWidth || 800);
    let height = (canvas.height = canvas.parentElement?.clientHeight || 300);

    const handleResize = () => {
      if (!canvas || !canvas.parentElement) return;
      width = canvas.width = canvas.parentElement.clientWidth;
      height = canvas.height = canvas.parentElement.clientHeight;
    };

    window.addEventListener('resize', handleResize);

    // Mouse interactive coordinates
    let mouseX = 0;
    let mouseY = 0;
    let targetMouseX = 0;
    let targetMouseY = 0;

    const handleMouseMove = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      targetMouseX = (e.clientX - rect.left - width / 2) * 0.8;
      targetMouseY = (e.clientY - rect.top - height / 2) * 0.8;
    };

    canvas.parentElement?.addEventListener('mousemove', handleMouseMove);

    // Generate 3D point cloud field
    const numPoints = 45;
    const points: Point3D[] = [];
    const focalLength = 350;

    for (let i = 0; i < numPoints; i++) {
      points.push({
        x: (Math.random() - 0.5) * 600,
        y: (Math.random() - 0.5) * 400,
        z: (Math.random() - 0.5) * 500,
        vx: (Math.random() - 0.5) * 0.8,
        vy: (Math.random() - 0.5) * 0.8,
        vz: (Math.random() - 0.5) * 0.8,
        radius: Math.random() * 2.5 + 1.5,
      });
    }

    // 3D Polyhedron / Icosahedron wireframe vertices
    const phi = (1 + Math.sqrt(5)) / 2;
    const scale = 75;
    const rawVertices = [
      [-1, phi, 0], [1, phi, 0], [-1, -phi, 0], [1, -phi, 0],
      [0, -1, phi], [0, 1, phi], [0, -1, -phi], [0, 1, -phi],
      [phi, 0, -1], [phi, 0, 1], [-phi, 0, -1], [-phi, 0, 1]
    ].map(v => ({
      x: v[0] * scale * 0.5,
      y: v[1] * scale * 0.5,
      z: v[2] * scale * 0.5
    }));

    const edges = [
      [0, 11], [0, 5], [0, 1], [0, 7], [0, 10],
      [1, 5], [1, 9], [1, 8], [1, 7],
      [2, 10], [2, 11], [2, 4], [2, 6],
      [3, 8], [3, 9], [3, 4], [3, 6],
      [4, 5], [4, 9], [4, 11],
      [5, 9], [6, 7], [6, 8], [6, 10],
      [7, 8], [7, 10], [8, 9], [10, 11]
    ];

    let rotX = 0;
    let rotY = 0;
    let rotZ = 0;

    const render = () => {
      // Smooth mouse lerp
      mouseX += (targetMouseX - mouseX) * 0.05;
      mouseY += (targetMouseY - mouseY) * 0.05;

      rotX += 0.008;
      rotY += 0.012;
      rotZ += 0.004;

      ctx.clearRect(0, 0, width, height);

      // Color scheme according to theme
      let primaryHue = 240; // Indigo
      let accentHue = 160;  // Emerald

      if (themePalette === 'emerald' || themePalette === 'lime') {
        primaryHue = 160;
        accentHue = 200;
      } else if (themePalette === 'violet') {
        primaryHue = 270;
        accentHue = 330;
      } else if (themePalette === 'amber' || themePalette === 'aureolin') {
        primaryHue = 38;
        accentHue = 240;
      }

      const primaryColor = isDark
        ? `hsla(${primaryHue}, 85%, 65%, `
        : `hsla(${primaryHue}, 75%, 45%, `;
      const accentColor = isDark
        ? `hsla(${accentHue}, 80%, 60%, `
        : `hsla(${accentHue}, 70%, 40%, `;

      // Draw 3D wireframe polyhedra on right side
      const centerX = width > 768 ? width * 0.78 : width * 0.5;
      const centerY = height * 0.5;

      const cosX = Math.cos(rotX + mouseY * 0.002);
      const sinX = Math.sin(rotX + mouseY * 0.002);
      const cosY = Math.cos(rotY + mouseX * 0.002);
      const sinY = Math.sin(rotY + mouseX * 0.002);

      const transformedVertices = rawVertices.map(v => {
        // Rotate Y
        let x1 = v.x * cosY - v.z * sinY;
        let z1 = v.z * cosY + v.x * sinY;

        // Rotate X
        let y2 = v.y * cosX - z1 * sinX;
        let z2 = z1 * cosX + v.y * sinX;

        const pScale = focalLength / (focalLength + z2 + 200);
        return {
          px: centerX + x1 * pScale,
          py: centerY + y2 * pScale,
          z: z2,
          scale: pScale
        };
      });

      // Render 3D Edges
      ctx.lineWidth = 1.5;
      edges.forEach(([i1, i2]) => {
        const v1 = transformedVertices[i1];
        const v2 = transformedVertices[i2];

        const avgZ = (v1.z + v2.z) / 2;
        const opacity = Math.max(0.1, Math.min(0.85, (avgZ + 150) / 300));

        const gradient = ctx.createLinearGradient(v1.px, v1.py, v2.px, v2.py);
        gradient.addColorStop(0, `${primaryColor}${opacity})`);
        gradient.addColorStop(1, `${accentColor}${opacity})`);

        ctx.strokeStyle = gradient;
        ctx.beginPath();
        ctx.moveTo(v1.px, v1.py);
        ctx.lineTo(v2.px, v2.py);
        ctx.stroke();
      });

      // Render 3D Vertices with glow
      transformedVertices.forEach(v => {
        const opacity = Math.max(0.2, Math.min(1, (v.z + 150) / 300));
        ctx.fillStyle = `${accentColor}${opacity})`;
        ctx.beginPath();
        ctx.arc(v.px, v.py, 3.5 * v.scale, 0, Math.PI * 2);
        ctx.fill();

        // Glow ring
        ctx.strokeStyle = `${primaryColor}${opacity * 0.4})`;
        ctx.beginPath();
        ctx.arc(v.px, v.py, 8 * v.scale, 0, Math.PI * 2);
        ctx.stroke();
      });

      // Render Floating 3D Star Particle Cloud
      points.forEach((p, idx) => {
        p.x += p.vx;
        p.y += p.vy;
        p.z += p.vz;

        if (p.x < -350 || p.x > 350) p.vx *= -1;
        if (p.y < -200 || p.y > 200) p.vy *= -1;
        if (p.z < -250 || p.z > 250) p.vz *= -1;

        const pScale = focalLength / (focalLength + p.z + 300);
        const px = width / 2 + (p.x + mouseX * 0.3) * pScale;
        const py = height / 2 + (p.y + mouseY * 0.3) * pScale;

        const opacity = Math.max(0.1, Math.min(0.7, (p.z + 250) / 500));

        ctx.fillStyle = idx % 2 === 0 ? `${primaryColor}${opacity})` : `${accentColor}${opacity})`;
        ctx.beginPath();
        ctx.arc(px, py, p.radius * pScale, 0, Math.PI * 2);
        ctx.fill();

        // Draw distance lines between close points
        for (let j = idx + 1; j < points.length; j++) {
          const p2 = points[j];
          const dx = p.x - p2.x;
          const dy = p.y - p2.y;
          const dz = p.z - p2.z;
          const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);

          if (dist < 120) {
            const p2Scale = focalLength / (focalLength + p2.z + 300);
            const p2x = width / 2 + (p2.x + mouseX * 0.3) * p2Scale;
            const p2y = height / 2 + (p2.y + mouseY * 0.3) * p2Scale;

            const lineOpacity = (1 - dist / 120) * 0.25;
            ctx.strokeStyle = `${primaryColor}${lineOpacity})`;
            ctx.lineWidth = 0.8;
            ctx.beginPath();
            ctx.moveTo(px, py);
            ctx.lineTo(p2x, p2y);
            ctx.stroke();
          }
        }
      });

      animationFrameId = requestAnimationFrame(render);
    };

    render();

    return () => {
      cancelAnimationFrame(animationFrameId);
      window.removeEventListener('resize', handleResize);
      canvas.parentElement?.removeEventListener('mousemove', handleMouseMove);
    };
  }, [isDark, themePalette]);

  return (
    <div className="relative overflow-hidden rounded-3xl bg-surface/80 dark:bg-surface-container/80 border border-outline-variant/40 shadow-xl p-6 md:p-8 backdrop-blur-xl transition-all">
      {/* Interactive 3D Canvas Background */}
      <div className="absolute inset-0 pointer-events-auto z-0 opacity-80">
        <canvas ref={canvasRef} className="w-full h-full block" />
      </div>

      {/* Ambient Gradient Glow overlay */}
      <div className="absolute -top-24 -right-24 w-96 h-96 bg-primary/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-24 -left-24 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

      {/* Foreground Content */}
      <div className="relative z-10 max-w-2xl space-y-4">
        {badge && (
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-primary/10 border border-primary/20 text-primary text-xs font-black uppercase tracking-wider backdrop-blur-md">
            <span className="w-2 h-2 rounded-full bg-primary animate-ping" />
            <span>{badge}</span>
          </div>
        )}

        <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-on-surface tracking-tight leading-tight">
          {title}
        </h1>

        <p className="text-xs sm:text-sm text-on-surface-variant font-medium leading-relaxed max-w-xl">
          {subtitle}
        </p>

        {children && <div className="pt-2">{children}</div>}
      </div>
    </div>
  );
};

export default ThreeDVisualHero;
