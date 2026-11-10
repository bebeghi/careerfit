import { useSyncExternalStore } from 'react';

// 데모 사용자 선택 상태 (실제 로그인 아님). 선택값은 localStorage에 유지한다.
export type DemoUser = { id: number; name: string };

const KEY = 'careerfit.demoUserId';
let users: DemoUser[] = [];
let currentId: number | null = readStored();
let version = 0;
const listeners = new Set<() => void>();

function readStored(): number | null {
  try {
    const v = Number(localStorage.getItem(KEY));
    return Number.isInteger(v) && v > 0 ? v : null;
  } catch {
    return null;
  }
}

function emit() {
  version++;
  listeners.forEach((l) => l());
}

export function getUserId(): number | null {
  return currentId;
}

export function setUserId(id: number) {
  if (id === currentId) return;
  currentId = id;
  try { localStorage.setItem(KEY, String(id)); } catch { /* 저장 불가 환경은 무시 */ }
  emit();
}

/** 서버에서 받은 사용자 목록 반영. 저장된 ID가 목록에 없으면 첫 사용자로 */
export function setUsers(list: DemoUser[]) {
  users = list;
  if (!list.some((u) => u.id === currentId) && list.length) setUserId(list[0].id);
  else emit();
}

export function getUsers(): DemoUser[] {
  return users;
}

export function useDemoUser() {
  useSyncExternalStore(
    (l) => { listeners.add(l); return () => listeners.delete(l); },
    () => version,
  );
  return { userId: currentId, users };
}

// 서버가 '없는 사용자'라고 답하면(예: DB 초기화) 사용자 목록을 다시 받도록 App에 알림
let onInvalid: () => void = () => {};
export const setOnInvalidUser = (fn: () => void) => { onInvalid = fn; };
export const notifyInvalidUser = () => onInvalid();
