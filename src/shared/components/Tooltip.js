"use client";

// One tooltip for the whole app. Give any element data-tip="..." to use it,
// and data-tip-side="right" to show it beside the element instead of below.

import { useEffect, useLayoutEffect, useRef, useState } from "react";

export default function Tooltip() {
  const [tip, setTip] = useState(null); // { text, at, side }
  const box = useRef(null);

  useEffect(() => {
    let current = null;
    let timer;
    const hide = () => {
      clearTimeout(timer);
      current = null;
      setTip(null);
    };
    const show = (target) => {
      const el = target instanceof Element ? target.closest("[data-tip]") : null;
      if (el === current) return;
      hide();
      if (!el?.dataset.tip) return;
      current = el;
      timer = setTimeout(() => {
        setTip({ text: el.dataset.tip, at: el.getBoundingClientRect(), side: el.dataset.tipSide });
      }, 300);
    };
    const over = (e) => show(e.target);
    const focus = (e) => e.target.matches?.(":focus-visible") && show(e.target);

    const events = [["pointerover", over], ["focusin", focus], ["focusout", hide], ["pointerdown", hide], ["keydown", hide], ["scroll", hide]];
    for (const [name, fn] of events) document.addEventListener(name, fn, true);
    return () => {
      clearTimeout(timer);
      for (const [name, fn] of events) document.removeEventListener(name, fn, true);
    };
  }, []);

  useLayoutEffect(() => {
    if (!tip) return;
    const el = box.current;
    el.showPopover();
    const { at, side } = tip;
    let left = at.left + at.width / 2 - el.offsetWidth / 2;
    let top = at.bottom + 8;
    if (side === "right") {
      left = at.right + 10;
      top = at.top + at.height / 2 - el.offsetHeight / 2;
    } else if (top + el.offsetHeight > window.innerHeight) {
      top = at.top - el.offsetHeight - 8;
    }
    el.style.left = `${Math.max(8, Math.min(left, window.innerWidth - el.offsetWidth - 8))}px`;
    el.style.top = `${top}px`;
  }, [tip]);

  return tip ? (
    <div ref={box} className="tooltip" popover="manual" role="tooltip">{tip.text}</div>
  ) : null;
}
