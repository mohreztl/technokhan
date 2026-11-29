# Mobile Hero and PWA Design

## Intent

Rebuild TechnoKhan's hero imagery with Google AI Studio, make the first mobile screen genuinely touch-first, and finish the install/offline PWA experience. The audience is Persian-speaking shoppers comparing original gadgets on phones. The existing brand, catalog, routes and Next.js architecture remain intact.

## Goals

- Keep the headline, primary action and active product visible without horizontal displacement at widths down to 320px.
- Use native swipe/scroll-snap on mobile, direct category controls, 44–48px touch targets and no automatic movement on compact screens.
- Preserve the distinctive 3D shelf on desktop with pause and reduced-motion support.
- Regenerate the six shelf assets and two wide hero assets in Google AI Studio with one coherent art direction; optimize local WebP outputs and retain descriptive Persian alt text.
- Make installation available only when the browser offers a real install path; correct the share-target warning and replace manifest screenshots with captures of the finished UI.
- Verify the production service worker, cached navigations and offline fallback in a real browser.
- Make mobile search reliable: immediate input focus, native Enter submission, accurate `/shop` filtering, recent searches, single navigation, useful empty states and keyboard-safe dismissal.

## Non-goals and anti-goals

- No replacement storefront, new design-system dependency, database migration or checkout redesign.
- No generic static banner that removes category discovery.
- No autoplay, pointer tilt, blurred illegible cards or viewport clipping on mobile.
- No fake install button on unsupported browsers and no claim that images were regenerated if Google authentication is unavailable.
- No caching of mutations, account/private API responses or opaque third-party responses.

## Approaches

1. **Patch only the existing CSS.** Cheap, but leaves automatic motion, oversized mobile scenes and duplicated controls in place.
2. **Replace the shelf with a static hero.** Fast and simple, but loses the category exploration that makes this storefront distinctive.
3. **Adaptive product shelf (selected).** Desktop keeps the cinematic 3D scene; mobile receives a separately tuned native snap track with stable copy and actions. Shared category state drives links, labels and announcements.

## Design system

- Color: `ink #090B0C`, `graphite #111315`, `metal #AEB6B8`, `mist #F3F5EE`, `volt #C8F45A`, `accessible-volt #709800`.
- Type: existing self-hosted Vazirmatn variable, weight 100–900. Mobile headline `clamp(2rem, 8vw, 2.75rem)`, balanced and fully visible; body remains at least 16px where it carries essential information.
- Shape: 18–24px media corners; controls use compact pill geometry only where it communicates a selectable category.
- Motion: native scrolling on mobile; one restrained desktop scene transition. No decorative continuous motion on mobile.
- Signature: precise studio product photography on a graphite shelf, with Volt used as a functional selection/focus accent rather than a decorative wash.

### Compact layout

```text
┌────────────────────────────┐
│ compact storefront header │
├────────────────────────────┤
│ authenticity badge         │
│ گجت درست، انتخاب دقیق.     │
│ short supporting sentence  │
│      product + peek        │
│   category / specification │
│ [view category] [all shop] │
│ swipeable category chips   │
│ shipping / returns         │
└────────────────────────────┘
```

The grid uses `minmax(0, 1fr)` and all grid children may shrink. Height is a minimum, not a clipped fixed height. On short screens content grows vertically instead of hiding actions.

## Image direction

Generate eight new images in Google AI Studio (Nano Banana): six square category shelf images and two 16:10 wide images. Commercial photorealistic product photography, matte graphite and machined metal, restrained Volt rim light, dark seamless studio, large readable product silhouettes, consistent camera height and lighting, no text, logos, watermark, hands, extra accessories or impossible ports. Keep products clear of crop edges and leave useful negative space for RTL overlays.

The implementation accepts local JPEG downloads, converts them to dimension-checked WebP and updates `media-assets.ts` only after visual inspection and uniqueness checks. Existing files are not described as newly generated unless this step actually completes.

## PWA behavior

- Keep the stable manifest ID, RTL metadata, maskable icons and share target; declare its URL-encoded enctype explicitly.
- A custom install button appears only after `beforeinstallprompt` (or a supported native install API) and hides after installation. Cancellation is non-destructive.
- Serwist keeps versioned static assets cache-first and documents network-first with bounded runtime caches and `/~offline` as the navigation fallback.
- Offline UI offers retry, home and catalog actions without perpetual decorative animation.
- Manifest screenshots are captured from the finished UI with development overlays and transient demo notices dismissed.

## Decisions left to the builder

- Exact crop among generated variants, based on product legibility at 280px.
- Minor responsive spacing adjustments after screenshots at 320, 390, 768 and 1280px.
- Whether to keep or replace any existing image only after the new candidate passes visual review.

## Assumptions

- The request for five hours of uninterrupted work opts out of clarification and design-review pauses; implementation proceeds natively in the current workspace.
- No commits, pushes, deployments or package additions are requested.
- Google AI Studio requires an authenticated session. If neither the user's Chrome session nor an authorized API credential is available, image generation remains explicitly blocked while all other work continues.
