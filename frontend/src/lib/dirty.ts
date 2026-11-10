import { useEffect, useId } from 'react';

/*
 * 저장하지 않은 입력 추적 (준비 메모·Q&A 입력).
 * - 화면 이동(해시 변경)·사용자 전환·저장 취소 전에 confirmDiscard()로 확인
 * - 새로고침·탭 닫기는 브라우저 기본 이탈 경고(beforeunload)
 */
const dirty = new Set<string>();

export function useDirty(flag: boolean) {
  const key = useId();
  useEffect(() => {
    if (flag) dirty.add(key);
    else dirty.delete(key);
    return () => { dirty.delete(key); };
  }, [key, flag]);
}

export const isDirty = () => dirty.size > 0;

/** 저장하지 않은 입력이 있으면 확인창. 계속하면 true (입력은 버려짐) */
export function confirmDiscard(action = '이동'): boolean {
  if (!isDirty()) return true;
  const ok = window.confirm(`저장하지 않은 입력이 있습니다.\n${action}하면 입력한 내용이 사라집니다. 계속할까요?`);
  if (ok) dirty.clear();
  return ok;
}

window.addEventListener('beforeunload', (e) => {
  if (!isDirty()) return;
  e.preventDefault();
  e.returnValue = ''; // 일부 브라우저는 이 값이 있어야 경고를 띄움
});
