// The welcome illustration is a small, self-contained spring scene. It never
// reads private wishlist data; the actual sign-in flow stays in account-auth.js.
import { createBalloonDigits } from "./balloon-digits.js";

const ASSET = "./assets/login/";
const itemArt = {
  lego: "lego.png",
  controller: "controller.png",
  sneaker: "sneaker.png",
  sneakerOverlay: "sneaker-overlay.png",
  earpod: "earpod.png",
  bear: "gummybear.png",
};
const profiles = [
  { name: "Sonya", age: 23, avatar: "photo", items: ["lego", "controller", "sneaker", "earpods", "bear"] },
  { name: "Alex", age: 28, avatar: "A", items: ["controller", "bear", "earpods"] },
  { name: "Mia", age: 31, avatar: "M", items: ["sneaker", "lego", "controller", "bear"] },
];
// Positions and outer bounds follow the Figma illustration at a 360 × 380 scene.
// Keeping them with the artwork prevents a different preview order from resizing it.
const slots = {
  lego: { x: 8.7, y: 35.5, w: 31.4, h: 31.1, dx: -100, dy: -65 },
  controller: { x: 66.7, y: 52.1, w: 29.9, h: 30.5, dx: 105, dy: -35 },
  // The visible sole sits above the outer crop; this offset brings it into contact with the avatar edge.
  sneaker: { x: 18.4, y: 72.4, w: 34.2, h: 26.7, dx: -85, dy: 95 },
  "earpod-left": { x: 16.7, y: 63.3, w: 13.4, h: 12.7, dx: -105, dy: 25 },
  "earpod-right": { x: 48.6, y: 82.4, w: 12.8, h: 12.1, dx: 20, dy: 105 },
  bear: { x: 61.7, y: 75.8, w: 14.2, h: 13.5, dx: 90, dy: 90 },
};
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

function itemMarkup(kind) {
  if (kind === "earpod-left" || kind === "earpod-right") return `<span class="login-item-art"><img src="${ASSET}${itemArt.earpod}" alt=""></span>`;
  if (kind === "sneaker") return `<span class="login-item-art"><img src="${ASSET}${itemArt.sneaker}" alt=""><img src="${ASSET}${itemArt.sneakerOverlay}" alt=""></span>`;
  return `<span class="login-item-art"><img src="${ASSET}${itemArt[kind]}" alt=""></span>`;
}

function physicalItems(profile) {
  return profile.items.flatMap(wish => wish === "earpods"
    ? [{ kind: "earpod-left", wish }, { kind: "earpod-right", wish }]
    : [{ kind: wish, wish }]);
}

export function createLoginScreen({ onSignIn, onRegister }) {
  const screen = document.getElementById("login-screen");
  const scene = screen.querySelector(".login-scene");
  const avatar = screen.querySelector("#login-avatar");
  const age = screen.querySelector("#login-age");
  const count = screen.querySelector("#login-count");
  const status = screen.querySelector("#login-status");
  const signIn = screen.querySelector("#login-sign-in");
  const register = screen.querySelector("#login-register");
  let profileIndex = 0, objects = [], raf = 0, generation = 0, swapping = false;

  signIn.addEventListener("click", onSignIn);
  register.addEventListener("click", onRegister);

  function setCount(value) {
    count.textContent = String(value);
    count.setAttribute("aria-label", `${value} wishes`);
  }

  function settledWishes() {
    const wishes = profiles[profileIndex].items;
    return wishes.filter(wish => objects.filter(item => item.wish === wish).every(item => item.attached)).length;
  }

  function paintAvatar(profile) {
    avatar.innerHTML = profile.avatar === "photo"
      ? `<img class="login-photo" src="${ASSET}avatar-photo.png" alt=""><img class="login-ring" src="${ASSET}avatar-ring.png" alt="">`
      : `<span class="login-initial">${profile.avatar}</span><img class="login-ring" src="${ASSET}avatar-ring.png" alt="">`;
    avatar.setAttribute("aria-label", `Preview ${profile.name}'s wishlist. Show another preview`);
    age.replaceChildren(createBalloonDigits(profile.age, `Age ${profile.age}`));
    status.textContent = `${profile.name}, age ${profile.age}. ${profile.items.length} wishes.`;
  }

  function renderItem(object) {
    const { element, x, y, rotation } = object;
    element.style.transform = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0) rotate(${rotation.toFixed(2)}deg)`;
  }

  function tick() {
    raf = 0;
    let active = false;
    const step = Math.min(2, (performance.now() - (tick.last || performance.now())) / 16.67 || 1);
    tick.last = performance.now();
    for (const object of objects) {
      if (object.dragging || !object.active) continue;
      if (object.exiting) {
        object.vy += 1.5 * step;
        object.x += object.vx * step;
        object.y += object.vy * step;
        object.rotation += object.spin * step;
        active = true;
      } else {
        object.vx = (object.vx - object.x * .075 * step) * Math.pow(.77, step);
        object.vy = (object.vy - object.y * .075 * step) * Math.pow(.77, step);
        object.x += object.vx * step;
        object.y += object.vy * step;
        object.rotation += (object.homeRotation - object.rotation) * .12 * step;
        if (Math.abs(object.x) + Math.abs(object.y) + Math.abs(object.vx) + Math.abs(object.vy) > 1) active = true;
        if (!object.attached && Math.hypot(object.x, object.y) < 13) {
          object.attached = true;
          setCount(settledWishes());
        }
      }
      renderItem(object);
    }
    if (active) raf = requestAnimationFrame(tick);
    else tick.last = 0;
  }

  function scheduleTick() { if (!raf && !reducedMotion.matches) raf = requestAnimationFrame(tick); }

  function bindDrag(object) {
    const element = object.element;
    element.addEventListener("pointerdown", event => {
      if (object.exiting || swapping) return;
      event.preventDefault();
      object.dragging = true;
      object.pointer = event.pointerId;
      object.startX = event.clientX - object.x;
      object.startY = event.clientY - object.y;
      object.vx = object.vy = 0;
      element.setPointerCapture(event.pointerId);
      element.classList.add("dragging");
    });
    element.addEventListener("pointermove", event => {
      if (!object.dragging || event.pointerId !== object.pointer) return;
      object.x = event.clientX - object.startX;
      object.y = event.clientY - object.startY;
      object.rotation = object.homeRotation + Math.max(-26, Math.min(26, object.x * .11));
      renderItem(object);
    });
    const release = event => {
      if (!object.dragging || event.pointerId !== object.pointer) return;
      object.dragging = false;
      element.classList.remove("dragging");
      if (reducedMotion.matches) { object.x = object.y = 0; object.rotation = object.homeRotation; renderItem(object); }
      else scheduleTick();
    };
    element.addEventListener("pointerup", release);
    element.addEventListener("pointercancel", release);
    element.addEventListener("lostpointercapture", release);
    element.addEventListener("keydown", event => {
      const movement = { ArrowLeft: [-48, 0], ArrowRight: [48, 0], ArrowUp: [0, -48], ArrowDown: [0, 48] }[event.key];
      if (!movement) return;
      event.preventDefault();
      object.x += movement[0]; object.y += movement[1]; renderItem(object);
      if (reducedMotion.matches) { object.x = object.y = 0; renderItem(object); }
      else scheduleTick();
    });
  }

  function enter(index) {
    const profile = profiles[index];
    paintAvatar(profile);
    setCount(reducedMotion.matches ? profile.items.length : 0);
    const scale = (scene.clientWidth || 360) / 360;
    objects = physicalItems(profile).map(({ kind, wish }, i) => {
      const slot = slots[kind];
      const element = document.createElement("button");
      element.type = "button";
      element.className = `login-item login-item-${kind}`;
      element.setAttribute("aria-label", `${kind.startsWith("earpod") ? "Earbud" : kind}. Drag and release to return to the avatar`);
      element.style.cssText = `left:${slot.x}%;top:${slot.y}%;width:${slot.w}%;height:${slot.h}%;opacity:${reducedMotion.matches ? 1 : 0}`;
      element.innerHTML = itemMarkup(kind);
      scene.append(element);
      const object = { element, wish, x:reducedMotion.matches ? 0 : slot.dx * scale,
        y:reducedMotion.matches ? 0 : slot.dy * scale,
        vx:0, vy:0, rotation:reducedMotion.matches ? 0 : (i % 2 ? 18 : -18), homeRotation:0,
        spin: i % 2 ? 3 : -3, attached:reducedMotion.matches, dragging:false, exiting:false,
        active:reducedMotion.matches };
      bindDrag(object); renderItem(object);
      if (!reducedMotion.matches) setTimeout(() => {
        if (objects.includes(object)) { object.active = true; element.style.opacity = "1"; scheduleTick(); }
      }, i * 110);
      return object;
    });
    age.classList.remove("age-enter", "age-leave");
    void age.offsetWidth;
    age.classList.add("age-enter");
  }

  avatar.addEventListener("click", () => {
    if (swapping || screen.hidden) return;
    swapping = true;
    const current = ++generation;
    if (reducedMotion.matches) {
      objects.forEach(object => object.element.remove());
      profileIndex = (profileIndex + 1) % profiles.length;
      enter(profileIndex); swapping = false; return;
    }
    objects.forEach(object => {
      object.exiting = true; object.dragging = false; object.active = true;
      object.vx = (object.element.offsetLeft < scene.clientWidth / 2 ? -1 : 1) * 2;
      object.vy = 7; object.spin = object.vx * 2;
      object.element.classList.remove("dragging");
      object.element.style.pointerEvents = "none";
    });
    setCount(0); scheduleTick();
    age.classList.add("age-leave");
    setTimeout(() => {
      if (current !== generation) return;
      objects.forEach(object => object.element.remove());
      profileIndex = (profileIndex + 1) % profiles.length;
      enter(profileIndex);
      swapping = false;
    }, 450);
  });

  const underlying = ["home", "list", "dock", "profile"].map(id => document.getElementById(id));
  const api = {
    show() {
      const wasHidden = screen.hidden;
      screen.inert = false;
      screen.hidden = false;
      if (wasHidden) {
        cancelAnimationFrame(raf); raf = 0;
        objects.forEach(object => object.element.remove());
        objects = []; swapping = false;
        enter(profileIndex);
      }
      underlying.forEach(element => { element.inert = true; });
    },
    hide() {
      screen.hidden = true;
      underlying.forEach(element => { element.inert = false; });
    },
  };
  enter(0);
  return api;
}
