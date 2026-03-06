/**
 * Briefed - Task Detail Screen
 *
 * Task detail view with editing capabilities.
 * Per TRD Section 8.2
 */

import { View, Text, Pressable, TextInput, ScrollView, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState, useCallback } from 'react';
import { createLogger } from '@/utils/logger';
import type { Task, Priority, Category } from '@/types';
import { CATEGORY_META, PRIORITY_META } from '@/constants/categories';

const log = createLogger('TaskDetailScreen');

/**
 * Mock task for development
 */
const MOCK_TASK: Task = {
  id: '1',
  sessionId: 's1',
  title: 'Fix login bug on mobile',
  priority: 'high',
  category: 'dev',
  deadline: 'EOD',
  assignee: 'Me',
  isDone: false,
  confidence: 0.95,
  createdAt: Date.now() - 1000 * 60 * 30,
  updatedAt: Date.now(),
};

/**
 * Task Detail Screen Component
 */
export default function TaskDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();

  const [task, setTask] = useState<Task>(MOCK_TASK);
  const [isEditing, setIsEditing] = useState(false);
  const [editedTitle, setEditedTitle] = useState(task.title);

  const handleToggleDone = useCallback(() => {
    setTask((prev) => ({ ...prev, isDone: !prev.isDone }));
    log.info(`Task ${id} done status toggled`);
  }, [id]);

  const handleSaveEdit = useCallback(() => {
    setTask((prev) => ({ ...prev, title: editedTitle, updatedAt: Date.now() }));
    setIsEditing(false);
    log.info(`Task ${id} title updated`);
  }, [id, editedTitle]);

  const handleDelete = useCallback(() => {
    Alert.alert(
      'Delete Task',
      'Are you sure you want to delete this task? This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            log.info(`Task ${id} deleted`);
            router.back();
          },
        },
      ]
    );
  }, [id, router]);

  const handlePriorityChange = useCallback((priority: Priority) => {
    setTask((prev) => ({ ...prev, priority, updatedAt: Date.now() }));
    log.info(`Task ${id} priority changed to ${priority}`);
  }, [id]);

  const handleCategoryChange = useCallback((category: Category) => {
    setTask((prev) => ({ ...prev, category, updatedAt: Date.now() }));
    log.info(`Task ${id} category changed to ${category}`);
  }, [id]);

  const categoryMeta = CATEGORY_META[task.category];
  const priorityMeta = PRIORITY_META[task.priority];

  return (
    <SafeAreaView className="flex-1 bg-gray-50">
      {/* Header */}
      <View className="flex-row items-center justify-between px-4 py-3 bg-white border-b border-gray-200">
        <Pressable onPress={() => router.back()}>
          <Text className="text-brand-500 font-medium">Back</Text>
        </Pressable>
        <Text className="text-lg font-bold text-gray-900">Task Details</Text>
        <Pressable onPress={handleDelete}>
          <Text className="text-red-500 font-medium">Delete</Text>
        </Pressable>
      </View>

      <ScrollView className="flex-1" showsVerticalScrollIndicator={false}>
        {/* Task Card */}
        <View className="bg-white m-4 rounded-xl p-4 border border-gray-200">
          {/* Title */}
          {isEditing ? (
            <View className="mb-4">
              <TextInput
                value={editedTitle}
                onChangeText={setEditedTitle}
                className="text-lg font-semibold text-gray-900 bg-gray-50 rounded-lg p-3"
                autoFocus
              />
              <View className="flex-row justify-end mt-2 gap-2">
                <Pressable
                  onPress={() => setIsEditing(false)}
                  className="px-4 py-2 rounded-lg bg-gray-100"
                >
                  <Text className="text-gray-600">Cancel</Text>
                </Pressable>
                <Pressable
                  onPress={handleSaveEdit}
                  className="px-4 py-2 rounded-lg bg-brand-500"
                >
                  <Text className="text-white font-medium">Save</Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <Pressable onPress={() => setIsEditing(true)} className="mb-4">
              <Text
                className={`text-lg font-semibold ${
                  task.isDone ? 'text-gray-400 line-through' : 'text-gray-900'
                }`}
              >
                {task.title}
              </Text>
              <Text className="text-xs text-gray-400 mt-1">Tap to edit</Text>
            </Pressable>
          )}

          {/* Status */}
          <View className="flex-row items-center mb-4">
            <Text className="text-2xl mr-2">{categoryMeta.emoji}</Text>
            <View
              className="px-3 py-1 rounded-full"
              style={{ backgroundColor: priorityMeta.bgColor }}
            >
              <Text
                className="text-sm font-medium"
                style={{ color: priorityMeta.color }}
              >
                {priorityMeta.label} Priority
              </Text>
            </View>
          </View>

          {/* Meta Info */}
          <View className="space-y-2">
            <View className="flex-row items-center">
              <Text className="text-gray-500 w-24">Category</Text>
              <Text className="text-gray-900">{categoryMeta.label}</Text>
            </View>
            <View className="flex-row items-center">
              <Text className="text-gray-500 w-24">Deadline</Text>
              <Text className="text-gray-900">
                {task.deadline !== 'none' ? task.deadline : 'No deadline'}
              </Text>
            </View>
            <View className="flex-row items-center">
              <Text className="text-gray-500 w-24">Assignee</Text>
              <Text className="text-gray-900">{task.assignee}</Text>
            </View>
            <View className="flex-row items-center">
              <Text className="text-gray-500 w-24">Confidence</Text>
              <Text className="text-gray-900">
                {Math.round(task.confidence * 100)}%
              </Text>
            </View>
          </View>
        </View>

        {/* Priority Selector */}
        <View className="px-4 mb-4">
          <Text className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
            Change Priority
          </Text>
          <View className="flex-row gap-2">
            {(['high', 'medium', 'low'] as Priority[]).map((p) => {
              const meta = PRIORITY_META[p];
              return (
                <Pressable
                  key={p}
                  onPress={() => handlePriorityChange(p)}
                  className={`flex-1 py-3 rounded-lg items-center ${
                    task.priority === p ? 'border-2' : ''
                  }`}
                  style={{
                    backgroundColor: meta.bgColor,
                    borderColor: task.priority === p ? meta.color : 'transparent',
                  }}
                >
                  <Text
                    className="font-medium"
                    style={{ color: meta.color }}
                  >
                    {meta.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Category Selector */}
        <View className="px-4 mb-4">
          <Text className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
            Change Category
          </Text>
          <View className="flex-row flex-wrap gap-2">
            {(['client', 'dev', 'meeting', 'review', 'urgent', 'general'] as Category[]).map(
              (c) => {
                const meta = CATEGORY_META[c];
                return (
                  <Pressable
                    key={c}
                    onPress={() => handleCategoryChange(c)}
                    className={`px-3 py-2 rounded-lg flex-row items-center ${
                      task.category === c ? 'bg-gray-900' : 'bg-white border border-gray-200'
                    }`}
                  >
                    <Text className="mr-1">{meta.emoji}</Text>
                    <Text
                      className={task.category === c ? 'text-white' : 'text-gray-700'}
                    >
                      {meta.label}
                    </Text>
                  </Pressable>
                );
              }
            )}
          </View>
        </View>

        {/* Done Button */}
        <View className="px-4 mb-8">
          <Pressable
            onPress={handleToggleDone}
            className={`py-4 rounded-xl items-center ${
              task.isDone ? 'bg-gray-200' : 'bg-brand-500'
            }`}
          >
            <Text
              className={`font-semibold ${
                task.isDone ? 'text-gray-600' : 'text-white'
              }`}
            >
              {task.isDone ? 'Mark as Not Done' : 'Mark as Done'}
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
