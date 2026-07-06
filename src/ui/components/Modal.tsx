import { useEffect, useRef, type ReactNode } from 'react';

/**
 * Thin wrapper over the native <dialog>: showModal() gives us focus trapping,
 * Escape handling and a ::backdrop for free — the accessible-by-default choice.
 */
export function Modal({
  open,
  onClose,
  children,
}: {
  open: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      className="m-auto w-[calc(100vw-2rem)] max-w-md rounded-2xl border border-space-600 bg-space-800 p-6 text-slate-200 shadow-2xl backdrop:bg-black/70 open:animate-pop"
    >
      {open && children}
    </dialog>
  );
}
