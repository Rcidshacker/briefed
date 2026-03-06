/**
 * Briefed - Database Repositories Index
 *
 * Export all repositories and hooks.
 */

// Session repositories
export {
  createSession,
  getSessionById,
  getAllSessions,
  getRecentSessions,
  getSessionsCount,
  updateSessionRawInput,
  markSessionProcessed,
  deleteSession,
  deleteOldSessions,
  sessionToObject,
} from './sessionsRepository';

// Task repositories
export {
  createTask,
  createTasksBatch,
  getTaskById,
  getTasksBySessionId,
  getAllTasks,
  getTasksByPriority,
  getPendingTasks,
  getCompletedTasks,
  getTasksCount,
  getTasksCountBySession,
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
} from './tasksRepository';

// Offline queue repositories
export {
  enqueueJob,
  getPendingJobs,
  getProcessingJobs,
  getFailedJobs,
  getAllQueuedJobs,
  getPendingJobsCount,
  markJobProcessing,
  markJobCompleted,
  recordJobAttempt,
  markJobFailed,
  retryJob,
  deleteJob,
  clearFailedJobs,
  clearAllJobs,
  parseTranscriptionPayload,
  parseExtractionPayload,
} from './offlineQueueRepository';

// Hooks
export {
  useAllSessions,
  useRecentSessions,
  useSession,
  useSessionActions,
} from './hooks/useSessionsHooks';

export {
  useAllTasks,
  useTasksBySession,
  usePendingTasks,
  useCompletedTasks,
  useTasksCount,
  useTaskBoard,
  useTaskActions,
} from './hooks/useTasksHooks';

export {
  usePendingQueue,
  useAllQueuedJobs,
  useFailedJobs,
  useOfflineQueueActions,
  useHasPendingJobs,
  type JobStatusInfo,
} from './hooks/useOfflineQueueHooks';
