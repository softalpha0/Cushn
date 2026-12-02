'use client';

import { CircleCheck, Info, TriangleAlert } from 'lucide-react';
import {
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';

/**
 * C-11 Toast: info / success / error. Auto-dismisses after 4 s (errors 8 s), pauses while hovered
 * or focused, and is never the only place an error appears (DESIGN Part B §6).
 */
export type ToastVariant = 'info' | 'success' | 'error';
interface ToastItem {
  id: number;
  message: string;
  variant: ToastVariant;
}

const ToastContext = createContext<((message: string, variant?: ToastVariant) => void) | null>(
  null,
);

export function useToast() {
  const show = useContext(ToastContext);
  if (!show) throw new Error('useToast must be used inside <ToastProvider>');
  return show;
}

const ICON = { info: Info, success: CircleCheck, error: TriangleAlert };
const COLOR = { info: 'text-info', success: 'text-safe', error: 'text-danger' };
export const TOAST_MS: Record<ToastVariant, number> = { info: 4000, success: 4000, error: 8000 };

function ToastView({ item, onDone }: { item: ToastItem; onDone: (id: number) => void }) {
  const [paused, setPaused] = useState(false);
  const remaining = useRef(TOAST_MS[item.variant]);
  const startedAt = useRef(0);

  useEffect(() => {
    if (paused) return;
    startedAt.current = Date.now();
    const timer = setTimeout(() => onDone(item.id), remaining.current);
    return () => {
      clearTimeout(timer);
      remaining.current -= Date.now() - startedAt.current;
    };
  }, [paused, item.id, onDone]);

  const Icon = ICON[item.variant];
  return (
    <div
      role={item.variant === 'error' ? 'alert' : 'status'}
      tabIndex={0}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className="flex items-center gap-2 rounded-md border border-border bg-surface-2 px-4 py-3 text-body shadow-modal"
    >
      <Icon
        aria-hidden="true"
        className={`size-5 shrink-0 ${COLOR[item.variant]}`}
        strokeWidth={1.5}
      />
      <span>{item.message}</span>
    </div>
  );
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextId = useRef(1);
  const show = useCallback((message: string, variant: ToastVariant = 'info') => {
    setItems((list) => [...list.slice(-2), { id: nextId.current++, message, variant }]);
  }, []);
  const remove = useCallback(
    (id: number) => setItems((list) => list.filter((i) => i.id !== id)),
    [],
  );
  return (
    <ToastContext.Provider value={show}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-20 z-[var(--z-toast)] flex flex-col items-center gap-2 px-4 lg:bottom-6">
        {items.map((item) => (
          <div key={item.id} className="pointer-events-auto w-full max-w-[480px]">
            <ToastView item={item} onDone={remove} />
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
