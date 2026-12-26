'use client';

import * as React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowLeft, ChevronLeft, ChevronRight, Pause, Play, ShieldCheck, Sparkles, Truck, Zap } from 'lucide-react';
import { CATEGORIES, findStoreCategory, toPersianDigits } from '@technokhan/shared';
import { HERO_SHELF_MEDIA } from '@/content/media-assets';
import { useReducedMotion } from '@/lib/hooks/use-reduced-motion';
import { useMediaQuery } from '@/lib/hooks/use-media-query';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { getShelfOffset, shouldAutoplay } from './hero-shelf-utils';
import styles from './hero-showcase.module.css';

interface SlideVisualMeta {
  tag: string;
  backdrop: string;
  accent: string;
  accentRgb: string;
}

const SLIDE_META: Record<string, SlideVisualMeta> = {
  chargers: {
    tag: 'GaN / 140W',
    backdrop: 'GAN 140W',
    accent: '#c8f45a',
    accentRgb: '200, 244, 90',
  },
  headphones: {
    tag: 'ANC / 60H',
    backdrop: 'ANC AUDIO',
    accent: '#b7f774',
    accentRgb: '183, 247, 116',
  },
  powerbanks: {
    tag: 'MagSafe / 20K',
    backdrop: 'MAGSAFE 20K',
    accent: '#d6f979',
    accentRgb: '214, 249, 121',
  },
  gaming: {
    tag: 'DESK / PRO',
    backdrop: 'PRO DESK',
    accent: '#9cf56a',
    accentRgb: '156, 245, 106',
  },
  wearables: {
    tag: 'Ti / GPS',
    backdrop: 'TITANIUM',
    accent: '#d9f460',
    accentRgb: '217, 244, 96',
  },
  cables: {
    tag: 'USB4 / 100W',
    backdrop: 'USB4 PRO',
    accent: '#a9f37c',
    accentRgb: '169, 243, 124',
  },
};

const AUTOPLAY_MS = 5200;

export function HeroShowcase() {
  const reducedMotion = useReducedMotion();
  const compact = useMediaQuery('(max-width: 1023px)');
  const [active, setActive] = React.useState(0);
  const [settledActive, setSettledActive] = React.useState<number | null>(null);
  const [paused, setPaused] = React.useState(false);
  const [interacting, setInteracting] = React.useState(false);
  const [inView, setInView] = React.useState(true);
  const [documentHidden, setDocumentHidden] = React.useState(false);
  const heroRef = React.useRef<HTMLElement>(null);
  const sceneRef = React.useRef<HTMLDivElement>(null);
  const shelfRef = React.useRef<HTMLDivElement>(null);
  const activeRef = React.useRef(active);
  const scrollFrameRef = React.useRef<number | null>(null);
  const pointerFrameRef = React.useRef<number | null>(null);
  const settleTimerRef = React.useRef<number | null>(null);

  const activeCategory = CATEGORIES[active] ?? CATEGORIES[0]!;
  const activeMeta = SLIDE_META[activeCategory.id] ?? SLIDE_META.chargers!;

  const resolveSlide = (cat: (typeof CATEGORIES)[number]) => {
    const tax = findStoreCategory(cat.id);
    return {
      slug: tax?.slug ?? cat.id,
      name: tax?.name ?? cat.name,
      description: cat.description,
    };
  };
  const activeSlide = resolveSlide(activeCategory);

  const autoplayActive = shouldAutoplay({
    reducedMotion,
    paused,
    interacting,
    inView,
    documentHidden,
    compact,
  });

  const updateActive = React.useCallback((index: number) => {
    activeRef.current = index;
    setActive(index);
  }, []);

  const scrollCategory = React.useCallback((index: number, behavior?: ScrollBehavior) => {
    const shelf = shelfRef.current;
    const item = shelf?.querySelector<HTMLElement>(`[data-shelf-index="${index}"]`);
    if (!shelf || !item) return;
    const shelfRect = shelf.getBoundingClientRect();
    const itemRect = item.getBoundingClientRect();
    const offset = itemRect.left - shelfRect.left - (shelfRect.width - itemRect.width) / 2;
    shelf.scrollBy({ left: offset, behavior: behavior ?? (reducedMotion ? 'instant' : 'smooth') });
  }, [reducedMotion]);

  const selectCategory = React.useCallback((index: number) => {
    const next = ((index % CATEGORIES.length) + CATEGORIES.length) % CATEGORIES.length;
    updateActive(next);
    if (compact) scrollCategory(next);
    else {
      if (settleTimerRef.current !== null) window.clearTimeout(settleTimerRef.current);
      settleTimerRef.current = window.setTimeout(() => setSettledActive(next), 520);
    }
  }, [compact, scrollCategory, updateActive]);

  React.useEffect(() => {
    const hero = heroRef.current;
    if (!hero || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(([entry]) => setInView(entry?.isIntersecting ?? false), { threshold: 0.2 });
    observer.observe(hero);
    return () => observer.disconnect();
  }, []);

  React.useEffect(() => {
    const updateVisibility = () => setDocumentHidden(document.hidden);
    updateVisibility();
    document.addEventListener('visibilitychange', updateVisibility);
    return () => document.removeEventListener('visibilitychange', updateVisibility);
  }, []);

  React.useEffect(() => {
    if (!autoplayActive) return;
    const timer = window.setInterval(() => selectCategory(activeRef.current + 1), AUTOPLAY_MS);
    return () => window.clearInterval(timer);
  }, [autoplayActive, active, selectCategory]);

  React.useEffect(() => {
    if (!compact) return;
    const frame = window.requestAnimationFrame(() => scrollCategory(activeRef.current, 'instant'));
    return () => window.cancelAnimationFrame(frame);
  }, [compact, scrollCategory]);

  React.useEffect(() => () => {
    if (scrollFrameRef.current !== null) window.cancelAnimationFrame(scrollFrameRef.current);
    if (pointerFrameRef.current !== null) window.cancelAnimationFrame(pointerFrameRef.current);
    if (settleTimerRef.current !== null) window.clearTimeout(settleTimerRef.current);
  }, []);

  const handleShelfScroll = () => {
    if (!compact || scrollFrameRef.current !== null) return;
    if (settleTimerRef.current !== null) window.clearTimeout(settleTimerRef.current);
    scrollFrameRef.current = window.requestAnimationFrame(() => {
      scrollFrameRef.current = null;
      const shelf = shelfRef.current;
      if (!shelf) return;
      const shelfRect = shelf.getBoundingClientRect();
      const center = shelfRect.left + shelfRect.width / 2;
      let nearest = activeRef.current;
      let distance = Number.POSITIVE_INFINITY;
      shelf.querySelectorAll<HTMLElement>('[data-shelf-index]').forEach((item) => {
        const rect = item.getBoundingClientRect();
        const nextDistance = Math.abs(rect.left + rect.width / 2 - center);
        if (nextDistance < distance) {
          distance = nextDistance;
          nearest = Number(item.dataset.shelfIndex);
        }
      });
      if (activeRef.current !== nearest) updateActive(nearest);
      if (settleTimerRef.current !== null) window.clearTimeout(settleTimerRef.current);
      settleTimerRef.current = window.setTimeout(() => setSettledActive(activeRef.current), 180);
    });
  };

  /** Zero-rerender GPU pointer parallax & studio cursor spotlight. */
  const applyPointerVars = React.useCallback((nx: number, ny: number, pxPct: number, pyPct: number, activePointer: boolean) => {
    const hero = heroRef.current;
    const scene = sceneRef.current;
    const shelf = shelfRef.current;
    if (hero) {
      hero.style.setProperty('--px', nx.toFixed(3));
      hero.style.setProperty('--py', ny.toFixed(3));
    }
    if (scene) {
      scene.style.setProperty('--mx', `${pxPct.toFixed(1)}%`);
      scene.style.setProperty('--my', `${pyPct.toFixed(1)}%`);
      scene.style.setProperty('--glow-opacity', activePointer ? '1' : '0');
    }
    if (shelf) {
      const rx = 9 + ny * -4.5;
      const ry = nx * 8;
      shelf.style.setProperty('--rx', `${rx.toFixed(2)}deg`);
      shelf.style.setProperty('--ry', `${ry.toFixed(2)}deg`);
    }
  }, []);

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (reducedMotion || compact) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const relX = (event.clientX - rect.left) / rect.width;
    const relY = (event.clientY - rect.top) / rect.height;
    const nx = Math.max(-0.5, Math.min(0.5, relX - 0.5)) * 2;
    const ny = Math.max(-0.5, Math.min(0.5, relY - 0.5)) * 2;
    if (pointerFrameRef.current !== null) window.cancelAnimationFrame(pointerFrameRef.current);
    pointerFrameRef.current = window.requestAnimationFrame(() => {
      pointerFrameRef.current = null;
      applyPointerVars(nx, ny, relX * 100, relY * 100, true);
    });
  };

  const handlePointerLeave = () => {
    if (pointerFrameRef.current !== null) {
      window.cancelAnimationFrame(pointerFrameRef.current);
      pointerFrameRef.current = null;
    }
    applyPointerVars(0, 0, 50, 48, false);
  };

  const settledCategory = settledActive === null ? null : CATEGORIES[settledActive];

  return (
    <section
      ref={heroRef}
      className={styles.hero}
      style={{
        '--hero-accent': activeMeta.accent,
        '--hero-accent-rgb': activeMeta.accentRgb,
        '--autoplay-ms': `${AUTOPLAY_MS}ms`,
      } as React.CSSProperties}
      aria-label="ویترین قفسه تکنو خان"
      aria-roledescription="carousel"
      onMouseEnter={() => setInteracting(true)}
      onMouseLeave={() => setInteracting(false)}
      onFocusCapture={() => setInteracting(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setInteracting(false);
      }}
    >
      {/* Dynamic studio ambient lighting & overhead spotlight cone */}
      <div className={styles.spotlightBeam} aria-hidden="true" />
      <div className={styles.ambientOrbA} aria-hidden="true" />
      <div className={styles.ambientOrbB} aria-hidden="true" />
      <div className={styles.ambientOrbC} aria-hidden="true" />
      <div className={styles.backdropWord} aria-hidden="true">TECHNOKHAN</div>
      <div key={activeMeta.backdrop} className={styles.backdropSpec} aria-hidden="true">
        {activeMeta.backdrop}
      </div>

      <header className={styles.header}>
        <Badge variant="original" className="border-[#c8f45a]/35 bg-white/10 px-3.5 py-1 text-white shadow-[0_8px_24px_-12px_rgba(200,244,90,0.45)] backdrop-blur-md">
          <span className="relative flex size-2" aria-hidden="true">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#c8f45a] opacity-75" />
            <span className="relative inline-flex size-2 rounded-full bg-[#c8f45a]" />
          </span>
          <ShieldCheck className="size-3.5 text-[#c8f45a]" aria-hidden="true" />
          ضمانت اصالت و بررسی سریال
        </Badge>
        <h1 className={styles.title}>
          گجت درست، <span className={styles.titleAccent}>انتخاب دقیق.</span>
        </h1>
        <p key={activeCategory.id} className={styles.lead}>
          <span className={styles.leadCategory}>{activeSlide.name}:</span> {activeSlide.description}
        </p>
      </header>

      <div
        ref={sceneRef}
        className={styles.scene}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
      >
        <div className={styles.cursorGlow} aria-hidden="true" />
        <div className={styles.floor} aria-hidden="true" />
        <div className={styles.stageRing} aria-hidden="true" />

        <div
          ref={shelfRef}
          className={styles.shelf}
          role="region"
          aria-label="اسلایدهای دسته‌بندی"
          tabIndex={0}
          onScroll={handleShelfScroll}
          onKeyDown={(event) => {
            if (event.key === 'ArrowLeft') {
              event.preventDefault();
              selectCategory(active + 1);
            } else if (event.key === 'ArrowRight') {
              event.preventDefault();
              selectCategory(active - 1);
            }
          }}
        >
          <div className={`${styles.rail} ${styles.railTop}`} aria-hidden="true">
            <span className={styles.railBeam} />
          </div>
          <div className={`${styles.rail} ${styles.railBottom}`} aria-hidden="true" />
          <div className={`${styles.support} ${styles.supportStart}`} aria-hidden="true" />
          <div className={`${styles.support} ${styles.supportEnd}`} aria-hidden="true" />

          {CATEGORIES.map((category, index) => {
            const offset = getShelfOffset(index, active, CATEGORIES.length);
            const distance = Math.abs(offset);
            const isActive = offset === 0;
            const media = HERO_SHELF_MEDIA[category.id as keyof typeof HERO_SHELF_MEDIA];
            const meta = SLIDE_META[category.id] ?? SLIDE_META.chargers!;

            const spreadMult =
              distance === 0 ? 0 : distance === 1 ? offset * 1.0 : distance === 2 ? offset * 0.92 : offset * 0.82;
            const yOffset = distance === 0 ? 0 : distance === 1 ? 22 : distance === 2 ? 40 : 56;
            const zOffset = distance === 0 ? 140 : distance === 1 ? 45 : distance === 2 ? 6 : -80;
            const rotateYVal = distance === 0 ? 0 : distance === 1 ? offset * -17 : offset * -24;
            const scaleVal = distance === 0 ? 0.99 : distance === 1 ? 0.78 : distance === 2 ? 0.62 : 0.5;
            const opacityVal = distance === 0 ? 1 : distance === 1 ? 0.88 : distance === 2 ? 0.46 : 0;
            const blurVal = distance === 0 ? 0 : distance === 1 ? 0.5 : 1.9;

            const itemStyle = {
              '--x-mult': spreadMult,
              '--y': `${yOffset}px`,
              '--z': `${zOffset}px`,
              '--ry': `${rotateYVal}deg`,
              '--scale': `${scaleVal}`,
              zIndex: 25 - distance * 4,
              opacity: opacityVal,
              filter: blurVal > 0 ? `blur(${blurVal}px)` : undefined,
            } as React.CSSProperties;

            const slide = resolveSlide(category);
            const eagerLoad = index === 0 || index === 1 || index === CATEGORIES.length - 1;

            return (
              <div
                key={category.id}
                data-shelf-index={index}
                role="group"
                aria-roledescription="slide"
                aria-label={`${toPersianDigits(index + 1)} از ${toPersianDigits(CATEGORIES.length)}: ${slide.name}`}
                className={`${styles.item} ${isActive ? styles.itemActive : styles.itemSide} ${distance > 2 ? styles.itemHidden : ''}`}
                style={itemStyle}
              >
                <div className={styles.cardFloat}>
                  <Link
                    href={`/category/${slide.slug}`}
                    aria-label={
                      isActive
                        ? `مشاهده دسته ${slide.name} با مشخصه ${meta.tag}`
                        : `تمرکز روی دسته ${slide.name}`
                    }
                    aria-current={isActive ? 'true' : undefined}
                    className={styles.cardLink}
                    onClick={(event) => {
                      if (!compact && !isActive) {
                        event.preventDefault();
                        event.stopPropagation();
                        selectCategory(index);
                      }
                    }}
                  >
                    <span className={styles.hanger} aria-hidden="true" />
                    <span className={styles.cardFrame}>
                      <span className={styles.card}>
                        <span className={styles.imageViewport}>
                          <Image
                            src={media.src}
                            alt={media.alt}
                            width={media.width}
                            height={media.height}
                            quality={82}
                            loading={eagerLoad ? 'eager' : 'lazy'}
                            fetchPriority={index === 0 ? 'high' : 'auto'}
                            sizes="(max-width: 1023px) 72vw, (max-width: 1280px) 384px, 440px"
                            className={styles.cardImage}
                          />
                        </span>
                        <span className={styles.cardVignette} aria-hidden="true" />
                        <span className={styles.cardSpecular} aria-hidden="true" />
                        <span className={styles.cardGlint} aria-hidden="true" />

                        <span className={styles.topHud}>
                          <span className={styles.tag} dir="ltr">
                            <span className={styles.tagDot} aria-hidden="true" />
                            {meta.tag}
                          </span>
                          {isActive && (
                            <span className={styles.featuredBadge}>
                              <Sparkles className="size-3 text-[#c8f45a]" aria-hidden="true" />
                              منتخب
                            </span>
                          )}
                        </span>

                        <span className={styles.bottomHud}>
                          <span className={styles.name}>{slide.name}</span>
                          {isActive && (
                            <span className={styles.exploreCue} aria-hidden="true">
                              مشاهده
                              <ArrowLeft className="size-3.5" />
                            </span>
                          )}
                        </span>
                      </span>
                    </span>
                  </Link>
                  <span className={styles.cardShadow} aria-hidden="true" />
                </div>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          className={`${styles.nav} ${styles.navPrev}`}
          aria-label="دسته قبلی"
          onClick={() => selectCategory(active - 1)}
        >
          <ChevronRight className="size-5" aria-hidden="true" />
        </button>
        <button
          type="button"
          className={`${styles.nav} ${styles.navNext}`}
          aria-label="دسته بعدی"
          onClick={() => selectCategory(active + 1)}
        >
          <ChevronLeft className="size-5" aria-hidden="true" />
        </button>
      </div>

      <div className={styles.actions}>
        <Button
          asChild
          size="lg"
          className="volt-sheen border border-[#c8f45a] bg-[#c8f45a] px-6 font-black text-[#111315] shadow-[0_14px_34px_-10px_rgba(200,244,90,0.52)] transition-[transform,box-shadow,background-color] duration-200 hover:-translate-y-0.5 hover:bg-[#d8ff72] hover:text-[#090b0c] hover:shadow-[0_20px_44px_-8px_rgba(200,244,90,0.68)]"
        >
          <Link href={`/category/${activeSlide.slug}`}>
            دیدن {activeSlide.name}
            <ArrowLeft className="size-4" aria-hidden="true" />
          </Link>
        </Button>
        <Button
          asChild
          size="lg"
          variant="glass"
          className="border-white/25 bg-white/10 text-white backdrop-blur-xl transition-[transform,background-color,border-color] duration-200 hover:-translate-y-0.5 hover:border-white/40 hover:bg-white/18"
        >
          <Link href="/shop?inStock=true">کالاهای آماده ارسال</Link>
        </Button>
      </div>

      <div className={styles.controlBar}>
        <span className={styles.slideCounter} dir="ltr" aria-hidden="true">
          <span key={active} className={styles.slideCounterCurrent}>
            {toPersianDigits(String(active + 1).padStart(2, '0'))}
          </span>
          <span className="opacity-35">/</span>
          <span className="opacity-55">{toPersianDigits(String(CATEGORIES.length).padStart(2, '0'))}</span>
        </span>

        <div className={styles.controls} role="group" aria-label="انتخاب دسته روی قفسه">
          {CATEGORIES.map((category, index) => {
            const slide = resolveSlide(category);
            const isCurrent = index === active;
            return (
              <button
                key={category.id}
                type="button"
                aria-pressed={isCurrent}
                className={`${styles.control} ${isCurrent ? styles.controlActive : ''}`}
                onClick={() => selectCategory(index)}
              >
                <span className={styles.controlLabel}>{slide.name}</span>
                {isCurrent && autoplayActive && (
                  <span
                    key={`progress-${active}`}
                    className={styles.controlProgress}
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>

        {!reducedMotion && !compact && (
          <button
            type="button"
            className={styles.playback}
            aria-label={paused ? 'ادامه حرکت خودکار اسلایدر' : 'توقف حرکت خودکار اسلایدر'}
            onClick={() => setPaused((value) => !value)}
          >
            {paused ? <Play className="size-4" aria-hidden="true" /> : <Pause className="size-4" aria-hidden="true" />}
            <span>{paused ? 'ادامه' : 'توقف'}</span>
          </button>
        )}
      </div>

      <div className={styles.trust}>
        <span><Truck className="size-4 text-[#c8f45a]" aria-hidden="true" /> ارسال سریع با رهگیری</span>
        <span><Zap className="size-4 text-[#c8f45a]" aria-hidden="true" /> ۷ روز فرصت بازگشت</span>
      </div>

      <p className="sr-only" style={{ position: 'fixed', insetInlineStart: 0, bottom: 0 }} role="status" aria-live="polite" aria-atomic="true">
        {settledCategory ? `${settledCategory.name}، ${toPersianDigits((settledActive ?? 0) + 1)} از ${toPersianDigits(CATEGORIES.length)}` : ''}
      </p>
    </section>
  );
}
