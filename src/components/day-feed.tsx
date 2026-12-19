"use client";

import { Children, useRef, useState, type ReactNode, type TouchEvent, type WheelEvent } from "react";
import { cn } from "cn";

const hideScroll = "[scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden";

export function DayFeed({ labels, children }: { labels: string[]; children: ReactNode }) {
  const scroller = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const count = Children.count(children);
  const paging = useRef(false);
  const touchY = useRef(0);

  function currentIndex() {
    const node = scroller.current;
    if (!node || node.clientHeight === 0) return 0;
    return Math.min(count - 1, Math.max(0, Math.round(node.scrollTop / node.clientHeight)));
  }

  function onScroll() {
    const next = currentIndex();
    setIndex((current) => (current === next ? current : next));
  }

  function go(next: number) {
    const node = scroller.current;
    if (!node) return;
    const clamped = Math.min(count - 1, Math.max(0, next));
    paging.current = true;
    node.scrollTo({ top: clamped * node.clientHeight, behavior: "smooth" });
    window.setTimeout(() => {
      paging.current = false;
    }, 480);
  }

  function page(direction: 1 | -1) {
    if (paging.current) return;
    go(currentIndex() + direction);
  }

  function onWheel(event: WheelEvent<HTMLDivElement>) {
    if (Math.abs(event.deltaY) < 12 || paging.current) return;
    const node = event.currentTarget;
    const atTop = node.scrollTop <= 0;
    const atBottom = node.scrollTop + node.clientHeight >= node.scrollHeight - 1;
    if (event.deltaY > 0 && atBottom) page(1);
    if (event.deltaY < 0 && atTop) page(-1);
  }

  function onTouchStart(event: TouchEvent<HTMLDivElement>) {
    touchY.current = event.touches[0]?.clientY ?? 0;
  }

  function onTouchEnd(event: TouchEvent<HTMLDivElement>) {
    const node = event.currentTarget;
    const end = event.changedTouches[0]?.clientY ?? touchY.current;
    const dy = end - touchY.current;
    const atTop = node.scrollTop <= 0;
    const atBottom = node.scrollTop + node.clientHeight >= node.scrollHeight - 1;
    if (dy <= -48 && atBottom) page(1);
    if (dy >= 48 && atTop) page(-1);
  }

  return (
    <div className="app-lock flex min-h-0 flex-1 flex-col">
      <div
        ref={scroller}
        onScroll={onScroll}
        className={cn("min-h-0 flex-1 snap-y snap-mandatory overflow-y-auto overscroll-y-contain", hideScroll)}
      >
        {Children.map(children, (child, item) => (
          <div
            key={labels[item] ?? item}
            onWheel={onWheel}
            onTouchStart={onTouchStart}
            onTouchEnd={onTouchEnd}
            className={cn("h-full snap-start snap-always overflow-y-auto overscroll-y-contain pb-2", hideScroll)}
          >
            {child}
          </div>
        ))}
      </div>
      <div className="flex justify-center pt-2">
        <div className="flex items-center gap-1 rounded-full bg-card/85 px-2 py-1 shadow-[0_8px_24px_oklch(0.45_0.06_322/0.12)] ring-1 ring-foreground/8" role="tablist" aria-label="Sections du jour">
          {labels.slice(0, count).map((label, item) => (
            <button
              key={label}
              type="button"
              role="tab"
              aria-selected={item === index}
              aria-label={label}
              onClick={() => go(item)}
              className="flex h-6 w-7 items-center justify-center"
            >
              <span
                className={cn(
                  "rounded-full",
                  item === index ? "h-1.5 w-4 bg-primary" : "size-1.5 bg-foreground/30",
                )}
              />
            </button>
          ))}
        </div>
      </div>
      <p className="sr-only" aria-live="polite">
        {labels[index]}
      </p>
    </div>
  );
}
