# Mobile Hero and PWA Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver a production-quality mobile-first hero and complete the install/offline PWA while integrating newly generated Google AI Studio imagery when an authenticated session is available.

**Architecture:** One React client component owns category state; desktop transforms render the established 3D shelf while mobile uses a native snap track. Serwist remains the PWA runtime, with a small capability-driven install control and a static validated manifest.

**Tech Stack:** Next.js 16, React 19, TypeScript, CSS Modules, Tailwind 4, Serwist 9, Node test runner, Playwright/browser verification, Sharp for downloaded assets.

**Spec:** `docs/superpowers/specs/2026-11-27-mobile-hero-pwa-design.md`

## Global Constraints

- No new runtime dependency, database migration, commit, push or deployment.
- Preserve Vazirmatn, graphite/Volt branding, existing category routes and desktop shelf identity.
- Mobile autoplay is off; all touch controls are at least 44px with at least 8px separation.
- Only the initial hero image is eager/high priority; other shelf images are lazy/low priority.
- Do not claim regenerated AI Studio assets unless new files were actually generated and visually reviewed.
- Follow the existing Next.js 16 documentation and run focused checks after each red/green cycle.

## Review Focus

- RTL intrinsic sizing must not push the heading or actions outside a 320–390px viewport; cover with browser geometry assertions.
- Direct swiping, chips and previous/next controls must update the same active category; cover pure autoplay tests and browser interactions.
- Short viewports and enlarged text must grow the hero rather than clip content; cover 320×568 and browser text scaling checks.
- Unsupported installation must render no dead control; cover with browser checks before and after a synthetic install prompt.
- Offline fallback must be a real production service-worker response, not a development simulation; cover after `next build && serwist build` against `next start`.
- Missing or duplicate downloaded assets must fail validation; extend the existing media manifest tests without changing its 30-asset contract.

---

### Task 1: Hero behavior and mobile structure

**Files:**
- Modify: `apps/web/src/components/home/hero-shelf-utils.ts`
- Test: `apps/web/src/components/home/hero-shelf-utils.test.ts`
- Modify: `apps/web/src/components/home/hero-showcase.tsx`
- Modify: `apps/web/src/components/home/hero-showcase.module.css`
- Modify: `apps/web/src/app/layout.tsx`
- Modify: `apps/web/src/app/globals.css`
- Modify: `apps/web/src/components/organisms/navbar.tsx`
- Modify: `apps/web/src/components/organisms/mobile-tab-bar.tsx`

**Interfaces:**
- Consumes: `useMediaQuery`, `useReducedMotion`, existing `HERO_SHELF_MEDIA` and `CATEGORIES`.
- Produces: `AutoplayState.compact: boolean`; native mobile selection synchronized with the same active category used by desktop.

- [ ] Add failing tests proving `shouldAutoplay` returns false when `compact` is true and preserves all existing visibility/interaction rules.
- [ ] Run `pnpm --filter web exec tsx --test src/components/home/hero-shelf-utils.test.ts`; confirm RED on the missing compact behavior.
- [ ] Implement `compact` in the pure guard and run the focused test to GREEN.
- [ ] Restructure the hero with slide groups, a labeled native scroll region, polite settled-slide status, direct category buttons and no compact autoplay. Keep exactly one eager/high-priority initial image.
- [ ] Constrain grid intrinsic sizing, use growable dynamic viewport minimum heights, center a large active card with a visible next-card peek, and provide 44–48px targets plus safe-area padding.
- [ ] Reduce the compact global header to 64px, preserve desktop dimensions, and correct tab-bar/main scroll padding so fixed UI cannot obscure focused content.
- [ ] Run web tests, type-check and lint; inspect geometry and screenshots at 320×568, 390×844, 768×1024 and 1280×800.

### Task 2: Google AI Studio assets

**Files:**
- Replace after verified generation: `apps/web/public/images/hero-shelf/*.webp`
- Replace after verified generation: `apps/web/public/images/hero/*.webp`
- Modify only if dimensions/content change: `apps/web/src/content/media-assets.ts`
- Test: `apps/web/src/content/media-assets.test.ts`

**Interfaces:**
- Consumes: the eight art-directed prompts in the design spec and JPEG downloads from an authenticated Google AI Studio session.
- Produces: eight unique, dimension-checked local WebP assets with accurate Persian alt text.

- [ ] Connect to Google AI Studio in the user's authenticated Chrome session; if unavailable, record the blocker and continue to Task 3 without substituting another generator.
- [ ] Generate six square and two 16:10 candidates; inspect full-size renders for product identity, crop, artifacts, text and lighting consistency.
- [ ] Convert accepted JPEGs with the existing Sharp pipeline, preserving the 30-asset manifest and expected dimensions.
- [ ] Strengthen media tests to validate actual dimensions and uniqueness, run them, and inspect every resulting WebP plus the integrated mobile/desktop hero.
- [ ] If generation is blocked, leave this task unchecked and report it as unfinished rather than marking old assets new.

### Task 3: Install, manifest and offline completion

**Files:**
- Create: `apps/web/src/components/pwa/install-app-button.tsx`
- Modify: `apps/web/src/components/organisms/navbar.tsx`
- Modify: `apps/web/public/manifest.json`
- Modify: `apps/web/src/app/~offline/client.tsx`
- Modify as required by production verification: `apps/web/src/app/sw.ts`
- Replace after final UI capture: `apps/web/public/screenshots/mobile-1.png`, `desktop-1.png`
- Test: `apps/web/src/lib/pwa-manifest.test.ts`

**Interfaces:**
- Produces: `InstallAppButton`, hidden until a real browser install prompt is captured and hidden again after `appinstalled`.
- Consumes: existing Serwist provider, worker fallback and toast system.

- [ ] Write failing manifest tests for stable identity, RTL metadata, icon files, explicit share-target enctype and screenshot files/dimensions.
- [ ] Run the focused test and confirm failures identify only the unfinished manifest behavior.
- [ ] Add the explicit share-target enctype and implement the capability-driven install button with accessible status feedback and no unsupported-browser fallback button.
- [ ] Add the install action to responsive navigation without crowding 320px; polish offline actions and reduced-motion behavior.
- [ ] Build production, audit Serwist's generated precache/runtime behavior, and verify home, cached navigation and uncached offline fallback with the browser network disabled.
- [ ] Capture final narrow/wide screenshots, update manifest dimensions to the actual files, and run the PWA tests to GREEN.

### Task 4: End-to-end quality gate

**Files:**
- Modify only defects found during verification in files owned by Tasks 1–3.
- Modify after the user's explicit search-quality follow-up: `apps/web/src/components/organisms/search-modal.tsx`, `apps/web/src/app/shop/page.tsx`
- Test: `apps/web/src/components/organisms/search-modal.test.ts`, `apps/web/src/app/shop/page.test.ts`

**Interfaces:**
- Consumes: all preceding behavior and assets.

- [ ] Reproduce and fix search defects: close-button focus instead of input focus, no Enter submission, duplicate navigation, stale `/shop` filtering, missing recent searches, native Escape clearing DOM without React state, and unbounded mobile results layout; verify all corresponding browser cases.
- [ ] Exercise direct swipe, chips, desktop arrows, pause, reduced motion, category links, search, cart and mobile tab navigation in the browser.
- [ ] Assert no horizontal document overflow, visible headline/actions, loaded hero images, 44px targets, safe-area clearance and no critical console errors at the four target viewports.
- [ ] Test the install control with a synthetic `beforeinstallprompt`, accepted/dismissed outcomes and `appinstalled`; confirm unsupported browsers show no control.
- [ ] Run `pnpm --filter web test`, `pnpm --filter web type-check`, `pnpm --filter web lint`, then root `pnpm test`, `pnpm type-check`, `pnpm lint` and `pnpm build` on the deliverable.
- [ ] Inspect `git status`; retain only intentional source/assets/plan changes, remove generated verification artifacts that are not deliverables, and report any uncompleted external authentication requirement explicitly.
