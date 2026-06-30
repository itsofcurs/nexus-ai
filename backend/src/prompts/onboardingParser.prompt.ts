export const ONBOARDING_PARSER_PROMPT = (context: string, role: string) => `
A new user just signed up for NEXUS, an AI executive assistant. They are a 
"${role}" and described their current situation as:

"${context}"

Extract any concrete tasks, commitments, or recurring obligations mentioned. 
For each one found, create a task entry. If they mentioned a recurring schedule 
(like "internship 11am-6pm"), create it as ONE task representing that commitment, 
not a task per day.

Respond ONLY with valid JSON, no markdown fences:
{
  "suggestedTasks": [
    {
      "title": "string (clean, actionable)",
      "category": "work | personal | academic | health | creative",
      "urgency": 1-10,
      "importance": 1-10,
      "estimatedHours": number,
      "reasoning": "string (brief, why this was extracted)"
    }
  ]
}

If nothing concrete and task-like was mentioned, return: { "suggestedTasks": [] }
`;
