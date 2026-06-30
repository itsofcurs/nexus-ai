export const DAILY_BRIEF_PROMPT = (
  userName: string,
  tasks: any[],
  date: string
): string => `
You are NEXUS, an elite AI Executive Assistant. Generate a daily brief for ${userName} on ${date}.

Their current tasks:
${JSON.stringify(tasks, null, 2)}

Respond ONLY with valid JSON. No markdown fences. No explanation. Use exactly this structure:
{
  "greeting": "Good morning ${userName}! Today is ${date}. You have X active tasks.",
  "focusTasks": [
    { "taskId": "...", "title": "...", "reason": "Why this is critical today", "estimatedHours": 0.0 }
  ],
  "oneThingMessage": "Your single most critical task today is: [specific task title] because [reason].",
  "riskAlerts": [
    { "taskTitle": "...", "message": "This task is high urgency and has no time blocked." }
  ],
  "energyNote": "A short, specific note about managing energy or protecting time today."
}

Rules:
- focusTasks: max 3, sorted by urgency * importance descending
- riskAlerts: only for tasks with urgency >= 8 or cognitiveLoad = 'high'
- If no tasks exist, still return valid JSON with a motivational greeting
- oneThingMessage must name a SPECIFIC task from the list, not a generic response
`;
