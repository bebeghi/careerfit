import { useState } from 'react';
import { ApiError, type JobForm as Form } from '../api';
import { validateJobForm } from '../lib/validate';
import { Notice } from './common';

type Props = {
  initial: Form;
  submitLabel: string;
  onSubmit: (form: Form) => Promise<void>;
  onCancel: () => void;
};

/** 등록·수정 공용 폼 */
export function JobForm({ initial, submitLabel, onSubmit, onCancel }: Props) {
  const [form, setForm] = useState<Form>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failMsg, setFailMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    if (errors[k]) setErrors(({ [k]: _, ...rest }) => rest);
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setFailMsg('');
    const local = validateJobForm(form);
    setErrors(local);
    if (Object.keys(local).length) {
      setFailMsg('입력값을 확인하세요.');
      return;
    }
    setSubmitting(true);
    try {
      await onSubmit(form);
    } catch (err) {
      if (err instanceof ApiError) {
        setErrors(err.errors ?? {});
        setFailMsg(`저장하지 못했습니다. ${err.message}`);
      } else {
        setFailMsg('저장하지 못했습니다.');
      }
      setSubmitting(false);
    }
  }

  const input = (k: keyof Form, label: string, o: { type?: string; required?: boolean; placeholder?: string } = {}) => (
    <label className="field">
      <span className="label">{label}{o.required && <em className="req-mark"> *</em>}</span>
      <input name={k} type={o.type ?? 'text'} value={form[k]} onChange={set(k)} placeholder={o.placeholder}
        aria-invalid={!!errors[k]} />
      {errors[k] && <small className="field-error">{errors[k]}</small>}
    </label>
  );

  const area = (k: keyof Form, label: string, placeholder: string) => (
    <label className="field">
      <span className="label">{label} <small className="sub">선택 · 한 줄에 하나씩</small></span>
      <textarea name={k} rows={4} value={form[k]} onChange={set(k)} placeholder={placeholder} aria-invalid={!!errors[k]} />
      {errors[k] && <small className="field-error">{errors[k]}</small>}
    </label>
  );

  return (
    <form className="card form" onSubmit={submit} noValidate>
      <div className="form-grid">
        {input('company', '기업명', { required: true, placeholder: '예) 커리어핏' })}
        {input('position', '직무', { required: true, placeholder: '예) 백엔드 개발, 마케팅, 회계' })}
      </div>
      {input('title', '공고명', { required: true, placeholder: '예) 2026 하반기 신입 공채' })}
      {input('url', '원문 링크', { type: 'url', placeholder: 'https://' })}
      <div className="form-grid">
        {input('posted_at', '게시일', { type: 'date', required: true })}
        <div>
          {input('deadline', '마감일', { type: 'date' })}
          <p className="hint">비워 두면 상시채용으로 저장됩니다.</p>
        </div>
      </div>
      {area('requirements', '자격요건', '학사 이상\n관련 경험 1년 이상')}
      {area('preferred', '우대사항', '영어 회화 가능\n관련 프로젝트 경험')}
      {area('certifications', '관련 자격증', '정보처리기사\nTOEIC 800+')}

      <Notice message={failMsg} tone="error" />
      <div className="form-actions">
        <button type="button" className="btn" onClick={onCancel} disabled={submitting}>취소</button>
        <button type="submit" className="btn primary" disabled={submitting}>{submitting ? '저장 중…' : submitLabel}</button>
      </div>
    </form>
  );
}
