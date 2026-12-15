"use client";

// Our own dropdown, used instead of the Windows <select>.
// Mouse: click to open, click outside to close.
// Keyboard: arrows to move, Enter to choose, Esc to close.

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";

export default function Dropdown({ value, options, onChange, label, trigger, tip }) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const button = useRef(null);
  const list = useRef(null);
  const id = useId();
  const selected = Math.max(0, options.findIndex((o) => o.value === value));

  function show() {
    setActive(selected);
    setOpen(true);
  }

  function hide(refocus = true) {
    setOpen(false);
    if (refocus) button.current.focus();
  }

  function choose(option) {
    onChange(option.value);
    hide();
  }

  // Put the list next to the button: below it, or above when there is no room.
  // A popover sits above everything, so no card can cut it off.
  useLayoutEffect(() => {
    if (!open) return;
    const el = list.current;
    el.showPopover();
    const at = button.current.getBoundingClientRect();
    el.style.minWidth = `${Math.max(at.width, 176)}px`;
    const below = at.bottom + el.offsetHeight + 12 < window.innerHeight;
    el.style.top = `${below ? at.bottom + 6 : at.top - el.offsetHeight - 6}px`;
    const left = trigger ? at.right - el.offsetWidth : at.left;
    el.style.left = `${Math.max(8, Math.min(left, window.innerWidth - el.offsetWidth - 8))}px`;
    el.focus();
  }, [open, trigger]);

  useEffect(() => {
    if (!open) return;
    const outside = (e) => {
      if (!list.current.contains(e.target) && !button.current.contains(e.target)) setOpen(false);
    };
    const moved = (e) => {
      if (e.target !== list.current) setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    window.addEventListener("scroll", moved, true);
    window.addEventListener("resize", moved);
    return () => {
      document.removeEventListener("pointerdown", outside);
      window.removeEventListener("scroll", moved, true);
      window.removeEventListener("resize", moved);
    };
  }, [open]);

  function onListKey(e) {
    const last = options.length - 1;
    const moves = { ArrowDown: Math.min(last, active + 1), ArrowUp: Math.max(0, active - 1), Home: 0, End: last };
    if (e.key in moves) {
      e.preventDefault();
      setActive(moves[e.key]);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      choose(options[active]);
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.nativeEvent.stopImmediatePropagation(); // close the list only, not the panel it sits in
      hide();
    } else if (e.key === "Tab") {
      hide(false);
    }
  }

  return (
    <div className="dropdown">
      <button
        ref={button}
        type="button"
        className={trigger ? "btn icon" : "dropdown-button"}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={label}
        data-tip={open ? undefined : tip}
        onClick={() => (open ? hide() : show())}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            show();
          }
        }}
      >
        {trigger ?? (
          <>
            <span>{options[selected]?.label}</span>
            <ChevronDown size={14} />
          </>
        )}
      </button>

      {open && (
        <ul ref={list} className="menu" popover="manual" role="listbox" tabIndex={-1} aria-label={label} aria-activedescendant={`${id}-${active}`} onKeyDown={onListKey}>
          {options.map((option, i) => (
            <li
              key={option.value}
              id={`${id}-${i}`}
              role="option"
              aria-selected={i === selected}
              className={i === active ? "active" : ""}
              onPointerMove={() => setActive(i)}
              onClick={() => choose(option)}
            >
              {option.Icon && <option.Icon size={14} />}
              <span>{option.label}</span>
              {i === selected && <Check size={14} className="menu-check" />}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
