import { ArrowRight, ArrowUpRight, MessageCircle } from 'lucide-react';
import { buildWhatsAppDirectUrl, formatBRL } from '../lib/format.ts';
import type { Product, StoreSettings } from '../types.ts';

interface HeroSectionProps {
  settings: StoreSettings;
  spotlightProduct: Product | null;
  onSelectProduct: (product: Product) => void;
}

const MARQUEE_ITEMS = [
  'Coleção Be Life',
  'Banho de Ouro 18k',
  'Pulseira Riviera Baguete',
  'Escapulários com Garantia',
  'Brincos Orgânicos',
  'Lenços de Cetim',
  'Vip Gold @qsbauru',
  'Bazar das Amigas',
];

export function HeroSection({
  settings,
  spotlightProduct,
  onSelectProduct,
}: HeroSectionProps) {
  return (
    <section id="inicio" className="relative bg-[#160F12] text-[#FAF7F6] overflow-hidden">
      {/* Full-bleed luxury haute-joaillerie campaign photography */}
      <div className="relative min-h-[78vh] lg:min-h-[84vh] flex items-end lg:items-center">
        <img
          src="/src/assets/images/mz_campaign_hero_1798653582512.jpg"
          alt="Campanha Maira Zonta Semijoias — Bracelete orgânico ouro 18k, riviera baguete e gotas em zircônia sobre mármore travertino"
          decoding="async"
          fetchPriority="high"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover object-center scale-[1.01] animate-fade-in"
        />

        {/* Dual measured scrim for crisp editorial legibility */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#110B0E]/92 via-[#160F12]/58 to-[#160F12]/16"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#160F12]/85 via-transparent to-[#160F12]/25"
        />

        <div className="relative z-10 w-full max-w-[1360px] mx-auto px-5 md:px-10 py-16 md:py-24 flex flex-col lg:flex-row lg:items-end justify-between gap-12">
          {/* Primary editorial campaign anchor */}
          <div className="max-w-[650px] space-y-7">
            <div className="flex items-center gap-3.5 animate-fade-up">
              <span className="h-[1px] w-10 bg-[#E7CBA0]" aria-hidden="true" />
              <span className="text-[11px] sm:text-[12px] tracking-[0.14em] uppercase text-[#EED9C4] font-normal">
                {settings.storeName} · Semijoias &amp; Acessórios · {settings.instagramHandle}
              </span>
            </div>

            <h1 className="font-display text-[clamp(2.35rem,5.8vw,4.9rem)] font-normal leading-[1.03] tracking-[-0.015em] text-[#FAF7F6] text-balance animate-fade-up-delay-1">
              Brilho que não apaga nem quando o{' '}
              <em className="italic font-normal text-[#E7CBA0]">dia</em> termina.
            </h1>

            <p className="text-[15px] md:text-[16px] text-[#EDE1E3]/90 leading-[1.7] max-w-[500px] font-normal animate-fade-up-delay-2">
              {settings.heroSubtitle}
            </p>

            <div className="flex flex-wrap items-center gap-5 pt-2 animate-fade-up-delay-3">
              <a
                href="#colecao"
                className="group touch-manipulation inline-flex items-center gap-3 px-8 py-3.5 text-[12px] font-medium tracking-[0.09em] uppercase text-[#160F12] bg-[#FAF7F6] hover:bg-[#E7CBA0] transition-colors duration-300 whitespace-nowrap"
              >
                <span>Ver coleção</span>
                <ArrowRight className="w-4 h-4 stroke-[1.6] transition-transform duration-300 group-hover:translate-x-1" />
              </a>

              <a
                href={buildWhatsAppDirectUrl(
                  settings.whatsappNumber,
                  'Olá Maira! Vim pelo site e gostaria de conhecer as semijoias disponíveis.'
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="nav-link-underline touch-manipulation inline-flex items-center gap-2 py-2 text-[13px] font-normal tracking-[0.03em] text-[#FAF7F6]/92 hover:text-[#E7CBA0] transition-colors whitespace-nowrap"
              >
                <MessageCircle className="w-4 h-4 stroke-[1.6]" />
                <span>WhatsApp {settings.whatsappDisplay}</span>
              </a>
            </div>
          </div>

          {/* Minimalist couture campaign piece preview (desktop) */}
          {spotlightProduct && (
            <button
              type="button"
              onClick={() => onSelectProduct(spotlightProduct)}
              className="hidden lg:flex animate-soft-float group items-center gap-4 p-3 pr-5 bg-[#160F12]/80 backdrop-blur-md border border-[#FAF7F6]/18 hover:border-[#E7CBA0]/75 transition-colors text-left cursor-pointer max-w-[315px] shrink-0"
            >
              <div className="w-[74px] h-[94px] overflow-hidden bg-[#261B20] shrink-0">
                <img
                  src={spotlightProduct.imageUrl}
                  alt={spotlightProduct.name}
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
              </div>
              <div className="min-w-0 space-y-1">
                <p className="text-[11px] tracking-[0.12em] uppercase text-[#E7CBA0]">
                  Destaque da Campanha
                </p>
                <p className="font-display text-[19px] leading-snug text-[#FAF7F6] line-clamp-2">
                  {spotlightProduct.name}
                </p>
                <p className="text-[12px] text-[#EED9C4]/90 tabular-nums pt-0.5 inline-flex items-center gap-1.5">
                  <span>{formatBRL(spotlightProduct.priceRetail)}</span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-[#E7CBA0] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </p>
              </div>
            </button>
          )}
        </div>
      </div>

      {/* Full-width quiet brand credentials strip */}
      <div className="border-t border-[#FAF7F6]/12 bg-[#1A1216]">
        <div className="max-w-[1360px] mx-auto px-5 md:px-10 py-6 grid grid-cols-1 sm:grid-cols-3 gap-6 sm:gap-10 divide-y sm:divide-y-0 sm:divide-x divide-[#FAF7F6]/10">
          <div className="pt-2 sm:pt-0">
            <p className="font-display text-2xl text-[#FAF7F6] font-normal tracking-[0.02em]">
              Qualidade &amp; Garantia
            </p>
            <p className="text-[12px] text-[#CCBFC3] mt-0.5">
              Semijoias hipoalergênicas com banho de ouro 18k selecionado
            </p>
          </div>
          <div className="pt-5 sm:pt-0 sm:pl-10">
            <p className="font-display text-2xl text-[#FAF7F6] font-normal tracking-[0.02em]">
              Vip Gold @qsbauru
            </p>
            <p className="text-[12px] text-[#CCBFC3] mt-0.5">
              Coleção Be Life, brincos orgânicos e lenços de cetim
            </p>
          </div>
          <div className="pt-5 sm:pt-0 sm:pl-10">
            <p className="font-display text-2xl text-[#FAF7F6] font-normal tracking-[0.02em]">
              Até 3x no Cartão
            </p>
            <p className="text-[12px] text-[#CCBFC3] mt-0.5">
              Atendimento próximo pelo WhatsApp {settings.whatsappDisplay}
            </p>
          </div>
        </div>
      </div>

      {/* Subtle hairline marquee */}
      <div className="border-t border-[#FAF7F6]/10 bg-[#FAF7F6] text-[#5D4E53] py-3.5 overflow-hidden select-none">
        <div className="animate-marquee flex items-center gap-12 whitespace-nowrap">
          {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((item, idx) => (
            <span
              key={`${item}-${idx}`}
              className="inline-flex items-center gap-12 text-[11px] tracking-[0.14em] uppercase font-normal"
            >
              <span>{item}</span>
              <span aria-hidden="true" className="text-[#B8935A] text-[10px]">
                ◆
              </span>
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
