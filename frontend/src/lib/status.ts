export const STATUSES = ['PLANNED', 'APPLIED', 'DOC_PASSED', 'INTERVIEW', 'OFFER', 'REJECTED'] as const;
export type Status = (typeof STATUSES)[number];

export const STATUS_LABEL: Record<Status, string> = {
  PLANNED: '지원 예정',
  APPLIED: '지원 완료',
  DOC_PASSED: '서류 합격',
  INTERVIEW: '면접',
  OFFER: '최종 합격',
  REJECTED: '불합격',
};

// 상태 배지 색 (styles.css .st-*)
export const statusClass = (s: Status) => `status-badge st-${s.toLowerCase()}`;

export const MEMO_MAX = 10_000;
export const QUESTION_MAX = 500;
export const ANSWER_MAX = 10_000;
