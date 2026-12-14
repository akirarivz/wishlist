// The welcome illustration is a small, self-contained spring scene. It never
// reads private wishlist data; the actual sign-in flow stays in account-auth.js.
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
const slots = [
  { x: 7, y: 39, w: 29, r: -35 },
  { x: 72, y: 49, w: 27, r: -18 },
  { x: 10, y: 76, w: 34, r: 24 },
  { x: 55, y: 78, w: 23, r: 17 },
  { x: 68, y: 73, w: 16, r: -21 },
];
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

function itemMarkup(kind) {
  if (kind === "earpods") return `<img src="${ASSET}${itemArt.earpod}" alt=""><img src="${ASSET}${itemArt.earpod}" alt="">`;
  if (kind === "sneaker") return `<img src="${ASSET}${itemArt.sneaker}" alt=""><img src="${ASSET}${itemArt.sneakerOverlay}" alt="">`;
  return `<img src="${ASSET}${itemArt[kind]}" alt="">`;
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

  function paintAvatar(profile) {
    avatar.innerHTML = profile.avatar === "photo"
      ? `<img class="login-photo" src="${ASSET}avatar-photo.png" alt=""><img class="login-ring" src="${ASSET}avatar-ring.png" alt="">`
      : `<span class="login-initial">${profile.avatar}</span><img class="login-ring" src="${ASSET}avatar-ring.png" alt="">`;
    avatar.setAttribute("aria-label", `Preview ${profile.name}'s wishlist. Show another preview`);
    age.innerHTML = profile.age === 23
      ? `<img src="${ASSET}age23.png" alt="">`
      : `<span>${profile.age}</span>`;
    age.setAttribute("aria-label", `Age ${profile.age}`);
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
          setCount(objects.filter(item => item.attached && !item.exiting).length);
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
    const width = scene.clientWidth || 360;
    objects = profile.items.map((kind, i) => {
      const slot = slots[i];
      const element = document.createElement("button");
      element.type = "button";
      element.className = `login-item login-item-${kind}`;
      element.setAttribute("aria-label", `${kind === "earpods" ? "Earbuds" : kind}. Drag and release to return to the avatar`);
      element.style.cssText = `left:${slot.x}%;top:${slot.y}%;width:${slot.w}%;--rest-rotation:${slot.r}deg`;
      element.innerHTML = itemMarkup(kind);
      scene.append(element);
      const angle = (i * 2.4 + .4), distance = width * (i % 2 ? 1.1 : .9);
      const object = { element, x:reducedMotion.matches ? 0 : Math.cos(angle) * distance,
        y:reducedMotion.matches ? 0 : Math.sin(angle) * distance - width * .35,
        vx:0, vy:0, rotation:slot.r + (i % 2 ? 75 : -80), homeRotation:slot.r,
        spin: i % 2 ? 3 : -3, attached:reducedMotion.matches, dragging:false, exiting:false,
        active:reducedMotion.matches };
      if (reducedMotion.matches) object.rotation = slot.r;
      bindDrag(object); renderItem(object);
      if (!reducedMotion.matches) setTimeout(() => {
        if (objects.includes(object)) { object.active = true; scheduleTick(); }
      }, i * 130);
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
      object.exiting = true; object.dragging = false;
      object.vx = (Math.random() - .5) * 8; object.vy = -3; object.spin = (Math.random() - .5) * 12;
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
    }, 360);
  });

  const underlying = ["home", "list", "dock", "profile"].map(id => document.getElementById(id));
  const api = {
    show() {
      screen.hidden = false;
      underlying.forEach(element => { element.inert = true; });
    },
    hide() {
      screen.hidden = true;
      underlying.forEach(element => { element.inert = false; });
    },
  };
  enter(0);
  api.show();
  return api;
}
