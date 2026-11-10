import { useEffect, useRef, useState } from 'react';
import { api, type SaveResult } from '../api';
import { getUserId } from '../lib/demoUser';
import { toast } from '../lib/toast';

type Props = {
  jobId: number; saved: boolean; onChange?: (r: SaveResult) => void; className?: string;
  /** 요청 전 확인 (false면 중단). next = 바꾸려는 저장 여부 */
  confirmBefore?: (next: boolean) => boolean;
};

/** 저장 / 저장됨 토글. 요청 중 중복 클릭 방지, 실패 시 원래 상태로 복구 */
export function SaveButton({ jobId, saved, onChange, className = '', confirmBefore }: Props) {
  const [on, setOn] = useState(saved);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false); // 같은 순간 연속 클릭(렌더 전)까지 막기 위한 즉시 잠금
  useEffect(() => setOn(saved), [saved]);

  async function click(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation(); // 카드 클릭(상세 이동)과 분리
    if (busyRef.current) return;
    const next = !on;
    if (confirmBefore && !confirmBefore(next)) return;
    busyRef.current = true;
    const uid = getUserId();
    setOn(next);
    setBusy(true);
    try {
      const r = next ? await api.saveJob(jobId) : await api.unsaveJob(jobId);
      if (getUserId() !== uid) return; // 그 사이 사용자가 바뀌었으면 화면에 반영하지 않음
      setOn(r.saved);
      onChange?.(r);
      if (!r.saved) toast('저장을 취소했습니다. 지원 상태·메모·면접 Q&A는 보존되며, 다시 저장하면 복원됩니다.', 'success');
    } catch (err) {
      if (getUserId() !== uid) return;
      setOn(!next);
      toast(`${next ? '저장' : '저장 취소'}하지 못했습니다. ${err instanceof Error ? err.message : ''}`);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  return (
    <button type="button" className={`btn small save-btn ${on ? 'saved' : ''} ${className}`} onClick={click}
      disabled={busy} aria-pressed={on} aria-label={on ? '저장됨 (누르면 저장 취소)' : '장바구니에 저장'}>
      {on ? '★ 저장됨' : '☆ 저장'}
    </button>
  );
}
