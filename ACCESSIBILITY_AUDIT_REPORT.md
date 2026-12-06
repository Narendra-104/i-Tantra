# i-Tantra Hybrid Ecosystem — Accessibility Audit Report

## 1. Remediations Implemented

1. **Keyboard Navigation & Modal Accessibility (`web/src/components/Layout.tsx`):**
   - Added global `Escape` key handler to close the Profile Account Menu and all 4 modals (`My Profile`, `SOS History`, `Notifications`, `Top Questions`), backdrop click dismissal, and `aria-haspopup="menu"` + `aria-expanded` on the Profile button.
   - Replaced non-interactive clickable `<div>` message elements in `MessagesPage.tsx` and `DepartmentDashboardPage.tsx` with semantic `<button type="button" aria-label="...">` elements.
2. **Form Labels & Screen-Reader Controls:**
   - Added explicit `aria-label` attributes on all 6 Profile edit inputs (`Layout.tsx`), Voice Caption input + send button (`DialPage.tsx`), Department reply input + `aria-pressed` filter pills (`DepartmentDashboardPage.tsx`), and skip-to-content link + polite `aria-live="polite"` status announcements (`Layout.tsx`).
3. **Light/Dark Theme Contrast (`Layout.tsx`, `DepartmentDashboardPage.tsx`, `LocationPage.tsx`, `TtsPage.tsx`, `styles.css`):**
   - Replaced dark-only `#FFFFFF`, `#CBD5E1`, `#9AA4B2`, `#00E676`, and `#212631` styles inside theme-adaptive containers with CSS variables (`--text`, `--text-muted`, `--surface-alt`, `--border`, `--accent`, `--accent-ink`, `--danger`), ensuring readability in both Dark and Light (`[data-theme='light']`) modes.

---

## 2. Automated Verification Results

| Tool / Check | Scope | Result |
|---|---|---|
| **`axe-core` (in Vitest)** | `LanguagePage`, `LandingPage`, `LoginPage`, `RegisterPage`, `DashboardPage` + `Layout`, `SosPage` + `Layout`, `SettingsPage` + `Layout` | **0 violations** (`vitest run`: `17 / 17` passed) |
| **Keyboard & Form Label DOM Tests** | `Escape` dismissal of menu & dialog + 6 labeled Profile edit inputs (`app.test.tsx`) | **PASS** |
| **Chrome Lighthouse Accessibility (Local `vite preview`)** | `/overview` & `/language` (Mobile + Desktop) | **100 / 100** (0 failed audits) |
| **Chrome Lighthouse Accessibility (Live `itantraa-git-main-ng24.vercel.app`)** | `/` (Mobile + Desktop) | **100 / 100** (0 failed audits) |

---

## 3. Limitations of Automated Testing
- In Vitest (`jsdom`), `axe-core` `color-contrast` is disabled because jsdom lacks layout/paint engine resolution (color contrast was checked by Chromium Lighthouse on public entry pages instead).
- Manual human screen-reader walkthroughs (**NVDA** on Windows Web and **TalkBack** on physical Android) have **not** been executed in this automated session.
