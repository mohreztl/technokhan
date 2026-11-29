import { HeroDesktopLoader } from './hero-desktop-loader';
import { HeroMobile } from './hero-mobile';

export function HeroShowcase() {
  return (
    <>
      <div className="lg:hidden"><HeroMobile /></div>
      <HeroDesktopLoader />
    </>
  );
}
