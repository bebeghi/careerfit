import { useCallback, useEffect, useState } from 'react';
import { api, ApiError, type Job, type JobForm, type SortKey } from './api';

const SORTS: { key: SortKey; label: string }[] = [
  { key: 'latest', label: '최신순' },
  { key: 'popular', label: '인기순' },
  { key: 'deadline', label: '마감임박순' },
];

function todayStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const EMPTY: JobForm = {
  company: '', title: '', position: '', url: '', posted_at: todayStr(), deadline: '',
  requirements: '', preferred: '', certifications: '',
};

const lines = (s: string) => s.split('\n').map((l) => l.trim()).filter(Boolean);

function dDay(deadline: string | null): { text: string; tone: 'muted' | 'urgent' | 'normal' | 'closed' } {
  if (!deadline) return { text: '상시채용', tone: 'muted' };
  const diff = Math.round((Date.parse(deadline) - Date.parse(todayStr())) / 86_400_000);
  if (diff < 0) return { text: '마감', tone: 'closed' };
  if (diff === 0) return { text: 'D-Day', tone: 'urgent' };
  return { text: `D-${diff}`, tone: diff <= 7 ? 'urgent' : 'normal' };
}

export default function App() {
  const [sort, setSort] = useState<SortKey>('latest');
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const load = useCallback(async (s: SortKey) => {
    setLoading(true);
    setLoadError('');
    try {
      setJobs(await api.listJobs(s));
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : '목록을 불러오지 못했습니다.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(sort); }, [sort, load]);

  return (
    <div className="page">
      <header className="topbar">
        <h1>커리어핏</h1>
        <span className="tagline">취업 지원 및 면접 준비 관리</span>
      </header>

      <main className="layout">
        <JobFormPanel onCreated={() => load(sort)} />

        <section className="panel list-panel">
          <div className="list-head">
            <h2>공고 목록 <span className="count">{jobs.length}</span></h2>
            <div className="tabs" role="tablist">
              {SORTS.map((s) => (
                <button key={s.key} role="tab" aria-selected={sort === s.key}
                  className={sort === s.key ? 'tab active' : 'tab'} onClick={() => setSort(s.key)}>
                  {s.label}
                </button>
              ))}
            </div>
          </div>
          {sort === 'popular' && <p className="hint">인기순 = 공고를 장바구니에 저장한 사용자 수 기준</p>}

          {loading && <p className="empty">불러오는 중…</p>}
          {!loading && loadError && (
            <p className="error-box">{loadError} — 백엔드(4000 포트)가 실행 중인지 확인하세요.</p>
          )}
          {!loading && !loadError && jobs.length === 0 && (
            <p className="empty">등록된 공고가 없습니다. 왼쪽에서 첫 공고를 등록해 보세요.</p>
          )}
          <ul className="job-list">
            {jobs.map((j) => <JobCard key={j.id} job={j} />)}
          </ul>
        </section>
      </main>
    </div>
  );
}

function JobCard({ job }: { job: Job }) {
  const d = dDay(job.deadline);
  const groups: [string, string[]][] = [
    ['자격요건', lines(job.requirements)],
    ['우대사항', lines(job.preferred)],
    ['자격증', lines(job.certifications)],
  ];
  return (
    <li className="job-card">
      <div className="job-top">
        <div>
          <div className="company">{job.company}{job.position && <span className="position"> · {job.position}</span>}</div>
          <h3 className="job-title">
            {job.url ? <a href={job.url} target="_blank" rel="noopener noreferrer">{job.title} ↗</a> : job.title}
          </h3>
        </div>
        <span className={`badge ${d.tone}`}>{d.text}</span>
      </div>
      <div className="meta">
        게시 {job.posted_at} · 마감 {job.deadline ?? '상시'} · 저장 {job.save_count}명
      </div>
      <div className="req-grid">
        {groups.map(([label, items]) => (
          <div key={label} className="req">
            <div className="req-label">{label}</div>
            {items.length === 0 ? <div className="req-none">—</div> : (
              <ul>
                {items.slice(0, 3).map((it, i) => <li key={i}>{it}</li>)}
                {items.length > 3 && <li className="more">외 {items.length - 3}개</li>}
              </ul>
            )}
          </div>
        ))}
      </div>
    </li>
  );
}

function JobFormPanel({ onCreated }: { onCreated: () => void }) {
  const [form, setForm] = useState<JobForm>(EMPTY);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const set = (k: keyof JobForm) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setMessage('');
    setErrors({});
    try {
      const job = await api.createJob(form);
      setForm({ ...EMPTY, posted_at: todayStr() });
      setMessage(`"${job.title}" 공고를 등록했습니다.`);
      onCreated();
    } catch (err) {
      if (err instanceof ApiError) {
        setErrors(err.errors ?? {});
        setMessage(err.message);
      } else {
        setMessage('서버에 연결할 수 없습니다.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  const field = (k: keyof JobForm, label: string, opts: { type?: string; required?: boolean; placeholder?: string } = {}) => (
    <label className="field">
      <span>{label}{opts.required && <em> *</em>}</span>
      <input type={opts.type ?? 'text'} value={form[k]} onChange={set(k)} placeholder={opts.placeholder}
        aria-invalid={!!errors[k]} />
      {errors[k] && <small className="err">{errors[k]}</small>}
    </label>
  );

  const area = (k: keyof JobForm, label: string, placeholder: string) => (
    <label className="field">
      <span>{label} <small className="sub">한 줄에 하나씩</small></span>
      <textarea rows={3} value={form[k]} onChange={set(k)} placeholder={placeholder} aria-invalid={!!errors[k]} />
      {errors[k] && <small className="err">{errors[k]}</small>}
    </label>
  );

  return (
    <section className="panel form-panel">
      <h2>공고 등록</h2>
      <form onSubmit={submit} noValidate>
        {field('company', '기업명', { required: true, placeholder: '예) 커리어핏' })}
        {field('title', '공고명', { required: true, placeholder: '예) 2026 하반기 신입 공채' })}
        {field('position', '직무', { placeholder: '예) 백엔드 개발, 마케팅, 회계' })}
        {field('url', '원문 링크', { type: 'url', placeholder: 'https://' })}
        <div className="row">
          {field('posted_at', '게시일', { type: 'date', required: true })}
          {field('deadline', '마감일', { type: 'date' })}
        </div>
        <p className="hint">마감일을 비우면 상시채용으로 저장됩니다.</p>
        {area('requirements', '자격요건', '학사 이상\n관련 경험 1년 이상')}
        {area('preferred', '우대사항', '영어 회화 가능\n관련 프로젝트 경험')}
        {area('certifications', '관련 자격증', '정보처리기사\nTOEIC 800+')}
        <button className="primary" type="submit" disabled={submitting}>
          {submitting ? '등록 중…' : '공고 등록'}
        </button>
        {message && <p className={Object.keys(errors).length ? 'msg err' : 'msg ok'} role="status">{message}</p>}
      </form>
    </section>
  );
}
