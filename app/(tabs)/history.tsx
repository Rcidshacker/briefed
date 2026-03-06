/**
 * Briefed - Session History Screen
 *
 * List of past capture sessions with search and grouping.
 * Per PRD Section 3.5: Session history with reprocess option
 * Per TRD Section 8.2: Session list display
 *
 * Features:
 * - Sessions grouped by date (Today, Yesterday, This Week, Older)
 * - Search functionality
 * - Session cards with preview and stats
 * - Navigation to session detail
 * - Pull-to-refresh
 * - Empty state with capture CTA
 * - Animations
 */

import React, { useState, useCallback, useMemo, useEffect } from 'react';
import {
  View,
  Text,
  FlatList,
  Pressable,
  ActivityIndicator,
  TextInput,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter, useFocusEffect } from 'expo-router';
import Animated, {
  FadeIn,
  FadeInDown,
  FadeOut,
  SlideInRight,
} from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { createLogger } from '@/utils/logger';
import type { Session, InputType, Task } from '@/types';
import { useAllSessions, useSessionActions } from '@/db/repositories/hooks/useSessionsHooks';
import { getTasksBySessionId, tasksToObjects } from '@/db/repositories/tasksRepository';
import { ConnectionStatus } from '@/components/ui/OfflineBanner';
import { useIsOffline } from '@/store/connectivityStore';
import { formatRelativeTime } from '@/utils/helpers';

const log = createLogger('HistoryScreen');

// ============================================================================
// CONSTANTS
// ============================================================================

const INPUT_ICONS: Record<InputType, string> = {
  audio: '🎤',
  text: '📝',
  file: '📁',
};

const INPUT_LABELS: Record<InputType, string> = {
  audio: 'Audio',
  text: 'Text',
  file: 'File',
};

// ============================================================================
// TYPES
// ============================================================================

interface SessionWithTasks extends Session {
  tasks: Task[];
  completedTasks: number;
}

interface SessionGroup {
  label: string;
  sessions: SessionWithTasks[];
}

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/**
 * Get date group label for a timestamp
 */
function getDateGroup(timestamp: number): string {
  const now = new Date();
  const date = new Date(timestamp);

  const nowStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const dateStart = new Date(date.getFullYear(), date.getMonth(), date.getDate());

  const diffDays = Math.floor((nowStart.getTime() - dateStart.getTime()) / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return 'This Week';
  if (diffDays < 30) return 'This Month';
  return 'Older';
}

/**
 * Format date for section header
 */
function formatSectionDate(label: string): string {
  if (label === 'Today' || label === 'Yesterday') return label;

  const now = new Date();
  const startOfWeek = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay());

  if (label === 'This Week') {
    return `This Week`;
  }

  return label;
}

// ============================================================================
// SESSION CARD COMPONENT
// ============================================================================

interface SessionCardProps {
  session: SessionWithTasks;
  onPress: (sessionId: string) => void;
  index: number;
}

function SessionCard({ session, onPress, index }: SessionCardProps): React.ReactElement {
  const inputIcon = INPUT_ICONS[session.inputType];
  const inputLabel = INPUT_LABELS[session.inputType];
  const pendingTasks = session.tasks.filter((t) => !t.isDone).length;

  return (
    <Animated.View
      entering={FadeInDown.delay(index * 50).springify()}
    >
      <Pressable
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          onPress(session.id);
        }}
        className="bg-white rounded-2xl p-4 mb-3 border border-gray-200 shadow-sm"
      >
        {/* Header Row */}
        <View className="flex-row items-start">
          {/* Input Type Icon */}
          <View className="w-12 h-12 rounded-xl bg-gray-100 items-center justify-center mr-3">
            <Text className="text-2xl">{inputIcon}</Text>
          </View>

          {/* Content */}
          <View className="flex-1">
            {/* Preview Text */}
            <Text
              className="text-gray-900 leading-5 mb-2"
              numberOfLines={2}
            >
              {session.rawInput || 'No content'}
            </Text>

            {/* Meta Row */}
            <View className="flex-row items-center flex-wrap">
              {/* Time */}
              <Text className="text-xs text-gray-500">
                {formatRelativeTime(session.createdAt)}
              </Text>

              <Text className="text-xs text-gray-300 mx-2">•</Text>

              {/* Input Type */}
              <Text className="text-xs text-gray-500">
                {inputLabel}
              </Text>

              <Text className="text-xs text-gray-300 mx-2">•</Text>

              {/* Task Count */}
              <View className="flex-row items-center">
                <Text className="text-xs text-brand-500 font-medium">
                  {session.taskCount} task{session.taskCount !== 1 ? 's' : ''}
                </Text>
              </View>
            </View>
          </View>

          {/* Chevron */}
          <Text className="text-gray-300 text-xl ml-2">›</Text>
        </View>

        {/* Task Preview Bar */}
        {session.tasks.length > 0 && (
          <View className="mt-3 pt-3 border-t border-gray-100">
            <View className="flex-row items-center justify-between">
              {/* Progress */}
              <View className="flex-row items-center flex-1">
                <View className="flex-1 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                  <View
                    className="h-full bg-green-500 rounded-full"
                    style={{
                      width: session.taskCount > 0
                        ? `${(session.completedTasks / session.taskCount) * 100}%`
                        : '0%',
                    }}
                  />
                </View>
                <Text className="text-xs text-gray-500 ml-2">
                  {session.completedTasks}/{session.taskCount} done
                </Text>
              </View>

              {/* Pending Indicator */}
              {pendingTasks > 0 && (
                <View className="bg-amber-100 px-2 py-0.5 rounded-full">
                  <Text className="text-xs text-amber-700 font-medium">
                    {pendingTasks} pending
                  </Text>
                </View>
              )}
            </View>

            {/* Task Title Preview */}
            {session.tasks[0] && (
              <Text className="text-xs text-gray-500 mt-2" numberOfLines={1}>
                → {session.tasks[0].title}
              </Text>
            )}
          </View>
        )}
      </Pressable>
    </Animated.View>
  );
}

// ============================================================================
// SECTION HEADER COMPONENT
// ============================================================================

interface SectionHeaderProps {
  label: string;
  count: number;
}

function SectionHeader({ label, count }: SectionHeaderProps): React.ReactElement {
  return (
    <View className="flex-row items-center mb-2 mt-2">
      <Text className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
        {formatSectionDate(label)}
      </Text>
      <View className="bg-gray-200 px-2 py-0.5 rounded-full ml-2">
        <Text className="text-xs text-gray-600">{count}</Text>
      </View>
    </View>
  );
}

// ============================================================================
// HISTORY SCREEN COMPONENT
// ============================================================================

export default function HistoryScreen(): React.ReactElement {
  const router = useRouter();
  const isOffline = useIsOffline();
  const { sessions, isLoading, error, refresh } = useAllSessions();
  const sessionActions = useSessionActions();

  // Local state
  const [searchQuery, setSearchQuery] = useState('');
  const [showSearch, setShowSearch] = useState(false);
  const [sessionsWithTasks, setSessionsWithTasks] = useState<SessionWithTasks[]>([]);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Load tasks for each session
  useEffect(() => {
    const loadTasksForSessions = async () => {
      if (sessions.length === 0) {
        setSessionsWithTasks([]);
        return;
      }

      const sessionsWithTasksData: SessionWithTasks[] = [];

      for (const session of sessions) {
        try {
          const taskRecords = await getTasksBySessionId(session.id);
          const tasks = tasksToObjects(taskRecords);
          const completedTasks = tasks.filter((t) => t.isDone).length;

          sessionsWithTasksData.push({
            ...session,
            tasks,
            completedTasks,
          });
        } catch (err) {
          log.error('Failed to load tasks for session', { sessionId: session.id, error: err });
          sessionsWithTasksData.push({
            ...session,
            tasks: [],
            completedTasks: 0,
          });
        }
      }

      setSessionsWithTasks(sessionsWithTasksData);
    };

    loadTasksForSessions();
  }, [sessions]);

  // Refresh on screen focus
  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh])
  );

  // Handle pull-to-refresh
  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    await refresh();
    setIsRefreshing(false);
  }, [refresh]);

  // Handle session press
  const handleSessionPress = useCallback(
    (sessionId: string) => {
      router.push(`/session/${sessionId}`);
    },
    [router]
  );

  // Toggle search
  const toggleSearch = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setShowSearch((prev) => !prev);
    if (showSearch) {
      setSearchQuery('');
    }
  }, [showSearch]);

  // Filter sessions by search
  const filteredSessions = useMemo(() => {
    if (!searchQuery.trim()) return sessionsWithTasks;

    const query = searchQuery.toLowerCase();
    return sessionsWithTasks.filter((s) => {
      // Search in raw input
      if (s.rawInput.toLowerCase().includes(query)) return true;

      // Search in task titles
      if (s.tasks.some((t) => t.title.toLowerCase().includes(query))) return true;

      return false;
    });
  }, [sessionsWithTasks, searchQuery]);

  // Group sessions by date
  const groupedSessions = useMemo(() => {
    const groups: Record<string, SessionWithTasks[]> = {};

    for (const session of filteredSessions) {
      const group = getDateGroup(session.createdAt);
      if (!groups[group]) {
        groups[group] = [];
      }
      groups[group].push(session);
    }

    // Convert to array with proper ordering
    const order = ['Today', 'Yesterday', 'This Week', 'This Month', 'Older'];
    const result: SessionGroup[] = [];

    for (const label of order) {
      if (groups[label] && groups[label].length > 0) {
        result.push({
          label,
          sessions: groups[label],
        });
      }
    }

    return result;
  }, [filteredSessions]);

  // Total stats
  const totalTasks = sessionsWithTasks.reduce((sum, s) => sum + s.taskCount, 0);
  const totalCompleted = sessionsWithTasks.reduce((sum, s) => sum + s.completedTasks, 0);

  // Loading state
  if (isLoading && sessions.length === 0) {
    return (
      <SafeAreaView className="flex-1 bg-gray-50" edges={['left', 'right']}>
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator size="large" color="#1A56DB" />
          <Text className="text-gray-500 mt-4">Loading sessions...</Text>
        </View>
      </SafeAreaView>
    );
  }

  // Error state
  if (error) {
    return (
      <SafeAreaView className="flex-1 bg-gray-50" edges={['left', 'right']}>
        <View className="flex-1 items-center justify-center px-6">
          <Text className="text-4xl mb-4">⚠️</Text>
          <Text className="text-lg font-semibold text-gray-900 mb-2">
            Something went wrong
          </Text>
          <Text className="text-gray-500 text-center mb-4">
            {error.message}
          </Text>
          <Pressable
            onPress={refresh}
            className="bg-brand-500 px-6 py-3 rounded-xl"
          >
            <Text className="text-white font-semibold">Try Again</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-gray-50" edges={['left', 'right']}>
      {/* Header */}
      <Animated.View
        entering={FadeInDown.delay(100)}
        className="px-4 py-3 bg-white border-b border-gray-200"
      >
        <View className="flex-row justify-between items-center">
          <View>
            <Text className="text-2xl font-bold text-gray-900">History</Text>
            <Text className="text-sm text-gray-500 mt-0.5">
              {sessions.length} session{sessions.length !== 1 ? 's' : ''} • {totalTasks} task{totalTasks !== 1 ? 's' : ''}
            </Text>
          </View>
          <View className="flex-row items-center gap-3">
            <ConnectionStatus />
            <Pressable
              onPress={toggleSearch}
              className={`p-2 rounded-lg ${
                showSearch ? 'bg-brand-100' : 'bg-gray-100'
              }`}
            >
              <Text className="text-lg">{showSearch ? '✕' : '🔍'}</Text>
            </Pressable>
          </View>
        </View>

        {/* Search Bar */}
        {showSearch && (
          <Animated.View
            entering={SlideInRight}
            exiting={FadeOut}
            className="mt-3"
          >
            <View className="flex-row items-center bg-gray-100 rounded-xl px-4 py-2">
              <Text className="mr-2">🔍</Text>
              <TextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder="Search sessions or tasks..."
                placeholderTextColor="#9CA3AF"
                className="flex-1 text-gray-900"
                clearButtonMode="while-editing"
                autoFocus
              />
            </View>
          </Animated.View>
        )}
      </Animated.View>

      {/* Session List */}
      {sessions.length === 0 ? (
        // Empty State
        <Animated.View
          entering={FadeIn.delay(200)}
          className="flex-1 items-center justify-center px-6"
        >
          <Text className="text-6xl mb-4">📜</Text>
          <Text className="text-xl font-bold text-gray-900 mb-2">
            No sessions yet
          </Text>
          <Text className="text-gray-500 text-center mb-6">
            Your captured sessions will appear here. Start by recording audio or pasting notes.
          </Text>
          <Pressable
            onPress={() => router.push('/(tabs)/capture')}
            className="bg-brand-500 px-6 py-3 rounded-xl flex-row items-center"
          >
            <Text className="text-white font-semibold">
              Capture Your First Session
            </Text>
          </Pressable>
        </Animated.View>
      ) : filteredSessions.length === 0 ? (
        // No Results
        <Animated.View
          entering={FadeIn.delay(200)}
          className="flex-1 items-center justify-center px-6"
        >
          <Text className="text-4xl mb-3">🔍</Text>
          <Text className="text-lg font-semibold text-gray-900 mb-1">
            No matching sessions
          </Text>
          <Text className="text-gray-500 mb-4">
            Try a different search term
          </Text>
          <Pressable
            onPress={() => setSearchQuery('')}
            className="bg-brand-500 px-4 py-2 rounded-lg"
          >
            <Text className="text-white font-medium">Clear Search</Text>
          </Pressable>
        </Animated.View>
      ) : (
        // Session List
        <FlatList
          data={groupedSessions}
          keyExtractor={(item) => item.label}
          renderItem={({ item: group, index: groupIndex }) => (
            <View className="px-4">
              <SectionHeader label={group.label} count={group.sessions.length} />
              {group.sessions.map((session, sessionIndex) => (
                <SessionCard
                  key={session.id}
                  session={session}
                  onPress={handleSessionPress}
                  index={groupIndex * 10 + sessionIndex}
                />
              ))}
            </View>
          )}
          contentContainerStyle={{ paddingVertical: 16 }}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={handleRefresh}
              tintColor="#1A56DB"
              colors={['#1A56DB']}
            />
          }
        />
      )}

      {/* Stats Bar (when there are sessions) */}
      {sessions.length > 0 && (
        <Animated.View
          entering={FadeIn.delay(300)}
          className="px-4 py-3 bg-white border-t border-gray-200"
        >
          <View className="flex-row justify-around">
            <View className="items-center">
              <Text className="text-lg font-bold text-brand-500">{sessions.length}</Text>
              <Text className="text-xs text-gray-500">Sessions</Text>
            </View>
            <View className="w-px bg-gray-200" />
            <View className="items-center">
              <Text className="text-lg font-bold text-gray-900">{totalTasks}</Text>
              <Text className="text-xs text-gray-500">Total Tasks</Text>
            </View>
            <View className="w-px bg-gray-200" />
            <View className="items-center">
              <Text className="text-lg font-bold text-green-500">{totalCompleted}</Text>
              <Text className="text-xs text-gray-500">Completed</Text>
            </View>
          </View>
        </Animated.View>
      )}

      {/* Offline indicator */}
      {isOffline && (
        <Animated.View
          entering={SlideInRight}
          exiting={FadeOut}
          className="absolute bottom-20 left-4 right-4 bg-amber-100 rounded-xl p-3 flex-row items-center"
        >
          <Text className="mr-2">⚠️</Text>
          <Text className="text-amber-800 text-sm flex-1">
            You're offline. Sessions are stored locally.
          </Text>
        </Animated.View>
      )}
    </SafeAreaView>
  );
}
