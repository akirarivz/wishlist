# Wishlist: nickname and password

Native Supabase Auth stores passwords. The app maps lowercase ASCII nicknames (3–24 letters, digits or underscores) to reserved internal addresses at wishlist.invalid. No real email is collected or sent. Auth email uniqueness makes nicknames unique, case-insensitively. Passwords require at least 6 characters.

Apply migrations/20261208_username_password.sql after setup.sql, then disable Confirm email under Authentication → Sign In / Providers. Keep Email provider enabled: it is the internal password backend. This setting is required before publishing account-auth.js and index.html.

There is no email password recovery. This is a test product. Existing anonymous wishes can be claimed only using their current signed guest session and a short-lived opaque token. Unclaimed guest profiles are hidden from members.
