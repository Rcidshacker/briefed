/**
 * Briefed - Session Detail Screen
 *
 * Session detail view with transcript and tasks.
 * Per TRD Section 8.2
 */

import { View, Text, Pressable, ScrollView, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState, useCallback } from 'react';
import { createLogger } from '@/utils/logger';
import type { Session, Task } from '@/types';
import { CATEGORY_META } from '@/constants/categories';

const log = createLogger('SessionDetailScreen');

/**
 * Mock session for development
 */
const MOCK_SESSION: Session = {
  id: 's1',
  inputType: 'audio',
  rawInput: 'Fix login bug EOD. Client wants export feature by Friday. Review Mike\'s PR.',
  audioPath: null,
  taskCount: 3,
  createdAt: Date.now() - 1000 * 60 * 30,
  isProcessed: true,
};

/**
 * Mock tasks for development
 */
const MOCK_TASKS: Task[] = [
  {
    id: '1',
    sessionId: 's1',
    title: 'Fix login bug',
    priority: 'high',
    category: 'dev',
    deadline: 'EOD',
    assignee: 'Me',
    isDone: false,
    confidence: 0.95,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  },
  {
    id: '2',
    sessionId: 's1',
    title: 'Build export feature',
    priority: 'high',
    category: 'client',
    deadline: 'Friday',
    assignee: 'Me',
    isDone: false,
    confidence: 0.9,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  },
  {
    id: '3',
    sessionId: 's1',
    title: 'Review Mike\'s PR',
    priority: 'medium',
    category: 'review',
    deadline: 'none',
    assignee: 'Me',
    isDone: true,
    confidence: 0.85,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  },
];

/**
 * Input type icons
 */
const INPUT_ICONS = {
  audio: '🎤',
  text: '📝',
  file: '📁',
};

/**
 * Format date
 */
function formatDate(timestamp: number): string {
  return new Date(timestamp).toLocaleString();
}

/**
 * Session Detail Screen Component
 */
export default function SessionDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();

  const [session] = useState<Session>(MOCK_SESSION);
  const [tasks] = useState<Task[]>(MOCK_TASKS);

  const handleTaskPress = useCallback((taskId: string) => {
    log.debug(`Task pressed: ${taskId}`);
    router.push(`/task/${taskId}`);
  }, [router]);

  const handleDeleteSession = useCallback(() => {
    Alert.alert(
      'Delete Session',
      'Are you sure you want to delete this session and all its tasks?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            log.info(`Session ${id} deleted`);
            router.back();
          },
        },
      ]
    );
  }, [id, router]);

  const handleReprocess = useCallback(() => {
    log.info(`Reprocessing session ${id}`);
    // Reprocess logic will be implemented in Phase 6
  }, [id]);

  const completedTasks = tasks.filter((t) => t.isDone).length;

  return (
    <SafeAreaView className="flex-1 bg-gray-50">
      {/* Header */}
      <View className="flex-row items-center justify-between px-4 py-3 bg-white border-b border-gray-200">
        <Pressable onPress={() => router.back()}>
          <Text className="text-brand-500 font-medium">Back</Text>
        </Pressable>
        <Text className="text-lg font-bold text-gray-900">Session</Text>
        <Pressable onPress={handleDeleteSession}>
          <Text className="text-red-500 font-medium">Delete</Text>
        </Pressable>
      </View>

      <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
        {/* Session Info */}
        <View className="bg-white m-4 rounded-xl p-4 border border-gray-200">
          <View className="flex-row items-center mb-3">
            <Text className="text-3xl mr-3">{INPUT_ICONS[session.inputType]}</Text>
            <View className="flex-1">
              <Text className="text-sm text-gray-500">
                {formatDate(session.createdAt)}
              </Text>
              <View className="flex-row items-center mt-1">
                <Text className="text-brand-500 font-medium">
                  {tasks.length} tasks
                </Text>
                <Text className="text-gray-400 mx-2">•</Text>
                <Text className="text-green-500 font-medium">
                  {completedTasks} done
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* Transcript / Raw Input */}
        <View className="px-4 mb-4">
          <Text className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
            {session.inputType === 'audio' ? 'Transcript' : 'Raw Input'}
          </Text>
          <View className="bg-white rounded-xl p-4 border border-gray-200">
            <Text className="text-gray-700 leading-6">{session.rawInput}</Text>
          </View>
        </View>

        {/* Tasks List */}
        <View className="px-4 mb-4">
          <Text className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
            Extracted Tasks
          </Text>
          {tasks.map((task) => {
            const categoryMeta = CATEGORY_META[task.category];
            return (
              <Pressable
                key={task.id}
                onPress={() => handleTaskPress(task.id)}
                className="bg-white rounded-xl p-4 mb-2 border border-gray-200"
              >
                <View className="flex-row items-start">
                  <Text className="text-lg mr-3">
                    {task.isDone ? '✅' : categoryMeta.emoji}
                  </Text>
                  <View className="flex-1">
                    <Text
                      className={`font-medium ${
                        task.isDone ? 'text-gray-400 line-through' : 'text-gray-900'
                      }`}
                    >
                      {task.title}
                    </Text>
                    <View className="flex-row items-center mt-1">
                      <Text className="text-xs text-gray-500 mr-2">
                        {task.deadline !== 'none' ? task.deadline : 'No deadline'}
                      </Text>
                      <Text className="text-xs text-gray-400">
                        {Math.round(task.confidence * 100)}% confidence
                      </Text>
                    </View>
                  </View>
                  <Text className="text-gray-300">›</Text>
                </View>
              </Pressable>
            );
          })}
        </View>

        {/* Actions */}
        <View className="px-4 mb-8">
          <Pressable
            onPress={handleReprocess}
            className="py-3 rounded-xl items-center bg-gray-200"
          >
            <Text className="text-gray-700 font-medium">
              Reprocess with AI
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
