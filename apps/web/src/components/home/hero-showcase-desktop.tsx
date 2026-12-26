'use client';

import * as React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowLeft, ChevronLeft, ChevronRight, Pause, Play, ShieldCheck, Truck, Zap } from 'lucide-react';
import { CATEGORIES, findStoreCategory, toPersianDigits } from '@technokhan/shared';
import { HERO_SHELF_MEDIA } from '@/content/media-assets';
import { useReducedMotion } from '@/lib/hooks/use-reduced-motion';
import { useMediaQuery } from '@/lib/hooks/use-media-query';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { getShelfOffset, shouldAutoplay } from './hero-shelf-utils';
import styles from './hero-showcase.module.css';

const CATEGORY_TAGS: Record<string, string> = {
  chargers: 'GaN / 140W',
  headphones: 'ANC / 60H',
  powerbanks: 'MagSafe / 20K',
  gaming: 'DESK / PRO',
  wearables: 'Ti / GPS',
  cables: 'USB4 / 100W',
};

export function HeroShowcase() {
  const reducedMotion = useReducedMotion();
  const compact = useMediaQuery('(max-width: 1023px)');
  const [active, setActive] = React.useState(0);
  const [settledActive, setSettledActive] = React.useState<number | null>(null);
  const [tilt, setTilt] = React.useState({ x: 0, y: 0 });
  const [paused, setPaused] = React.useState(false);
  const [interacting, setInteracting] = React.useState(false);
  const [inView, setInView] = React.useState(true);
  const [documentHidden, setDocumentHidden] = React.useState(false);
  const heroRef = React.useRef<HTMLElement>(null);
  const shelfRef = React.useRef<HTMLDivElement>(null);
  const activeRef = React.useRef(active);
  const scrollFrameRef = React.useRef<number | null>(null);
  const settleTimerRef = React.useRef<number | null>(null);
  const activeCategory = CATEGORIES[active] ?? CATEGORIES[0]!;
  const resolveSlide = (cat: (typeof CATEGORIES)[number]) => {
    const tax = findStoreCategory(cat.id);
    return {
      slug: tax?.slug ?? cat.id,
      name: tax?.name ?? cat.name,
    };
  };
  const activeSlide = resolveSlide(activeCategory);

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
      settleTimerRef.current = window.setTimeout(() => setSettledActive(next), 460);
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
    if (!shouldAutoplay({ reducedMotion, paused, interacting, inView, documentHidden, compact })) return;
    const timer = window.setInterval(() => selectCategory(active + 1), 5000);
    return () => window.clearInterval(timer);
  }, [active, compact, documentHidden, inView, interacting, paused, reducedMotion, selectCategory]);

  React.useEffect(() => {
    if (!compact) return;
    const frame = window.requestAnimationFrame(() => scrollCategory(activeRef.current, 'instant'));
    return () => window.cancelAnimationFrame(frame);
  }, [compact, scrollCategory]);

  React.useEffect(() => () => {
    if (scrollFrameRef.current !== null) window.cancelAnimationFrame(scrollFrameRef.current);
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

  const rotateX = reducedMotion || compact ? 12 : 12 + tilt.y * 4;
  const rotateY = reducedMotion || compact ? 0 : tilt.x * 7;

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (reducedMotion || compact) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - 0.5;
    const y = (event.clientY - rect.top) / rect.height - 0.5;
    setTilt({ x, y });
  };

  const settledCategory = settledActive === null ? null : CATEGORIES[settledActive];

  return (
    <section
      ref={heroRef}
      className={styles.hero}
      aria-label="ویترین قفسه تکنو خان"
      aria-roledescription="carousel"
      onMouseEnter={() => setInteracting(true)}
      onMouseLeave={() => setInteracting(false)}
      onFocusCapture={() => setInteracting(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setInteracting(false);
      }}
    >
      <div className={styles.ambientOrbA} aria-hidden="true" />
      <div className={styles.ambientOrbB} aria-hidden="true" />
      <div className={styles.backdropWord} aria-hidden="true">TECHNOKHAN</div>

      <header className={styles.header}>
        <Badge variant="original" className="border-[#c8f45a]/30 bg-white/10 text-white backdrop-blur-md">
          <span className="size-1.5 rounded-full bg-[#c8f45a] shadow-[0_0_8px_#c8f45a]" aria-hidden="true" />
          <ShieldCheck className="size-3.5 text-[#c8f45a]" aria-hidden="true" /> ضمانت اصالت و بررسی سریال
        </Badge>
        <h1 className={styles.title}>گجت درست، انتخاب دقیق.</h1>
        <p className={styles.lead}>منتخب گجت‌های اورجینال؛ با گارانتی معتبر و ارسال سریع.</p>
      </header>

      <div className={styles.scene} onPointerMove={handlePointerMove} onPointerLeave={() => setTilt({ x: 0, y: 0 })}>
        <div className={styles.floor} aria-hidden="true" />
        <div
          ref={shelfRef}
          className={styles.shelf}
          style={{ '--rx': `${rotateX}deg`, '--ry': `${rotateY}deg` } as React.CSSProperties}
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
          <div className={`${styles.rail} ${styles.railTop}`} aria-hidden="true" />
          <div className={`${styles.rail} ${styles.railBottom}`} aria-hidden="true" />
          <div className={`${styles.support} ${styles.supportStart}`} aria-hidden="true" />
          <div className={`${styles.support} ${styles.supportEnd}`} aria-hidden="true" />

          {CATEGORIES.map((category, index) => {
            const offset = getShelfOffset(index, active, CATEGORIES.length);
            const distance = Math.abs(offset);
            const media = HERO_SHELF_MEDIA[category.id as keyof typeof HERO_SHELF_MEDIA];
            const itemStyle = {
              '--x': `${offset * 225}px`,
              '--y': `${distance * 16}px`,
              '--z': `${distance * -95}px`,
              '--ry': `${offset * -13}deg`,
              '--scale': `${distance === 0 ? 1 : 0.82}`,
              zIndex: 20 - distance,
              opacity: distance > 2 ? 0.34 : 1,
              filter: distance > 0 ? `blur(${Math.min(2.4, distance * 0.85)}px)` : undefined,
            } as React.CSSProperties;

            const slide = resolveSlide(category);
            return (
              <div
                key={category.id}
                data-shelf-index={index}
                role="group"
                aria-roledescription="slide"
                aria-label={`${toPersianDigits(index + 1)} از ${toPersianDigits(CATEGORIES.length)}: ${slide.name}`}
                className={`${styles.item} ${offset === 0 ? styles.itemActive : ''}`}
                style={itemStyle}
              >
                <Link
                  href={`/category/${slide.slug}`}
                  aria-label={`مشاهده دسته ${slide.name} با مشخصه ${CATEGORY_TAGS[category.id] ?? 'TECH'}`}
                  aria-current={offset === 0 ? 'true' : undefined}
                  className={styles.cardLink}
                >
                  <span className={styles.hanger} aria-hidden="true" />
                  <span className={styles.card}>
                    <Image
                      src={media.src}
                      alt={media.alt}
                      width={media.width}
                      height={media.height}
                      loading={index === 0 ? 'eager' : 'lazy'}
                      fetchPriority={index === 0 ? 'high' : 'low'}
                      sizes="(max-width: 1023px) 72vw, 205px"
                    />
                    <span className={styles.tag} dir="ltr">{CATEGORY_TAGS[category.id] ?? 'TECH'}</span>
                    <span className={styles.name}>{slide.name}</span>
                  </span>
                </Link>
              </div>
            );
          })}
        </div>

        <button type="button" className={`${styles.nav} ${styles.navPrev}`} aria-label="دسته قبلی" onClick={() => selectCategory(active - 1)}>
          <ChevronRight className="size-5" aria-hidden="true" />
        </button>
        <button type="button" className={`${styles.nav} ${styles.navNext}`} aria-label="دسته بعدی" onClick={() => selectCategory(active + 1)}>
          <ChevronLeft className="size-5" aria-hidden="true" />
        </button>
      </div>

      <div className={styles.actions}>
        <Button
          asChild
          size="lg"
          className="volt-sheen border border-[#c8f45a] bg-[#c8f45a] font-black text-[#111315] shadow-[0_14px_32px_-10px_rgba(200,244,90,0.48)] transition-[transform,box-shadow,background-color] duration-200 hover:-translate-y-0.5 hover:bg-[#d8ff72] hover:text-[#090b0c] hover:shadow-[0_18px_40px_-8px_rgba(200,244,90,0.62)]"
        >
          <Link href={`/category/${activeSlide.slug}`}>دیدن {activeSlide.name} <ArrowLeft className="size-4" aria-hidden="true" /></Link>
        </Button>
        <Button asChild size="lg" variant="glass" className="border-white/25 bg-white/12 text-white backdrop-blur-xl transition-[transform,background-color] duration-200 hover:-translate-y-0.5 hover:bg-white/20">
          <Link href="/shop?inStock=true">کالاهای آماده ارسال</Link>
        </Button>
      </div>

      <div className={styles.controlBar}>
        <span className={styles.slideCounter} dir="ltr" aria-hidden="true">
          <span className={styles.slideCounterCurrent}>{toPersianDigits(String(active + 1).padStart(2, '0'))}</span>
          <span className="opacity-35">/</span>
          <span className="opacity-55">{toPersianDigits(String(CATEGORIES.length).padStart(2, '0'))}</span>
        </span>
        <div className={styles.controls} role="group" aria-label="انتخاب دسته روی قفسه">
          {CATEGORIES.map((category, index) => {
            const slide = resolveSlide(category);
            return (
              <button
                key={category.id}
                type="button"
                aria-pressed={index === active}
                className={`${styles.control} ${index === active ? styles.controlActive : ''}`}
                onClick={() => selectCategory(index)}
              >
                {slide.name}
              </button>
            );
          })}
        </div>
        {!reducedMotion && !compact && (
          <button type="button" className={styles.playback} aria-label={paused ? 'ادامه حرکت خودکار اسلایدر' : 'توقف حرکت خودکار اسلایدر'} onClick={() => setPaused((value) => !value)}>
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
