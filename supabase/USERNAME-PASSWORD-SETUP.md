# Wishlist: nickname and four-digit PIN

Native Supabase Auth stores passwords. The app maps lowercase ASCII nicknames (3–24 letters, digits or underscores) to reserved internal addresses at wishlist.invalid. No real email is collected or sent. Auth email uniqueness makes nicknames unique, case-insensitively. Passwords require exactly 4 digits.

Apply migrations/20261208_username_password.sql after setup.sql, then disable Confirm email under Authentication → Sign In / Providers. Keep Email provider enabled: it is the internal password backend. This setting is required before publishing account-auth.js and index.html.

There is no email password recovery. This is a test product. Existing anonymous wishes can be claimed only using their current signed guest session and a short-lived opaque token. Unclaimed guest profiles are hidden from members.

Apply migrations/20261208_public_directory.sql for the public home (names, avatars, wish counts only). The app encodes the nickname and four-digit PIN as SHA-256 for native Auth length compatibility. This is not additional entropy or server-side PIN protection: there are 10,000 possible PINs. Supabase Auth throttling still applies. Previously created ordinary-password accounts are not silently changed; their owner must choose a PIN separately.
