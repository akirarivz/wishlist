# ADR-0001: Nickname and four-digit PIN

Use native Supabase Auth passwords and sessions, with reserved internal identifiers at wishlist.invalid derived from normalized nicknames. No real email is requested and Confirm email is disabled for this test project with user approval. Auth uniqueness prevents duplicate nicknames. The UI collects exactly four digits. SHA-256 of the versioned nickname/PIN is used solely for native Auth length compatibility; it does not increase the 10,000-combination PIN entropy.

Profiles are provisioned through a server function that verifies the current Auth identity. Existing owner RLS policies remain in effect with additional membership restrictions. The public directory exposes names, avatars and wish counts only. Unclaimed guest profiles stay hidden until claimed through an existing signed guest session and a short-lived opaque token. No password recovery through email is offered.
