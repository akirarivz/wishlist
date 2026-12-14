# ADR-0004: Figma welcome illustration and magnetic motion

The signed-out Wishlist entry uses the supplied Figma illustration and its original local image/SVG assets. This is a scoped visual exception to the monochrome, opaque React task app design system in the parent project: Wishlist is an existing vanilla JavaScript product with its own styling and authentication flow. Its account form and Supabase logic stay in place.

The welcome artwork uses fixed relative positions inside a responsive scene because the objects are intended to orbit a central avatar. A damped spring moves each wish toward its slot and brings dragged objects back. On avatar change, the old items fall under gravity before a new set enters. The balloon levitates above the avatar. The count reflects arriving objects rather than elapsed time. Reduced-motion users receive the finished scene immediately.

Each object keeps a named Figma frame and image crop regardless of preview order. The earbuds use two individually draggable visual pieces for one wish count. New sets enter from fixed outward offsets and only become visible as their staggered arrival starts; old sets fall before the next set appears. This keeps scale and entry behavior consistent between avatar changes.

The Figma frame's system status bar, browser toolbar, and home indicator are presentation chrome, not app UI. They are omitted from the implementation. The first avatar and objects use the exact supplied Figma assets. The additional preview people use initials and rearranged art because the provided frame contains only one person's artwork.

The user-supplied silver digit archive supersedes the Figma age image for every login preview. A shared DOM/CSS component composes each age from individual 0–9 PNGs, so the same balloon artwork can be reused on future screens. The old `assets/login/age23.png` remains only as an unused source asset; the login scene does not reference it.

The welcome screen has no header theme button because the supplied composition has no product header. It follows the persisted Wishlist theme; the existing account sheet and signed-in profile expose theme controls.
