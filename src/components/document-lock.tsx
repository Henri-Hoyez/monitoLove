"use client";

import { useEffect } from "react";

function syncDocumentLock() {
  const locked = [...document.querySelectorAll("[data-document-lock]")].some((node) => {
    const shell = node.parentElement;
    return Boolean(shell && shell.getClientRects().length > 0);
  });
  document.documentElement.classList.toggle("app-locked", locked);
}

export function DocumentLock() {
  useEffect(() => {
    syncDocumentLock();
    const observer = new MutationObserver(syncDocumentLock);
    observer.observe(document.body, {
      attributes: true,
      subtree: true,
      attributeFilter: ["style", "hidden", "class"],
    });
    return () => {
      observer.disconnect();
      queueMicrotask(syncDocumentLock);
    };
  }, []);

  return <span data-document-lock="" hidden />;
}
