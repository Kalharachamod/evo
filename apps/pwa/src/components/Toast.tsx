import { create } from 'zustand';
import { CheckCircle2 } from 'lucide-react';

interface ToastState {
  message: string | null;
  show: (m: string) => void;
}

let timer: number | undefined;

export const useToast = create<ToastState>((set) => ({
  message: null,
  show: (message) => {
    window.clearTimeout(timer);
    set({ message });
    timer = window.setTimeout(() => set({ message: null }), 3200);
  },
}));

export function Toaster() {
  const message = useToast((s) => s.message);
  if (!message) return null;
  return (
    <div role="status" className="fixed inset-x-0 bottom-24 z-[70] flex justify-center px-4 lg:bottom-6">
      <div className="flex animate-fade-up items-center gap-2 rounded-xl bg-forest-900 px-4 py-3 text-sm text-white shadow-lg">
        <CheckCircle2 size={15} className="text-holo-400" /> {message}
      </div>
    </div>
  );
}
