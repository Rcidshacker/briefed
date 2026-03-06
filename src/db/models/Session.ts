/**
 * Briefed - Session Model
 *
 * WatermelonDB model for capture sessions.
 * Per TRD Section 7.1
 */

import { Model } from '@nozbe/watermelondb';
import { field, readonly, date } from '@nozbe/watermelondb/decorators';
import type { InputType } from '@/types';

/**
 * Session Model
 *
 * Represents a single capture session (audio, text, or file input).
 */
export class Session extends Model {
  static table = 'sessions';

  // Static associations
  static associations = {
    tasks: { type: 'has_many', foreignKey: 'session_id' } as const,
  };

  // Fields
  @field('input_type') inputType!: InputType;
  @field('raw_input') rawInput!: string;
  @field('audio_path') audioPath!: string;
  @field('task_count') taskCount!: number;
  @field('is_processed') isProcessed!: boolean;
  @readonly @date('created_at') createdAt!: Date;
  @date('updated_at') updatedAt!: Date;
}

/**
 * Session factory for creating new sessions
 */
export const createSessionData = (
  inputType: InputType,
  rawInput: string,
  audioPath?: string
) => ({
  input_type: inputType,
  raw_input: rawInput,
  audio_path: audioPath || '',
  task_count: 0,
  is_processed: false,
  created_at: Date.now(),
  updated_at: Date.now(),
});
