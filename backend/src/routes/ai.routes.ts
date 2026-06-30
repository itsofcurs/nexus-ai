import { Router } from 'express';
import { analyzeTaskController, chatController, generateDailyBriefController, parseOnboardingContextController } from '../controllers/ai.controller';

const router = Router();

router.post('/analyze-task', analyzeTaskController);
router.post('/chat', chatController);
router.post('/generate-daily-brief', generateDailyBriefController);
router.post('/parse-onboarding-context', parseOnboardingContextController);

export default router;
