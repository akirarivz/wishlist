# Account access

Registration: unique nickname, password and repeated password. Login: nickname and password. Nicknames use 3–24 ASCII letters, digits or underscores, normalized to lowercase. Passwords use at least 6 characters and at most 72 UTF-8 bytes.

Existing nicknames produce a sign-in prompt. Invalid credentials, password mismatch, offline and throttled requests keep the form available with an accessible message. Submit is disabled while requests run. Focus stays within the dialog and returns to its opener on close. Existing light/dark tokens and 44px controls are retained.

Signed-in members can see registered profiles. Sign-out clears account data and closes account-specific views. Existing signed guest sessions can claim their own wishes during registration.
