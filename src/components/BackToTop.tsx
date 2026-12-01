"use client";
import { useEffect, useState } from "react";
import { Icon } from "./Icon";

/** Floating button that scrolls back to the top of the page, shown once the user scrolled down. */
export function BackToTop() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const onScroll = () => setShow(window.scrollY > 400);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  if (!show) return null;
  return (
    <button className="totop" title="Înapoi sus" aria-label="Înapoi sus" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}>
      <Icon name="arrowUp" size={18} />
    </button>
  );
}
