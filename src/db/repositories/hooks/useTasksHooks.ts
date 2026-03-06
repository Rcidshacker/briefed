/**
 * Briefed - Tasks Hooks
 *
 * React hooks for reactive task queries.
 * Per TRD Section 7.1
 */

import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  createTask,
  createTasksBatch,
  getAllTasks,
  getTasksBySessionId,
  getPendingTasks,
  getCompletedTasks,
  getTasksCount,
  updateTask,
  markTaskDone,
  markTaskNotDone,
  toggleTaskDone,
  deleteTask,
  deleteCompletedTasks,
  taskToObject,
  tasksToObjects,
  groupTasksByPriority,
  groupTasksByCategory,
} from '../tasksRepository';
import { Task } from '@/db/models/Task';
import { createLogger } from '@/utils/logger';
import type { Task as TaskType, Priority, Category } from '@/types';

const log = createLogger('TaskHooks');

/**
 * Hook to get all tasks reactively
 */
export function useAllTasks(): {
  tasks: TaskType[];
  isLoading: boolean;
  error: Error | null;
  refresh: () => Promise<void>;
} {
  const [tasks, setTasks] = useState<TaskType[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchTasks = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const results = await getAllTasks();
      setTasks(tasksToObjects(results));
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Failed to fetch tasks'));
      log.error('useAllTasks error', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  return {
    tasks,
    isLoading,
    error,
    refresh: fetchTasks,
  };
}

/**
 * Hook to get tasks by session
 * Per Agent Prompt Phase 3 requirement
 */
export function useTasksBySession(sessionId: string | null): {
  tasks: TaskType[];
  isLoading: boolean;
  error: Error | null;
} {
  const [tasks, setTasks] = useState<TaskType[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    if (!sessionId) {
      setTasks([]);
      setIsLoading(false);
      return;
    }

    const fetch = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const results = await getTasksBySessionId(sessionId);
        setTasks(tasksToObjects(results));
      } catch (err) {
        setError(err instanceof Error ? err : new Error('Failed to fetch tasks'));
        log.error('useTasksBySession error', err);
      } finally {
        setIsLoading(false);
      }
    };

    fetch();
  }, [sessionId]);

  return { tasks, isLoading, error };
}

/**
 * Hook to get pending tasks (not done)
 */
export function usePendingTasks(): {
  tasks: TaskType[];
  isLoading: boolean;
  error: Error | null;
} {
  const [tasks, setTasks] = useState<TaskType[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    const fetch = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const results = await getPendingTasks();
        setTasks(tasksToObjects(results));
      } catch (err) {
        setError(err instanceof Error ? err : new Error('Failed to fetch pending tasks'));
        log.error('usePendingTasks error', err);
      } finally {
        setIsLoading(false);
      }
    };

    fetch();
  }, []);

  return { tasks, isLoading, error };
}

/**
 * Hook to get completed tasks
 */
export function useCompletedTasks(): {
  tasks: TaskType[];
  isLoading: boolean;
  error: Error | null;
} {
  const [tasks, setTasks] = useState<TaskType[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    const fetch = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const results = await getCompletedTasks();
        setTasks(tasksToObjects(results));
      } catch (err) {
        setError(err instanceof Error ? err : new Error('Failed to fetch completed tasks'));
        log.error('useCompletedTasks error', err);
      } finally {
        setIsLoading(false);
      }
    };

    fetch();
  }, []);

  return { tasks, isLoading, error };
}

/**
 * Hook to get tasks count
 */
export function useTasksCount(): {
  count: number;
  isLoading: boolean;
  refresh: () => Promise<void>;
} {
  const [count, setCount] = useState(0);
  const [isLoading, setIsLoading] = useState(true);

  const fetchCount = useCallback(async () => {
    setIsLoading(true);
    try {
      const result = await getTasksCount();
      setCount(result);
    } catch (err) {
      log.error('useTasksCount error', err);
      setCount(0);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCount();
  }, [fetchCount]);

  return { count, isLoading, refresh: fetchCount };
}

/**
 * Hook for task board display
 * Returns tasks grouped by priority for the 3-column board
 */
export function useTaskBoard(): {
  highTasks: TaskType[];
  mediumTasks: TaskType[];
  lowTasks: TaskType[];
  totalCount: number;
  doneCount: number;
  pendingCount: number;
  isLoading: boolean;
  error: Error | null;
  refresh: () => Promise<void>;
} {
  const [tasks, setTasks] = useState<TaskType[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchTasks = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const results = await getAllTasks();
      setTasks(tasksToObjects(results));
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Failed to fetch tasks'));
      log.error('useTaskBoard error', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  const grouped = useMemo(() => {
    const high: TaskType[] = [];
    const medium: TaskType[] = [];
    const low: TaskType[] = [];

    for (const task of tasks) {
      if (task.isDone) continue;
      if (task.priority === 'high') high.push(task);
      else if (task.priority === 'medium') medium.push(task);
      else low.push(task);
    }

    return { high, medium, low };
  }, [tasks]);

  const totalCount = tasks.length;
  const doneCount = tasks.filter((t) => t.isDone).length;
  const pendingCount = totalCount - doneCount;

  return {
    highTasks: grouped.high,
    mediumTasks: grouped.medium,
    lowTasks: grouped.low,
    totalCount,
    doneCount,
    pendingCount,
    isLoading,
    error,
    refresh: fetchTasks,
  };
}

/**
 * Hook for task actions
 * Per Agent Prompt Phase 3 requirement
 */
export function useTaskActions(): {
  create: (sessionId: string, task: {
    title: string;
    priority: Priority;
    category: Category;
    deadline: string;
    assignee: string;
    confidence: number;
  }) => Promise<TaskType>;
  createBatch: (sessionId: string, tasks: Array<{
    title: string;
    priority: Priority;
    category: Category;
    deadline: string;
    assignee: string;
    confidence: number;
  }>) => Promise<TaskType[]>;
  update: (taskId: string, updates: Partial<{
    title: string;
    priority: Priority;
    category: Category;
    deadline: string;
    assignee: string;
  }>) => Promise<void>;
  markDone: (taskId: string) => Promise<void>;
  markNotDone: (taskId: string) => Promise<void>;
  toggleDone: (taskId: string) => Promise<boolean>;
  remove: (taskId: string) => Promise<void>;
  clearCompleted: () => Promise<number>;
} {
  const create = useCallback(async (
    sessionId: string,
    task: {
      title: string;
      priority: Priority;
      category: Category;
      deadline: string;
      assignee: string;
      confidence: number;
    }
  ): Promise<TaskType> => {
    const result = await createTask(sessionId, task);
    return taskToObject(result);
  }, []);

  const createBatch = useCallback(async (
    sessionId: string,
    taskList: Array<{
      title: string;
      priority: Priority;
      category: Category;
      deadline: string;
      assignee: string;
      confidence: number;
    }>
  ): Promise<TaskType[]> => {
    const results = await createTasksBatch(sessionId, taskList);
    return results.map(taskToObject);
  }, []);

  const update = useCallback(async (
    taskId: string,
    updates: Partial<{
      title: string;
      priority: Priority;
      category: Category;
      deadline: string;
      assignee: string;
    }>
  ) => {
    await updateTask(taskId, updates);
  }, []);

  const markDone = useCallback(async (taskId: string) => {
    await markTaskDone(taskId);
  }, []);

  const markNotDone = useCallback(async (taskId: string) => {
    await markTaskNotDone(taskId);
  }, []);

  const toggleDone = useCallback(async (taskId: string): Promise<boolean> => {
    return toggleTaskDone(taskId);
  }, []);

  const remove = useCallback(async (taskId: string) => {
    await deleteTask(taskId);
  }, []);

  const clearCompleted = useCallback(async (): Promise<number> => {
    return deleteCompletedTasks();
  }, []);

  return {
    create,
    createBatch,
    update,
    markDone,
    markNotDone,
    toggleDone,
    remove,
    clearCompleted,
  };
}
