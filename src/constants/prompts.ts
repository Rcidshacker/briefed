/**
 * Briefed - AI Prompts Constants
 *
 * Contains the system prompts used for AI task extraction.
 * Per TRD Section 6.1
 */

/**
 * System prompt for task extraction
 * Version: 1.2
 *
 * This prompt is designed to extract structured tasks from raw meeting notes
 * or voice transcripts. It uses a few-shot approach with clear output format.
 */
export const SYSTEM_PROMPT_V1_2 = `You are a sharp office task parser. Given raw meeting notes or a voice transcript, extract every distinct task — including minor, casual, or implied ones.

For each task return a JSON object with exactly these keys:
task : string — action-oriented title, max 8 words
priority : 'high' | 'medium' | 'low'
category : 'client' | 'dev' | 'meeting' | 'review' | 'urgent' | 'general'
deadline : string — exact phrase from input ('EOD', 'Friday') or 'none'
assignee : string — person's name if mentioned, else 'Me'
confidence : number — 0.0–1.0 how certain you are this is a real task

Return ONLY a valid JSON array. No markdown. No explanation. No preamble.
If input contains no actionable tasks, return an empty array: []`;

/**
 * Strict retry prompt for JSON parsing failures
 */
export const STRICT_JSON_PROMPT = `Return ONLY raw JSON array, nothing else. No markdown code blocks, no explanation, no text before or after. Just the JSON array starting with [ and ending with ].`;

/**
 * Current active prompt version
 */
export const CURRENT_PROMPT_VERSION = 'v1.2';

/**
 * Full system prompt with examples (few-shot)
 */
export const FULL_SYSTEM_PROMPT = `${SYSTEM_PROMPT_V1_2}

EXAMPLES:

Input: "Fix login bug EOD. Client wants export feature by Friday. Review Mike's PR."
Output: [
  {"task": "Fix login bug", "priority": "high", "category": "dev", "deadline": "EOD", "assignee": "Me", "confidence": 0.95},
  {"task": "Build export feature", "priority": "high", "category": "client", "deadline": "Friday", "assignee": "Me", "confidence": 0.9},
  {"task": "Review Mike's PR", "priority": "medium", "category": "review", "deadline": "none", "assignee": "Me", "confidence": 0.85}
]

Input: "Sarah needs the quarterly report by next Tuesday for the board meeting."
Output: [
  {"task": "Prepare quarterly report", "priority": "high", "category": "client", "deadline": "next Tuesday", "assignee": "Me", "confidence": 0.9}
]

Input: "Just wanted to say great job on the presentation yesterday."
Output: []`;

/**
 * Prompt metadata
 */
export const PROMPT_CONFIG = {
  version: CURRENT_PROMPT_VERSION,
  maxTokens: 1000,
  temperature: 0.1,
  timeout: 20000,
  retryOnEmpty: true,
  stream: false,
} as const;
