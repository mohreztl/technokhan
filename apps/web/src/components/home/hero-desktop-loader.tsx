'use client';

import dynamic from 'next/dynamic';
import { useMediaQuery } from '@/lib/hooks/use-media-query';
import { HeroMobile } from './hero-mobile';

const DesktopHero = dynamic(() => import('./hero-showcase-desktop').then((module) => module.HeroShowcase), {
  ssr: false,
  loading: () => <HeroMobile />,
});

export function HeroDesktopLoader() {
  const desktop = useMediaQuery('(min-width: 1024px)');
  return <div className="hidden lg:block">{desktop ? <DesktopHero /> : <HeroMobile />}</div>;
}
