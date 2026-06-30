import { GoogleGenerativeAI } from '@google/generative-ai';
import { TASK_ANALYZER_PROMPT } from '../prompts/taskAnalyzer.prompt';
import { CHAT_AGENT_SYSTEM_PROMPT } from '../prompts/chatAgent.prompt';

const rawKeys = process.env.GEMINI_API_KEYS || '';
const apiKeys = rawKeys.split(',').map(k => k.trim()).filter(k => k);
let currentKeyIndex = 0;

export class GeminiService {
  static async analyzeTask(rawInput: string, existingTasksCount: number = 0) {
    if (apiKeys.length === 0) {
      throw new Error('No Gemini API keys configured');
    }

    const maxRetries = apiKeys.length;
    let attempts = 0;
    
    while (attempts < maxRetries) {
      try {
        const apiKey = apiKeys[currentKeyIndex];
        const genAI = new GoogleGenerativeAI(apiKey);
        const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });
        
        const prompt = TASK_ANALYZER_PROMPT(rawInput, existingTasksCount);
        const result = await model.generateContent(prompt);
        const response = await result.response;
        let text = response.text();
        
        text = text.replace(/```json/g, '').replace(/```/g, '').trim();
        return JSON.parse(text);
      } catch (error) {
        console.warn(`Gemini API key at index ${currentKeyIndex} failed. Trying next...`, error);
        currentKeyIndex = (currentKeyIndex + 1) % apiKeys.length;
        attempts++;
      }
    }
    
    throw new Error('All Gemini API keys failed.');
  }

  static async generateRaw(prompt: string): Promise<string> {
    if (apiKeys.length === 0) {
      throw new Error('No Gemini API keys configured');
    }

    const maxRetries = apiKeys.length;
    let attempts = 0;
    
    while (attempts < maxRetries) {
      try {
        const apiKey = apiKeys[currentKeyIndex];
        const genAI = new GoogleGenerativeAI(apiKey);
        const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });
        
        const result = await model.generateContent(prompt);
        const response = await result.response;
        return response.text();
      } catch (error) {
        console.warn(`Gemini API key at index ${currentKeyIndex} failed in generateRaw. Trying next...`, error);
        currentKeyIndex = (currentKeyIndex + 1) % apiKeys.length;
        attempts++;
      }
    }
    
    throw new Error('All Gemini API keys failed in generateRaw.');
  }


  static async chat(historyContext: string, currentMessage: string) {
    if (apiKeys.length === 0) {
      throw new Error('No Gemini API keys configured');
    }

    const maxRetries = apiKeys.length;
    let attempts = 0;
    
    while (attempts < maxRetries) {
      try {
        const apiKey = apiKeys[currentKeyIndex];
        const genAI = new GoogleGenerativeAI(apiKey);
        const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash' });
        
        const { CHAT_AGENT_PROMPT } = await import('../prompts/chatAgent.prompt');
        const prompt = CHAT_AGENT_PROMPT(historyContext, currentMessage);
        const result = await model.generateContent(prompt);
        const response = await result.response;
        return response.text();
      } catch (error) {
        console.warn(`Gemini API key at index ${currentKeyIndex} failed during chat. Trying next...`, error);
        currentKeyIndex = (currentKeyIndex + 1) % apiKeys.length;
        attempts++;
      }
    }
    
    throw new Error('All Gemini API keys failed during chat.');
  }

  // ─── Function-calling chat (creates real tasks) ──────────────
  static async chatWithFunctionCalling(
    message: string,
    history: { role: string; content: string }[],
    taskContext: string
  ): Promise<{
    type: 'text' | 'function_call';
    textResponse?: string;
    functionName?: string;
    functionArgs?: Record<string, any>;
  }> {
    if (apiKeys.length === 0) throw new Error('No Gemini API keys configured');



    // Gemini function declaration for task creation
    const taskCreationTool = {
      functionDeclarations: [
        {
          name: 'create_task',
          description: 'Creates a new task for the user when they describe something they need to do, add, or track. Call this whenever the user wants to create or add a task.',
          parameters: {
            type: 'object',
            properties: {
              title:          { type: 'string',  description: 'Clear, concise task title (max 80 chars)' },
              category:       { type: 'string',  enum: ['work', 'personal', 'academic', 'health', 'creative'] },
              urgency:        { type: 'number',  description: '1-10 urgency score' },
              importance:     { type: 'number',  description: '1-10 importance score' },
              estimatedHours: { type: 'number',  description: 'Estimated hours to complete' },
              cognitiveLoad:  { type: 'string',  enum: ['high', 'medium', 'low'] },
              reasoning:      { type: 'string',  description: 'Why this priority and category were chosen' },
            },
            required: ['title', 'category', 'urgency', 'importance', 'estimatedHours', 'cognitiveLoad'],
          },
        },
      ],
    };

    const maxRetries = apiKeys.length;
    let attempts = 0;

    while (attempts < maxRetries) {
      try {
        const apiKey = apiKeys[currentKeyIndex];
        const genAI = new GoogleGenerativeAI(apiKey);
        const model = genAI.getGenerativeModel({
          model: 'gemini-2.5-flash',
          tools: [taskCreationTool as any],
        });

        // Build chat history in Gemini format
        const geminiHistory = history.slice(-8).map(h => ({
          role: h.role === 'user' ? 'user' : 'model',
          parts: [{ text: h.content }],
        }));

        const systemInstructions = CHAT_AGENT_SYSTEM_PROMPT(taskContext);
        const fullMessage = `${systemInstructions}\n\nUser: ${message}`;

        const chat = model.startChat({ history: geminiHistory });
        const result = await chat.sendMessage(fullMessage);
        const response = result.response;

        // Check if Gemini decided to call a function
        const functionCalls = response.functionCalls?.();
        if (functionCalls && functionCalls.length > 0) {
          const call = functionCalls[0];
          if (call.name === 'create_task') {
            return {
              type: 'function_call',
              functionName: 'create_task',
              functionArgs: call.args as Record<string, any>,
            };
          }
        }

        // Normal text response
        return { type: 'text', textResponse: response.text() };

      } catch (error) {
        console.warn(`Gemini chatWithFunctionCalling key ${currentKeyIndex} failed:`, error);
        currentKeyIndex = (currentKeyIndex + 1) % apiKeys.length;
        attempts++;
      }
    }

    throw new Error('All Gemini API keys failed during chatWithFunctionCalling.');
  }
}

