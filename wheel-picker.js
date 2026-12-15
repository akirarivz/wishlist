// Tracks a fractional row while dragging and eases to the selected row on release.
export function createWheel({ label, values, value, onChange, loop = false, rowHeight = 46, edgeFade = 2.25, visibleRows = 9, centerScale = 1 }) {
  const root = document.createElement("div");
  root.className = "account-wheel";
  root.tabIndex = 0;
  root.setAttribute("role", "spinbutton");
  root.setAttribute("aria-label", label);
  root.setAttribute("aria-valuemin", "0");
  const stepAngle = 22;
  const radiansPerRow = stepAngle * Math.PI / 180;
  const radius = rowHeight / Math.sin(radiansPerRow);
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const slots = Array.from({ length: 9 }, () => {
    const slot = document.createElement("span");
    slot.className = "account-wheel-slot";
    slot.setAttribute("aria-hidden", "true");
    root.append(slot);
    return slot;
  });
  const resolve = n => loop ? ((n % values.length) + values.length) % values.length : clamp(n);
  const clamp = n => Math.max(0, Math.min(values.length - 1, n));
  let target = Math.max(0, values.findIndex(item => item.value === value));
  let position = target, frame = 0, drag = null, wheelDelta = 0, lastWheel = 0;
  const disabled = () => root.getAttribute("aria-disabled") === "true";

  function paint() {
    const center = Math.round(position);
    slots.forEach((slot, i) => {
      const row = center + i - 4;
      const offset = row - position;
      const angle = offset * radiansPerRow;
      const distance = Math.abs(offset);
      const visible = Math.abs(row - center) <= (visibleRows - 1) / 2 && Math.abs(offset) < 3.9 && Math.abs(offset) < edgeFade && (loop || row >= 0 && row < values.length);
      slot.textContent = visible ? values[resolve(row)].label : "";
      const emphasis = reducedMotion.matches ? Number(distance < .5) : Math.max(0, 1 - distance);
      const scale = 1 + (centerScale - 1) * emphasis;
      slot.style.transform = `translate(-50%,-50%) translate3d(0,${Math.sin(angle)*radius}px,${(Math.cos(angle)-1)*radius}px) rotateX(${-offset*stepAngle}deg) scale(${scale})`;
      slot.style.opacity = visible ? String(Math.max(0, 1 - Math.abs(offset) / edgeFade) ** 1.7) : "0";
    });
  }

  function announce() {
    const index = resolve(target);
    root.setAttribute("aria-valuemax", String(values.length - 1));
    root.setAttribute("aria-valuenow", String(index));
    root.setAttribute("aria-valuetext", values[index].spokenLabel ?? values[index].label);
  }
  function animate() {
    cancelAnimationFrame(frame);
    if (reducedMotion.matches) { position = target; paint(); return; }
    const start = position, started = performance.now();
    const tick = now => {
      if (!root.isConnected) return;
      const t = Math.min(1, (now - started) / 230);
      position = start + (target - start) * (1 - (1 - t) ** 3);
      paint();
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
  }
  function select(next, snap = true) {
    const previous = resolve(target);
    target = loop ? next : clamp(next);
    announce();
    if (snap) animate();
    if (previous !== resolve(target)) onChange(values[resolve(target)].value);
  }

  root.addEventListener("wheel", event => {
    if (disabled() || drag || !event.deltaY || event.ctrlKey) return;
    event.preventDefault();
    if (event.timeStamp - lastWheel > 150) wheelDelta = 0;
    lastWheel = event.timeStamp;
    wheelDelta += event.deltaY * (event.deltaMode ? 32 : 1);
    if (Math.abs(wheelDelta) < 28) return;
    select(target + Math.sign(wheelDelta));
    wheelDelta = 0;
  }, { passive: false });
  root.addEventListener("pointerdown", event => {
    if (disabled() || event.button !== 0) return;
    if (drag && root.hasPointerCapture(drag.id)) return;
    drag = null;
    try {
      root.setPointerCapture(event.pointerId);
    } catch {
      return;
    }
    event.preventDefault();
    root.closest(".account-sheet")?.classList.remove("account-keyboard");
    root.focus({ preventScroll: true });
    cancelAnimationFrame(frame);
    drag = { id: event.pointerId, y: event.clientY, position, lastY:event.clientY, lastTime:event.timeStamp, velocity:0 };
  });
  root.addEventListener("pointermove", event => {
    if (!drag || drag.id !== event.pointerId) return;
    const elapsed = Math.max(1,event.timeStamp - drag.lastTime);
    drag.velocity = (drag.lastY - event.clientY) / elapsed;
    drag.lastY = event.clientY;
    drag.lastTime = event.timeStamp;
    const next = drag.position + (drag.y - event.clientY) / rowHeight;
    position = loop ? next : clamp(next);
    select(Math.round(position), false);
    if (reducedMotion.matches) position = target;
    paint();
  });
  const release = event => {
    if (!drag || drag.id !== event.pointerId) return;
    const offset = event.clientY - (root.getBoundingClientRect().top + root.clientHeight / 2);
    const tap = event.type === "pointerup" && Math.abs(event.clientY - drag.y) < 7;
    const flick = !tap && event.type === "pointerup" && !reducedMotion.matches && event.timeStamp - drag.lastTime < 90;
    const coast = flick ? Math.max(-4,Math.min(4,drag.velocity * 125 / rowHeight)) : 0;
    drag = null;
    select(tap ? Math.round(position) + (Math.abs(offset) > rowHeight / 2 ? Math.sign(offset) : 0) : Math.round(position + coast));
  };
  root.addEventListener("pointerup", release);
  root.addEventListener("pointercancel", release);
  root.addEventListener("lostpointercapture", release);
  root.addEventListener("keydown", event => {
    if (disabled()) return;
    const moves = { ArrowUp: -1, ArrowDown: 1, PageUp: -5, PageDown: 5 };
    if (event.key in moves) { event.preventDefault(); select(target + moves[event.key]); }
    else if (event.key === "Home" || event.key === "End") {
      event.preventDefault(); select(event.key === "Home" ? 0 : values.length - 1);
    } else if (/^\d$/.test(event.key)) {
      const index = values.findIndex(item => String(item.value) === event.key);
      if (index >= 0) { event.preventDefault(); select(index); }
    }
  });
  announce();
  paint();
  return {
    element: root,
    setOptions(options, selected) {
      cancelAnimationFrame(frame);
      if (drag && root.hasPointerCapture(drag.id)) root.releasePointerCapture(drag.id);
      drag = null;
      wheelDelta = 0;
      values = options;
      target = position = Math.max(0, values.findIndex(item => item.value === selected));
      announce();
      paint();
    },
  };
}
