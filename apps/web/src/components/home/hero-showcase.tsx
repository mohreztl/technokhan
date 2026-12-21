import { HeroDesktopLoader } from './hero-desktop-loader';

/** Responsive hero entry point: renders strictly one hero tree & one H1 across SSR, mobile, and desktop. */
export function HeroShowcase() {
  return <HeroDesktopLoader />;
}
