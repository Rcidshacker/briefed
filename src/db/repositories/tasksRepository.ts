/**
 * Briefed - Tasks Repository
 *
 * Repository for task-related database operations.
 * Per TRD Section 7.1
 */

import { database, tasksCollection, Q } from '@/db';
import { Task } from '@/db/models/Task';
import { createLogger } from '@/utils/logger';
import type { Task as TaskType, Priority, Category } from '@/types';

const log = createLogger('TasksRepository');

/**
 * Create a new task
 */
export async function createTask(
  sessionId: string,
  task: {
    title: string;
    priority: Priority;
    category: Category;
    deadline: string;
    assignee: string;
    confidence: number;
  }
): Promise<Task> {
  try {
    const record = await database.write(async () => {
      return await tasksCollection.create((t: Task) => {
        t.sessionId = sessionId;
        t.title = task.title;
        t.priority = task.priority;
        t.category = task.category;
        t.deadline = task.deadline;
        t.assignee = task.assignee;
        t.isDone = false;
        t.confidence = task.confidence;
      });
    });

    log.debug(`Created task: ${record.id}`);
    return record;
  } catch (error) {
    log.error('Failed to create task', error);
    throw error;
  }
}

/**
 * Create multiple tasks in batch
 */
export async function createTasksBatch(
  sessionId: string,
  tasks: Array<{
    title: string;
    priority: Priority;
    category: Category;
    deadline: string;
    assignee: string;
    confidence: number;
  }>
): Promise<Task[]> {
  try {
    const records = await database.write(async () => {
      const created: Task[] = [];

      for (const task of tasks) {
        const record = await tasksCollection.create((t: Task) => {
          t.sessionId = sessionId;
          t.title = task.title;
          t.priority = task.priority;
          t.category = task.category;
          t.deadline = task.deadline;
          t.assignee = task.assignee;
          t.isDone = false;
          t.confidence = task.confidence;
        });
        created.push(record);
      }

      return created;
    });

    log.info(`Created ${records.length} tasks for session ${sessionId}`);
    return records;
  } catch (error) {
    log.error('Failed to create tasks batch', error);
    throw error;
  }
}

/**
 * Get task by ID
 */
export async function getTaskById(taskId: string): Promise<Task | null> {
  try {
    const task = await tasksCollection.find(taskId);
    return task;
  } catch (error) {
    log.warn(`Task not found: ${taskId}`);
    return null;
  }
}

/**
 * Get all tasks for a session
 */
export async function getTasksBySessionId(sessionId: string): Promise<Task[]> {
  try {
    const tasks = await tasksCollection
      .query(Q.where('session_id', sessionId), Q.sortBy('created_at', Q.desc))
      .fetch();

    return tasks;
  } catch (error) {
    log.error('Failed to fetch tasks by session', error);
    return [];
  }
}

/**
 * Get all tasks
 */
export async function getAllTasks(): Promise<Task[]> {
  try {
    const tasks = await tasksCollection
      .query(Q.sortBy('created_at', Q.desc))
      .fetch();

    return tasks;
  } catch (error) {
    log.error('Failed to fetch all tasks', error);
    return [];
  }
}

/**
 * Get tasks by priority
 */
export async function getTasksByPriority(priority: Priority): Promise<Task[]> {
  try {
    const tasks = await tasksCollection
      .query(Q.where('priority', priority), Q.sortBy('created_at', Q.desc))
      .fetch();

    return tasks;
  } catch (error) {
    log.error(`Failed to fetch tasks by priority: ${priority}`, error);
    return [];
  }
}

/**
 * Get tasks by status (done/not done)
 */
export async function getTasksByStatus(isDone: boolean): Promise<Task[]> {
  try {
    const tasks = await tasksCollection
      .query(Q.where('is_done', isDone), Q.sortBy('created_at', Q.desc))
      .fetch();

    return tasks;
  } catch (error) {
    log.error('Failed to fetch tasks by status', error);
    return [];
  }
}

/**
 * Get pending tasks (not done)
 */
export async function getPendingTasks(): Promise<Task[]> {
  return getTasksByStatus(false);
}

/**
 * Get completed tasks
 */
export async function getCompletedTasks(): Promise<Task[]> {
  return getTasksByStatus(true);
}

/**
 * Get tasks count
 */
export async function getTasksCount(): Promise<number> {
  try {
    return await tasksCollection.query().fetchCount();
  } catch (error) {
    log.error('Failed to count tasks', error);
    return 0;
  }
}

/**
 * Get tasks count by session
 */
export async function getTasksCountBySession(sessionId: string): Promise<number> {
  try {
    return await tasksCollection
      .query(Q.where('session_id', sessionId))
      .fetchCount();
  } catch (error) {
    log.error('Failed to count tasks by session', error);
    return 0;
  }
}

/**
 * Update task
 */
export async function updateTask(
  taskId: string,
  updates: Partial<{
    title: string;
    priority: Priority;
    category: Category;
    deadline: string;
    assignee: string;
  }>
): Promise<void> {
  try {
    const task = await tasksCollection.find(taskId);

    await database.write(async () => {
      await task.update((t: Task) => {
        if (updates.title !== undefined) t.title = updates.title;
        if (updates.priority !== undefined) t.priority = updates.priority;
        if (updates.category !== undefined) t.category = updates.category;
        if (updates.deadline !== undefined) t.deadline = updates.deadline;
        if (updates.assignee !== undefined) t.assignee = updates.assignee;
      });
    });

    log.debug(`Updated task ${taskId}`);
  } catch (error) {
    log.error('Failed to update task', error);
    throw error;
  }
}

/**
 * Mark task as done
 */
export async function markTaskDone(taskId: string): Promise<void> {
  try {
    const task = await tasksCollection.find(taskId);

    await database.write(async () => {
      await task.update((t: Task) => {
        t.isDone = true;
      });
    });

    log.debug(`Task ${taskId} marked as done`);
  } catch (error) {
    log.error('Failed to mark task done', error);
    throw error;
  }
}

/**
 * Mark task as not done (undo)
 */
export async function markTaskNotDone(taskId: string): Promise<void> {
  try {
    const task = await tasksCollection.find(taskId);

    await database.write(async () => {
      await task.update((t: Task) => {
        t.isDone = false;
      });
    });

    log.debug(`Task ${taskId} marked as not done`);
  } catch (error) {
    log.error('Failed to mark task not done', error);
    throw error;
  }
}

/**
 * Toggle task done status
 */
export async function toggleTaskDone(taskId: string): Promise<boolean> {
  try {
    const task = await tasksCollection.find(taskId);
    const newStatus = !task.isDone;

    await database.write(async () => {
      await task.update((t: Task) => {
        t.isDone = newStatus;
      });
    });

    log.debug(`Task ${taskId} toggled to ${newStatus ? 'done' : 'not done'}`);
    return newStatus;
  } catch (error) {
    log.error('Failed to toggle task', error);
    throw error;
  }
}

/**
 * Delete a task
 */
export async function deleteTask(taskId: string): Promise<void> {
  try {
    const task = await tasksCollection.find(taskId);

    await database.write(async () => {
      await task.destroyPermanently();
    });

    log.info(`Deleted task ${taskId}`);
  } catch (error) {
    log.error('Failed to delete task', error);
    throw error;
  }
}

/**
 * Delete all tasks for a session
 */
export async function deleteTasksBySession(sessionId: string): Promise<number> {
  try {
    const tasks = await tasksCollection
      .query(Q.where('session_id', sessionId))
      .fetch();

    await database.write(async () => {
      for (const task of tasks) {
        await task.destroyPermanently();
      }
    });

    log.info(`Deleted ${tasks.length} tasks for session ${sessionId}`);
    return tasks.length;
  } catch (error) {
    log.error('Failed to delete tasks by session', error);
    return 0;
  }
}

/**
 * Delete completed tasks
 */
export async function deleteCompletedTasks(): Promise<number> {
  try {
    const tasks = await tasksCollection
      .query(Q.where('is_done', true))
      .fetch();

    await database.write(async () => {
      for (const task of tasks) {
        await task.destroyPermanently();
      }
    });

    log.info(`Deleted ${tasks.length} completed tasks`);
    return tasks.length;
  } catch (error) {
    log.error('Failed to delete completed tasks', error);
    return 0;
  }
}

/**
 * Convert Task model to plain object
 */
export function taskToObject(task: Task): TaskType {
  return {
    id: task.id,
    sessionId: task.sessionId,
    title: task.title,
    priority: task.priority,
    category: task.category,
    deadline: task.deadline,
    assignee: task.assignee,
    isDone: task.isDone,
    confidence: task.confidence,
    createdAt: task.createdAt.getTime(),
    updatedAt: task.updatedAt.getTime(),
  };
}

/**
 * Convert array of Task models to plain objects
 */
export function tasksToObjects(tasks: Task[]): TaskType[] {
  return tasks.map(taskToObject);
}

/**
 * Group tasks by priority
 */
export function groupTasksByPriority(tasks: Task[]): Record<Priority, Task[]> {
  const grouped: Record<Priority, Task[]> = {
    high: [],
    medium: [],
    low: [],
  };

  for (const task of tasks) {
    if (task.priority === 'high' || task.priority === 'medium' || task.priority === 'low') {
      grouped[task.priority].push(task);
    }
  }

  return grouped;
}

/**
 * Group tasks by category
 */
export function groupTasksByCategory(tasks: Task[]): Record<Category, Task[]> {
  const categories: Category[] = ['client', 'dev', 'meeting', 'review', 'urgent', 'general'];
  const grouped: Record<Category, Task[]> = {
    client: [],
    dev: [],
    meeting: [],
    review: [],
    urgent: [],
    general: [],
  };

  for (const task of tasks) {
    if (categories.includes(task.category)) {
      grouped[task.category].push(task);
    }
  }

  return grouped;
}
