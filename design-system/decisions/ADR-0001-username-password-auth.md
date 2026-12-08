# ADR-0001: Nickname and password

Use native Supabase Auth passwords and sessions, with reserved internal identifiers at wishlist.invalid derived from normalized nicknames. No real email is requested and Confirm email is disabled for this test project with user approval. Auth uniqueness prevents duplicate nicknames. The UI collects a normal password, not a four-digit PIN.

Profiles are provisioned through a server function that verifies the current Auth identity. Existing owner RLS policies remain in effect with additional membership restrictions. Anonymous profiles stay hidden until claimed through an existing signed guest session and a short-lived opaque token. No password recovery through email is offered.
