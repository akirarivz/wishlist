# Account access

Registration: unique nickname, four-digit PIN and repeated PIN. Login: nickname and four-digit PIN. Nicknames use 3–24 ASCII letters, digits or underscores, normalized to lowercase. PINs use exactly four ASCII digits, including leading zeros.

Existing nicknames produce a sign-in prompt. Invalid credentials, password mismatch, offline and throttled requests keep the form available with an accessible message. Submit is disabled while requests run. Focus stays within the dialog and returns to its opener on close. Existing light/dark tokens and 44px controls are retained.

Signed-in members can see registered profiles. Sign-out clears account data and closes account-specific views. Existing signed guest sessions can claim their own wishes during registration.

Public home keeps the original spiral of profile circles and Join action. Only public directory fields load before sign-in. The existing bottom sheet opens on first visit; switching forms stays in that sheet. Closing it reveals the directory. Tapping a circle while signed out opens sign-in. Existing theme, safe-area and focus behavior are preserved. PIN inputs are masked, have a numeric keyboard and preserve leading zeros.
