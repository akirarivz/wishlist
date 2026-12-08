# Connect Wishlist to its own empty Supabase

> This is the original guest-only setup, retained for reference.
> For the current nickname + password account upgrade, use `USERNAME-PASSWORD-SETUP.md` and its
> migration. Do not apply this old setup again to the existing project.

Target project: `zgrfgbcoynmomqrjagqq`.
Target repository: https://github.com/akirarivz/wishlist
Target website: https://akirarivz.github.io/wishlist/

## Manual setup

1. In https://supabase.com/dashboard/project/zgrfgbcoynmomqrjagqq/sql/new,
   paste all of `setup.sql` and click **Run**. Use this only in the new project.
   It creates four empty tables, RLS policies, the `images` bucket and Realtime
   subscriptions. It imports no profiles, wishes, reservations or images.
   Run once; if a table or bucket already exists, the transaction fails rather
   than replacing existing objects. If it fails, stop and share the error text.
2. In **Authentication > Sign In / Providers**, enable **Anonymous Sign-Ins**
   and save. Supabase's labels may differ slightly.
3. In the root of the GitHub repository, choose **Add file > Upload files**.
   Upload BOTH `index.html` and `config.js` from the supplied archive.
   Commit them together to `main` after completing the database setup.
   Upload the files themselves, not the ZIP or a containing folder.
4. Wait for the repository's Pages deployment to finish, then refresh the site.
   Create a new circle, add a wish and an image. Refresh to review persistence.
   This review is for the user; no automated/browser checks have been run.

## Session and sharing behavior

The original app had no authentication and let a visitor choose anyone's profile.
This setup adds a Supabase guest session without an email/password form.
The database binds each new profile to that session. A session may have multiple
circles, but can only select and edit its own circles. All site visitors can
view profiles and wishes; this is not a private or invite-only space.
Public image URLs are readable by anyone with the URL.
Reservations are hidden by RLS from the recipient's session; other visitors
can see the reservation to avoid buying the same gift.

Data stays in Supabase, but editing ownership depends on the browser session.
Clearing site data, signing out or moving to another browser/device loses access
to that guest identity. This setup does not include account recovery or permanent
email sign-in. Add a permanent login before using it for irreplaceable data.
Do not clear site data to fix a loading problem once a profile has been created.

Docs: https://supabase.com/docs/guides/auth/auth-anonymous

## Existing features and limitations

- Profiles, wishes, custom themes, gift reservations and image uploads have a
  matching schema and scoped write policies.
- CSS, layout, animations and existing client-side background removal are kept.
- The original repository does not contain its `preview` Edge Function. Shop-link
  autofill falls back to the original client-side URL/text guesses. Rich metadata
  extraction needs that function to be implemented separately.
- No requests to or data imports from the original Supabase are needed.
- The publishable key is intentionally included in client-side `config.js`.
  It is not a database password or an administrative key; RLS controls access.
- Files are prepared locally. They have not been pushed or deployed; the GitHub
  connector still rejects writes with `403 Resource not accessible by integration`.

## Implementation decision

This is the imported standalone HTML Wishlist app, not the parent Proj-1 Tasks
React app. This database integration preserves its UI and build-free GitHub Pages
deployment rather than rebuilding the frontend. Its own Supabase session and
profile-selection storage key are separate from the original application.
