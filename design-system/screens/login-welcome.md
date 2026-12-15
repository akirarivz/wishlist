# Login welcome screen

## Identity
- Screen ID: `SCREEN-LOGIN-WELCOME`
- Name: Welcome and account entry
- Route: initial signed-out view at `/`
- User goal: understand shared wishlists, preview the magnetic illustration, then sign in or create an account.
- Primary action: Sign in.
- Secondary actions: Create account; tap the preview avatar to change the illustrated person; drag a wish and release it.

## Information architecture
1. A centered illustration shows an age balloon above an avatar, an attached wish count, and five surrounding wish objects in the first scene.
2. Headline: “Create wishlists for yourself and friends”.
3. Sign in and Create account open the account sheets in `username-password-auth.md` and the real Supabase flow.

## Data and states
- Initial loading: the welcome illustration is available immediately while the session is restored. The wish bubble begins at zero and increments as each object reaches its resting position.
- Signed out: the welcome screen remains the entry view; the existing public directory can continue loading behind it.
- Signed in: session restoration skips the welcome screen and opens the friends home. Sign out restores welcome.
- Directory or network error: the welcome actions stay available; the account sheet displays authentication errors and retry behavior.
- Disabled: the existing auth sheet disables its controls during requests. Avatar changes are serialized until the outgoing wishes have fallen.
- Empty: the scene uses local preview content, independent of whether any public profiles or wishes exist.

## Motion and interaction
- Each wish uses its own Figma-sized frame and source-image crop. Two earbuds are separate draggable visual pieces but count as one wish. The objects enter from fixed directions around the scene, staggered, then settle around the avatar using a damped spring. The count increments when a wish reaches its resting position.
- Tapping the avatar sends the current set downward with gravity, changes avatar and age, resets the count, then attracts the next set from the same predictable directions. Preview personas have 5, 3, and 4 wishes.
- The age arrives as one pair from above, then each digit levitates independently with a different period and phase. All three ages (23, 28, 31) are assembled from the shared silver digit PNGs at 120px digit height and change together with the avatar.
- Pointer or touch drag holds an object at the dragged position; releasing it returns it to its original slot via the same spring. Arrow keys can displace a focused object and it returns.
- The sneaker's visible sole rests against the lower-left edge of the avatar. The count bubble uses the 77×48px body and two separate white circles from Figma node `578:215`; its body is shifted 20px left and 10px up relative to the earlier placement.
- `prefers-reduced-motion` places objects and the final count immediately and removes levitation and travel.

## Mobile and accessibility
- The layout scales to 320px and is centered on wider screens. On short viewports, one vertical scroll region keeps the actions reachable. Safe-area padding protects the bottom controls.
- Sign in, Create account and avatar are native buttons with at least 44px targets and visible focus. Item controls have accessible names and keyboard interaction.
- The scene's descriptive status announces the preview person, age, and wish total; individual count frames do not create repeated announcements.
- The underlying home remains mounted, but the welcome screen is the visible signed-out surface.

## Design source and exception
- Figma frame `537:363` in Portfolio is the scene source, and node `578:215` is the count bubble source. Their avatar, wish, and bubble artwork is stored in `assets/login/`. The user-supplied silver digit archive replaces the age artwork and is stored in `assets/balloon-digits/`; see `../components/balloon-digits.md`.
- The Figma frame includes iOS Safari chrome; the product screen implements only the app content.
- This repository is the pre-existing vanilla JavaScript Wishlist app, unlike the separate React task app at the project root. The welcome scene follows its existing auth sheet and CSS variables. The Figma artwork is a scoped exception to the root monochrome UI rule. See `ADR-0004-login-welcome-motion.md`.

## User review
- Check the silver balloon digits for 23, 28, and 31, five-step count, avatar cycle, falling exit, age levitation, mouse/touch drag and spring return.
- Check account actions, light/dark appearance, reduced motion, 320px width, short height, keyboard focus, and signed-in/sign-out behavior.
