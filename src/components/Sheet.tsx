"use client";

import { useEffect, type ReactNode } from "react";

type Props = {
  onClose: () => void;
  label: string;
  children: ReactNode;
  /** Close on any tap inside the sheet (used for the full-screen card). */
  tapToClose?: boolean;
};

export default function Sheet({ onClose, label, children, tapToClose }: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="sheet"
      role="dialog"
      aria-modal="true"
      aria-label={label}
      // Taps inside a sheet must never reach the timer's ring-the-bell handler.
      onPointerDown={(e) => e.stopPropagation()}
      onClick={tapToClose ? onClose : undefined}
    >
      {children}
    </div>
  );
}
