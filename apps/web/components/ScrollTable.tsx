"use client";

import { type ComponentProps, useEffect, useRef, useState } from "react";

/**
 * The box around a lesson or docs table. While columns are still hidden to the right its edge fades, and a
 * table wider than its box takes keyboard focus so the arrow keys can scroll it. One that fits gets neither.
 */
export function ScrollTable(props: ComponentProps<"table">) {
  const box = useRef<HTMLDivElement>(null);
  const [wide, setWide] = useState(false);
  const [more, setMore] = useState(false);

  function measure() {
    const node = box.current;
    if (!node) return;
    const hidden = node.scrollWidth - node.clientWidth;
    setWide(hidden > 1);
    setMore(hidden - node.scrollLeft > 1);
  }

  // biome-ignore lint/correctness/useExhaustiveDependencies: measure only reads the ref and sets state
  useEffect(() => {
    const node = box.current;
    if (!node) return;
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    // Fonts arriving can widen the table while its box stays put.
    if (node.firstElementChild) observer.observe(node.firstElementChild);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={box}
      data-slot="table"
      data-more={more || undefined}
      onScroll={measure}
      {...(wide && { role: "region", tabIndex: 0, "aria-label": "ตารางกว้างกว่าจอ เลื่อนไปทางขวาเพื่อดูต่อ" })}
      className="prose-no-margin relative my-6 overflow-x-auto focus-visible:outline-2 focus-visible:outline-accent data-more:mask-r-from-[calc(100%-3rem)]"
    >
      <table {...props} />
    </div>
  );
}
