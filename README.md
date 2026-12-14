# Wishlist

Shared wishlists: https://akirarivz.github.io/wishlist/

Signed-out visitors now see the Figma-based welcome scene first. Tap the avatar to cycle example wishlists, drag and release objects to feel the magnetic return, then choose Sign in or Create account. The account buttons use the existing Supabase nickname/PIN sheet. The scene's local artwork is in `assets/login/`; implementation and design notes are in `login-screen.js`, `login-screen.css`, and `design-system/screens/login-welcome.md`.

Age balloons on the welcome screen use the shared `balloon-digits.js` and `balloon-digits.css` component with artwork in `assets/balloon-digits/`. Other screens can call `createBalloonDigits(number, accessibleLabel)`; see `design-system/components/balloon-digits.md`.

The imported app is based on https://github.com/derudon/akkidellie.
It uses its own Supabase project, `zgrfgbcoynmomqrjagqq`.

For test-product nickname and four-digit PIN accounts without emails, follow
[supabase/USERNAME-PASSWORD-SETUP.md](supabase/USERNAME-PASSWORD-SETUP.md).
The frontend, SQL migration and Auth settings must be deployed together.
Accounts use unique, case-insensitive nicknames and exactly four-digit PINs. No real email address is collected.

Initial empty-database setup (already completed for this project) is documented
in [supabase/README.md](supabase/README.md). Do not rerun its initial setup SQL.
