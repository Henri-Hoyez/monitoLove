"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";

export function QuickDialog({
  label,
  title,
  hint,
  appearance = "block",
  children,
}: {
  label: string;
  title: string;
  hint?: string;
  appearance?: "block" | "text";
  children: (tools: { formKey: number; close: () => void }) => ReactNode;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [formKey, setFormKey] = useState(0);
  const [open, setOpen] = useState(false);
  const [closeRequest, setCloseRequest] = useState(0);

  useEffect(() => {
    if (closeRequest === 0) return;
    dialogRef.current?.close();
  }, [closeRequest]);

  function close() {
    setOpen(false);
    setCloseRequest((value) => value + 1);
  }

  function show() {
    setFormKey((key) => key + 1);
    setOpen(true);
    dialogRef.current?.showModal();
  }

  return (
    <>
      <Button
        type="button"
        variant={appearance === "text" ? "ghost" : "outline"}
        size="touch"
        className={
          appearance === "text"
            ? "h-12 px-3"
            : "h-auto min-h-16 w-full whitespace-normal px-3 text-center leading-snug"
        }
        onClick={show}
      >
        {label}
      </Button>
      <dialog
        ref={dialogRef}
        className="sheet"
        aria-labelledby={titleId}
        onClose={() => setOpen(false)}
        onClick={(event) => {
          if (event.target === event.currentTarget) close();
        }}
      >
        <div className="w-[min(100vw-1.5rem,28rem)] rounded-3xl bg-card p-5 text-card-foreground ring-1 ring-foreground/10">
          <h2 id={titleId} className="text-xl font-semibold tracking-tight">
            {title}
          </h2>
          {hint ? (
            <p className="mt-1 text-sm leading-6 text-muted-foreground">{hint}</p>
          ) : null}
          <div className="mt-4">
            {open ? children({ formKey, close }) : null}
          </div>
        </div>
      </dialog>
    </>
  );
}
