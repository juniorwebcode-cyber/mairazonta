import { useEffect, useRef, useState, type CSSProperties } from 'react';

interface CinematicIntroProps {
  storeName: string;
  instagramHandle: string;
  onComplete: () => void;
}

const SCENES = [
  {
    src: '/src/assets/images/mz_campaign_hero_1798653582512.jpg',
    alt: 'Cena 1 — Campanha Maira Zonta Semijoias',
    cls: 'intro-scene-1',
    priority: 'high' as const,
  },
  {
    src: '/src/assets/images/mz_editorial_feature_1798653582769.jpg',
    alt: 'Cena 2 — Coleção Be Life',
    cls: 'intro-scene-2',
    priority: 'auto' as const,
  },
  {
    src: '/src/assets/images/mz_pulseira_riviera_1798653594083.jpg',
    alt: 'Cena 3 — Pulseira Riviera Baguete Cristal',
    cls: 'intro-scene-3',
    priority: 'auto' as const,
  },
  {
    src: '/src/assets/images/mz_colar_gota_nylon_1798653583044.jpg',
    alt: 'Cena 4 — Colar Gota Zircônia Fio de Nylon',
    cls: 'intro-scene-4',
    priority: 'auto' as const,
  },
];

const INTRO_DURATION_MS = 6000;
const EXIT_FADE_MS = 750;

function makeBokehSprite(rgb: string, size = 64): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  if (g) {
    const r = size / 2;
    const grad = g.createRadialGradient(r, r, 0, r, r, r);
    grad.addColorStop(0, `rgba(${rgb}, 0.95)`);
    grad.addColorStop(0.4, `rgba(${rgb}, 0.35)`);
    grad.addColorStop(1, `rgba(${rgb}, 0)`);
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
  }
  return c;
}

export function CinematicIntro({
  storeName,
  instagramHandle,
  onComplete,
}: CinematicIntroProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [exiting, setExiting] = useState(false);
  const [grainBg, setGrainBg] = useState<string>('');
  const doneRef = useRef(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const finish = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    setExiting(true);
    window.setTimeout(() => {
      onCompleteRef.current();
    }, EXIT_FADE_MS);
  };

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const duration = prefersReduced ? 900 : INTRO_DURATION_MS;
    const t = window.setTimeout(finish, duration);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => {
    const c = document.createElement('canvas');
    c.width = 96;
    c.height = 96;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const img = ctx.createImageData(96, 96);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = (Math.random() * 255) | 0;
      img.data[i] = v;
      img.data[i + 1] = v;
      img.data[i + 2] = v;
      img.data[i + 3] = 20;
    }
    ctx.putImageData(img, 0, 0);
    setGrainBg(c.toDataURL('image/png'));
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const prefersReduced =
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const sprites = [
      makeBokehSprite('231, 203, 160'), // champagne gold
      makeBokehSprite('255, 248, 244'), // diamond white
      makeBokehSprite('228, 195, 206'), // signature blush rose
    ];

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const onResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', onResize, { passive: true });

    const count = width < 768 ? 22 : 44;
    const particles = Array.from({ length: count }, (_, i) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      size: i % 8 === 0 ? 22 + Math.random() * 26 : 5 + Math.random() * 11,
      vx: (Math.random() - 0.5) * 0.24,
      vy: -(0.18 + Math.random() * 0.45),
      alpha: i % 8 === 0 ? 0.1 + Math.random() * 0.12 : 0.28 + Math.random() * 0.45,
      phase: Math.random() * Math.PI * 2,
      sprite: sprites[i % sprites.length],
    }));

    let rafId = 0;
    const render = (t: number) => {
      if (!document.hidden) {
        ctx.clearRect(0, 0, width, height);
        for (let i = 0; i < particles.length; i++) {
          const p = particles[i];
          p.x += p.vx + Math.sin(t * 0.0008 + p.phase) * 0.14;
          p.y += p.vy;
          if (p.y < -40) {
            p.y = height + 40;
            p.x = Math.random() * width;
          }
          if (p.x < -40) p.x = width + 40;
          if (p.x > width + 40) p.x = -40;

          ctx.globalAlpha = p.alpha * (0.65 + 0.35 * Math.sin(t * 0.002 + p.phase));
          const half = p.size * 0.5;
          ctx.drawImage(p.sprite, p.x - half, p.y - half, p.size, p.size);
        }
        ctx.globalAlpha = 1;
      }
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
    };
  }, []);

  const titleChars = storeName.split('');

  return (
    <div
      role="presentation"
      aria-label={`Abertura cinematográfica ${storeName}`}
      className={`fixed inset-0 z-[100] w-screen h-[100dvh] bg-[#0B0709] overflow-hidden select-none transition-all duration-[750ms] ease-[cubic-bezier(0.16,1,0.3,1)] ${
        exiting ? 'opacity-0 scale-[1.03] pointer-events-none' : 'opacity-100 scale-100'
      }`}
    >
      {/* 1. Pure GPU cross-fading haute-joaillerie reel */}
      {SCENES.map((scene) => (
        <img
          key={scene.src}
          src={scene.src}
          alt={scene.alt}
          decoding="async"
          fetchPriority={scene.priority}
          referrerPolicy="no-referrer"
          className={`absolute inset-0 w-full h-full object-cover opacity-0 ${scene.cls}`}
        />
      ))}

      {/* 2. Atmospheric vignette */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-[radial-gradient(ellipse_75%_65%_at_50%_50%,transparent_0%,rgba(11,7,9,0.52)_58%,rgba(11,7,9,0.92)_100%)]"
      />

      {/* 3. Volumetric blush-gold light leaks */}
      <div aria-hidden="true" className="absolute -inset-1/3 intro-light-leak pointer-events-none" />
      <div
        aria-hidden="true"
        className="absolute -inset-1/3 intro-light-leak-secondary pointer-events-none"
      />

      {/* 4. Sprite-cached bokeh & diamond-dust particles */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="absolute inset-0 w-full h-full pointer-events-none"
      />

      {/* 5. Zero-cost pre-baked 35mm film grain tile */}
      {grainBg && (
        <div
          aria-hidden="true"
          style={{ backgroundImage: `url(${grainBg})` }}
          className="pointer-events-none absolute inset-0 opacity-60 mix-blend-screen"
        />
      )}

      {/* 6. Anamorphic horizontal champagne lens flare beam */}
      <div
        aria-hidden="true"
        className="intro-flare-beam pointer-events-none absolute left-0 right-0 top-1/2 h-[2px] bg-gradient-to-r from-transparent via-[#F6E4C3] to-transparent"
      />
      <div
        aria-hidden="true"
        className="intro-flare-glow pointer-events-none absolute left-1/2 top-1/2 w-[78vw] h-[22vh] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(231,203,160,0.5)_0%,rgba(110,44,66,0.18)_45%,transparent_75%)]"
      />

      {/* 7. Monumental completely FREE unboxed editorial reveal (NO square, NO circle!) */}
      <div className="relative z-10 w-full h-full flex flex-col items-center justify-center px-5 text-center">
        {/* Delicate free-floating faceted diamond crest inspired by Maira Zonta's logo */}
        <div className="mb-5 intro-crest">
          <svg
            viewBox="0 0 88 64"
            fill="none"
            className="w-16 md:w-20 h-auto text-[#E7CBA0] drop-shadow-[0_0_24px_rgba(231,203,160,0.55)]"
            aria-hidden="true"
          >
            <path d="M18 10 H70 L82 26 L44 58 L6 26 Z" stroke="currentColor" strokeWidth="1.2" />
            <path d="M6 26 H82" stroke="currentColor" strokeWidth="1" />
            <path d="M18 10 L30 26 L44 58 L58 26 L70 10" stroke="currentColor" strokeWidth="0.9" />
            <path d="M30 26 L44 10 L58 26" stroke="currentColor" strokeWidth="0.9" />
          </svg>
        </div>

        {/* Free-floating wordmark with GPU stagger & champagne gold sheen */}
        <h1
          aria-label={storeName}
          className="intro-track font-display font-normal text-[clamp(2.65rem,11.5vw,10.5rem)] leading-[0.94] whitespace-nowrap drop-shadow-[0_14px_40px_rgba(0,0,0,0.6)]"
        >
          {titleChars.map((ch, idx) => {
            const style = {
              '--char-delay': `${1.15 + idx * 0.065}s`,
              '--shimmer-delay': `${1.4 + idx * 0.065}s`,
            } as CSSProperties;
            return (
              <span
                key={`${ch}-${idx}`}
                style={style}
                className="inline-block intro-char intro-gold-shimmer"
              >
                {ch === ' ' ? '\u00A0' : ch}
              </span>
            );
          })}
        </h1>

        {/* Expanding free champagne hairline */}
        <div
          aria-hidden="true"
          className="intro-line w-[min(360px,62vw)] h-[1px] mt-5 mb-5 bg-gradient-to-r from-transparent via-[#E7CBA0] to-transparent origin-center"
        />

        {/* Free-floating couture subtitle */}
        <p className="intro-subtitle max-w-[92vw] text-[11px] sm:text-[13px] md:text-[15px] leading-relaxed tracking-[0.2em] sm:tracking-[0.26em] uppercase text-[#F3E6E2] font-normal">
          Semijoias &nbsp;·&nbsp; Acessórios &nbsp;·&nbsp; {instagramHandle}
        </p>
      </div>

      {/* 8. Subtle golden veil bloom before dissolving into storefront */}
      <div
        aria-hidden="true"
        className="intro-exit-bloom pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,#F6E4C3_0%,rgba(231,203,160,0.22)_45%,transparent_80%)]"
      />

      {/* 9. Unobtrusive top-right skip trigger */}
      <button
        type="button"
        onClick={finish}
        className="nav-link-underline touch-manipulation absolute top-5 right-5 md:top-8 md:right-10 z-20 text-[11px] tracking-[0.18em] uppercase text-[#E7CBA0]/90 hover:text-white transition-colors cursor-pointer py-2 px-1"
      >
        Pular
      </button>

      {/* 10. Slim bottom edge-to-edge progress hairline */}
      <div
        aria-hidden="true"
        className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#FAF7F6]/12 z-20"
      >
        <div className="intro-progress h-full w-full bg-gradient-to-r from-[#6E2C42] via-[#E7CBA0] to-[#FFF2DA] origin-left" />
      </div>
    </div>
  );
}
