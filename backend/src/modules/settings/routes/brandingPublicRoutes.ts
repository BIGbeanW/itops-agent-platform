/**
 * 品牌公开读取。登录页未认证，Logo 用 img 标签加载，不能走受保护接口。
 */
import type { Request, Response } from 'express';
import { Router } from 'express';
import { brandingService } from '../services/brandingService';

const router = Router();

router.get('/branding', (_req: Request, res: Response) => {
  res.json({ success: true, data: brandingService.get() });
});

router.get('/branding/logo', (_req: Request, res: Response) => {
  const file = brandingService.logoPath();
  if (!file) {
    res.status(404).json({ success: false, message: '未设置 Logo' });
    return;
  }
  res.sendFile(file);
});

export default router;
