import { useEffect, useRef, useState } from 'react';
import { api } from '../api';
import { getUserId } from '../lib/demoUser';
import { STATUSES, STATUS_LABEL, type Status } from '../lib/status';
import { toast } from '../lib/toast';

type Props = { jobId: number; status: Status; onChange?: (s: Status) => void; id?: string };

/** 지원 상태 선택 → 즉시 저장. 요청 중 비활성, 실패 시 이전 값으로 복구 */
export function StatusSelect({ jobId, status, onChange, id }: Props) {
  const [value, setValue] = useState<Status>(status);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  useEffect(() => setValue(status), [status]);

  async function change(next: Status) {
    if (busyRef.current || next === value) return;
    busyRef.current = true;
    const prev = value;
    const uid = getUserId();
    setValue(next);
    setBusy(true);
    try {
      const r = await api.setStatus(jobId, next);
      if (getUserId() !== uid) return;
      setValue(r.status);
      onChange?.(r.status);
    } catch (e) {
      if (getUserId() !== uid) return;
      setValue(prev);
      toast(`지원 상태를 바꾸지 못했습니다. ${e instanceof Error ? e.message : ''}`);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  return (
    <select id={id} className="status-select on-top" value={value} disabled={busy} aria-label="지원 상태"
      onChange={(e) => change(e.target.value as Status)}>
      {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
    </select>
  );
}
