/**
 * Briefed - Task Model
 *
 * WatermelonDB model for extracted tasks.
 * Per TRD Section 7.1
 */

import { Model } from '@nozbe/watermelondb';
import { field, relation, readonly, date } from '@nozbe/watermelondb/decorators';
import type { Priority, Category } from '@/types';

/**
 * Task Model
 *
 * Represents a single extracted task from a capture session.
 */
export class Task extends Model {
  static table = 'tasks';

  // Static associations
  static associations = {
    sessions: { type: 'belongs_to', key: 'session_id' } as const,
  };

  // Fields - using underscore for WatermelonDB column names
  @field('session_id') sessionId!: string;
  @field('title') title!: string;
  @field('priority') priority!: Priority;
  @field('category') category!: Category;
  @field('deadline') deadline!: string;
  @field('assignee') assignee!: string;
  @field('is_done') isDone!: boolean;
  @field('confidence') confidence!: number;
  @readonly @date('created_at') createdAt!: Date;
  @date('updated_at') updatedAt!: Date;

  // Relations
  @relation('sessions', 'session_id') session!: Model;
}

/**
 * Task factory for creating new tasks
 */
export const createTaskData = (
  sessionId: string,
  task: {
    title: string;
    priority: Priority;
    category: Category;
    deadline: string;
    assignee: string;
    confidence: number;
  }
) => ({
  session_id: sessionId,
  title: task.title,
  priority: task.priority,
  category: task.category,
  deadline: task.deadline,
  assignee: task.assignee,
  is_done: false,
  confidence: task.confidence,
  created_at: Date.now(),
  updated_at: Date.now(),
});
