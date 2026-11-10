import { useSyncExternalStore } from 'react';

// 화면 하단 짧은 안내 (저장 실패 등)
type Toast = { id: number; message: string; tone: 'success' | 'error' } | null;
let current: Toast = null;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

export function toast(message: string, tone: 'success' | 'error' = 'error') {
  current = { id: Date.now(), message, tone };
  listeners.forEach((l) => l());
  clearTimeout(timer);
  timer = setTimeout(() => { current = null; listeners.forEach((l) => l()); }, 3500);
}

export function useToast(): Toast {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => current);
}
