# The Auth Fit — Storefront

Frontend for **The Auth Fit (TFA)**, an e-commerce store for apparel. Angular 20 standalone
app (Shofy theme), covering the public storefront, customer account area, and a separate
admin panel, all talking to [the API](../TheAuthFitAPI) over REST.

## Tech stack

- **Angular 20**, standalone components + signals (no NgModules)
- **Bootstrap 5** + Bootstrap Icons for layout/styling
- **ngx-toastr** for toast notifications
- Lazy-loaded routes (`loadComponent`) throughout, including the entire admin area

## Getting started

### Prerequisites
- Node.js (LTS) and npm
- [The Auth Fit API](../TheAuthFitAPI) running locally (default `https://localhost:5001`)

### Setup

```
npm install
npm start
```

This runs `ng serve`, available at `http://localhost:4200`. Make sure the backend API is
running first — nearly everything on this site calls it.

### Build

```
npm run build
```

Production build output goes to `dist/`. Uses `src/environments/environment.prod.ts`
automatically via Angular's file replacement config in `angular.json`.

## Configuration

Two environment files, **neither holds real secrets** — there's nothing here sensitive
enough to need git-ignoring, unlike the backend's `appsettings.json`:

| File | Used for |
|---|---|
| `src/environments/environment.ts` | Local dev — points at `https://localhost:5001/api` |
| `src/environments/environment.prod.ts` | Production build — points at `https://api.theauthfit.com/api` |

Both also set `razorpayCheckoutScriptUrl` (Razorpay's checkout widget script — a public CDN
URL, not a credential). The actual Razorpay `KeyId` is handed to this app at runtime by the
backend's checkout/pay-now response, never hardcoded here.

## Project structure

```
src/app/
  app.routes.ts            All routes, including the lazy-loaded admin area
  app.component.ts          Root shell: navbar + router-outlet + footer

  core/
    guards/                 customerAuthGuard, adminAuthGuard
    interceptors/           Attaches the JWT to outgoing requests
    models/                 Shared TypeScript interfaces (mirrors backend DTOs)
    services/               HTTP services + small client-side state (cart, referral capture, etc.)

  features/                 One folder per route/page, each a standalone component
    home/ shop/ product-detail/ cart/ checkout/
    login/ signup/ account/ profile/ order-detail/ returns/ refer-earn/
    admin/                  Everything under /secure-admin (see below)

  shared/components/        Reusable pieces: navbar, footer, product-card,
                             phone-input, product-reviews, related-products
```

## Customer-facing routes

| Path | Component | Auth |
|---|---|---|
| `/` | `HomeComponent` | — |
| `/shop` | `ShopComponent` | — |
| `/product/:slug` | `ProductDetailComponent` | — |
| `/cart` | `CartComponent` | — |
| `/login`, `/signup` | `LoginComponent`, `SignupComponent` | — |
| `/checkout` | `CheckoutComponent` | Customer |
| `/account` | `AccountComponent` | Customer |
| `/account/profile` | `ProfileComponent` | Customer |
| `/account/refer` | `ReferEarnComponent` | Customer |
| `/account/orders/:id` | `OrderDetailComponent` | Customer |
| `/returns` | `ReturnsComponent` | Customer |

## Admin panel

Lives at **`/secure-admin`** and is **deliberately not linked from anywhere in the public
storefront** (no navbar/footer link) — reachable only by typing the URL directly, so it
doesn't invite casual poking around. Guarded by `adminAuthGuard`, which checks the separate
admin JWT (see the API's two-JWT-scheme design in its own README).

| Path | Component |
|---|---|
| `/secure-admin/login` | `AdminLoginComponent` |
| `/secure-admin` | `AdminDashboardComponent` |
| `/secure-admin/products` | `AdminProductsComponent` |
| `/secure-admin/inventory` | `AdminInventoryComponent` |
| `/secure-admin/coupons` | `AdminCouponsComponent` |
| `/secure-admin/orders` | `AdminOrdersComponent` |
| `/secure-admin/returns` | `AdminReturnsComponent` |
| `/secure-admin/reviews` | `AdminReviewsComponent` |
| `/secure-admin/referrals` | `AdminReferralsComponent` |
| `/secure-admin/lookup` | `AdminLookupComponent` |

All wrapped in `AdminShellComponent`, which renders the sidebar nav.

## Key client-side services

- **`AuthService`** / **`AdminAuthService`** — token storage + current-user state for each
  auth scheme, kept deliberately separate
- **`CartService`** — guest + logged-in cart, keyed by a session id
- **`ReferralService`** — captures a `?ref=CODE` query param into `localStorage` with a
  7-day expiry the moment the app loads, so it can prefill the checkout page's referral box
  even if the shopper doesn't buy until days later
- **`auth.interceptor.ts`** — attaches the right JWT (customer or admin, based on context) to
  outgoing API requests

## Brand / logo

The "AF" mark used across the site (favicon, header, social) — spec below so it can be
reproduced consistently in Figma, print, or anywhere outside this codebase.

**Mark**
- Two parallel diagonal bars, straight-edged (not curved), offset like a slash cut — meant
  to read as fabric cut "on the bias," a real tailoring term, rather than an abstract shape.
- Drawn as solid polygons (not strokes), on a 70×70 unit canvas.
- Left/main bar: Ink `#1C1B17`
- Right/accent bar: Moss `#4A5A3F` (the site's existing accent color, same as
  `--tfa-moss` in `src/styles.scss`)

**Wordmark**
- Text: `AF`
- Font: **Instrument Sans** (Google Font — same typeface used sitewide; already loaded via
  `src/index.html`)
- Weight: **800**
- Size: 28px on the 70-unit-tall mark canvas (scale proportionally for other sizes)
- Letter-spacing: 2px
- Color: Ink `#1C1B17` (light backgrounds) / White `#FFFFFF` (dark backgrounds)
- Baseline-aligned with the bottom edge of the mark; sits close against the mark's second
  bar with a small fixed gap (not flush)

**Color variants**
- Black/ink — for light or paper backgrounds (`--tfa-paper`, `#F7F5F0`/`#FFFFFF`)
- White — for dark backgrounds (e.g. `--tfa-ink`, `#1C1B17`); the accent bar is rendered at
  72% white opacity rather than full moss green, so the two-bar structure still reads as two
  distinct shapes instead of flattening into one block on a dark backdrop

**Files** (vector SVG, transparent background, scales to any size):
- `af-horizontal-black.svg` — mark + "AF", ink colorway, for light backgrounds
- `af-horizontal-white.svg` — mark + "AF", white colorway, for dark backgrounds
- `icon.svg` — mark alone, for favicon/app icon use
- `lockup-stacked.svg` — mark above wordmark, for hang-tags/social avatars

These aren't checked into this repo yet (they were generated and sent directly as files) —
drop them under e.g. `src/assets/brand/` if/when they're wired into the actual site
(navbar, favicon, etc.).

## Deployment notes

Not yet deployed. Planned: build (`npm run build`) and host the static output on Render
alongside the API, with a custom domain (via CNAME in the registrar's DNS panel) pointed at
it — see the backend README's deployment notes for the full plan. No environment variables
need setting at deploy time beyond what's already baked into `environment.prod.ts`, since
nothing here is a runtime secret.
