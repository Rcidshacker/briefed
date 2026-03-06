/**
 * Briefed - Home / Task Board Screen
 *
 * Main task board with 3-column priority layout.
 * Per TRD Section 8.2
 */

import { View, Text, ScrollView, ActivityIndicator, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from 'expo-router';
import { useState, useCallback } from 'react';
import { createLogger } from '@/utils/logger';
import type { Priority, Task } from '@/types';

const log = createLogger('HomeScreen');

/**
 * Mock tasks for development
 */
const MOCK_TASKS: Task[] = [
  {
    id: '1',
    sessionId: 's1',
    title: 'Fix login bug on mobile',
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
    title: 'Send client report',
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
    title: 'Review PR from Mike',
    priority: 'medium',
    category: 'review',
    deadline: 'none',
    assignee: 'Me',
    isDone: false,
    confidence: 0.85,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  },
  {
    id: '4',
    sessionId: 's1',
    title: 'Update documentation',
    priority: 'low',
    category: 'dev',
    deadline: 'next week',
    assignee: 'Me',
    isDone: false,
    confidence: 0.75,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  },
];

/**
 * Priority Column Component
 */
function PriorityColumn({
  priority,
  tasks,
  onTaskPress,
}: {
  priority: Priority;
  tasks: Task[];
  onTaskPress: (taskId: string) => void;
}) {
  const priorityConfig = {
    high: { label: 'High', color: '#DC2626', bgColor: '#FEF2F2' },
    medium: { label: 'Medium', color: '#D97706', bgColor: '#FFFBEB' },
    low: { label: 'Low', color: '#059669', bgColor: '#ECFDF5' },
  };

  const config = priorityConfig[priority];

  return (
    <View className="flex-1 px-2">
      {/* Column Header */}
      <View
        className="flex-row items-center justify-between mb-3 px-2 py-2 rounded-lg"
        style={{ backgroundColor: config.bgColor }}
      >
        <Text className="font-semibold" style={{ color: config.color }}>
          {config.label}
        </Text>
        <View
          className="px-2 py-0.5 rounded-full"
          style={{ backgroundColor: config.color }}
        >
          <Text className="text-white text-xs font-medium">{tasks.length}</Text>
        </View>
      </View>

      {/* Task Cards */}
      <ScrollView showsVerticalScrollIndicator={false}>
        {tasks.map((task) => (
          <Pressable
            key={task.id}
            onPress={() => onTaskPress(task.id)}
            className="bg-white rounded-lg p-3 mb-2 border border-gray-200"
          >
            <Text className="font-medium text-gray-900" numberOfLines={2}>
              {task.title}
            </Text>
            <View className="flex-row items-center mt-2">
              <Text className="text-xs text-gray-500">
                {task.deadline !== 'none' ? task.deadline : 'No deadline'}
              </Text>
            </View>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

/**
 * Home Screen Component
 */
export default function HomeScreen() {
  const navigation = useNavigation();
  const [isLoading, setIsLoading] = useState(false);
  const [tasks, setTasks] = useState<Task[]>(MOCK_TASKS);

  const handleTaskPress = useCallback((taskId: string) => {
    log.debug(`Task pressed: ${taskId}`);
    // Navigate to task detail
    // navigation.navigate('task/[id]', { id: taskId });
  }, []);

  const highTasks = tasks.filter((t) => t.priority === 'high');
  const mediumTasks = tasks.filter((t) => t.priority === 'medium');
  const lowTasks = tasks.filter((t) => t.priority === 'low');

  if (isLoading) {
    return (
      <View className="flex-1 items-center justify-center bg-gray-50">
        <ActivityIndicator size="large" color="#1A56DB" />
      </View>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-gray-50" edges={['left', 'right']}>
      {/* Header */}
      <View className="px-4 py-3 bg-white border-b border-gray-200">
        <Text className="text-2xl font-bold text-gray-900">Task Board</Text>
        <Text className="text-sm text-gray-500 mt-1">
          {tasks.length} tasks • {tasks.filter((t) => t.isDone).length} done
        </Text>
      </View>

      {/* Task Board */}
      <View className="flex-1 flex-row pt-2">
        <PriorityColumn priority="high" tasks={highTasks} onTaskPress={handleTaskPress} />
        <PriorityColumn priority="medium" tasks={mediumTasks} onTaskPress={handleTaskPress} />
        <PriorityColumn priority="low" tasks={lowTasks} onTaskPress={handleTaskPress} />
      </View>
    </SafeAreaView>
  );
}
