import { useRef, useState } from 'react';
import { api, ApiError, type Job, type Memo, type Prep, type Qa, type SaveResult } from '../api';
import { getUserId, useDemoUser } from '../lib/demoUser';
import { useDirty } from '../lib/dirty';
import { ANSWER_MAX, MEMO_MAX, QUESTION_MAX, STATUS_LABEL } from '../lib/status';
import { toast } from '../lib/toast';
import { useLoad } from '../lib/useLoad';
import { ErrorBox, Loading } from './common';
import { StatusSelect } from './StatusSelect';

const errMsg = (e: unknown) => (e instanceof Error ? e.message : '요청에 실패했습니다.');
const count = (s: string, max: number) => `${s.length.toLocaleString()} / ${max.toLocaleString()}자`;

/** 공고 상세 하단 '지원 준비' — 지원 상태 → 준비 메모 → 면접 Q&A */
export function PrepSection({ job, onSaved }: { job: Job; onSaved: (r: SaveResult) => void }) {
  const { userId } = useDemoUser();
  const [starting, setStarting] = useState(false);

  async function start() {
    if (starting) return;
    setStarting(true);
    const uid = getUserId();
    try {
      const r = await api.saveJob(job.id);
      if (getUserId() === uid) onSaved(r);
    } catch (e) {
      if (getUserId() === uid) toast(`저장하지 못했습니다. ${errMsg(e)}`);
    } finally {
      setStarting(false);
    }
  }

  return (
    <section className="card prep" aria-labelledby="prep-title">
      <div className="prep-head">
        <h2 id="prep-title">지원 준비</h2>
        <span className="hint">데모 사용자별 시연용 기록 · 실제 인증 아님</span>
      </div>
      {!job.saved ? (
        <div className="state compact">
          <p>장바구니에 저장하면 지원 상태·자기소개서/포트폴리오 메모·면접 질문을 기록할 수 있습니다.</p>
          <button className="btn primary" onClick={start} disabled={starting}>
            {starting ? '저장 중…' : '저장하고 지원 준비 시작'}
          </button>
        </div>
      ) : (
        // 사용자가 바뀌면 새로 마운트 → 이전 사용자의 기록·입력이 남지 않음
        <PrepPanel key={`${userId}-${job.id}`} jobId={job.id} />
      )}
    </section>
  );
}

function PrepPanel({ jobId }: { jobId: number }) {
  const { data, loading, error, reload } = useLoad(() => api.getPrep(jobId), [jobId]);
  if (loading) return <Loading />;
  if (error || !data) return <ErrorBox message={error || '지원 준비 정보를 불러오지 못했습니다.'} onRetry={reload} />;
  return (
    <>
      <div className="prep-block">
        <h3><label htmlFor="prep-status">지원 상태</label></h3>
        <StatusSelect id="prep-status" jobId={jobId} status={data.status}
          onChange={(s) => toast(`지원 상태를 ‘${STATUS_LABEL[s]}’(으)로 변경했습니다.`, 'success')} />
      </div>
      <MemoEditor jobId={jobId} initial={data} />
      <QaSection jobId={jobId} initial={data.qas} />
    </>
  );
}

/* ---------------- 준비 메모 (명시적 저장) ---------------- */

function MemoEditor({ jobId, initial }: { jobId: number; initial: Prep }) {
  const [base, setBase] = useState<Memo>({ cover_letter_memo: initial.cover_letter_memo, portfolio_memo: initial.portfolio_memo });
  const [form, setForm] = useState<Memo>(base);
  const [state, setState] = useState<{ kind: 'idle' | 'saving' | 'saved' | 'error'; msg?: string }>({ kind: 'idle' });
  const [errors, setErrors] = useState<Partial<Record<keyof Memo, string>>>({});
  const dirty = form.cover_letter_memo !== base.cover_letter_memo || form.portfolio_memo !== base.portfolio_memo;
  useDirty(dirty);

  const set = (k: keyof Memo) => (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    if (state.kind === 'saved') setState({ kind: 'idle' });
  };

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (state.kind === 'saving' || !dirty) return;
    const errs: typeof errors = {};
    for (const k of ['cover_letter_memo', 'portfolio_memo'] as const)
      if (form[k].length > MEMO_MAX) errs[k] = `${MEMO_MAX.toLocaleString()}자 이하로 입력하세요.`;
    setErrors(errs);
    if (Object.keys(errs).length) return setState({ kind: 'error', msg: '입력값을 확인하세요.' });

    setState({ kind: 'saving' });
    const uid = getUserId();
    try {
      const r = await api.saveMemo(jobId, form);
      if (getUserId() !== uid) return;
      const saved = { cover_letter_memo: r.cover_letter_memo, portfolio_memo: r.portfolio_memo };
      setBase(saved);
      setForm(saved);
      setState({ kind: 'saved', msg: '저장했습니다.' });
    } catch (err) {
      if (getUserId() !== uid) return;
      if (err instanceof ApiError && err.errors) setErrors(err.errors);
      setState({ kind: 'error', msg: `저장하지 못했습니다. 입력 내용은 그대로 있습니다. (${errMsg(err)})` }); // 입력 유지
    }
  }

  const field = (k: keyof Memo, label: string, placeholder: string) => (
    <label className="field">
      <span className="label">{label} <small className="sub">{count(form[k], MEMO_MAX)}</small></span>
      <textarea name={k} rows={6} value={form[k]} onChange={set(k)} placeholder={placeholder} aria-invalid={!!errors[k]} />
      {errors[k] && <small className="field-error">{errors[k]}</small>}
    </label>
  );

  return (
    <form className="prep-block" onSubmit={save} noValidate>
      <h3>준비 메모</h3>
      <div className="memo-grid">
        {field('cover_letter_memo', '자기소개서 메모', '지원 동기, 강조할 경험, 문항별 초안 등')}
        {field('portfolio_memo', '포트폴리오 메모', '보여줄 프로젝트, 정리할 링크, 보완할 점 등')}
      </div>
      <div className="save-row">
        <span className={`save-state ${state.kind}`} role="status">
          {state.kind === 'saving' ? '저장 중…' : state.msg ?? (dirty ? '저장하지 않은 변경이 있습니다.' : '')}
        </span>
        <button type="submit" className="btn primary" disabled={!dirty || state.kind === 'saving'}>
          {state.kind === 'saving' ? '저장 중…' : '메모 저장'}
        </button>
      </div>
      <p className="hint">비운 채로 저장하면 메모가 지워집니다. 자동 저장되지 않으니 ‘메모 저장’을 눌러 주세요.</p>
    </form>
  );
}

/* ---------------- 면접 Q&A ---------------- */

type QaInput = { question: string; answer: string };

function validateQa(v: QaInput) {
  const e: Partial<Record<keyof QaInput, string>> = {};
  const q = v.question.trim();
  if (!q) e.question = '질문을 입력하세요.';
  else if (q.length > QUESTION_MAX) e.question = `질문은 ${QUESTION_MAX}자 이하입니다.`;
  if (v.answer.trim().length > ANSWER_MAX) e.answer = `답변은 ${ANSWER_MAX.toLocaleString()}자 이하입니다.`;
  return e;
}

/** 등록·수정 공용 폼. 실패 시 입력 유지, 요청 중 중복 제출 방지 */
function QaForm({ initial, submitLabel, onSubmit, onCancel, autoFocus }: {
  initial: QaInput; submitLabel: string; onSubmit: (v: QaInput) => Promise<void>; onCancel?: () => void; autoFocus?: boolean;
}) {
  const [v, setV] = useState<QaInput>(initial);
  const [errors, setErrors] = useState<Partial<Record<keyof QaInput, string>>>({});
  const [fail, setFail] = useState('');
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  useDirty(v.question !== initial.question || v.answer !== initial.answer);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busyRef.current) return;
    const errs = validateQa(v);
    setErrors(errs);
    setFail('');
    if (Object.keys(errs).length) return;
    busyRef.current = true;
    setBusy(true);
    try {
      await onSubmit(v);
    } catch (err) {
      if (err instanceof ApiError && err.errors) setErrors(err.errors);
      setFail(`저장하지 못했습니다. 입력 내용은 그대로 있습니다. (${errMsg(err)})`);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  return (
    <form className="qa-form" onSubmit={submit} noValidate>
      <label className="field">
        <span className="label">질문<em className="req-mark"> *</em> <small className="sub">{count(v.question, QUESTION_MAX)}</small></span>
        <input name="question" value={v.question} autoFocus={autoFocus} placeholder="예) 1분 자기소개를 해 주세요."
          onChange={(e) => setV({ ...v, question: e.target.value })} aria-invalid={!!errors.question} />
        {errors.question && <small className="field-error">{errors.question}</small>}
      </label>
      <label className="field">
        <span className="label">답변 <small className="sub">선택 · {count(v.answer, ANSWER_MAX)}</small></span>
        <textarea name="answer" rows={4} value={v.answer} placeholder="답변 초안을 적어 두세요."
          onChange={(e) => setV({ ...v, answer: e.target.value })} aria-invalid={!!errors.answer} />
        {errors.answer && <small className="field-error">{errors.answer}</small>}
      </label>
      {fail && <p className="field-error" role="alert">{fail}</p>}
      <div className="form-actions">
        {onCancel && <button type="button" className="btn" onClick={onCancel} disabled={busy}>취소</button>}
        <button type="submit" className="btn primary" disabled={busy}>{busy ? '저장 중…' : submitLabel}</button>
      </div>
    </form>
  );
}

function QaSection({ jobId, initial }: { jobId: number; initial: Qa[] }) {
  const [qas, setQas] = useState<Qa[]>(initial);
  const [editing, setEditing] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<number | null>(null);
  const [formKey, setFormKey] = useState(0); // 등록 성공 시 폼 초기화

  async function add(v: QaInput) {
    const uid = getUserId();
    const qa = await api.addQa(jobId, v);
    if (getUserId() !== uid) return;
    setQas((list) => [qa, ...list]);
    setFormKey((k) => k + 1);
    toast('면접 질문을 등록했습니다.', 'success');
  }

  async function edit(id: number, v: QaInput) {
    const uid = getUserId();
    const qa = await api.editQa(jobId, id, v);
    if (getUserId() !== uid) return;
    setQas((list) => list.map((x) => (x.id === id ? qa : x)));
    setEditing(null);
    toast('면접 질문을 수정했습니다.', 'success');
  }

  async function remove(qa: Qa) {
    if (deleting !== null) return;
    if (!window.confirm(`이 면접 질문을 삭제할까요?\n\n“${qa.question.slice(0, 80)}”\n\n삭제하면 되돌릴 수 없습니다.`)) return;
    setDeleting(qa.id);
    const uid = getUserId();
    try {
      await api.deleteQa(jobId, qa.id);
      if (getUserId() !== uid) return;
      setQas((list) => list.filter((x) => x.id !== qa.id));
      toast('면접 질문을 삭제했습니다.', 'success');
    } catch (e) {
      if (getUserId() !== uid) return;
      if (e instanceof ApiError && e.code === 'QA_NOT_FOUND') setQas((list) => list.filter((x) => x.id !== qa.id));
      toast(`삭제하지 못했습니다. ${errMsg(e)}`);
    } finally {
      setDeleting(null);
    }
  }

  return (
    <div className="prep-block">
      <h3>면접 예상 질문 <span className="count">{qas.length}</span></h3>
      <div className="qa-new">
        <QaForm key={formKey} initial={{ question: '', answer: '' }} submitLabel="질문 추가" onSubmit={add} />
      </div>
      {qas.length === 0 ? (
        <p className="muted qa-empty">아직 등록한 면접 질문이 없습니다. 예상 질문과 답변을 추가해 보세요.</p>
      ) : (
        <ul className="qa-list">
          {qas.map((qa) => (
            <li key={qa.id} className="qa-item">
              {editing === qa.id ? (
                <QaForm initial={{ question: qa.question, answer: qa.answer }} submitLabel="수정 저장" autoFocus
                  onSubmit={(v) => edit(qa.id, v)} onCancel={() => setEditing(null)} />
              ) : (
                <>
                  <p className="qa-q"><span className="qa-mark">Q</span>{qa.question}</p>
                  {qa.answer
                    ? <p className="qa-a"><span className="qa-mark a">A</span>{qa.answer}</p>
                    : <p className="qa-a muted"><span className="qa-mark a">A</span>답변 미작성</p>}
                  <div className="qa-actions">
                    <button className="btn small" onClick={() => setEditing(qa.id)} disabled={deleting === qa.id}>수정</button>
                    <button className="btn small danger" onClick={() => remove(qa)} disabled={deleting === qa.id}>
                      {deleting === qa.id ? '삭제 중…' : '삭제'}
                    </button>
                  </div>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
