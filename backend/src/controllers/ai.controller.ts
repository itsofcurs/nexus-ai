import { Request, Response } from 'express';
import { GeminiService } from '../services/gemini.service';
import { DAILY_BRIEF_PROMPT } from '../prompts/dailyBrief.prompt';
import { ONBOARDING_PARSER_PROMPT } from '../prompts/onboardingParser.prompt';

export const analyzeTaskController = async (req: Request, res: Response): Promise<void> => {
  try {
    const { rawInput, existingTasksCount } = req.body;
    
    if (!rawInput) {
      res.status(400).json({ error: 'rawInput is required' });
      return;
    }
    
    const analysis = await GeminiService.analyzeTask(rawInput, existingTasksCount || 0);
    res.status(200).json(analysis);
  } catch (error) {
    console.error('Task Analysis Error:', error);
    res.status(500).json({ error: 'Internal server error during task analysis' });
  }
};

// ─── Chat with real function calling ─────────────────────────
// Returns either { type: 'text', textResponse } or { type: 'function_call', functionName, functionArgs }
// The FRONTEND is responsible for executing the function_call (adding to Firestore)
export const chatController = async (req: Request, res: Response): Promise<void> => {
  try {
    const { message, history, taskContext } = req.body;
    
    if (!message) {
      res.status(400).json({ error: 'message is required' });
      return;
    }

    // Format task context for injection into the prompt
    const taskContextStr = taskContext && taskContext.length > 0
      ? typeof taskContext === 'string'
        ? taskContext
        : JSON.stringify(taskContext)
      : 'No active tasks.';

    const result = await GeminiService.chatWithFunctionCalling(
      message,
      Array.isArray(history) ? history : [],
      taskContextStr
    );

    res.status(200).json(result);
  } catch (error) {
    console.error('Chat Error:', error);
    res.status(500).json({ error: 'Internal server error during chat' });
  }
};

// ─── Generate Daily Brief ─────────────────────────────────────
export const generateDailyBriefController = async (req: Request, res: Response): Promise<void> => {
  try {
    const { userId, tasks, date, userName } = req.body;
    
    if (!userId) {
      res.status(400).json({ error: 'userId is required' });
      return;
    }

    const activeTasks = Array.isArray(tasks) ? tasks.filter((t: any) => t.status !== 'done') : [];
    const prompt = DAILY_BRIEF_PROMPT(userName || 'there', activeTasks, date || new Date().toDateString());
    const briefText = await GeminiService.generateRaw(prompt);
    
    // Parse the JSON response (strip markdown fences defensively)
    const clean = briefText
      .replace(/```json\s*/g, '')
      .replace(/```\s*/g, '')
      .trim();

    let brief: any;
    try {
      brief = JSON.parse(clean);
    } catch (parseError) {
      console.error('Failed to parse Gemini brief response:', briefText);
      throw new Error('AI returned an unparseable response for daily brief');
    }

    res.status(200).json(brief);
  } catch (error) {
    console.error('Daily Brief Error:', error);
    res.status(500).json({ error: 'Internal server error during brief generation' });
  }
};

// ─── Parse Onboarding Context ────────────────────────────────
export const parseOnboardingContextController = async (req: Request, res: Response): Promise<void> => {
  try {
    const { context, role } = req.body;
    
    if (!context || !role) {
      res.status(400).json({ error: 'context and role are required' });
      return;
    }
    
    const prompt = ONBOARDING_PARSER_PROMPT(context, role);
    const rawOutput = await GeminiService.generateRaw(prompt);
    
    const clean = rawOutput
      .replace(/```json\s*/g, '')
      .replace(/```\s*/g, '')
      .trim();

    let result: any;
    try {
      result = JSON.parse(clean);
    } catch (parseError) {
      console.error('Failed to parse onboarding context response:', rawOutput);
      throw new Error('AI returned an unparseable response');
    }

    res.status(200).json(result);
  } catch (error) {
    console.error('Parse Onboarding Context Error:', error);
    res.status(500).json({ error: 'Internal server error during parsing' });
  }
};
