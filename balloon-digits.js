// Reusable silver balloon number artwork. Keep every digit as an individual
// image so ages and future counts can be composed without new image exports.
const DIGIT_ASSETS = "./assets/balloon-digits/";

const preloaded = new Map();
function digitSource(digit) { return DIGIT_ASSETS + digit + ".png"; }

export function preloadBalloonDigits() {
  for (const digit of "0123456789") {
    if (preloaded.has(digit)) continue;
    const image = new Image();
    image.fetchPriority = "low";
    image.decoding = "async";
    image.src = digitSource(digit);
    preloaded.set(digit, image);
    image.decode?.().catch(() => {});
  }
}

export function createBalloonDigits(value, label = String(value)) {
  const digits = String(value);
  if (!/^\d+$/.test(digits)) throw new TypeError("Balloon digits require a non-negative whole number");

  const group = document.createElement("span");
  group.className = "balloon-digits";
  group.setAttribute("role", "img");
  group.setAttribute("aria-label", label);

  for (const digit of digits) {
    const balloon = document.createElement("span");
    balloon.className = "balloon-digit";
    const image = document.createElement("img");
    image.src = digitSource(digit);
    image.alt = "";
    image.decoding = "async";
    image.draggable = false;
    balloon.append(image);
    group.append(balloon);
  }
  return group;
}
