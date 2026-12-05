import {
  DEFAULT_WEIGHT,
  showNumber,
} from '@/features/checklist-editor/task-form';
import type { Task } from '@/shared/api/types';
import { format, useT, type MessageKey } from '@/shared/i18n';

type Described = Pick<
  Task,
  'answer_type' | 'unit' | 'min_value' | 'max_value' | 'weight'
>;

/**
 * The line under a task in a list: "Reading · °C · 0 to 4 · Weight 8". Takes
 * the task's fields, so a task not saved yet reads the same as a saved one.
 */
export function useDescribeTask() {
  const t = useT();
  return (task: Described): string => {
    const parts = [t(`task.type.${task.answer_type}` as MessageKey)];
    if (task.answer_type === 'NUMBER') {
      if (task.unit) parts.push(task.unit);
      const { min_value: min, max_value: max } = task;
      parts.push(
        min === null && max === null
          ? t('task.log-only-short')
          : min === null
            ? format(t('task.max'), { max: showNumber(max) })
            : max === null
              ? format(t('task.min'), { min: showNumber(min) })
              : format(t('task.range'), {
                  min: showNumber(min),
                  max: showNumber(max),
                }),
      );
    }
    if (task.weight !== DEFAULT_WEIGHT) {
      parts.push(format(t('task.weight-n'), { n: String(task.weight) }));
    }
    return parts.join(' · ');
  };
}
