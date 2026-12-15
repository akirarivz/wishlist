# Account access

## Source and layout

Figma nodes: sign-in and credentials `594:479`, birthday `555:2980`, avatar `537:515`. The Wishlist product is the pre-existing vanilla JavaScript app inside `Wishlist/`; its auth dialog uses the app's existing CSS variables and Supabase session. Each dialog is a floating, rounded bottom sheet above the welcome scene. Registration has three visual sheets for four pieces of information: nickname, PIN, birthday, avatar. Sign-in uses only the first sheet.

## Credentials

Nickname uses 3–24 ASCII letters, digits, or underscores, normalized to lowercase. The PIN has four individual 3D wheels. A digit counts as chosen only after the user touches, drags, scrolls, or uses the keyboard on that wheel. Selected digits appear below the wheels; the action is disabled until all four are chosen and nickname is valid. The wheel is a labeled spinbutton supporting pointer drag, tap, mouse wheel, arrow keys, Home/End, and direct digit keys. Leading zeroes are preserved. Existing Supabase nickname/PIN derivation is unchanged; the four-digit PIN is not stronger merely because its Auth password is SHA-256 encoded.

## Registration

1. Choose a nickname and all four PIN digits.
2. Choose day, month, and year using 3D wheels. Silver balloon digit assets from `assets/balloon-digits/` display the live age above. Birthdate must be real, not future, and give age 0–99 inclusive. Days are clamped when month or year changes.
3. Upload a JPG, PNG, or WebP avatar, or tap Random Avatar. Random uses a curated gradient, the nickname's first letter, a matching foreground color, and a randomly chosen font. It is rendered to PNG and saved like an uploaded avatar.

The existing `people.birthday` and `people.avatar_url` fields store the result. After Auth creates the account, the profile RPC provisions the owner profile; birthday and avatar are saved before the friends screen opens. If saving fails, the dialog stays open and the user may retry. Existing signed guest wishes may be claimed. No Supabase schema change is required.

## Session and states

Returning signed-in users skip the welcome scene after session restoration and see the friends screen. Sign-in and sign-up both land on friends; old hash destinations are cleared. Sign-out restores welcome. Auth, upload, and profile errors keep the current sheet available with an accessible message. While a request runs, controls are disabled. The close button, Escape, scrim, focus trap, and focus return work across all sheets.

The first screen remains `login-welcome.md`. All interface text is English. The gradients and silver balloons are user-requested scoped visual exceptions to the root monochrome project rules; the Wishlist app keeps its own existing stack. Controls have accessible labels, visible focus, reduced-motion behavior, safe-area spacing, and a scrollable sheet on short viewports.

## User review

Review four PIN wheels and leading zeroes; sign-in; 99-year boundary and future date; live age balloons; avatar upload and Random Avatar; returning sessions; sign-out; small viewport and dark theme. Project rules reserve builds, tests, browser/device checks, and screenshots for an explicit user request.

The sheets open at the bottom inside the safe area. Opening a sheet focuses its container, so the keyboard only opens after the user chooses Nickname. The empty Nickname field shows a pulsing decorative caret. PIN wheels initialize to a dash and move continuously during drag, then coast briefly after a flick and snap to a row. Pointer focus does not draw a box. Keyboard focus uses a short underline. Birthday wheels use smaller responsive text, and each age digit floats on its own timing. Reduced motion disables easing, levitation, and caret motion.

The avatar starts empty and has no ring. Random Avatar chooses independently from 30 gradient variants and 30 type styles (10 font stacks in three weights). The final Add a Wish action is enabled after an avatar is chosen and creates or completes the profile. The close button, scrim, and Escape ask before closing. If profile saving fails after account creation, the final step remains available for retry in the current page.

The close confirmation is a project-styled modal with Keep editing as the initial focus. Cancel keeps the active step and answers. Confirm clears the unsubmitted draft.

Registration navigation uses three pagination buttons with 44px touch targets. Visited steps remain available and retain entries. Forward navigation validates earlier fields. Nickname clears its placeholder on focus. PIN uses 48px rows, 24px digits, and a 164px wheel area with three visible rows. The centered digit grows smoothly as the wheel turns. The columns are 12px closer together, and the spaces inside the PIN control group are 16px. The nickname field uses 28px type. Its summary is centered independently of the clear button. The sheet enters with a short spring-like overshoot. On touch screens, focusing Nickname opens a compact sheet at the top of the visible viewport. Done returns to the full form. Pointer focus has no button outline; keyboard navigation uses text decoration and surface changes.

All three steps use 32px between major sections and 16px within control groups. The visible pagination indicators are 12px apart, with 44px tall targets. Birthday digits preload when registration opens.
