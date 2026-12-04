# WattWise AI — Visual Design System & Stitch Mapping (`DESIGN.md`)

**Source of Truth:** Google Stitch project `WattWise AI Campus Energy Platform` (`projects/1131846274827345924`, active Design System `wattwise-editorial-climatetech`).

This document captures the extracted visual language from all 12 Stitch screens and maps every existing WattWise AI route, component, and interactive handler to its target Stitch layout.

---

## 1. Color Palette & Exact Color Values

The design follows a tactile **Editorial ClimateTech SaaS** palette anchored in Warm Ivory parchment (`#F7F5F0`), Deep Slate (`#263B4A`), cool sky accents (`#DCE9EF`, `#EAF1F4`), Warm Stone borders (`#E8E3DA`), and warm Terracotta highlights (`#B77B69`, `#8E5544`).

| Token | Hex | Role & Usage |
| :--- | :--- | :--- |
| `surface` | `#F7F5F0` | Warm Ivory global canvas and app background |
| `surface-card` | `#FFFFFF` | Pure White cards, tables, top bar, sidebar, and modals |
| `on-surface` | `#24282B` | Charcoal primary body and heading ink |
| `on-surface-muted` | `#526E80` | Slate muted ink for captions, labels, and secondary copy |
| `primary` | `#263B4A` | Deep Slate primary CTAs, hero dark scrims, featured KPI cards |
| `on-primary` | `#FFFFFF` | Text/icons on Deep Slate surfaces |
| `slate-blue` | `#526E80` | Secondary buttons, table column labels, metadata text |
| `mountain-blue` | `#7897A9` | Tertiary interactive accents, secondary chart bars/lines |
| `mist-blue` | `#DCE9EF` | Active sidebar navigation highlight pill & tonal info callouts |
| `on-mist-blue` | `#24282B` | High-contrast ink on Mist Blue fills |
| `pale-sky` | `#EAF1F4` | Soft container backgrounds, sidebar profile card, table hover tints |
| `terracotta` | `#B77B69` | Kicker accents on dark Deep Slate hero/footer surfaces |
| `terracotta-deep` | `#8E5544` | High-contrast terracotta eyebrow/kicker ink on light surfaces (WCAG AA) |
| `warm-stone` / `border` | `#E8E3DA` | Structural hairline dividers and 1px card/input borders |
| `efficient` | `#2E6F56` | Muted green strictly for efficiency, Eco-mode badges, and savings metrics |
| `efficient-container` | `#E7F2ED` | Subtle emerald pill background |
| `on-efficient-container` | `#1D4C3A` | Deep green pill text |
| `warning` | `#C98A2C` | Amber caution stroke / elevated load indicators |
| `warning-container` | `#FAF0DF` | Amber pill background |
| `on-warning-container` | `#6B450B` | Amber pill text |
| `danger` | `#B94A48` | Critical waste/alert accent |
| `danger-container` | `#F9EAEA` | Alert badge and critical status background |
| `on-danger-container` | `#7A2726` | Alert badge and error text |
| `info-container` | `#DCE9EF` | Simulated telemetry / system info badge background |
| `on-info-container` | `#263B4A` | Simulated telemetry badge ink |

---

## 2. Typography & Font Hierarchy

Four Google Fonts work together: editorial display serifs paired with crisp geometric UI typography and tabular monospace numerals.

- **Display / Section Headlines (`font-display`):** `Cormorant Garamond` (`600`, `700`) — used for editorial hero titles, page `<h1>` greetings, and landing statements.
- **Headlines & UI Labels (`font-headline`, `font-title`, `font-label`):** `Manrope` (`500`, `600`, `700`) — used for card headers, section subheads, buttons, navigation items, and uppercase kickers.
- **Body Copy & Tables (`font-body`, `font-sans`):** `Inter` (`400`, `500`, `600`, `700`) — used for body prose, form inputs, table cells, and descriptions.
- **Telemetry & Numerical Codes (`font-mono`):** `JetBrains Mono` (`500`) — paired with `tabular-nums` for `kWh`, occupancy counters, rupee estimates, and room codes.

| Scale Token | Desktop Size / Line Height | Letter Spacing | Weight | Usage |
| :--- | :--- | :--- | :--- | :--- |
| `display-lg` | `56px` / `62px` | `-1px` | `600` | Landing Hero H1 |
| `display-lg-mobile` | `32px` / `38px` | `-0.5px` | `600` | Mobile Hero H1 |
| `headline-lg` | `40px` / `46px` | `-0.5px` | `600` | Editorial section headlines |
| `headline-lg-mobile` | `30px` / `36px` | `-0.25px` | `600` | Mobile section headlines |
| `headline-md` | `28px` / `34px` | `-0.25px` | `600` | Authenticated dashboard/page H1 titles |
| `headline-sm` | `22px` / `28px` | `0px` | `600` | Modal titles & card KPI figures |
| `title-lg` | `18px` / `26px` | `-0.1px` | `600` | Section card titles & hero sub-cards |
| `title-md` | `15px` / `22px` | `0px` | `600` | Sub-card titles & table headers |
| `body-lg` | `16px` / `26px` | `0px` | `400` | Editorial lead copy |
| `body-md` | `14px` / `22px` | `0px` | `400` | Standard UI copy & table rows |
| `body-sm` | `12px` / `18px` | `0px` | `400` | Helper text, subtitles, timestamps |
| `label-lg` | `14px` / `20px` | `0px` | `600` | Primary button labels & sidebar nav items |
| `label-md` | `12px` / `16px` | `0.2px` | `600` | Pill badges, filter buttons |
| `label-sm` | `12px` / `16px` | `0.6px` | `600` | Uppercase tracked section kickers (`tracking-widest`) |
| `mono-md` | `13px` / `18px` | `0px` | `500` | Live telemetry metrics (`tabular-nums`) |

**Icons:** `Material Symbols Outlined` (`font-variation-settings: 'FILL' 0, 'wght' 400, 'GRAD' 0, 'opsz' 20`) alongside crisp Lucide icons where needed for chart/brand marks.

---

## 3. Button Styles & Dimensions

Buttons rely on generous padding, crisp borders, and clear visual hierarchy without heavy gradients or drop shadows.

- **Primary Pill CTA (Landing / Hero):** `rounded-full bg-primary text-on-primary px-lg py-3 font-label text-label-lg hover:bg-primary/90 transition-colors duration-state-change` (Light variant on dark hero: `bg-surface-card text-primary hover:bg-pale-sky`).
- **Primary App Action (Forms, Modals, Headers):** `rounded-[10px] bg-primary text-on-primary px-md py-2.5 font-label text-label-lg hover:bg-primary/90`.
- **Secondary Outlined Action:** `rounded-[10px] bg-surface-card border border-border text-on-surface px-md py-2.5 font-label text-label-lg hover:bg-pale-sky/50`.
- **Ghost / Subtle Icon Action:** `p-sm rounded-[10px] hover:bg-pale-sky text-on-surface-muted hover:text-on-surface transition-colors`.
- **Minimum Touch Target:** `min-h-[40px]` desktop / `min-h-[44px]` mobile interactive controls.

---

## 4. Navigation Design (Landing & App TopNav)

- **Landing Header:** Fixed floating full-width pill container (`max-w-[1160px] mx-auto px-sm sm:px-md py-sm rounded-full bg-surface-card/95 backdrop-blur border border-border flex items-center justify-between shadow-sm`). Left: geometric WattWise mark + wordmark; center (`hidden lg:flex`): section links (`Platform`, `Spaces`, `How It Works`, `Impact`); right: `Sign In` text link + rounded-full `Get Started` (or `Go to Dashboard` / `Complete Setup` when signed in). Mobile hamburger expands a Warm Ivory dropdown drawer below the pill.
- **Authenticated Top Bar (`TopNav`):** Sticky `h-16 bg-surface-card border-b border-border px-md sm:px-lg flex items-center justify-between`. Left: mobile drawer toggle (`lg:hidden`) + dynamic page title + active institution pill (`bg-pale-sky border border-border rounded-full`). Right: live classroom search input (desktop expandable dropdown + quick room-number jump), `Simulated Telemetry` / theme controls, alerts notification bell with unread indicator & dropdown, and user avatar pill.

---

## 5. Sidebar Design (`250px` Fixed Rail)

- **Container:** `w-[250px] bg-surface-card border-r border-border flex flex-col justify-between fixed inset-y-0 left-0 z-40 lg:static transition-transform duration-surface-enter`. On mobile (`< 1024px`), slides in over a `bg-on-surface/40 backdrop-blur-[1px]` scrim.
- **Brand Header (`h-16 px-lg border-b border-border`):** WattWise geometric leaf/bolt badge + `WattWise AI` (`font-display text-xl font-semibold text-primary`) + mobile close button.
- **Grouped Navigation (`5` Categories):**
  - `Overview`: **Dashboard** (`/dashboard`)
  - `Campus Management`: **Institution Profile** (`/institution`), **Classrooms** (`/classrooms`)
  - `Energy Intelligence`: **Analytics** (`/analytics`), **AI Recommendations** (`/recommendations`), **Alerts** (`/alerts` with dynamic unread badge `bg-danger-container text-on-danger-container`)
  - `Reporting`: **Reports** (`/reports`)
  - `Preferences`: **Settings** (`/settings`)
- **Link States:**
  - Active: `bg-mist-blue text-on-mist-blue font-semibold rounded-sm` (`rounded-[8px]`)
  - Inactive: `text-on-surface-muted hover:bg-pale-sky/60 hover:text-on-surface rounded-sm`
- **Footer:** Help & Documentation / Support action (`bg-surface` / hover), compact user+institution profile card (`bg-pale-sky border border-border rounded-lg p-sm`), and `Sign Out` button (`hover:bg-danger-container hover:text-on-danger-container`).

---

## 6. Card Layouts & Spacing

- **Standard Editorial Card:** `bg-surface-card border border-border rounded-lg p-lg` (`16px` radius, `24px` padding, flat surface with Warm Stone `1px` border).
- **Featured Dark KPI Card (e.g., Total Energy):** `bg-primary text-on-primary border border-primary rounded-lg p-lg`.
- **Tonal Insight Callout Card:** `bg-pale-sky border border-mist-blue rounded-lg p-lg`.
- **Spacing Scale:** `xs=4px`, `sm=8px`, `md=16px`, `lg=24px`, `xl=32px`, `2xl=48px`, `3xl=72px`. Dashboard grids use `gap-md lg:gap-lg` (`16px`–`24px`). Landing sections breathe generously with `py-2xl sm:py-3xl` (`48px`–`72px`).

---

## 7. Border Radii & Shadows

- **Radii:** `sm: 8px`, `DEFAULT: 10px` (inputs, buttons), `md: 12px`, `lg: 16px` (cards, modals), `xl: 20px` (hero overlays, split auth shells), `full: 9999px` (pills, status badges, floating landing nav).
- **Elevation Strategy:** Almost strictly border-based (`1px solid #E8E3DA`) rather than heavy drop shadows. Subtle elevation (`shadow-sm` / `shadow-xl`) is reserved solely for the floating landing navbar, hero telemetry preview card, split auth/onboarding floating shells, dropdown menus, and open modals.

---

## 8. Image Treatment & Aspect Ratios

All photography is bundled locally in `frontend/src/assets/stitch/` to guarantee fast loading with zero broken external URLs:
- `hero_campus.jpg`, `carousel_lecture.jpg`, `platform_monitor.jpg`, `platform_analyze.jpg`, `platform_optimize.jpg`, `carousel_seminar.jpg`, `sustainability_landscape.jpg`, `sustainability_valley.jpg`, `auth_mountains.jpg`.
- **Hero Full-Bleed Slideshow:** `object-cover` across 5 campus/nature frames fading (`duration-700`) underneath a directional Deep Slate gradient scrim (`bg-gradient-to-r from-primary/95 via-primary/88 to-primary/65`).
- **Platform Cards & Space Carousel:** Split card images (`aspect-[16/10]` / `h-48 sm:h-56 w-full object-cover`) with hover zoom (`group-hover:scale-105 transition-transform duration-surface-enter`) inside `overflow-hidden` rounded containers.
- **Auth & Onboarding:** Full-bleed fixed misty mountain canvas (`sustainability_landscape.jpg`) with `bg-primary/45 backdrop-blur-[2px]` scrim; split login left visual panel uses `auth_mountains.jpg` with `from-primary/90 via-primary/75 to-primary/50` overlay.

---

## 9. Desktop & Mobile Layouts

- **Desktop (`>= 1280px`):** `max-w-[1360px]` dashboard content inside the `250px` sidebar + `flex-1` main column; multi-column KPI rows (`grid-cols-2 lg:grid-cols-3 xl:grid-cols-6`), `12`-column asymmetric analytics splits (`lg:col-span-8` chart + `lg:col-span-4` insight sidebar), and split auth/onboarding shells.
- **Tablet (`768px` – `1023px`):** Collapsible slide-out sidebar drawer, `2`-column KPI cards, stacked chart + insight panels, responsive horizontal scroll wrappers (`overflow-x-auto`) on wide tables.
- **Mobile (`360px` – `430px`):** Single-column stacked KPI cards (`grid-cols-1 sm:grid-cols-2`), compact `px-md` page padding, responsive `headline-lg-mobile` / `display-lg-mobile` sizing, full-width primary action buttons, and clean table overflow or compact mobile card views.

---

## 10. Responsive Breakpoints

Standard Tailwind CSS breakpoints match every Stitch template:
- Base / Mobile: `< 640px` (verified at `360px`, `375px`, `390px`, `430px`)
- `sm`: `640px`
- `md`: `768px`
- `lg`: `1024px` (sidebar switches from mobile overlay drawer to static `250px` desktop column)
- `xl`: `1280px`
- `2xl`: `1440px+`

---

## 11. Hover States, Transitions & Animations

- **State Change (`150ms ease-out`):** Hover color shifts on buttons, table rows (`hover:bg-pale-sky/40`), nav links, and form focus borders (`focus:border-primary focus:ring-2 focus:ring-primary/10`).
- **Surface Enter (`260ms cubic-bezier(0.2, 0, 0, 1)`):** Drawer slide-in, modal fade/scale, card image zoom, hero slide crossfades.
- **Surface Exit (`180ms cubic-bezier(0.3, 0, 1, 1)`):** Dismissed drawers and closing modals.
- **Accessibility (`prefers-reduced-motion`):** Auto-advancing hero slideshow and hover/entrance animations automatically respect `@media (prefers-reduced-motion: reduce)`.

---

## 12. Form & Modal Designs

- **Inputs & Selects:** `w-full px-3.5 py-2.5 rounded-[10px] border border-border bg-surface text-on-surface text-body-md focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/10 transition-colors`. Required fields include terracotta asterisk `*` (`text-terracotta-deep`), clear inline validation errors (`text-danger`), and optional units (`kW`, `INR`).
- **Modals (`ClassroomFormModal`, `ConfirmModal`, `GenerateReportModal`, `RecommendationDetailModal`):** Centered backdrop (`bg-on-surface/40 backdrop-blur-[2px]`), crisp white card (`bg-surface-card border border-border rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto`), separated sticky header & footer divided by `border-border`.

---

## Phase 1 — Existing Codebase → Stitch Screen Mapping

| # | Existing Route & Page | Existing Components & Handlers | Preserved Functionality | Target Stitch Screen |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `/` `LandingPage.tsx` | `LandingPage` (`useAuth`, `useNavigate`, `signInWithGoogle`) | Redirect authenticated users (`onboardingCompleted ? /dashboard : /onboarding`), Google sign-in CTA | `01_landing.html` |
| 2 | `/login` `LoginPage.tsx` | `LoginPage` (`useAuth`, `signInWithGoogle`, `error`, `loading`) | Google OAuth initiation, post-auth onboarding check & routing, error feedback | `02_signin.html` |
| 3 | `/onboarding` `OnboardingPage.tsx` | `CollegeFormFields`, `ClassroomFormFields`, `useAuth`, `useApp`, `collegeService`, `classroomService`, `profileService` | Collect/validate Institution + Admin profile, create Supabase college, add/edit/delete classrooms, `Skip for Now`, complete onboarding -> `/dashboard` | `03_onboarding.html` |
| 4 | `/dashboard` `DashboardPage.tsx` | `useAuth`, `useApp`, `telemetrySimulator`, `campusAnalyticsService`, Recharts, classroom quick links | Dynamic KPI totals, INR savings, carbon impact, live hourly/weekly/monthly energy chart, AI/rule insights, room overview table, recent alerts, empty state | `04_dashboard.html` |
| 5 | `/institution` *(new)* `InstitutionProfilePage.tsx` | `CollegeFormFields`, `useAuth`, `collegeService.updateCollege`, `useApp` | View & edit Institution Name, Type, Campus, City, State, Address, Email, Phone in Supabase | `05_institution_profile.html` |
| 6 | `/classrooms` `ClassroomsPage.tsx` | `ClassroomFormModal`, `ClassroomFormFields`, `ConfirmModal`, `useApp` | Search, building/type/status filters, Grid/List toggle, Add/Edit/Delete classroom in Supabase, navigate to detail | `06_classroom_management.html` |
| 7 | `/classrooms/:id` `ClassroomDetailPage.tsx` | `useApp`, `ClassroomFormModal`, `ConfirmModal`, Recharts | Room telemetry (lights, fans, AC, occupancy, power), hourly consumption chart, simulated device toggles (`toggleDevice`), edit/delete room, room alerts & recommendations | `07_classroom_detail.html` |
| 8 | `/analytics` `AnalyticsPage.tsx` | `useApp`, `useAuth`, `campusAnalyticsService`, Recharts | Interactive filters (period, building, classroom, comparison), peak load, device breakdown, occupancy vs power, waste window analytics, export link to `/reports` | `08_energy_analytics.html` |
| 9 | `/recommendations` *(new)* `RecommendationsPage.tsx` | `useApp`, `recommendationService`, `Toast` | Dynamic waste-reduction recommendations per classroom/campus, priority filter tabs, review/apply status state, detail modal | `09_ai_recommendations.html` |
| 10 | `/alerts` *(new)* `AlertsPage.tsx` | `useApp`, `alertService`, `TopNav` sync | Live unread/critical/warning/resolved KPIs, search/severity/date filters, `Mark Reviewed` / `Mark All Read` / `Clear Resolved`, room detail deep links | `10_energy_alerts.html` |
| 11 | `/reports` `ReportsPage.tsx` | `useApp`, `useAuth`, `reportService`, `storageService`, `jsPDF` | Generate dynamic sustainability/audit PDF reports from live Supabase/campus metrics, upload to Supabase Storage, download PDF, delete report | `11_reports.html` |
| 12 | `/settings` `SettingsPage.tsx` | `useAuth`, `useApp`, `profileService`, `storageService`, `useTheme`, `ConfirmModal` | Profile name edit, avatar upload & delete (Supabase Storage), Institution & Classrooms quick links, notification/tariff/refresh rate preferences, Simulated Sensor info, Sign Out | `12_settings.html` |
