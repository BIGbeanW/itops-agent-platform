import { Router } from 'express';
import settingsRoutes from './routes/settingsRoutes';
import brandingPublicRoutes from './routes/brandingPublicRoutes';

const router = Router();
router.use('/settings', settingsRoutes);

export { brandingPublicRoutes };
export default router;
