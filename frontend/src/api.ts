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
  save_count: number;
  created_at: string;
  updated_at: string;
};

export type JobDetail = Job & { related: { saved: number; qas: number } };

export type JobForm = Omit<Job, 'id' | 'save_count' | 'created_at' | 'updated_at' | 'deadline'> & { deadline: string };
export type SortKey = 'latest' | 'popular' | 'deadline';

export class ApiError extends Error {
  constructor(message: string, public status: number, public errors?: Record<string, string>) {
    super(message);
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, { headers: { 'Content-Type': 'application/json' }, ...init });
  } catch {
    throw new ApiError('서버에 연결할 수 없습니다. 백엔드가 실행 중인지 확인하세요.', 0);
  }
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(body.message ?? `요청 실패 (${res.status})`, res.status, body.errors);
  return body as T;
}

const json = (method: string, data: unknown): RequestInit => ({ method, body: JSON.stringify(data) });

export const api = {
  listJobs: (sort: SortKey) => request<{ items: Job[] }>(`/api/jobs?sort=${sort}`).then((r) => r.items),
  getJob: (id: string | number) => request<JobDetail>(`/api/jobs/${encodeURIComponent(id)}`),
  createJob: (form: JobForm) => request<Job>('/api/jobs', json('POST', form)),
  updateJob: (id: string | number, form: JobForm) => request<Job>(`/api/jobs/${encodeURIComponent(id)}`, json('PUT', form)),
  deleteJob: (id: number) =>
    request<{ id: number; deleted: { saved: number; qas: number } }>(`/api/jobs/${id}`, { method: 'DELETE' }),
};

export const lines = (s: string) => s.split('\n').map((l) => l.trim()).filter(Boolean);
