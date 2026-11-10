import type { NextFunction, Request, Response } from 'express';
import type { DatabaseSync } from 'node:sqlite';

/**
 * 데모 사용자 식별 (실제 인증 아님).
 * X-User-Id 헤더가 없으면 null, 형식이 틀리면 400, 없는 사용자면 404.
 */
export function readUser(db: DatabaseSync, required: boolean) {
  return (req: Request, res: Response, next: NextFunction) => {
    const raw = req.get('X-User-Id');
    if (raw === undefined || raw === '') {
      if (required) return res.status(400).json({ code: 'USER_REQUIRED', message: 'X-User-Id 헤더로 데모 사용자를 지정하세요.' });
      res.locals.userId = null;
      return next();
    }
    if (!/^[1-9]\d{0,15}$/.test(raw))
      return res.status(400).json({ code: 'USER_INVALID', message: 'X-User-Id 형식이 올바르지 않습니다.' });
    const id = Number(raw);
    if (!db.prepare('SELECT 1 FROM users WHERE id = ?').get(id))
      return res.status(404).json({ code: 'USER_NOT_FOUND', message: '존재하지 않는 데모 사용자입니다.' });
    res.locals.userId = id;
    next();
  };
}
