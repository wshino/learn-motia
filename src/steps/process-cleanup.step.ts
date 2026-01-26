import type { EventConfig, Handlers } from 'motia'
import { z } from 'zod'
import { prisma } from '../lib/prisma'

const inputSchema = z.object({
  todos: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      updatedAt: z.string(),
    })
  ),
  triggeredAt: z.string(),
})

export const config: EventConfig = {
  name: 'ProcessCleanup',
  type: 'event',
  description: 'Process and delete old completed todos, then report results',
  subscribes: ['cleanup-todos'],
  emits: [],
  input: inputSchema,
  flows: ['todo-flow'],
}

export const handler: Handlers['ProcessCleanup'] = async (
  input,
  { logger, state, streams }
) => {
  const { todos, triggeredAt } = input

  logger.info('Processing cleanup', { count: todos.length, triggeredAt })

  const deletedIds: string[] = []
  const failedIds: string[] = []

  // 各Todoを削除
  for (const todo of todos) {
    try {
      await prisma.todo.delete({
        where: { id: todo.id },
      })
      deletedIds.push(todo.id)

      // ストリームからも削除
      await streams.todoUpdates.delete('todos', todo.id)

      logger.info('Deleted old todo', { id: todo.id, title: todo.title })
    } catch (error) {
      logger.error('Failed to delete todo', { id: todo.id, error })
      failedIds.push(todo.id)
    }
  }

  // クリーンアップレポートを作成
  const report = {
    triggeredAt,
    completedAt: new Date().toISOString(),
    totalFound: todos.length,
    deleted: deletedIds.length,
    failed: failedIds.length,
    deletedIds,
    failedIds,
  }

  // ステートにレポートを保存
  await state.set('cleanup', 'latest-report', report)

  // ストリームで削除イベントを配信
  await streams.todoUpdates.send(
    { groupId: 'todos' },
    {
      type: 'cleanup-completed',
      data: report,
    }
  )

  logger.info('Cleanup completed', {
    deleted: deletedIds.length,
    failed: failedIds.length,
  })
}
