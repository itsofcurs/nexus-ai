import { Request, Response } from 'express';
import { SchedulerService } from '../services/scheduler.service';

export const generateScheduleController = async (req: Request, res: Response): Promise<void> => {
  try {
    const { tasks, availableHours } = req.body;
    
    if (!tasks || !Array.isArray(tasks)) {
      res.status(400).json({ error: 'tasks array is required' });
      return;
    }
    
    const schedule = await SchedulerService.generateSchedule(tasks, availableHours || 8);
    res.status(200).json(schedule);
  } catch (error) {
    console.error('Schedule Generation Error:', error);
    res.status(500).json({ error: 'Internal server error during schedule generation' });
  }
};
