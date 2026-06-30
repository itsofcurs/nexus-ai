import { GoogleGenerativeAI } from '@google/generative-ai';

const rawKeys = process.env.GEMINI_API_KEYS || '';
const apiKeys = rawKeys.split(',').map(k => k.trim()).filter(k => k);
let currentKeyIndex = 0;

export class SchedulerService {
  static async generateSchedule(tasks: any[], availableHours: number) {
    if (apiKeys.length === 0) {
      throw new Error('No Gemini API keys configured');
    }

    const prompt = `
You are an expert productivity planner. 
I have ${availableHours} hours available today. 
Here are my pending tasks:
${JSON.stringify(tasks, null, 2)}

Create a highly optimized daily schedule for me. 
Prioritize based on urgency (0-10) and importance (0-10) (higher is more critical).
Allocate estimated time. Include breaks.

Return ONLY a JSON array of objects representing time blocks.
Format for each object:
{
  "time": "09:00 AM",
  "task": "Task Title or Break",
  "durationMins": 60,
  "category": "work|personal|break",
  "reasoning": "Why this was scheduled now"
}
`;

    const maxRetries = apiKeys.length;
    let attempts = 0;
    
    while (attempts < maxRetries) {
      try {
        const apiKey = apiKeys[currentKeyIndex];
        const genAI = new GoogleGenerativeAI(apiKey);
        const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });
        
        const result = await model.generateContent(prompt);
        const response = await result.response;
        let text = response.text();
        
        text = text.replace(/```json/g, '').replace(/```/g, '').trim();
        return JSON.parse(text);
      } catch (error) {
        console.warn(`Gemini API key at index ${currentKeyIndex} failed during scheduling. Trying next...`, error);
        currentKeyIndex = (currentKeyIndex + 1) % apiKeys.length;
        attempts++;
      }
    }
    
    throw new Error('All Gemini API keys failed during schedule generation.');
  }
}
