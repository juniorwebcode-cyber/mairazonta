import { Menu, ShoppingBag, X } from 'lucide-react';
import { useEffect, useState } from 'react';

interface HeaderProps {
  storeName: string;
  bagCount: number;
  onOpenBag: () => void;
}

const NAV_LINKS = [
  { href: '#categorias', label: 'Coleções' },
  { href: '#colecao', label: 'Catálogo' },
  { href: '#bazar', label: 'Bazar' },
  { href: '#guia', label: 'Cuidados' },
  { href: '#clientes', label: 'Clientes' },
];

export function Header({ storeName, bagCount, onOpenBag }: HeaderProps) {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header
      className={`sticky top-0 z-30 transition-colors duration-250 border-b ${
        scrolled
          ? 'bg-[#FAF7F6]/96 backdrop-blur-md border-[#E0D2D6] shadow-[0_8px_28px_rgba(22,15,18,0.06)]'
          : 'bg-[#FAF7F6]/94 backdrop-blur-sm border-[#E5DADE]'
      }`}
    >
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 md:px-10 h-[68px] md:h-[78px] flex items-center justify-between gap-3 sm:gap-6">
        {/* Zone 1: Official Maira Zonta diamond-M logo cleanly before serif wordmark */}
        <a
          href="#inicio"
          onClick={() => setMenuOpen(false)}
          className="group inline-flex items-center gap-2.5 sm:gap-3.5 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#6E2C42] pr-1 touch-manipulation"
          aria-label={`${storeName} Semijoias — Início`}
        >
          <span className="relative w-10 h-10 sm:w-11 sm:h-11 rounded-full overflow-hidden bg-[#F6F2F3] ring-1 ring-[#DECAD1] flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-105">
            <img
              src="/assets/products/logo-maira-zonta.png"
              alt={`Logotipo oficial ${storeName} Semijoias`}
              fetchPriority="high"
              decoding="async"
              className="w-full h-full object-contain p-0.5"
            />
          </span>
          <span className="flex flex-col leading-none">
            <span className="font-display text-[22px] sm:text-[26px] md:text-[29px] font-medium tracking-[0.03em] text-[#1C1417] group-hover:text-[#6E2C42] transition-colors leading-none">
              {storeName}
            </span>
            <span className="text-[9px] sm:text-[10px] tracking-[0.22em] uppercase text-[#9A7481] mt-0.5">
              Semijoias
            </span>
          </span>
        </a>

        {/* Zone 2: 5 concise single-line luxury editorial navigation links */}
        <nav className="hidden md:flex items-center gap-7 lg:gap-9 text-[13px] font-normal tracking-[0.04em] text-[#5D4E53]">
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="nav-link-underline hover:text-[#1C1417] transition-colors whitespace-nowrap shrink-0"
            >
              {link.label}
            </a>
          ))}
        </nav>

        {/* Zone 3: Sharp architectural bag trigger + responsive mobile drawer toggle */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenBag}
            className="touch-manipulation inline-flex items-center gap-2 px-3.5 sm:px-5 py-2.5 text-[11px] sm:text-[12px] font-medium tracking-[0.06em] uppercase text-[#FAF7F6] bg-[#160F12] hover:bg-[#6E2C42] transition-colors duration-250 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ShoppingBag className="w-3.5 h-3.5 stroke-[1.75]" />
            <span className="tabular-nums hidden sm:inline">Sacola ({bagCount})</span>
            <span className="tabular-nums sm:hidden">({bagCount})</span>
          </button>

          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-label={menuOpen ? 'Fechar menu' : 'Abrir menu de navegação'}
            aria-expanded={menuOpen}
            className="md:hidden touch-manipulation w-10 h-10 flex items-center justify-center border border-[#E0D2D6] bg-white text-[#1C1417] hover:border-[#6E2C42] hover:text-[#6E2C42] transition-colors cursor-pointer shrink-0"
          >
            {menuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Responsive mobile slide-down navigation drawer */}
      {menuOpen && (
        <nav
          aria-label="Menu mobile"
          className="md:hidden border-t border-[#E5DADE] bg-[#FAF7F6] animate-fade-in"
        >
          <div className="px-5 py-4 flex flex-col divide-y divide-[#ECE1E5]">
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setMenuOpen(false)}
                className="touch-manipulation py-3.5 text-[13px] tracking-[0.08em] uppercase text-[#1C1417] hover:text-[#6E2C42] transition-colors"
              >
                {link.label}
              </a>
            ))}
          </div>
        </nav>
      )}
    </header>
  );
}
