/**
 * Briefed - Category and Priority Enums
 *
 * Contains category and priority definitions with emoji mappings.
 * Per PRD Section 9.1
 */

import type { Category, Priority } from '@/types';

// ============================================================================
// CATEGORY DEFINITIONS
// ============================================================================

/**
 * Category enum values
 */
export const CATEGORIES: Category[] = [
  'client',
  'dev',
  'meeting',
  'review',
  'urgent',
  'general',
];

/**
 * Category metadata including emoji and description
 * Per PRD Section 9.1
 */
export const CATEGORY_META: Record<
  Category,
  { emoji: string; label: string; description: string }
> = {
  client: {
    emoji: '📁',
    label: 'Client',
    description: 'Task requested by or related to an external client',
  },
  dev: {
    emoji: '💻',
    label: 'Dev',
    description: 'Technical / engineering work — bugs, features, code reviews',
  },
  meeting: {
    emoji: '📅',
    label: 'Meeting',
    description: 'A scheduled meeting, standup, sync, or call to attend',
  },
  review: {
    emoji: '👀',
    label: 'Review',
    description: 'Review of a document, PR, design, or deliverable',
  },
  urgent: {
    emoji: '⚡',
    label: 'Urgent',
    description: 'Time-sensitive task with immediate deadline or high stakes',
  },
  general: {
    emoji: '📌',
    label: 'General',
    description: 'Everything else — admin, follow-ups, miscellaneous tasks',
  },
};

/**
 * Get emoji for a category
 */
export function getCategoryEmoji(category: Category): string {
  return CATEGORY_META[category]?.emoji ?? '📌';
}

/**
 * Get label for a category
 */
export function getCategoryLabel(category: Category): string {
  return CATEGORY_META[category]?.label ?? 'General';
}

/**
 * Parse category from string (normalizes to valid Category type)
 */
export function parseCategory(value: string): Category {
  const normalized = value.toLowerCase().trim();
  if (CATEGORIES.includes(normalized as Category)) {
    return normalized as Category;
  }
  return 'general';
}

// ============================================================================
// PRIORITY DEFINITIONS
// ============================================================================

/**
 * Priority enum values
 */
export const PRIORITIES: Priority[] = ['high', 'medium', 'low'];

/**
 * Priority metadata
 */
export const PRIORITY_META: Record<
  Priority,
  { label: string; color: string; bgColor: string; borderColor: string }
> = {
  high: {
    label: 'High',
    color: '#DC2626',
    bgColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  medium: {
    label: 'Medium',
    color: '#D97706',
    bgColor: '#FFFBEB',
    borderColor: '#FDE68A',
  },
  low: {
    label: 'Low',
    color: '#059669',
    bgColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
};

/**
 * Get label for a priority
 */
export function getPriorityLabel(priority: Priority): string {
  return PRIORITY_META[priority]?.label ?? 'Medium';
}

/**
 * Get color for a priority
 */
export function getPriorityColor(priority: Priority): string {
  return PRIORITY_META[priority]?.color ?? '#D97706';
}

/**
 * Parse priority from string (normalizes to valid Priority type)
 */
export function parsePriority(value: string): Priority {
  const normalized = value.toLowerCase().trim();
  if (PRIORITIES.includes(normalized as Priority)) {
    return normalized as Priority;
  }
  return 'medium';
}

/**
 * Infer priority from text content
 * Checks for urgency keywords to suggest priority level
 */
export function inferPriority(text: string): Priority {
  const highKeywords = [
    'urgent',
    'asap',
    'immediately',
    'critical',
    'emergency',
    'today',
    'eod',
    'right now',
    'as soon as possible',
  ];

  const lowKeywords = [
    'whenever',
    'no rush',
    'eventually',
    'someday',
    'low priority',
    'not urgent',
    'at your convenience',
    'when you have time',
  ];

  const lowerText = text.toLowerCase();

  for (const keyword of highKeywords) {
    if (lowerText.includes(keyword)) {
      return 'high';
    }
  }

  for (const keyword of lowKeywords) {
    if (lowerText.includes(keyword)) {
      return 'low';
    }
  }

  return 'medium';
}

// ============================================================================
// CATEGORY INFERENCE
// ============================================================================

/**
 * Infer category from text content
 * Uses keyword matching to suggest appropriate category
 */
export function inferCategory(text: string): Category {
  const categoryKeywords: Record<Category, string[]> = {
    client: ['client', 'customer', 'stakeholder', 'partner', 'external'],
    dev: [
      'bug',
      'fix',
      'feature',
      'code',
      'implement',
      'develop',
      'debug',
      'deploy',
      'pr',
      'pull request',
      'merge',
      'build',
    ],
    meeting: [
      'meeting',
      'call',
      'sync',
      'standup',
      'stand-up',
      'discussion',
      'catch up',
      'huddle',
    ],
    review: [
      'review',
      'approve',
      'feedback',
      'check',
      'verify',
      'validate',
      'inspect',
    ],
    urgent: ['urgent', 'asap', 'immediately', 'critical', 'emergency', 'fire'],
    general: [],
  };

  const lowerText = text.toLowerCase();

  for (const [category, keywords] of Object.entries(categoryKeywords)) {
    if (category === 'general') continue;

    for (const keyword of keywords) {
      if (lowerText.includes(keyword)) {
        return category as Category;
      }
    }
  }

  return 'general';
}
