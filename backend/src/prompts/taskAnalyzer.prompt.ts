export const TASK_ANALYZER_PROMPT = (rawInput: string, existingTasksCount: number = 0) => `
TASK TO ANALYZE: "${rawInput}"

EXISTING WORKLOAD: You currently have ${existingTasksCount} tasks.

Analyze this task and respond ONLY with this exact JSON structure (no preamble, no markdown formatting blocks like \`\`\`json):
{
  "title": "Clean, actionable task title (verb + noun)",
  "category": "work | personal | academic | health | creative",
  "complexity": 1-10,
  "estimatedHours": number (realistic, not optimistic),
  "urgency": 1-10,
  "importance": 1-10,
  "cognitiveLoad": "high | medium | low",
  "riskFlags": ["string array of concerns"],
  "decompositionNeeded": boolean (true if complexity > 6),
  "initialSubtasks": [
    { "title": "string", "estimatedMinutes": number }
  ],
  "reasoning": "1-2 sentence explanation of your assessment"
}
`;
