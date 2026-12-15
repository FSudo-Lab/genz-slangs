# Session Context

Add a section here after finishing each ticket, using the same headings. Link the section from the PR description's **Context File** line.

## GA-21 — Remove Sticky Behavior from the Archive Side Ad

- Priority: Medium. Type: Bug. Role: Guest / Registered User.
- Ticket branch: `bug/-GA-21-Remove-Sticky-Behavior-from-the-Archive-Side-Ad`. Base: `development` at `975e6fb`.
- Evidence: When scrolling the Archive page, the side ad stayed on screen and the sticky search and filter bar covered its upper half. Only part of the ad was visible while scrolling.

### Implementation

- Cause: `.archive-sidebar` used `position: sticky` with `top: calc(var(--nav-h) + 20px)`. The archive's sticky search and filter bar (`.toolbar`) is pinned at the same height with `z-index: 20`, so it covered the top of the ad.
- Removed the sticky positioning. The side ad stays in its place next to the first words and scrolls with the page. Width, minimum height, and the stacked layout below 900 px are unchanged.

### Files changed

- `frontend/src/app/globals.css` removes `position: sticky` and its `top` offset from `.archive-sidebar`.
- `docs/context-file-tickets.md` records the fix and verification.

### Verification

- Browser at 1280 × 800: the side ad's computed position is `static`. After scrolling the page 1,200 px, the ad moved exactly 1,200 px with the content. Its starting position is unchanged.
- Below 900 px the ad already stacked under the words with `position: static`, so that layout is unchanged.
- No database, API, or dependency changes.

### Pending

- The side ad now scrolls out of view after the top of the archive, so it gets less screen time than when it was sticky. Confirm this is acceptable for advertisers.
- Physical-device checks were not run.

## GA-24 — Show View Counts of Live Words in My Words

- Priority: Medium. Type: New feature. Role: Registered User.
- Ticket branch: `feature/GA-24-Show-View-Counts-of-Live-Words-in-My-Words`. Base: `development` at `567e09e`.
- Evidence: Registered users had no clear way to see how many views their published words received.

### Implementation

- Decision: The ticket left the location open. Use the **Approved** tab of My words (`/my-submissions`), which already lists exactly the user's published words.
- The Approved tab shows the published words as archive-style cards (`SlangCard` in `.dict-grid`). Each card's footer shows the view count in large type, replacing the "Submitted by" line on the user's own words. Hovering shows the exact number.
- Cards are sorted most viewed first. A line above them shows the total views across all live words. Only `approved` words show views; In review and Rejected keep the existing list.
- Counts read the same `views` value as the word page and use the same `formatNumber` format, so both show the same number.
- Cross-tab sync: a word page in another tab could count a view while an open My words tab kept the old number, and the stale tab could save its older data over the newer count. The store now reloads saved data on the browser `storage` event. A `fromOtherTab` guard skips the next save so tabs don't keep writing to each other.

### Files changed

- `frontend/src/app/my-submissions/page.tsx` renders the Approved tab as a sorted card grid with the total-views line.
- `frontend/src/components/SlangCard.tsx` adds a `showViews` option for the footer view count. The Archive does not use it, so archive cards are unchanged.
- `frontend/src/lib/store.tsx` adds `readSaved()` for the first load and the new `storage` listener, plus the `fromOtherTab` guard.
- `frontend/src/app/globals.css` adds the `.views-summary` and `.dc-viewcount` styles.
- `docs/context-file-tickets.md` records the decision and verification.

### Verification

- `npx tsc --noEmit` passed.
- Browser as the demo user `kyla@genarchives.test`: the Approved tab lists her 4 published words and leaves out the pending word. All 4 counts match the Views on each word page (4.8K, 4K, 2.3K, 1.1K).
- With My words open, a view counted in another frame updated it from 3,981 to 3,982 without a refresh.
- Archive cards still show "Submitted by" and the top-corner views. At 375 × 812 the cards stack in one column without horizontal overflow.
- No database, API, or dependency changes.

### Pending

- Views count once per word per browser session and live in each browser's storage until the backend is connected.
- Cards show rounded numbers (4.8K). The exact count is only shown on hover.

## GA-23 — Add Pagination to the Archive Page

- Priority: Medium. Type: New feature. Page: Archive.
- Ticket branch: `feature/GA-23-Add-Pagination-to-the-Archive-Page`. Base: `development` at `567e09e`.
- Evidence: The Archive page displayed all words at once on a single long page. As more words are added, the page becomes longer and harder to browse.

### Implementation

- Show 12 words per page (`PER_PAGE`). Twelve divides evenly into the 2- and 3-column grids, so a full page never ends with a half-empty row.
- Search, category, A–Z letter, and sort still run on the full approved list. Pagination only slices the result, so filters and sort order apply across all pages.
- Any change to search, category, letter, or sort returns to page 1. The values are combined into one `filterKey`; the first run is skipped so a restored page is kept.
- The page is saved with the existing archive filters in session storage (`archive-filters`). Going back from a word page keeps the user on the same page.
- Changing page scrolls so the first card sits below the sticky search and filter bar (`.toolbar.arch-d` on desktop, `.arch-m` on mobile). Reduced-motion users get an instant jump.
- The pager shows Prev, Next, page numbers, and a "13–24 of 34 words" count. More than 7 pages shortens to `1 … 4 5 6 … 12`. The pager hides when results fit on one page. It reuses the GA-16 Word Library pager styles.

### Files changed

- `frontend/src/app/archive/page.tsx` adds the page state, the `pageList()` helper, the reset to page 1, the slice of the filtered list, the pager, and the scroll behaviour.
- `frontend/src/app/globals.css` adds `.arch-pager` spacing, the `…` gap, and the centred phone layout.
- `docs/context-file-tickets.md` records the decisions and verification.

### Verification

- `npx tsc --noEmit` passed.
- Browser at 1280 × 800: the 34 demo words split into pages of 12, 12, and 10. Prev and Next disable on the first and last page.
- Sorting by Most viewed ranks across all pages (Rizz first on page 1, Hugot first on page 3). Search and category changes return to page 1. The pager hides for an 8-word category.
- After a page change the first card sits below the sticky bar. Opening a word from page 2 and pressing Back returned to page 2.
- At 375 × 812 the pager is centred, the page has no horizontal overflow, and the first card sits below the mobile sticky bar after a page change.
- No database, API, or dependency changes.

### Pending

- Words per page is fixed at 12.
- The page is remembered in session storage only, so it resets in a new tab or session. Page numbers are not in the URL, so a link cannot point to a specific page.
- Physical-device checks were not run.

## GA-07 — Admin Ads Manager: fixed ad slot sizes

- Priority: Medium. Type: Improvement. Role: Admin.
- Ticket branch: `feature/GA-07-Admin-Ads-Manager`. Base: `development` at `819c54e`, merged into the branch at `04d6cf4`.
- Evidence: Admins could resize ad banners in the Ad Manager (drag handles on the preview, width/height fields, size presets, and a size per ad). Ads should follow the slot's given size instead. No size has been agreed with advertisers, so the sizes only need to be clearly visible.

### Implementation

- Removed all resizing: the preview's drag handles, the Dimensions section (width, height, presets), and the per-ad size dropdown in the New Ad form and the ad editor.
- Each slot now has one fixed size, defined in `slotSize()` in `adZones.ts`:
  - Wide slots (home, archive top and bottom, Top 10, word pages): **970 × 250** billboard.
  - Archive side slot: **300 × 250** medium rectangle.
- Decision: 970 × 250 replaces the old 728 × 90 because it stays readable on phones. Wide slots keep their shape as the screen narrows (about 345 × 89 at 375 px), where 728 × 90 shrank to about 43 px tall.
- Uploaded pictures and videos fill the slot box and are fitted with `object-fit: contain`, so they are never stretched or cropped. A picture of a different shape gets space around it.
- Placeholders keep a 116 px minimum height on phones so the "Put Your Ad Here" text stays readable.
- The ad editor shows an "Upload at the slot size" guide with both sizes. The upload box, the slot panel, the "Where it shows" list and the preview outlines show each slot's size.
- Older saved ads keep their `size`, `customW` and `customH` values so they still load, but those values are now ignored. The publish check no longer validates width and height.
- Fixed two layout issues the new sizes exposed: the archive side column is now 300 px wide on desktop (it had shrunk to about 200 px), and on phones the archive column takes the screen width so a placeholder can't push the page wider than the screen.

### Files changed

- `frontend/src/lib/adZones.ts` adds `SlotSize`, `WIDE_SLOT`, `SIDE_SLOT`, `slotSize()` and `sizeLabel()`.
- `frontend/src/components/AdSlot.tsx` sizes every slot from `slotSize()` and ignores the old per-ad size fields.
- `frontend/src/app/admin/ads/page.tsx` removes the resize handles, dimension controls and size dropdowns, and adds the size guide and slot sizes in the UI.
- `frontend/src/lib/adValidation.ts` drops the width and height checks.
- `frontend/src/lib/types.ts` marks `customW` and `customH` as deprecated.
- `frontend/src/app/globals.css` makes ad slots keep their shape (`aspect-ratio`), fits media with `contain`, adds the size guide styles, and fixes the archive side column width and phone layout.
- `docs/context-file-tickets.md` records this change.

### Verification

- `npx tsc --noEmit` passed.
- Browser at 1280 × 800: the Ad Manager has no resize handles, no Dimensions section and no size dropdowns; the size guide shows both sizes.
- Uploaded a 400 × 400 picture, placed the ad in Home Below Hero and Archive Side Banner, and published. The home slot rendered at 970 × 250 and the side slot at 300 × 250, with the picture fitted inside each (`object-fit: contain`) and the link working.
- Archive at 1280 px: top slot 970 × 250, bottom slot 828 × 213 (narrower column, same shape), side slot 300 × 250.
- Phone at 375 px: no horizontal overflow on the home, archive, Top 10 and word pages. The home slot with a picture is 342 × 88; placeholders are 342 × 116.

### Pending

- The 970 × 250 and 300 × 250 sizes are a starting point until sizes are agreed with advertisers. Changing them only needs `WIDE_SLOT` and `SIDE_SLOT` in `adZones.ts`.
- Physical-device checks were not run.

## GA-16 — Implement Category Management in Word Library (revision: confirm before adding a category)

- Priority: Medium. Type: Revision. Role: Admin.
- Ticket branch: `feature/GA-16-Implement-Category-Management-in-Word-Library`. Base: `development` at `819c54e`, merged into the branch for this revision.
- Evidence: The Word Library's **Add** button saved a new category straight away. The revision asks for a validation pop-up before the category is added.

### Implementation

- Clicking **Add** now validates the name first, using the same rules as before (`checkCategoryName` in `lib/categories.ts`).
  - Empty, too short, too long, invalid characters, the reserved name "All", or a duplicate (ignoring case, spaces and punctuation): the error shows under the field and no pop-up opens. Duplicates and invalid names keep the button disabled while typing, as before.
  - A valid name opens a pop-up: **Add “Name”?** It lists the checks that passed (length and characters, not a duplicate, not similar) and explains the category will appear right away in the filters and the submit and edit forms.
- A similar name (plural or one letter off, for example "Vibe" vs "Vibes") shows a warning line in the pop-up, and the confirm button reads **Add anyway**. Otherwise it reads **Yes, add**. The live hint under the field now says the admin will be asked to confirm.
- **Cancel**, a click on the backdrop, or **Escape** closes the pop-up without adding anything and keeps the typed name. Confirming adds the category, clears the field, jumps to the page where it lands, and shows the success message. The store runs the same checks again on save.

### Files changed

- `frontend/src/app/admin/library/page.tsx` splits adding into validate (`submitNewCat`) and confirm (`confirmAddCat`) and adds the pop-up.
- `frontend/src/app/globals.css` adds the pop-up checklist styles (`.cat-confirm-checks`).
- `docs/context-file-tickets.md` records the revision.

### Verification

- `npx tsc --noEmit` passed.
- Browser as admin:
  - A blank name showed "Enter a category name." and no pop-up.
  - "Food" opened the pop-up with three passed checks and **Yes, add**. Cancel closed it, left the list unchanged, and kept "Food" in the field. Confirming added Food, cleared the field and showed "Category "Food" added."
  - "Vibe" showed the similar-name hint, then a pop-up with the warning and **Add anyway**. Escape closed it without adding.
  - "vibes" kept the Add button disabled with ""Vibes" already exists."
- No database, API, or dependency changes.

### Pending

- The pop-up was checked in the narrow browser pane. Physical-device checks were not run.

## GA-27 — Remove Duplicate Add Slang Button in My Words

- Priority: Low. Type: UI Improvement. Role: Registered User.
- Ticket branch: `task/GA-27-Remove-Duplicate-Add-Slang-Button-in-My-Words`. Base: `feature/GA-16-Implement-Category-Management-in-Word-Library` at `a7a2300` (includes `development` at `819c54e`).
- Evidence: The My Words page had a **+ Add Slang** button in its title section, even though the same button is already in the header.

### Implementation

- Removed the **+ Add Slang** link from the My Words title section. The header's **+ Add Slang** stays: in the navbar on desktop and in the menu on phones.
- Kept the **Submit your first word** button in the empty state. It only shows for users with no submissions and is a first-time prompt, not the duplicate.
- The title section keeps the existing `.section-head` layout, so the title and summary line stay left-aligned with the hairline rule below.

### Files changed

- `frontend/src/app/my-submissions/page.tsx` removes the duplicate link.
- `docs/context-file-tickets.md` records the change.

### Verification

- `npx tsc --noEmit` passed.
- Browser at 1280 × 800 as `kyla@genarchives.test`: the title section has no buttons; the only visible **+ Add Slang** is in the header, and clicking it opens `/submit`.
- Browser at 375 × 812: no Add Slang button in the page, no horizontal overflow, and the menu's **+ Add Slang** opens `/submit`.
- No database, API, or dependency changes.

### Pending

- This branch was created from the GA-16 branch, so its PR also shows the GA-16 category pop-up until GA-16 is merged into `development`.

## GA-17 — Add User Dropdown and Reposition Notifications in the Header

- Priority: Medium. Type: UI/UX Improvement. Role: Registered User / Admin.
- Ticket branch: `feature/GA-17-Add-User-Dropdown-and-Reposition-Notifications-in-the-Header`. Base: `development` at `ede6ebf`.
- Evidence: The desktop header showed a static username chip and a separate **Log out** button, with the Notifications bell placed to the left of the username instead of to the right of **+ Add Slang**.

### Implementation

- Converted the desktop header username chip in `Navbar.tsx` into an accessible dropdown trigger (`aria-haspopup="menu"`, `aria-expanded`, rotating chevron) that opens an account menu containing the user's role (`MEMBER` / `ADMIN`), username, email, and **Log out** action.
- Removed the separate **Log out** button from the desktop header.
- Repositioned the desktop Notifications bell (`NotificationBell`) to the right of **+ Add Slang** so the action order is `[Username ▾]` → `[+ Add Slang]` → `[Notifications]`.
- Added dismissal on outside click (`pointerdown`), `Escape` key, route change, and selecting **Log out** (which closes the dropdown and opens the existing logout confirmation modal).
- Kept **Log out** accessible inside the mobile navigation drawer (`.nav-sheet`) and closed the drawer when **Log out** is tapped.
- Styled `.user-menu`, `.user-chip-btn`, and `.user-dropdown` in `globals.css` to match the existing editorial newsprint theme and `.notif-panel` animation.

### Files changed

- `frontend/src/components/Navbar.tsx` turns the username chip into a dropdown containing **Log out**, removes the standalone **Log out** button, and moves `NotificationBell` to the right of **+ Add Slang**.
- `frontend/src/app/globals.css` adds the user dropdown button, rotating chevron, and account menu styles.
- `docs/context-file-tickets.md` records the implementation and verification.

### Verification

- `npx tsc --noEmit` and `npm run build` passed with 0 errors.
- Browser at 1280 × 800 as `kyla@genarchives.test` (Registered User):
  - No separate **Log out** button appears in the desktop header.
  - Notifications bell renders to the right of **+ Add Slang** (`user x=920.8`, `+ Add Slang x=1054.2`, `Notifications x=1176`).
  - Clicking the username opens the dropdown with **Log out**; clicking outside closes it; selecting **Log out** closes the dropdown and opens the logout confirmation modal.
- Browser at 1280 × 800 as `admin@genarchives.test` (Admin):
  - Clicking the username opens the dropdown showing the `ADMIN` role badge and **Log out**; pressing `Escape` closes it.
- Browser at 390 × 844 as `kyla@genarchives.test`:
  - **Log out** remains accessible inside the mobile menu drawer with 0 horizontal overflow.
- No database, API, or dependency changes.

### Pending

- Physical-device checks were not run.

## GA-26 — Implement Sign In with Google

- Priority: Medium. Type: New Feature. Role: Guest / Registered User.
- Ticket branch: `feature/GA-26-Implement-Sign-In-with-Google`. Base: `development` at `26f8226`.
- Evidence: Guests could only register or sign in with email and password. There was no option to sign in with a Google account or automatically register new Google users.

### Implementation

- **Supabase Google OAuth (primary flow when Supabase is configured):**
  - Added `GET /api/auth/google/config` in `backend/app/routers/auth.py` to return `{ mode: "supabase", authorizeUrl }` pointing to `{SUPABASE_URL}/auth/v1/authorize?provider=google&redirect_to=...` (validating `redirect_to` against `CORS_ORIGINS` to prevent open redirects).
  - Added `POST /api/auth/google/callback` to verify the Supabase OAuth bearer token via `SupabaseApi.user_from_token()`, load the user's `public.profiles` row, and return the standard `AuthResponse` with `isNewUser`.
  - Added `frontend/src/app/auth/callback/page.tsx` to read the OAuth `#access_token` hash, clear it from browser history, complete login via `completeGoogleSupabase()`, and redirect to the saved `next` path (default `/archive`).
  - Added `database/migrations/008_google_oauth_profile_trigger.sql` to harden `public.handle_new_user()` so Google emails with non-alphanumeric characters, short/long prefixes, or duplicate usernames always produce a valid, unique `public.profiles` row (`role = 'user'`) while keeping existing linked accounts untouched (`on conflict (id) do nothing`).
- **Local JSON dev fallback (when Supabase env vars are not set):**
  - Added `POST /api/auth/google` (disabled whenever Supabase is active) that signs straight into an existing account by email without creating a duplicate, or auto-registers a new Registered User (`role = 'user'`) with a unique sanitized username.
- **UI (`AuthExperience.tsx`, `auth.css`, `store.tsx`):**
  - Added a **Sign in with Google** button with an inline 4-color Google "G" SVG and `or` divider to both the Login (`/login`) and Registration (`/signup`) faces.
  - Added `getGoogleAuthConfig`, `completeGoogleSupabase`, and `loginWithGoogle` to `useStore()`.

### Files changed

- `backend/app/routers/auth.py` adds `/api/auth/google/config`, `/api/auth/google/callback`, and local-only `/api/auth/google`.
- `backend/app/schemas/auth.py` and `backend/app/schemas/__init__.py` add `GoogleConfigResponse`, `GoogleCallbackRequest`, `GoogleLocalRequest`, and `is_new_user` on `AuthResponse`.
- `backend/tests/test_auth_and_slangs.py` adds automated tests for Google sign-in (config, existing account reuse without duplicate, and new user auto-registration).
- `database/migrations/008_google_oauth_profile_trigger.sql` hardens `public.handle_new_user()` for Google OAuth sign-ins.
- `frontend/src/app/auth/callback/page.tsx` handles the Supabase Google OAuth redirect callback.
- `frontend/src/components/AuthExperience.tsx` and `frontend/src/app/auth.css` add the **Sign in with Google** button on Login and Sign up plus the local-dev chooser fallback.
- `frontend/src/lib/store.tsx` wires Google auth methods and welcome toasts.
- `docs/context-file-tickets.md` records the implementation and verification.

### Verification

- `py -3.12 -m pytest -q` passed (`9 passed`, including new Google sign-in tests).
- `npx tsc --noEmit` and `npm run build` passed with 0 errors across all 16 routes.
- Enabled Google OAuth provider on the **Gen-Archives** Supabase project (`diojamywtgipiysbpzmt`), added `http://localhost:3000/auth/callback` to Redirect URLs, and ran `008_google_oauth_profile_trigger.sql` in the SQL Editor.
- Verified live end-to-end in a regular desktop browser: clicking **Sign in with Google** on `/login` redirected to `accounts.google.com`, registered and signed in `resurreccionprince2@gmail.com` via Supabase (`GET /callback` 302, 0 auth errors), and returned to Gen Archives signed in.

### Pending

- Google Cloud OAuth consent screen (`Gen Archives`) is in **Testing** mode with team + QA Gmail addresses added under Test users (`5 / 100`). Before public launch on Vercel, add the production domain to Supabase Redirect URLs, Google Authorized JavaScript origins, and Branding (homepage + privacy policy URL), then click **Publish App**.
- Physical-device checks were not run.
