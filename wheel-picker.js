// A reusable, keyboard accessible 3D wheel. All values remain real text in the DOM.
export function createWheel({ label, values, value, onChange, loop = false }) {
  const root = document.createElement("div");
  root.className = "account-wheel";
  root.tabIndex = 0;
  root.setAttribute("role", "spinbutton");
  root.setAttribute("aria-label", label);
  root.setAttribute("aria-valuemin", "0");
  root.setAttribute("aria-valuemax", String(values.length - 1));
  let index = Math.max(0, values.findIndex(item => item.value === value));
  let startY = null, startIndex = index, pointerId = null;
  const slots = Array.from({ length: 7 }, () => {
    const slot = document.createElement("span");
    slot.className = "account-wheel-slot";
    slot.setAttribute("aria-hidden", "true");
    root.append(slot);
    return slot;
  });
  const resolve = n => loop ? ((n % values.length) + values.length) % values.length : Math.max(0, Math.min(values.length - 1, n));
  function paint() {
    root.setAttribute("aria-valuenow", String(index));
    root.setAttribute("aria-valuetext", values[index].label);
    slots.forEach((slot, i) => {
      const offset = i - 3;
      const item = values[resolve(index + offset)];
      const visible = loop || index + offset >= 0 && index + offset < values.length;
      slot.textContent = visible ? item.label : "";
      slot.style.transform = `translate(-50%,-50%) rotateX(${-offset * 27}deg) translateZ(91px)`;
      slot.style.opacity = visible ? String(Math.max(.15, 1 - Math.abs(offset) * .29)) : "0";
      slot.classList.toggle("selected", offset === 0);
    });
  }
  function select(next, touched = true) {
    const previous = index;
    index = resolve(next);
    paint();
    if (touched || previous !== index) onChange(values[index].value, touched);
  }
  root.addEventListener("wheel", event => {
    event.preventDefault();
    select(index + (event.deltaY > 0 ? 1 : -1));
  }, { passive: false });
  root.addEventListener("pointerdown", event => {
    event.preventDefault();
    root.focus({ preventScroll: true });
    pointerId = event.pointerId;
    startY = event.clientY;
    startIndex = index;
    root.setPointerCapture(pointerId);
  });
  root.addEventListener("pointermove", event => {
    if (pointerId !== event.pointerId || startY === null) return;
    select(startIndex + Math.round((startY - event.clientY) / 32));
  });
  const release = event => {
    if (pointerId !== event.pointerId || startY === null) return;
    const distance = event.clientY - startY;
    if (Math.abs(distance) < 8) select(index + (event.offsetY < root.clientHeight / 2 - 23 ? -1 : event.offsetY > root.clientHeight / 2 + 23 ? 1 : 0));
    else select(index);
    pointerId = startY = null;
  };
  root.addEventListener("pointerup", release);
  root.addEventListener("pointercancel", release);
  root.addEventListener("keydown", event => {
    const moves = { ArrowUp: -1, ArrowDown: 1, PageUp: -5, PageDown: 5 };
    if (event.key in moves) { event.preventDefault(); select(index + moves[event.key]); }
    else if (event.key === "Home") { event.preventDefault(); select(0); }
    else if (event.key === "End") { event.preventDefault(); select(values.length - 1); }
    else if (/^\d$/.test(event.key) && values.some(item => String(item.value) === event.key)) {
      event.preventDefault(); select(values.findIndex(item => String(item.value) === event.key));
    }
  });
  paint();
  return { element: root, get value() { return values[index].value; }, setValue(next) { const found = values.findIndex(item => item.value === next); if (found >= 0) select(found, false); } };
}
