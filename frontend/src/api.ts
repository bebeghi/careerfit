import { getUserId, notifyInvalidUser, type DemoUser } from './lib/demoUser';

export type Job = {
  id: number;
  company: string;
  title: string;
  position: string;
  url: string;
  posted_at: string;
  deadline: string | null;
  requirements: string;
  preferred: string;
  certifications: string;
  save_count: number;   // 현재 저장 중인 사용자 수
  saved: boolean;       // 현재 데모 사용자의 저장 여부
  is_sample: boolean;   // seed로 만든 가상 공고
  created_at: string;
  updated_at: string;
};

export type JobDetail = Job & { related: { saved: number; qas: number } };
export type JobList = { sort: SortKey; q: string; total: number; items: Job[] };
export type SaveResult = { job_id: number; saved: boolean; save_count: number };

export type JobForm = Pick<Job, 'company' | 'title' | 'position' | 'url' | 'posted_at' | 'requirements' | 'preferred' | 'certifications'> & { deadline: string };
export type SortKey = 'latest' | 'popular' | 'deadline';

export class ApiError extends Error {
  constructor(message: string, public status: number, public errors?: Record<string, string>, public code?: string) {
    super(message);
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const uid = getUserId();
  if (uid) headers['X-User-Id'] = String(uid);
  let res: Response;
  try {
    res = await fetch(path, { ...init, headers });
  } catch {
    throw new ApiError('서버에 연결할 수 없습니다. 백엔드가 실행 중인지 확인하세요.', 0);
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (body.code === 'USER_NOT_FOUND') notifyInvalidUser();
    throw new ApiError(body.message ?? `요청 실패 (${res.status})`, res.status, body.errors, body.code);
  }
  return body as T;
}

const json = (method: string, data: unknown): RequestInit => ({ method, body: JSON.stringify(data) });
const listQs = (sort: SortKey, q: string) => `?sort=${sort}${q ? `&q=${encodeURIComponent(q)}` : ''}`;

export const api = {
  listUsers: () => request<DemoUser[]>('/api/users'),
  listJobs: (sort: SortKey, q = '') => request<JobList>(`/api/jobs${listQs(sort, q)}`),
  listSaved: (sort: SortKey, q = '') => request<JobList>(`/api/saved${listQs(sort, q)}`),
  getJob: (id: string | number) => request<JobDetail>(`/api/jobs/${encodeURIComponent(id)}`),
  createJob: (form: JobForm) => request<Job>('/api/jobs', json('POST', form)),
  updateJob: (id: string | number, form: JobForm) => request<Job>(`/api/jobs/${encodeURIComponent(id)}`, json('PUT', form)),
  deleteJob: (id: number) =>
    request<{ id: number; deleted: { saved: number; qas: number } }>(`/api/jobs/${id}`, { method: 'DELETE' }),
  saveJob: (id: number) => request<SaveResult>(`/api/saved/${id}`, { method: 'PUT' }),
  unsaveJob: (id: number) => request<SaveResult>(`/api/saved/${id}`, { method: 'DELETE' }),
};

export const lines = (s: string) => s.split('\n').map((l) => l.trim()).filter(Boolean);
