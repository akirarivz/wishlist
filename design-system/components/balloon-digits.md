# Silver balloon digits

`balloon-digits.js` exports `createBalloonDigits(value, label)`. It returns a DOM node containing one image per decimal digit from `assets/balloon-digits/0.png` through `9.png`. Import `balloon-digits.css` once in the page, then append or replace the returned node wherever a balloon number is needed.

```js
import { createBalloonDigits } from "./balloon-digits.js";
container.replaceChildren(createBalloonDigits(28, "Age 28"));
```

The default digit height is 100px. Set `--balloon-height` on the component or from a screen-specific rule to resize the whole number while preserving each image's intrinsic aspect ratio. Digits overlap slightly and have narrow strings. The whole number has one accessible label; individual images are decorative. Only non-negative whole numbers are accepted.

Keep this component independent of the login screen so later profile, birthday, or wishlist views can reuse the same artwork and dimensions appropriate to their layout. The original source is the user-supplied `silver-balloon-digits-100px.zip` archive.
