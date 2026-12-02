'use client';

import { X } from 'lucide-react';
import { type PointerEvent, type ReactNode, useEffect, useId, useRef } from 'react';
import { t } from '@/lib/copy';

/**
 * C-10 BottomSheet / Modal (DESIGN Part B §6, Part F A-11, A-15, A-16, A-31).
 * Bottom sheet below 768 px, centred 480 px modal from 768 px. Built on the native <dialog>
 * (focus stays inside, background inert). Esc, the close button, a tap on the overlay or a swipe
 * down on the handle close it — unless `dismissible` is false (e.g. while the wallet is open).
 * Focus moves to the title on open and back to the trigger on close.
 */
export interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  dismissible?: boolean;
}

export function BottomSheet({
  open,
  onClose,
  title,
  children,
  dismissible = true,
}: BottomSheetProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const trigger = useRef<Element | null>(null);
  const dragStart = useRef<number | null>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      trigger.current = document.activeElement;
      dialog.showModal();
      titleRef.current?.focus();
    } else if (!open && dialog.open) {
      dialog.close();
      (trigger.current as HTMLElement | null)?.focus?.();
    }
  }, [open]);

  const requestClose = () => {
    if (dismissible) onClose();
  };

  const onPointerDown = (e: PointerEvent) => {
    dragStart.current = e.clientY;
  };
  const onPointerUp = (e: PointerEvent) => {
    if (dragStart.current !== null && e.clientY - dragStart.current > 80) requestClose();
    dragStart.current = null;
  };

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault(); // Esc: we decide, so a non-dismissible sheet stays open
        requestClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) requestClose(); // tap on the overlay
      }}
      className="fixed inset-x-0 top-auto bottom-0 m-0 max-h-[90dvh] w-full max-w-none overflow-y-auto rounded-t-lg bg-surface p-0 text-text shadow-sheet backdrop:bg-overlay lg:inset-0 lg:m-auto lg:h-fit lg:max-w-[480px] lg:rounded-lg lg:shadow-modal"
    >
      <div className="px-4 pt-2 pb-[max(1.5rem,env(safe-area-inset-bottom))] lg:px-6 lg:pt-4">
        <div
          aria-hidden="true"
          onPointerDown={onPointerDown}
          onPointerUp={onPointerUp}
          className="mx-auto mb-2 flex h-6 w-16 cursor-grab touch-none items-center justify-center lg:hidden"
        >
          <span className="h-1 w-10 rounded-pill bg-border-strong" />
        </div>
        <div className="flex items-start justify-between gap-4">
          <h2
            id={titleId}
            ref={titleRef}
            tabIndex={-1}
            className="font-heading text-h2 font-semibold outline-none"
          >
            {title}
          </h2>
          <button
            type="button"
            onClick={requestClose}
            disabled={!dismissible}
            aria-label={t('common.close')}
            className="-mt-2 -mr-2 inline-flex size-11 shrink-0 items-center justify-center rounded-pill text-muted hover:text-text disabled:opacity-40"
          >
            <X aria-hidden="true" className="size-5" strokeWidth={1.5} />
          </button>
        </div>
        <div className="mt-3">{children}</div>
      </div>
    </dialog>
  );
}
