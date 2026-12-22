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

## GA-28 — Implement Forgot and Change Password Functionality

- Priority: High. Type: Functional Improvement. Role: Admin and Registered User.
- Ticket branch: `feature/GA-28-Implement-Forgot-and-Change-Password-Functionality`. Base: `development` at `26f8226`.
- Evidence: Users had no way to recover a forgotten password or to change their password. The login screen's "Forgot password?" form was a mock that sent nothing.

### Implementation

- **Email delivery decision:** reset emails go through **Supabase Auth's** recovery flow, sent with **Brevo** as Supabase's custom SMTP (a dashboard setting, no code). Supabase creates the one-time link and handles expiry and reuse. The backend never handles email credentials.
- **Forgot password** (Log in → Forgot password?): `POST /api/auth/forgot-password` asks Supabase to email a reset link to `/reset-password`. The reply is the same whether or not the email has an account. Too many requests return a clear "wait a few minutes" message.
- **Reset Password page** (`/reset-password`): reads the link, removes the token from the address bar, and asks for a new password and confirmation. `POST /api/auth/reset-password` sets it, then signs out the link's session so it can't be reused. Invalid, expired, already-used and missing links show "Link not valid" with **Request a new link** (opens the Forgot password form) and **Back to log in**. On success it shows a confirmation, then goes to Log in, which shows "Your password has been reset."
- **Change Password page** (`/account/password`): **Change password** in the username dropdown (and the phone menu) for admins and registered users. It asks for the current password, a new password and a confirmation. `POST /api/auth/change-password` checks the current password with Supabase, updates it, and returns a fresh session so the user stays signed in. **Cancel** goes back to the previous page. A confirmation panel and a toast show on success.
- **Password rules** (reset, change, and the existing sign-up form): 8–72 characters with a lowercase letter, an uppercase letter, a number and a symbol. The new password must differ from the current one, and the confirmation must match. The API enforces the rules (`backend/app/core/passwords.py`) and the forms show a live checklist (`frontend/src/lib/password.ts`).
- **Local mode** (no Supabase keys): the same flows work against `backend/data/db.json`. Reset links are signed, expire in 1 hour, stop working once the password changes, and are printed in the API log instead of emailed.

### Files changed

- `backend/app/routers/auth.py` adds `forgot-password`, `reset-password` and `change-password`.
- `backend/app/core/supabase_api.py` adds `send_password_reset`, `update_password` and `sign_out`.
- `backend/app/core/passwords.py` (new) holds the password rules.
- `backend/app/core/security.py` adds local-mode reset tokens (separate signing key, so they can't be used to log in).
- `backend/app/repositories/local_store.py` adds `set_password_hash` for local mode.
- `backend/app/schemas/auth.py` and `__init__.py` add the request and response models.
- `backend/tests/test_password_reset_change.py` (new) has 6 tests.
- `frontend/src/app/reset-password/page.tsx` and `frontend/src/app/account/password/page.tsx` are the new pages.
- `frontend/src/components/PasswordField.tsx` (new) has the password input with show/hide, Caps Lock note and rules checklist.
- `frontend/src/lib/password.ts` (new) holds the shared rules. `AuthExperience.tsx` now imports them, connects Forgot password to the API, and shows the reset confirmation on Log in.
- `frontend/src/components/Navbar.tsx` adds **Change password** to the dropdown and phone menu.
- `frontend/src/lib/store.tsx`, `api.ts` and `types.ts` add `forgotPassword`, `resetPassword` and `changePassword`, and the HTTP status on `ApiError`.
- `frontend/src/app/globals.css` and `auth.css` add the page and notice styles.
- `docs/context-file-tickets.md` records this ticket.

### Verification

- `pytest`: 14 passed (6 new). They cover the password rules, the same reply for known and unknown emails, a reset that works once, invalid and login tokens rejected as reset tokens, reset tokens rejected for login, and change password (wrong current, same password, still signed in, only the new password logs in).
- `npx tsc --noEmit` passed.
- Browser, against a local-mode API:
  - Forgot password sent a link, and invalid email was caught.
  - The reset page caught an empty field, a weak password and a mismatch, then reset the password, removed the token from the URL, and redirected to Log in with the confirmation notice. The new password logged in and the old one was rejected.
  - Reusing the link, a broken link, a Supabase "otp_expired" link and no link each showed the right message. **Request a new link** opened the Forgot password form.
  - Change password from the dropdown: Cancel returned to My words. Wrong current, same-as-current and mismatch were caught. A successful change showed the confirmation and toast, the user stayed signed in, and only the new password logged in.
  - Admin and user dropdowns and the phone menu show Change password. Logged-out visitors get the login gate. Both pages fit at 375 px.
- Supabase email, end-to-end: the Forgot password request sent through Supabase + Brevo delivered the reset email to a real Gmail inbox.

### Revision: log in always goes to the homepage

- **Problem:** after logging out on the Change Password page and logging back in, the user was sent back to Change Password. The Log in links remembered the current page (`/login?next=/account/password`).
- **Fix:** every successful log in, sign up and Google sign-in now goes to the homepage (`/`).
  - The Log in and Create account links in the header and the login gate no longer add `?next=`.
  - Old links that still carry `?next=` are ignored.
  - The success message now says "Taking you to the homepage."
- **Files:** `frontend/src/components/AuthExperience.tsx` (`nextPath`), `frontend/src/app/auth/callback/page.tsx` (Google), `frontend/src/components/Guard.tsx`, `frontend/src/components/Navbar.tsx`.
- **Verified:**
  - Opened Change Password, logged out there, logged back in, and landed on `/`.
  - `/login?next=/account/password` also lands on `/`.
  - `npx tsc --noEmit` passed.

### Pending

- **Email setup (done):**
  - Brevo is set as Supabase's custom SMTP (project `diojamywtgipiysbpzmt`): `smtp-relay.brevo.com:587`, sender `genarchive2@gmail.com`.
  - The SMTP Username must be the Brevo **SMTP login** (`…@smtp-brevo.com`), not the Brevo account email, and the Password must be a Brevo **SMTP key**. A wrong value shows as `535 5.7.8 Authentication failed` in Supabase's Auth logs.
- **Redirect URLs:** add the live site's `/reset-password` to Authentication → URL Configuration → Redirect URLs when the site is deployed.
- **Sender domain:** Brevo flags Gmail senders ("Freemail domain is not recommended", no DMARC), so some emails may land in spam. When the team has a domain, authenticate it in Brevo and use a sender on that domain.
- **SMTP key expiry:** the key expires Dec 15, 2027, or after 90 days unused. Generate a new one and update Supabase when that happens.
- **Optional:** reword Supabase's Reset Password email template, and adjust the email rate limit.
- **Sign-up rules:** the sign-up API still accepts 6-character passwords, though the form requires the stronger rules. Consider applying `password_problem` to sign-up too.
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

## GA-30 — Rename Most Submitted to Most Published

- Priority: Low. Type: Improvement. Role: Guest / Registered User.
- Ticket branch: `task/GA-30-Rename-Most-Submitted-To-Most-Published`. Base: `development` at `dde2734`.
- Evidence: The Top 10 tab **Most submitted** only counts a user's approved words, but the label suggests pending and rejected submissions count too.

### Implementation

- Renamed the second Top 10 tab from **Most submitted** to **Most published**. Approved words are the ones published in the public archive, so the label now matches what is counted.
- Reworded the page description: "Most viewed counts every view on your published words. Most published counts how many of your words made it into the archive. Pending and rejected words don't count."
- The "your rank" banner on the Most published tab now reads "You have N published words."
- Ranking logic is unchanged: Most published still counts only approved words, with total views as the tiebreaker.

### Files changed

- `frontend/src/app/leaderboard/page.tsx` renames the tab, the description, and the banner unit.
- `AGENTS.md` renames the leaderboard rule to **Most published**.
- `backend/app/routers/leaderboard.py` updates the endpoint docstring only.
- `docs/context-file-tickets.md` records the change.

### Verification

- `npx tsc --noEmit` passed.
- No other user-facing text says "Most submitted". Other pages keep "approved words" where they talk about review status (My words, Submit form, Admin library).
- No database, API, or dependency changes.

### Pending

- Check the tab and banner on `/leaderboard` in the browser, including at 375 px.
- Physical-device checks were not run.

## GA-31 — Implement Skeleton Loading Across the System

- Priority: Medium. Type: UI/UX Improvement. Role: Guest / Registered User / Admin.
- Ticket branch: `feature/GA-31-Implement-Skeleton-Loading-Across-the-System`. Base: `development` at `9b1d0fa`.
- Evidence: While pages loaded, Home, Archive, and Top 10 briefly flashed `0` counts or empty-state messages before data arrived, while guarded/detail pages showed only a generic `.spinner`.

### Implementation

- Added a shared `.sk` shimmer primitive and layout helper styles in `frontend/src/app/globals.css` matching the existing Login page skeleton (`.auth .sk`: square corners, `linear-gradient(100deg, rgba(20, 20, 19, 0.05) 30%, rgba(20, 20, 19, 0.1) 50%, rgba(20, 20, 19, 0.05) 70%)`, `skShine 1.3s linear infinite`, respecting `prefers-reduced-motion`).
- Created `frontend/src/components/Skeletons.tsx` with layout-matched skeleton placeholders (`aria-busy="true"`) for every listed page.
- Updated `frontend/src/components/Guard.tsx` to accept an optional `fallback` prop and render skeletons instead of `.spinner` while `!ready`.
- Wired skeletons into all 11 pages:
  - **Home (`/`):** stats (no `0` flash), Word of the Day card, Trending Right Now (6 card placeholders), and Top Contributors (3 rows).
  - **Archive (`/archive`):** word cards grid (`cols-2`/`cols-3`), count indicator (no `0` or empty-state flash), and `<Suspense>` fallback.
  - **Word Details (`/word/[slug]`):** category tag, word heading, meaning, action buttons, example/meta panel, and related words.
  - **Top 10 (`/leaderboard`):** top 3 podium cards and rows 4–10 (no empty-state flash).
  - **My Words (`/my-submissions`):** title/views summary, search bar, filter tabs, and word list.
  - **Add Slang (`/submit`):** submission form fields, category chips, and live preview card.
  - **Change Password (`/account/password`):** 3 password fields and action buttons.
  - **Reset Password (`/reset-password`):** 2 password fields and action buttons while verifying the link.
  - **Review Queue (`/admin`):** summary pills, tabs, search bar, and submission list.
  - **Word Library (`/admin/library`):** counts, tabs, search/category filters, and word list.
  - **Ads Manager (`/admin/ads`):** header and 3-column workspace (ad library, page preview, and settings panel).

### Files changed

- `frontend/src/app/globals.css` adds the shared `.sk` shimmer primitive, `skShine` keyframes, skeleton layout helpers, and reduced-motion rule.
- `frontend/src/components/Skeletons.tsx` adds reusable skeleton components for all 11 pages.
- `frontend/src/components/Guard.tsx` adds the `fallback` prop and removes the `.spinner` loading view.
- `frontend/src/app/page.tsx`, `archive/page.tsx`, `word/[slug]/page.tsx`, `leaderboard/page.tsx`, `my-submissions/page.tsx`, `submit/page.tsx`, `account/password/page.tsx`, `reset-password/page.tsx`, `admin/page.tsx`, `admin/library/page.tsx`, and `admin/ads/page.tsx` wire their page-specific skeletons while loading.
- `docs/context-file-tickets.md` records the implementation and verification.

### Verification

- Confirmed `0` remaining `className="spinner"` usages across `frontend/src`.
- `npx tsc --noEmit` and `npm run build` passed with 0 errors across all 18 routes.
- Playwright verification with pending API requests across desktop (`1280 × 800`) and mobile (`390 × 844`):
  - All tested pages rendered `.sk` placeholders (`10`–`72` blocks per page), `0` `.spinner` elements, `0` premature `0`/empty-state flashes, `0` page errors, and `0` mobile horizontal overflow.
- Visually inspected captured skeleton screenshots for Home, Archive, and Ads Manager.
- No database, API, or dependency changes.

### Pending

- Physical-device checks were not run.

## GA-32 — Optimize Navigation Speed Within the System

- Priority: Medium. Type: Performance Improvement. Role: All Roles. Page: System-wide.
- Ticket branch: `task/GA-32-Optimize-Navigation-Speed-Within-the-system`. Base: `development` at `9b1d0fa`.
- Evidence: There was a noticeable delay when moving from one page to another within the system.

### Cause

- Moving between pages with the navbar was already fast (60–140 ms): every link uses Next.js `<Link>`, and the data is loaded once by the store, not per page.
- The delay came from the **full data load** in `refresh()` (`frontend/src/lib/store.tsx`). It runs when the site opens or is reloaded, after logging in or out, and after every action (submit, approve, reject, edit). Until it finishes, signed-in pages are empty or show a spinner.
  - **Frontend:** the requests ran one after another in five steps: users + categories + slangs → `/api/auth/me` → `/api/slangs/me` → `/api/notifications` or `/api/admin/slangs` → ads. Admins also downloaded `/api/slangs/me` and then threw it away, because `/api/admin/slangs` replaces it.
  - **Backend:** `SupabaseRepository.list_slangs()` made three Supabase calls one after another (categories, relations, slangs). Every slang endpoint uses it, so each one took 0.6–0.85 s.
- Measured before the fix: content ready after ~3.0 s for an admin and ~2.5 s for a user.
- In `npm run dev`, the first visit to each page also waits 0.5–1.3 s while Next.js compiles it. This only happens in development; a production build is precompiled.

### Implementation

- `refresh()` now runs independent requests together. `/api/auth/me` runs with users, categories and slangs. Then admins load only `/api/admin/slangs`, and users load `/api/slangs/me` and `/api/notifications` together. A full load is now two round trips instead of five.
- Ads load after the page data, so their requests (nine ad zones for users and guests) don't queue in front of it. Ads still never block the page.
- The saved login token is cleared only when the API rejects it. A request that was cut off (reload, lost connection) no longer logs the user out.
- `list_slangs()` runs its three Supabase reads at the same time with a small thread pool.
- What each role sees is unchanged.

### Files changed

- `frontend/src/lib/store.tsx` parallelizes `refresh()`, drops the unused admin request, loads ads after page data, and keeps the token on cut-off requests.
- `backend/app/repositories/supabase_store.py` runs the three reads in `list_slangs()` in parallel.
- `docs/context-file-tickets.md` records the cause, fix and verification.

### Verification

- `py -3.12 -m pytest -q` passed (`15 passed`). `npx tsc --noEmit` passed.
- Measured in a browser against the live Supabase project, signed-in full load until the page data is ready:
  - Admin: ~3.0 s → ~1.1 s.
  - User: ~2.5 s → ~1.2 s.
  - `/api/slangs`: ~0.63 s → ~0.15–0.2 s.
- Navbar navigation stayed fast for guest, user and admin across Home, Archive, Top 10, My words, Review, Word Library and Ad Manager. Each page showed its title, the user's bell was present, and there were no console errors.
- A token set before a reload that cut off the first requests was kept, and the admin data loaded on the next try.
- No database or dependency changes.

### Pending

- `npm run build` was not run because the dev server was using the same `.next` folder. Run it before merging.
- Optional: `next dev --turbopack` would shorten the first-visit compile in development. Not changed here because it affects how the whole team runs the app.
- Some home networks (for example, PLDT) cannot reach one of the Supabase project's two Cloudflare IP addresses, so some requests can still hang. That is outside the code.
- Physical-device checks were not run.

## GA-30 — Update Top 10 Label and Home Page Content

- Priority: Medium. Type: UI Improvement. Role: Guest / Registered User. Page: Top 10 / Home.
- Ticket branch: `task/GA-30-Update-top10-label-and-homepage-content`. Base: `development` at `9b1d0fa`.
- Evidence: The Top 10 "Most submitted" tab only counts approved words, so the label was misleading. The Home tagline used a different font from the "Gen Archives" title, and the Home description needed to explain Gen Archives better.

### Implementation

- **Top 10:** already done in the first GA-30 branch (PR #38, merged): the tab reads **Most published**, the description explains that only published words count, and no "Most submitted" text remains. No further change was needed.
- **Home tagline:** "keeping words alive." now uses the title's font (Inter, same weight and size, not italic). It keeps the vermilion accent color so it still stands out.
- **Home description:** replaced with "Gen Archives explains the slang filling your feed, from Gen Z terms to Pinoy expressions, with plain meanings and real examples. Know a word? Add it."
- Removed the Instrument Serif font. The tagline was its only user, so the site no longer downloads it. This matches the AGENTS.md font rule (Inter and IBM Plex Mono only).

### Files changed

- `frontend/src/app/globals.css` makes `.hero-title em` use the title font and removes the unused `--serif` token.
- `frontend/src/app/layout.tsx` removes the Instrument Serif import.
- `frontend/src/app/page.tsx` replaces the Home description.
- `docs/context-file-tickets.md` records the change.

### Verification

- `npx tsc --noEmit` passed.
- Browser at 1280 × 800 and 375 × 812: the title and tagline both compute to Inter Variable, weight 600, normal style, same size. The new description shows in full, and there is no horizontal scroll at 375 px.
- `/leaderboard` has no "Most submitted" text.
- No database, API, or dependency changes.

### Pending

- The tagline is wider in Inter, so on desktop "keeping words alive." now wraps to two lines (three lines for the whole title). Confirm this is acceptable.
- Physical-device checks were not run.

## GA-34 — Store Ad Media in Supabase

- Type: New Feature. Role: Admin (uploads) / All visitors (see ads). Page: Admin Ads.
- Ticket branch: `feature/GA-34-Store-Ad-Media-in-Supabase`. Base: `development` at `9b1d0fa`.
- Evidence: Ad images, GIFs and videos uploaded on the Ads page were saved only in the uploading admin's browser (IndexedDB). Supabase kept the ad with the file name but no file or URL (`media_url` was empty), so guests, users, other admins and other devices saw an empty slot, and clearing browser data lost the file.

### Implementation

- **Storage bucket:** `database/migrations/009_ad_media_bucket.sql` creates the public `ad-media` bucket: 10 MB limit, PNG, JPG, GIF, WebP, MP4 and WebM only. SVG is left out because it can carry scripts. No Storage policies are added: browsers can only read through the public URL, and only the API (with the secret key) can write.
- **API:** `POST /api/ads/media` (admins only) takes the raw file as the request body with its Content-Type and an optional `name` query. It checks type and size (400 / 413), uploads to `ad-media/<year>/<month>/<random>.<ext>`, and returns `{ type, url, name }`. Upload or network failures return 502 "Couldn't upload the file. Try again." In local JSON mode (no Supabase) it returns the file as a data URL so local development still works.
- **Ads page:** "Upload" now sends the file through `useStore().uploadAdMedia()` and saves the returned public URL on the creative, so `media_url` is stored in Supabase and every visitor loads the same file. The file picker and checks accept the same six types, and the hint no longer lists SVG.
- A creative without a URL (uploaded before this change) shows "only saved in this browser. Upload it again so visitors can see it."
- **Loading state:** ad pictures and videos now show a spinner inside a slot-sized frame until the file has loaded, then fade in (opacity only). The new `AdMediaView` component is used by every ad slot (public pages and the Ads page live canvas) and by the picture preview in the Ads editor, so a slow download no longer looks like a broken or empty ad.
- **Live preview updates in place:** every change on the Ads page (add or remove a picture, upload, place or remove an ad) used to reload the whole preview page in its iframe. The preview flashed "Loading preview…", showed 0 words, hid the other pictures, and could show stale data because the save to the server finishes a few seconds later. The editor now posts its current draft ads and slots to the preview (`postMessage`, same origin and parent window only), and the preview's store applies them without reloading.
- **Busy buttons:** buttons that wait for the server now show a small spinner and a "…ing" label, and can't be pressed twice: **Publish Changes** and **Publish anyway** ("Publishing…", with Go back and closing the dialog blocked until it finishes), **+ Add to Library** ("Adding…") and the upload's **Save to ad** ("Uploading…").
- **Busy buttons across the system:** the same spinner and label (new `BusyLabel` component) now appear on every button that waits for the server. Review: **Approve** ("Approving…") and **Reject** ("Rejecting…"); the dialog stays open until the server answers and shows the error there if it fails. Submit and edit forms (`SubmitForm`): the confirm button ("Saving…"), with Go back and the overlay blocked. Password pages: **Save** ("Saving…"). Word Library: **Yes, add**, rename **Save**, **Yes, remove** and **Yes, delete** ("Adding…", "Saving…", "Removing…", "Deleting…"); each dialog stays open until the server answers and shows the error if it fails. A busy button is now lighter (opacity 0.65) and can't be pressed again, so it is clear the click registered. `reject()` in the store now returns a promise and no longer shows its own error toast, because the Review dialog shows the error.
- **Activate button on paused ads:** the play button of a paused ad in the Ad Library was faded (opacity 0.45), so it looked disabled. It is now a solid accent-color button with a white icon (dark on hover), so it is clear it can be clicked to turn the ad back on.
- **Ads in the same slot take turns every 10 seconds:** before, a slot with two or more ads picked one at random on each page load and kept it. Now `AdSlot` shows the next ad (or picture) in the slot every 10 seconds, in order, looping. It waits while the tab is hidden or the ad has keyboard focus. Hovering does not pause it: an earlier version paused on hover, and because the slot is large the pointer often rested on it, so the ads looked stuck on one. The first ad is still random per visit (never the one seen last). The Ads page "Studio tip" text was updated.
- **No guest navbar on hard refresh (existing bug):** after a hard refresh, the navbar showed the guest version ("Log in" button, no admin links) for about 2 s while it checked the saved login, so an admin looked logged out. The navbar now shows skeleton placeholders (GA-31 `Sk`) in the account area until the store is `ready`; the page content already uses the GA-31 skeletons. (Checking the saved login in parallel with the public data, also done here at first, now comes from GA-32.)
- **Spinners kept turning with reduced motion:** the global `prefers-reduced-motion` rule stopped every animation after one frame, so on computers with animations turned off (Windows "Animation effects" off) every loading spinner looked frozen. Loading spinners are now exempt: they keep turning, slower (1.6 s per turn). Other motion is still reduced.
- **Slot boxes match the slots:** the Ads page measured the preview once, 0.9 s after it loaded, often before the ads had appeared, so a placed ad's box (for example "aljonicks 970 × 250") was drawn much smaller than its slot. The preview is now measured again whenever its page or ad zones change size (`ResizeObserver` inside the preview, no scroll listeners).
- **Ad saves no longer overwrite each other:** two saves of the same ad at once (for example "Add another picture" then "Remove" within a few seconds) let the slower save write old data back, leaving the removed picture in place. The store now sends ad saves one after another, and the API runs ad writes one at a time (`_one_write_at_a_time` in `routers/ads.py`).
- **Fixed "The ad could not be saved." after an upload (existing bug):** every ad save deletes and re-inserts all ads (`SupabaseRepository._replace_ads`), and the database gave each ad a new id each time. The Ads page kept the old id, so its next save (for example, saving the uploaded picture) got 404 "Ad not found". Re-inserted ads and creatives now keep their ids. New ads still get an id from the database, and new creatives get a fresh uuid so every row in the bulk insert has the same keys.

### Files changed

- `database/migrations/009_ad_media_bucket.sql` (new) creates the `ad-media` bucket.
- `backend/app/core/supabase_api.py` adds `upload_object()`.
- `backend/app/routers/ads.py` adds `POST /api/ads/media` and runs ad writes one at a time.
- `backend/app/repositories/supabase_store.py` keeps ad and creative ids when ads are saved.
- `backend/tests/test_ads.py` adds upload tests (admin upload, video, 401/403, SVG, empty and oversized files).
- `frontend/src/lib/store.tsx` adds `uploadAdMedia()`, applies draft ads posted by the Ads page to its preview, and sends ad saves one after another.
- `frontend/src/app/admin/ads/page.tsx` uploads through the API, limits file types, updates the hints, uses `AdMediaView` for the picture preview, adds busy states to Publish, Publish anyway, Add to Library and Save to ad, posts the draft to the live preview instead of reloading it, and re-measures slot boxes when the preview resizes.
- `frontend/src/components/AdMediaView.tsx` (new) shows a spinner until an ad picture or video loads.
- `frontend/src/components/AdSlot.tsx` uses `AdMediaView` and rotates the ads in a slot every 10 seconds.
- `frontend/src/components/Navbar.tsx` shows skeletons instead of "Log in" until the store is ready. After merging GA-32, `store.tsx` uses GA-32's parallel login check and keeps the Ads page preview draft when ads load.
- `frontend/src/components/BusyLabel.tsx` (new) swaps a button label for a spinner and "…ing" text while it waits.
- `frontend/src/app/admin/page.tsx` adds busy states to Approve and Reject and keeps the dialog open until done.
- `frontend/src/app/admin/library/page.tsx` adds busy states to add, rename and remove category and to delete word.
- `frontend/src/components/SubmitForm.tsx` adds a busy state to the confirm button.
- `frontend/src/app/account/password/page.tsx` and `frontend/src/app/reset-password/page.tsx` add a busy state to Save.
- `frontend/src/app/globals.css` adds the `.ad-media` loading styles, the `.btn-spinner` busy-button styles, the lighter `aria-busy` button style, and keeps loading spinners turning with reduced motion.
- `docs/context-file-tickets.md` records the change.

### Verification

- `python -m pytest -q` passed (`17 passed`, 2 new). `npx tsc --noEmit` passed. After merging `development` (GA-28, GA-31): pytest `17 passed`, `npx tsc --noEmit` and `npm run build` passed.
- Ran `009_ad_media_bucket.sql` in the Supabase SQL Editor. The bucket is public, 10 MB, with the six allowed types.
- Live: an admin upload through `POST /api/ads/media` returned a `…/storage/v1/object/public/ad-media/2026/12/….png` URL. The file downloaded without logging in, byte-for-byte identical. The test file was then deleted from the bucket.
- Without the bucket, the endpoint returned 502 with the friendly message instead of crashing.
- Live preview, checked in the browser: "Add another picture" then "Remove" caused 0 preview reloads, no "Loading preview…" and picture 1 stayed visible. Posting an empty draft emptied the slot in place.
- Busy buttons, checked with every ad write held for 3 s and then cancelled (nothing reached the server): after **Publish anyway**, both publish buttons showed the spinner and "Publishing…", were disabled with `aria-busy="true"`, and Go back was disabled. They returned to "Publish Changes" when the request ended.
- Hard refresh, checked in the browser logged in as admin on `/archive` after merging GA-31: the navbar went from skeletons straight to "archivist + Add Slang". "Log in" never appeared.
- Rotation, checked in the browser on Home with "aljonicks" and "sa" both published in Below Hero: the picture changed at 6 s, 16 s, 26 s and 36 s, alternating between the two.
- Reduced motion, checked in the browser with `prefers-reduced-motion: reduce`: a busy button's spinner had `animation-duration: 1.6s` and `animation-iteration-count: infinite` (it keeps turning), and the button's opacity was 0.65.
- Slot box, checked at 1920 × 1000: the "aljonicks" box and the Home "Below Hero" slot had the same position and size on screen (723 × 186 px), with the picture inside it.
- Overlapping saves: before the fix, "Add another picture" then "Remove" one second later left 2 pictures on the server. After the fix the two saves ran one after another (the second started when the first finished) and the ad ended with 1 picture.
- Loading state, checked in the browser with the picture download delayed by 4 s: the slot showed the frame and spinner with the picture hidden, then the spinner disappeared and the picture showed at full opacity.
- Uploading on the Ads page saved the file to the bucket, but the ad save failed with "The ad could not be saved." Reproduced through the API: the first save returned 200, then every later save returned 404. After the fix, five saves in a row returned 200 with the same ad and creative ids, and saving an existing plus a new creative together worked.

### Pending

- Re-upload the existing "damo" ad image: its file was only in one browser and its `media_url` is empty.
- Files are not deleted from the bucket when an ad or creative is removed. Add cleanup later if storage grows.
- Each ad save still deletes and re-inserts every ad (about 2–4 s on the free plan). During that window a read of the ads (the Ads page loading, or a visitor loading an ad slot) can briefly see no ads. Replacing it with per-ad updates in one transaction would be faster and safer. Left for a separate ticket.
- Files are served with a 1-year cache. Each upload gets a new random name, so replacing an image always shows the new one, but a deleted file can stay reachable from the CDN for a while.
- The browser-only IndexedDB code (`frontend/src/lib/adMedia.ts`) is kept so old creatives in the uploading admin's browser still preview. It can be removed once all ads are re-uploaded.
- A full upload through the Ads page UI was not run. The busy states on Review, Word Library, the submit form and the password pages were type-checked but not clicked through in the browser.
- Physical-device checks were not run.

## GA-33 — Implement View Count

- Priority: Medium. Type: Security / Backend Integration. Role: All Roles. Page: Archive — Word Details / Top 10.
- Ticket branch: `feature/GA-33-Implement-viewcount`. Base: `development` at `922682f`.
- Evidence: `POST /api/slangs/{id}/view` added 1 on every call. The only limit was the browser's `sessionStorage`, so opening a word in a new tab, clearing the session or calling the API directly counted again. Nothing was recorded, so a word's count could not be checked.

### Implementation

- **Table:** `database/migrations/010_slang_views.sql` adds `slang_views` (word, viewer key, time). Deleting a word deletes its views. Row level security is on with no policies, so only the API can read or write it.
- **Rules:**
  - A signed-in user counts **once per word, ever**. The viewer key is `user:<profile id>`.
  - A guest counts **once per word per browser every 24 hours**. Guests can't be identified for sure, so they get a time window. The browser sends a random id (`X-Visitor-Id`, kept in `localStorage`). Without a valid id, the API falls back to the address and browser. The key is an HMAC hash (`guest:<hash>`), so no raw IP or id is stored.
- **One database call per view:** the API calls the Postgres function `record_slang_view`. It checks for a view inside the window, records the new view and adds 1 to `slangs.views` in one transaction. A lock on the word and viewer makes two requests at the same moment count once. The function can only be run with the service key.
- **Count matches the table:** the migration resets every word's `views` to its number of rows in `slang_views`, so the old demo counts (80.8K in total) go to 0 and counting starts fresh. After that, the function is the only thing that changes `views`. `update_slang` no longer writes `views`, so an edit or review can't undo a view counted at the same time.
- **Top 10:** no change needed. "Most viewed" already sums `views` of approved words, so it now uses the corrected counts.
- **Local JSON mode** (no Supabase) follows the same rules with a `slangViews` list. Its demo counts are not reset.
- **Frontend:** `recordView` sends the browser id. It still skips asking again in the same session, now per word and per viewer, so viewing a word as a guest and then after logging in asks again.

### Files changed

- `database/migrations/010_slang_views.sql` (new) adds the table and function and resets the counts. (`009` is used by GA-34.)
- `database/README.md` lists the new migration (and GA-34's `009_ad_media_bucket.sql`, which was missing from the list).
- `backend/app/routers/slangs.py` counts views per viewer (`viewer_key`, 24-hour guest window).
- `backend/app/repositories/base.py`, `supabase_store.py` and `local_store.py` add `record_view()`. `supabase_store.py` no longer writes `views` on update.
- `backend/tests/test_views.py` (new) adds 7 tests.
- `frontend/src/lib/store.tsx` sends the browser id and dedupes per viewer. `frontend/src/app/word/[slug]/page.tsx` updates a comment.
- `AGENTS.md` updates the view rule.
- `docs/context-file-tickets.md` records the change.

### Verification

- `python -m pytest -q`: 22 passed (7 new). The tests cover: a user counted once even after a year, four different viewers each counted, a guest counted again only after 24 hours, a guest without an id still limited, the shown count equal to the recorded views, and 404 for a word that isn't approved.
- `npx tsc --noEmit` passed.
- Ran `010_slang_views.sql` in the Supabase SQL Editor. The `slang_views` table exists and every word's count was reset to 0.
- Live, through the API on "No Cap": a guest's first view returned `counted: true` (1) and the second `counted: false` (still 1). The same for a signed-in admin. Each counted view had one row in `slang_views`. The test views were deleted afterwards and the counts set back to match (0 rows, 0 views on all 34 words).
- Before the live test, "No Cap" had 1 view with no row in `slang_views`. Its cause was not found; every view counted during testing was recorded. It was set back to 0.

### Pending

- If a word ever shows views with no matching rows in `slang_views`, investigate (see the "No Cap" note above).
- A guest can still count again by clearing browser data, using a private window or sending a different id. Logged-in counts can't be inflated this way.
- Each view also updates the word's `updated_at` (existing trigger). Nothing sorts by it today.
- Physical-device checks were not run.

## GA-35 — Apply Gen Archives UI Revisions

- Priority: Medium. Type: UI Improvement. Role: Guest / Registered User / Admin. Page: Sign Up / Word Library / Home — Trending Right Now.
- Ticket branch: `feature/GA-35-Apply-Gen-Archive-ui-revisions`. Base: `development` at `922682f`. Reference: "Gen Archives UI Revision" (PDF from the PM).
- Evidence: The "Log in" tab on the Sign Up page could not be clicked. Each word in the Word Library had a green line on its left. Trending Right Now showed six equal cards with no hierarchy.

### Implementation

- **Sign Up "Log in" tab:** the fixed top bar (logo and "Back to the site") spans the full width and sat on top of the tabs, so a click landed on the bar instead of the tab. The bar now ignores clicks (`pointer-events: none`) and only its links take them, so the tabs underneath work. Clicking "Log in" switches to the Log In form.
- **Word Library line:** the status line on the left of each word is now ink (`--ink`, black) instead of green. Only the Word Library changes; My words still uses the status colors.
- **Trending Right Now:** redesigned after the PDF reference (the HTML reference from the group chat was not available, so the PDF screenshot was used).
  - A "Most viewed words" kicker above the heading, and "See all N words" on the right.
  - #1 is a featured card: rank ("01 · Most viewed"), date and views, the word, category, meaning, example (with an "Example usage" label), contributor ("By @username") and "See how it's used →".
  - #2 to #6 are a list beside it: rank, word, category, one-line meaning (cut with "…") and views. Each row opens the word.
  - No pronunciation is shown.
  - Mobile (860 px and below): the featured card sits above the list. At 480 px and below, each row's views move under the meaning.
  - The loading skeleton follows the same layout.
- **Word of the day label:** "Word of the day" and the view count were run together ("Word of the day2 views") because the label row had no styles. It is now a mono label row with "Word of the day" on the left (accent) and the views on the right (muted), with a gap between them. One view reads "1 view".

### Files changed

- `frontend/src/app/auth.css` lets clicks pass through the top bar.
- `frontend/src/app/globals.css` makes the Word Library line ink, adds the Trending styles (`.trend-*`) and styles the Word of the day label row.
- `frontend/src/components/TrendingSection.tsx` (new) renders the featured card, the list and the skeleton.
- `frontend/src/app/page.tsx` uses `TrendingSection`, adds the kicker, and says "1 view" for one view in Word of the day.
- `docs/context-file-tickets.md` records the change.

### Verification

- `npx tsc --noEmit` passed.
- Browser at 1280 × 720 and 375 × 812, on `/signup`: before the fix, the point at the center of the "Log in" tab belonged to the top bar. After the fix it is the "Log in" button, and clicking it switched the page to the Log In form.
- `/admin/library` as admin: the line on the left of a word computes to `rgb(20, 20, 19)` (`#141413`, ink).
- Word of the day at 1440 wide (screenshot checked): "WORD OF THE DAY" on the left and "2 VIEWS" on the right, apart.
- Home at 1440 wide and 375 wide (screenshots checked): featured #1 with all its parts, #2 to #6 beside it on desktop and below it on mobile, no pronunciation, no horizontal scroll at 375 px.

### Pending

- `npm run build` was not run.
- View counts are low right now because GA-33 reset them, so many trending words show "0 views".
- Physical-device checks were not run.

## GA-36 — Remove Three Ad Slots

- Priority: Low. Type: UI Improvement. Role: Guest / Registered User / Admin. Page: Home / Archive — Word Details / Top 10 / Ads Manager.
- Ticket branch: `feature/GA-36-Remove-threes-adslot`. Base: `development` at `392c546`.
- Task: remove the Home ad, the ad below the related words on Word Details, and the ad below the rankings on Top 10. No empty space may be left, and the slots must no longer be offered in the Ads Manager.

### Implementation

- **Pages:** removed the three slots from the pages: Home "Below Hero" (`home:hero-bottom`), Word "Below Related Words" (`word:below-related`) and Top 10 "Below Rankings" (`leaderboard:below-list`). The whole `ad-wrap` block went with each, so no padding is left behind. Home no longer imports `AdSlot`.
- **Ads Manager:** the three slots are gone from `AD_ZONES` and the page wireframes, so they no longer show in the preview or in "Add to a slot". Home had no slot left, so the Home tab is removed from the Ads Manager (and from `PageId`); the manager now opens on Archive.
- **API:** `backend/app/routers/ads.py` has an `AD_ZONES` list of the slots that exist. Placing an ad in any other slot returns 400 "This ad slot does not exist." Publishing only copies placements of existing slots, so an old draft placement cannot go live.
- **Database:** `database/migrations/011_remove_ad_slots.sql` deletes every draft and published placement in the three slots (the ads themselves stay in the library) and narrows `ad_placements_zone_check` to the six remaining slots.

Remaining slots: Archive Above Results Grid, Archive Below Results Grid, Archive Side Banner, Top 10 Above Podium, Word Below Word Hero, Word Below Details.

### Files changed

- `frontend/src/app/page.tsx` removes the Home ad.
- `frontend/src/app/word/[slug]/page.tsx` removes the ad below the related words.
- `frontend/src/app/leaderboard/page.tsx` removes the ad below the rankings.
- `frontend/src/lib/adZones.ts` removes the three slots, the Home wireframe and `"home"` from `PageId`.
- `frontend/src/app/admin/ads/page.tsx` removes the Home tab and its preview URL, and opens on Archive.
- `backend/app/routers/ads.py` adds the slot list, rejects unknown slots and publishes only existing ones.
- `backend/tests/test_ads.py` uses a real slot and adds a test that the three removed slots return 400.
- `database/migrations/011_remove_ad_slots.sql` (new) and `database/README.md` (lists 011).
- `docs/context-file-tickets.md` records the change.

### Verification

- `python -m pytest -q`: 25 passed. `npx tsc --noEmit` passed.
- Browser at 1440 wide (screenshots checked):
  - `/`: no `[data-ad-zone]` on the page. The hero is followed directly by Trending right now.
  - `/word/no-cap`: only `word:below-hero` and `word:below-details` remain. The related words are followed by Previous / Next 36 px below (the normal `.neighbors` margin).
  - `/leaderboard`: only `leaderboard:above-podium` remains. The rankings end and the footer follows, with no empty block.

### Database changes

- Run `database/migrations/011_remove_ad_slots.sql` in the Supabase SQL Editor. Until it runs, the slot list in the database still allows the old slots, but the API already rejects them.

### Pending

- `npm run build` was not run.
- The Ads Manager was not opened in the browser as admin; the change there is checked by `tsc` and the code only.

## GA-37 — Make the Archive Side Ad Stay Visible While Scrolling

- Priority: Low. Type: UI Improvement. Role: Guest / Registered User. Page: Archive — Side Ad.
- Ticket branch: `feature/GA-37-Remove-Selected-Adslot`. Base: `development` at `392c546`; `development` (with GA-36) merged in at `ff08da6`.
- Task: the Archive side ad scrolled away with the page. It should stay in view beside the word list, fully visible (not under the navbar or the search and filter bar), stop before the footer, and stay in its normal place on mobile and tablet.

### Implementation

- **Sticky side ad (desktop):** `.archive-sidebar` is `position: sticky` at 1025 px wide and up (and at least 600 px tall). Its `top` is the navbar height + the search/filter bar height + 16 px, so it sits just under the bar and is never covered.
- **Bar height:** the search/filter bar changes height (the Category and A–Z rows open and close), so the Archive page measures it with a `ResizeObserver` and passes it to the CSS as `--arch-bar-h` on `.archive-body`.
- **Stops before the footer:** a sticky element cannot leave its parent, and the side ad's parent is `.archive-body` (the word list area). When the list ends, the ad scrolls up with it and never reaches the footer. No scroll listener is used.
- **Mobile and tablet (1024 px and below) and short screens:** no sticky rule, so the ad stays where it was (stacked under the list at 900 px and below).

### Files changed

- `frontend/src/app/archive/page.tsx` adds refs to the bar and the archive body, and measures the bar height into `--arch-bar-h`.
- `frontend/src/app/globals.css` adds the sticky rule for the side ad on desktop.
- `docs/context-file-tickets.md` records the change.

### Verification

- `npx tsc --noEmit` passed.
- Browser, `/archive`, positions measured while scrolling (top / bottom in px):
  - 1440 × 900, 1920 × 1000 and 1280 × 720: bar 68–187, side ad 203–453 in the middle and at the end of the page (16 px under the bar). Footer below the ad at the end.
  - Category row open (bar 68–240): side ad moved to 256–506, still under the bar. `--arch-bar-h` went from 119 px to 172 px.
  - Search "rizz" (one result): side ad 203–453, inside the list area (172–752), footer at 832.
  - 1024 × 768 and 375 × 812: `position: static`; the ad scrolls with the page as before.
- Screenshots checked at 1440 wide (mid-scroll with the category row open, and the end of a short result list).

### Pending

- `npm run build` was not run.
- Physical-device checks were not run.
- The branch name says "Remove-Selected-Adslot" but the ticket is the sticky side ad.

## GA-26 — Implement Sign In with Google (revision: show Google account picker on sign-in)

- Priority: Medium. Type: Revision. Role: Guest / Registered User.
- Ticket branch: `fix/GA-26-Show-Google-Account-Picker-On-Sign-In`. Base: `development` at `cffdcb9`.
- Evidence: After logging out and clicking **Sign in with Google** again, Google silently signed back into the previously used account instead of showing the available Google accounts to choose from.

### Implementation

- Added `prompt=select_account` to the Supabase Google OAuth authorize URL in `GET /api/auth/google/config` (`backend/app/routers/auth.py`). Supabase forwards `prompt=select_account` to Google so the **"Choose an account"** picker is always shown when signing in, including right after logging out.
- Added a regression test (`test_google_supabase_authorize_url_forces_account_picker`) in `backend/tests/test_auth_and_slangs.py` confirming `provider=google` and `prompt=select_account` are present in the returned `authorizeUrl`.

### Files changed

- `backend/app/routers/auth.py` appends `prompt=select_account` to the Supabase Google OAuth query parameters.
- `backend/tests/test_auth_and_slangs.py` verifies `prompt=select_account` is included in the generated Supabase Google OAuth URL.
- `docs/context-file-tickets.md` records the revision and verification.

### Verification

- `py -3.12 -m pytest -q` passed (all backend tests including the new `prompt=select_account` test).
- No frontend, database, or dependency changes.

### Pending

- Verify live in a regular browser with multiple signed-in Google accounts after logout.

## GA-38 — Implement Slang Quiz Game

- Priority: Medium. Type: New Feature. Role: Registered User. Page: Quiz (new page) and Top 10.
- Ticket branch: `feature/GA38-Implement-Slang-Quiz-game`. Base: `development` at `1723f1c`.
- Task: a quiz for registered users on published words, with three question types (guess the meaning, guess the word, fill in the blank), instant feedback, a results summary, scores saved to the account, and a quiz leaderboard without admins.
- Decisions (agreed before building): 10 questions a round; the leaderboard ranks by total correct answers across all rounds; the quiz leaderboard is a third tab on Top 10.

### Implementation

- **Round (API):** `POST /api/quiz/rounds` (logged in only, 401 for guests) builds 10 questions from APPROVED words, shuffled with `random.SystemRandom`:
  - No word is asked twice in a round. Question types are mixed (4 / 3 / 3).
  - Fill in the blank only uses words found in their own example (whole word, case-insensitive, straight or curly apostrophe), with the word replaced by `_____`. If not enough words fit, that slot becomes another type. In the seed data 32 of 34 words fit (not Slay, Yeet).
  - Each question has 4 different choices from approved words: meanings for "guess the meaning", words for the other two. A wrong choice that would also be right is left out (same meaning; a word that also appears in the example).
  - Fewer than 4 approved words: 409 "There aren't enough published words for a quiz yet."
- **No cheating from the browser:** the round, with its answers, is stored on the server. The browser gets the questions without the answers. `POST /api/quiz/rounds/{id}/answer` takes `{index, choice}` and returns whether it was right and the right answer. Questions must be answered in order, once each (409 otherwise). Saving is a compare-and-set on the number of answers, plus a lock, so a double tap can't count twice. Another user's round answers 404. The score is counted on the server only.
- **Results:** `GET /api/quiz/rounds/{id}` returns the round with the answered questions. The score and answers are saved with the round.
- **Leaderboard:** `GET /api/quiz/leaderboard` (public) returns the Top 10 by total correct answers (ties: fewer answers first), admins and players with no answers left out, plus the signed-in player's own row and rank. Rows carry only id and username (no email).
- **Quiz page (`/quiz`):** guests see the `Guard` gate "Log in to play" (Guard now takes a custom title and text). Signed-in users get:
  - Intro: the three question types, their total and rank, "Start a round", "Quiz leaderboard".
  - Question: progress bar and score, the type label, the prompt (a big word, a meaning, or a sentence with a drawn blank), four choices in a hairline grid. After answering, the right choice turns ink with "Answer", a wrong pick turns accent with "Your pick", the others fade, and a line says "Correct." or "Not quite. The answer is …". Keys 1–4 or A–D answer; focus moves to "Next question", so Enter goes on.
  - Results: score (for example 7/10), a short verdict, "saved to your account", total and rank, every question with ✓/✕, the answer and the user's pick, a link to each word, "Play again" and "Quiz leaderboard".
- **Follow-up (after review in the browser):**
  - The right answer is now green (`--good`), not black, and so are the ✓ marks in the results and "Correct.".
  - **Game history:** `GET /api/quiz/rounds` returns the player's last 20 rounds, newest first (score, answered, total, finished, date). The quiz page shows "Your rounds" under the intro and the results: date, score (for example 4/10) with a green bar, and "Review →" (finished, opens its results) or "Continue (3/10) →" (unfinished, opens the next unanswered question). The round on screen is marked "Showing".
  - **Top 10 tabs:** a line divides the three tabs.
  - **Podium:** three separate cards on one baseline. The podium is at most 760 px wide and centered. No. 1 is in the middle, widest and tallest (230 px, accent top border, bigger name, avatar and score), No. 2 is lower (195 px), No. 3 lower again (170 px, smaller score). (Made smaller after review: the first version was 300 / 255 / 220 px across the full width.) On phones they stack No. 1, 2, 3. Each card's details are centered, No. 1 has an accent crown (inline SVG), and each place has a fixed column, so with only one or two players No. 1 still sits in the middle.
  - **Rank list bars removed:** the red line under rows 4–10 (each row's score as a share of the top score, `.lb-bar`) was confusing, so it is gone from every tab, with its unused `grow` animation.
  - **Page change feedback (system-wide, asked during this ticket):** in `npm run dev` the first visit to a page waited ~1–1.3 s while Next.js compiled it, with no sign that anything was happening (measured: Home 1.27 s, Archive 0.97 s first time; ~0.1 s after). The Navbar now watches link clicks to other pages: the red highlight moves to the clicked link at once, and if the page isn't on screen after 120 ms a loading layer (page skeleton plus a running accent bar under the navbar) covers the old page until the new one renders. It clears when the path changes, or after 10 s if the change never happens. Quick changes show nothing extra. Animations use transform and opacity only.
- **Navbar:** "Quiz" link after Top 10, for everyone (guests reach the gate).
- **Top 10:** third tab "Quiz" (also opened by `/leaderboard?tab=quiz`). Loaded from the API when the tab opens and again after logging in or out. Podium and list show correct answers with "% right, N rounds". The "you" card shows the player's own rank even outside the Top 10. The tabs share the width so three fit at 375 px.

### Files changed

- `backend/app/schemas/quiz.py` (new), `backend/app/services/quiz_service.py` (new), `backend/app/routers/quiz.py` (new), `backend/app/main.py` (router).
- `backend/app/repositories/base.py`, `local_store.py`, `supabase_store.py`: `add_quiz_round`, `get_quiz_round`, `save_quiz_answer`, `quiz_totals`. Local store keeps rounds as `quizRounds`; demo reset clears them.
- `backend/tests/test_quiz.py` (new): 8 tests (one for the history).
- `database/migrations/012_quiz.sql` (new): `quiz_rounds` table (RLS on, no policies) and `quiz_totals()` (service role only). `database/README.md` lists it.
- `frontend/src/app/quiz/page.tsx` (new), `frontend/src/app/leaderboard/page.tsx` (Quiz tab), `frontend/src/lib/store.tsx` (`startQuiz`, `answerQuiz`, `loadQuizLeaderboard`), `frontend/src/lib/types.ts` (quiz types), `frontend/src/components/Guard.tsx` (gate text props), `frontend/src/components/Navbar.tsx` (Quiz link, instant highlight and page-change loading), `frontend/src/app/globals.css` (quiz styles, three-tab bar, podium, route loading).
- `AGENTS.md` (quiz rules), `docs/context-file-tickets.md`.

### Verification

- `python -m pytest -q`: 34 passed (with the history test) (7 new: guest blocked, published words only and no repeats, answers hidden until answered, feedback and no double or skipped answers, score saved and round finished, other users can't see a round, leaderboard totals without admins and without emails, whole-word blanks).
- 2,000 generated rounds from the seed words: never a repeated word, always 4 different choices.
- `npx tsc --noEmit` passed. `npm run build` passed (`/quiz` 3.57 kB); its one warning is the older `align-items: end` in `.section-head`, not from this ticket.
- Browser (frontend against a local in-memory API on port 8001, since 012 was not yet run on Supabase):
  - Guest at `/quiz`: "Log in to play" gate.
  - kyla.exe at 1280: intro, a full round by keyboard (1–4 then Enter), feedback after each answer, results 2/10 with "Rank #1", Quiz tab opened from "Quiz leaderboard".
  - 375 wide: question with one column of choices, no horizontal scroll; three tabs fit.
  - Admin played a round and was not on the quiz leaderboard; the admin navbar (7 links) fits at 1280.
- Against Supabase after running 012 (API on port 8000): guest start 401; kyla.exe got 10 questions with answers hidden and no repeated word; 6 right and 4 wrong gave 6/10, finished; answering again 409; the admin reading kyla's round 404; quiz leaderboard showed kyla.exe 6 correct, 1 round, rank 1; the browser (anon) key read nothing from `quiz_rounds`. The test round was deleted afterwards.
- Follow-up checks against Supabase (1280 and 375): the right answer computes to `rgb(46, 107, 58)` (`--good`); history listed kyla's rounds; "Continue" reopened an unfinished round at question 2; "Review" opened a finished round's results (3/10) with green ✓; the tabs show dividers; the podium steps No. 1 > No. 2 > No. 3; no horizontal scroll at 375. The test round was deleted afterwards.

### Database changes

- `database/migrations/012_quiz.sql` has been run in Supabase. Without it, the quiz endpoints return 500 on the Supabase backend.

### Pending

- The existing Most viewed / Most published leaderboard sends each user's email (`UserPublic`); the quiz and Spelling Bee boards do not. Not changed here.
- Run `database/migrations/013_spelling_bee.sql` in Supabase before using Spelling Bee there (see below).

### Spelling Bee with friends (added to GA-38)

- Asked after the quiz was done, as part of the same ticket: a multiplayer spelling game with characters, turns (player 1, then 2, then 3) and the higher score wins. Decisions: online (each player on their own device), logged-in players only, scores on a leaderboard. Committed the quiz first as a checkpoint (`5a7ead4`), then built this on the same branch.
- Decisions taken by default (the user didn't pick; easy to change): a separate fourth "Spelling Bee" tab on Top 10. First built with clues only, no audio; read-aloud was added after review (below).
- **How it syncs:** no new package. Each browser asks `GET /api/bee/rooms/{code}` about once a second during a game (1.5 s in the lobby, 3 s on results, 4 s in a hidden tab). The server is the only clock: each turn has `startedAt` and `deadline`, and the response carries `serverNow` so the browser's timer matches. Every change is a compare-and-set on the room's `version` (plus a lock), so two players acting at once can't overwrite each other.
- **Rooms (API, `/api/bee`, all logged in only):**
  - `POST /rooms` opens a lobby with a 6-character code (no I, O, 0 or 1) and the creator as host. `POST /rooms/{code}/join` (2–4 players, character not taken), `/character`, `/settings` (host: 3 or 5 rounds; mixed, easy ≤5, normal 6–9, hard ≥10 letters), `/start` (host, 2+ players), `/hint`, `/answer`, `/leave`, `/again`. Codes are case-insensitive; an unknown code is 404.
  - **Start:** every turn gets a different APPROVED word; words that fit the difficulty come first, others fill in if there aren't enough. Turns go player 1, 2, 3… each round. The first turn starts after 3 s.
  - **A turn:** 40 s. Everyone sees the meaning and the example with the word blanked out (also blanked in the meaning) and one box per letter. Only that player can answer (403 for others; 409 for a turn that's over or hasn't started). Spelling ignores case, spaces, hyphens and apostrophes. Right: 10 + speed bonus (1 to 5, by time left) − 3 per hint, never below 0. Wrong or out of time: 0. Hints show the first letter, then the last (fewer for very short words). After each turn the word is shown to everyone for 4 s, then the next player's turn starts.
  - **Nobody waits forever:** a turn whose time ran out, or whose player left, is ended the next time anyone reads the room. A lobby nobody touches for 30 minutes closes (410 on join). If the host leaves, the next player becomes host.
  - **Play again:** the first player to ask opens one new lobby with the same settings and their character; the old room points to it (`nextCode`), and the others get "Join the next game →", keeping their character if it's free.
  - **Leaderboard:** `GET /api/bee/leaderboard` (public): Top 10 by total points over finished games with 2+ players, then more wins, then fewer games; a win is the top score of a game (ties all win), above 0. Admins are left out; rows carry id and username only. Limit: someone could play against a second account of their own.
- **Pages:**
  - `/quiz`: a "Spelling Bee · With friends" box under the quiz buttons.
  - `/quiz/bee`: scoring rules, "Start a room" (character, rounds, word length, "Open a room") and "Join a friend" (code box).
  - `/quiz/bee/<CODE>`: lobby (big code, "Copy invite link", four player slots, character picker with taken ones disabled, host settings and "Start the game", "Leave room"), game (scoreboard with the current player's character bobbing, timer bar and seconds turning accent under 10 s, letter boxes, clues, answer box with "Spell it" and "Hint (−3)", "Leave game" asks for a second tap), reveal between turns (result, the word, "Next up" with countdown), results (ranking with a crown for the winner, every word with who spelled what, "Play again" or "Join the next game", "Leaderboard"). Guests get "Log in to play".
  - Six original line-drawn characters (fox, bot, cat, frog, ghost, blob) in `components/BeeCharacter.tsx`, ink on paper, no new colors.
  - Top 10: fourth tab "Spelling Bee" (shown as "Bee" under 600 px so four fit at 375), opened by `/leaderboard?tab=bee`; points with "N wins, N games".

#### Read-aloud (added after review)

- Asked: when it's your turn the system says "Spell …", a speaker button says the word again, and "Use in a sentence" reads it in a sentence.
- Choice (the user picked it over a paid server text-to-speech service): the browser's own text-to-speech (Web Speech API), free and without a key. Trade-off accepted: the word has to reach the speaking player's browser, so that player could read it in DevTools; English voices may also say Filipino slang (Charot, Petmalu) oddly.
- `GET /api/bee/rooms/{code}/say?turn=N` returns `{word, sentence}` (the example, or the meaning if there is none) only to the player whose turn it is, only once the turn has started and before it ends (403 for other players, 409 before or after, 401 for guests). Spectators never get the word before the reveal.
- On your turn the page fetches it once, says "Spell: <word>." (a bit slower than normal), and shows "Hear the word" (speaker icon) and "Use in a sentence"; both put the cursor back in the answer box. Speech stops when the turn ends. If the browser has no speech, it says so and the clues still work. A browser may block the first automatic "Spell …" after a page reload until the player taps something; the buttons always work.
- Files: `frontend/src/lib/speech.ts` (new), `frontend/src/app/quiz/bee/[code]/page.tsx`, `frontend/src/lib/store.tsx` (`getBeeSay`), `frontend/src/app/globals.css`, `backend/app/routers/bee.py`, `backend/app/services/bee_service.py`, `backend/app/schemas/bee.py` (`BeeSayResponse`), `backend/tests/test_bee.py` (+1 test).
- Checked: `pytest` 41 passed; `tsc` passed; in two browsers (speech recorded instead of played) the player on turn heard "Spell: Slay.", then "Slay" and the example from the buttons, the watching player heard nothing, and on the next turn the other player heard "Spell: Rizz.". 300 generated games used all 34 seed words as the first word.

#### Last player standing wins (added after review)

- Reported: when the other players left mid-game, the game kept going with their turns skipped. Asked: the player left alone should win right away.
- Now when a player leaves a game and only one player is still in, the game ends at once: turns already played are kept, unanswered and unplayed turns are dropped (their words never reach anyone), and that player wins, whatever the scores.
- Winners are decided by the API when a game finishes and stored on each player (`winner`): the top score among players who stayed to the end (ties all win). Players who left can't win. A game nobody left with 0 points for everyone has no winner. The leaderboard counts these marks (`bee_totals()` was updated in `013_spelling_bee.sql`, so it has to be run again).
- Results page: winners first, then players still in, then players who left (marked "Left"); "Everyone else left, so the last player standing takes the win." when that happened; "Every word" is hidden when no turn was played.
- Also checked: Microsoft Edge showed no "Hear the word" / "Use in a sentence" buttons and no "can't read aloud" note either, which means that tab was still running the page from before read-aloud was added (Edge supports the Web Speech API). A hard refresh (Ctrl+F5) loads the new page.
- Checked: `pytest` 42 passed (new test: one of three leaves, the game goes on; the second leaves, the game ends, migs wins with fewer points than kyla who left, unplayed turns hidden, answering afterwards 409, leaderboard wins follow); `tsc` passed; in two browsers, migs pressed "Leave game" twice and kyla's screen changed by itself to "You win!" with the last-player-standing line and a crown.

#### Files changed (Spelling Bee)

- `backend/app/schemas/bee.py`, `backend/app/services/bee_service.py`, `backend/app/routers/bee.py` (new); `backend/app/main.py` (router).
- `backend/app/repositories/base.py`, `local_store.py` (`beeRooms`, cleared on demo reset), `supabase_store.py`: `add_bee_room`, `get_bee_room`, `save_bee_room` (compare-and-set on `version`), `bee_totals`.
- `backend/tests/test_bee.py` (new): 6 tests.
- `database/migrations/013_spelling_bee.sql` (new): `bee_rooms` (RLS on, no policies) and `bee_totals()` (service role only). `database/README.md` lists it.
- `frontend/src/app/quiz/bee/page.tsx`, `frontend/src/app/quiz/bee/[code]/page.tsx`, `frontend/src/components/BeeCharacter.tsx` (new); `frontend/src/app/quiz/page.tsx` (Spelling Bee box), `frontend/src/app/leaderboard/page.tsx` (fourth tab), `frontend/src/lib/store.tsx` (`createBeeRoom`, `getBeeRoom`, `beeMove`, `loadBeeLeaderboard`), `frontend/src/lib/types.ts`, `frontend/src/app/globals.css` (Spelling Bee styles, four-tab bar).
- `AGENTS.md` (Spelling Bee rules and leaderboard).

#### Verification (Spelling Bee)

- `python -m pytest -q`: 40 passed (6 new, with a fake clock: spelling and letter boxes; guests blocked; lobby rules (2 to start, host only, taken character, full at 4, host hand-over, 30-minute close, lowercase code, 404); different word every turn, turn order, word hidden even in the clues, not-your-turn 403, hint cost, 10 + 4 speed − 3 hint, late and early answers refused, time-outs end on read; a player leaving skips their turns, game finishes and the leaderboard leaves out the admin and emails; "Play again" gives everyone one new room and a 0–0 game has no winner).
- `npx tsc --noEmit` passed.
- Browser, two players in separate browser contexts against a local in-memory API (port 8001): kyla.exe (1280) opened a room; migs_codes (375) joined by lowercase code with Cat and showed up in kyla's lobby within a poll; start, "Get ready", kyla's turn with the hint showing the first letter, a wrong answer revealed the word to both; the other five turns alternated between the two; both saw the results; migs pressed "Play again" and kyla got "Join the next game" with Fox kept; the Spelling Bee tab listed them. Guest gate, unknown code and no horizontal scroll at 375 checked.
- Not yet tried against Supabase: needs `013_spelling_bee.sql` first.

#### Database changes (Spelling Bee)

- `database/migrations/013_spelling_bee.sql` must be run in Supabase. Without it the Spelling Bee endpoints return 500 on the Supabase backend. It was run once, then changed (`bee_totals()` now counts the stored winners), so it has to be run again; it is safe to run again.

## GA-39 — Add Part of Speech and Pronunciation to Slang Entries

- Priority: Medium. Type: New Feature. Role: Registered User / Admin. Pages: Add Slang, Review Queue, Word Library, Word Details.
- Ticket branch: `feature/GA39-Add-part-of-speech-and-pronounciation-to-slang-entries`. Base: `development` at `5c757be` (after GA-38).
- Task: let users add a part of speech and a pronunciation when submitting; admins review and edit both; show them under the word on its page; save both with the entry.

### Implementation

- **Data:** two optional fields on every slang entry, `partOfSpeech` (`noun`, `verb`, `adjective`, `adverb`, `interjection`, `phrase`, or null) and `pronunciation` (free text, trimmed, up to 60 characters, `""` when not given). The API refuses other parts of speech and longer pronunciations (422). An empty choice from the form counts as not set.
- **Saved everywhere an entry is written:** submit, resubmit after a rejection, and the admin edit (`PUT /api/admin/slangs/{id}`, which also works on waiting words and keeps their status). Supabase stores them in `slangs.part_of_speech` and `slangs.pronunciation`.
- **Add Slang (and resubmit, and the Word Library edit, which share the form):** "Part of speech (optional)" dropdown (Not sure / skip, Noun, Verb, Adjective, Adverb, Interjection, Phrase) next to "Pronunciation (optional)" (placeholder "RIZ, or MAYN KAIR-ik-ter", hint "How it sounds. Caps for the stressed part.", counter /60), right under the word, the two the same width and height (48 px); stacked on phones. The dropdown is our own (`components/PosSelect.tsx`): a button with a V that flips up while the list is open, keyboard (arrows, Enter, Escape) and outside-click close (changed after review: the fields were uneven, the browser arrow sat against the border, and the PM wanted a plain V that turns up when open). Both can be left empty. The live preview shows them under the word.
- **Review Queue:** each waiting word shows "adjective · SKIH-bih-dee" under it, or "No part of speech or pronunciation given." A new "Edit" button opens the same full form as the Word Library (word, meaning, example, origin, category, part of speech, pronunciation, connected words), filled in; saving keeps the word waiting. (First built as a small "Edit details" dialog with only the two new fields; changed after review because the admin should be able to fix everything before deciding.) The author is not notified of the admin's edit; they see the result when it is approved or rejected.
- **Approval needs both details (added after review):** both stay optional for the author, but the admin can't approve a word until it has a part of speech and a pronunciation. Approve on an incomplete word opens "“Fanum Tax” isn't complete yet" listing what's missing, with Cancel and "Edit details" (opens the full form). The API refuses it too: 400 "Add the part of speech and pronunciation before approving." (or only the one missing). The admin's own direct publish from Add Slang is not affected.
- **Word Library:** each entry shows them under the word; "Edit" has both fields, filled in.
- **Word Details page:** "noun · SKIB-ih-dee" under the big word (part of speech in italics, mono type), only when at least one is given. Screen readers hear "Part of speech: noun, Pronunciation: …".
- Shared bits: `PARTS_OF_SPEECH`, `partOfSpeechLabel` and `toSubmitInput` in `lib/utils.ts`; the line under a word is `components/WordSay.tsx`.

### Files changed

- `backend/app/schemas/slang.py` (fields and checks), `backend/app/services/slang_service.py` (submit, resubmit, approval check), `backend/app/routers/slangs.py` (admin edit), `backend/app/repositories/supabase_store.py` (columns).
- `backend/tests/test_slang_details.py` (new): 5 tests; `backend/tests/test_admin_leaderboard_notifications.py` (the resubmitted word now has both details so it can be approved).
- `database/migrations/014_part_of_speech_pronunciation.sql` (new), `database/README.md`.
- `frontend/src/lib/types.ts`, `frontend/src/lib/utils.ts`, `frontend/src/lib/store.tsx`, `frontend/src/components/SubmitForm.tsx`, `frontend/src/components/WordSay.tsx` (new), `frontend/src/components/PosSelect.tsx` (new), `frontend/src/app/submit/page.tsx`, `frontend/src/app/admin/page.tsx`, `frontend/src/app/admin/library/page.tsx`, `frontend/src/app/my-submissions/page.tsx`, `frontend/src/app/word/[slug]/page.tsx`, `frontend/src/app/globals.css`.
- `AGENTS.md`, `docs/context-file-tickets.md`.

### Verification

- `python -m pytest -q`: 47 passed (5 new: approval refused while either detail is missing, allowed after the admin adds them; both fields optional and an empty choice is not set; saved on submit, shown to the review queue, edited by the admin without approving, published with the word, cleared from the library; kept on resubmit; an unknown part of speech or a 61-character pronunciation is refused).
- `npx tsc --noEmit` passed.
- Browser (local in-memory API on port 8001): kyla.exe submitted "Skibidi" as Adjective / "SKIH-bih-dee" (the preview showed it); the admin saw it in the Review Queue, changed it to Noun / "SKIB-ih-dee" (still waiting), approved it; with the full form, the admin changed Pookie's meaning, part of speech and pronunciation and it stayed waiting (1280 and 375, the form scrolls inside the dialog); the word page showed "noun · SKIB-ih-dee" under the word at 1280 and 375; the Word Library edit opened with both filled in; a word without them (Rizz) shows no extra line; no horizontal scroll on Add Slang at 375. Approve on Fanum Tax (no details) showed the modal listing "Part of speech" and "Pronunciation"; "Edit details" opened the form; the V rotated 180° when opened and back after picking Noun with the keyboard; a click outside closed the list but not the dialog; after saving, Approve showed the normal "Yes, approve" confirm.

### Database changes

- Run `database/migrations/014_part_of_speech_pronunciation.sql` in Supabase. Without it, saving a word fails on the Supabase backend (the columns don't exist yet).

### Pending

- Existing words have no part of speech or pronunciation; admins can add them from the Word Library.

## UI Revision — Clear Logout and Clean Footer

- Priority: Medium. Type: UI/UX Improvement. Role: All Roles. Pages: System-wide / Home / Footer.
- Ticket branch: `feature/ui-revision`. Base: `development` at `b08f694` (after GA-39).
- Evidence: after logging out, users stayed on the same page and only a small toast showed for a moment, so they weren't sure it worked. The footer showed demo content ("MVP demo with seed data." and a "Reset demo data" button).
- Task: send users to Home after logging out with a clear message, and keep only "© 2026 Gen Archives" in the footer.

### Implementation

- **Logout:** after "Yes, log out" a "Logging out…" screen shows for about a second (spinner and a filling bar; transform and opacity only; the spinner keeps turning, slower, with reduced motion on). Then the user is logged out and taken to Home (`/`) from any page, desktop or mobile (user menu or phone menu).
- **Message on Home:** a green bar under the header, "You have been logged out successfully. Log in again any time to add slang.", with a close button (40 px). It shows even if the user was already on Home, stays until they close it, leave Home or log in again, and is announced to screen readers (`role="status"`). The old "Logged out." toast is gone.
- **Header:** with the user gone, it shows Log in and + Add Slang only (no username, no bell).
- **Footer:** only "© <current year> Gen Archives". Removed "every entry checked by an admin", "MVP demo with seed data." and the "Reset demo data" button (it called `/api/demo/reset`, which no longer exists, so it only failed).

### Files changed

- `frontend/src/components/Navbar.tsx` (logout screen, redirect, message), `frontend/src/components/Footer.tsx`, `frontend/src/lib/store.tsx` (no toast on logout), `frontend/src/app/globals.css`.
- `AGENTS.md`, `docs/context-file-tickets.md`.

### Verification

- `npx tsc --noEmit` passed.
- Browser (local in-memory API on port 8001): kyla.exe logged out from Archive (1280), admin from the Review Queue on the phone menu (375), kyla.exe from Home (1280). Each time: "Logging out…" showed, then Home with the message still there after 4 s, no username or bell in the header, no toast. Close (×) removed the message; going to Archive removed it too. Footer reads "© 2026 Gen Archives".

### Database changes

- None.

### Pending

- `resetDemo` is still in `lib/store.tsx` but nothing uses it now; it can be removed later.
