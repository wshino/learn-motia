import type { CronConfig, Handlers } from 'motia'
import { prisma } from '../lib/prisma'

export const config: CronConfig = {
  name: 'CleanupOldTodos',
  type: 'cron',
  description: 'Find and cleanup completed todos older than 7 days',
  cron: '*/1 * * * *', // 毎分実行（開発用）。本番では '0 0 * * *' (毎日深夜)
  emits: ['cleanup-todos'],
  flows: ['todo-flow'],
}

export const handler: Handlers['CleanupOldTodos'] = async ({ logger, emit }) => {
  logger.info('Cleanup cron job started')

  // 7日以上前に完了したTodoを検索
  const sevenDaysAgo = new Date()
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7)

  const oldCompletedTodos = await prisma.todo.findMany({
    where: {
      completed: true,
      updatedAt: {
        lt: sevenDaysAgo,
      },
    },
    select: {
      id: true,
      title: true,
      updatedAt: true,
    },
  })

  if (oldCompletedTodos.length === 0) {
    logger.info('No old completed todos found')
    return
  }

  logger.info('Found old completed todos', { count: oldCompletedTodos.length })

  // イベントを発火して削除処理を委譲
  await emit({
    topic: 'cleanup-todos',
    data: {
      todos: oldCompletedTodos.map((todo) => ({
        ...todo,
        updatedAt: todo.updatedAt.toISOString(),
      })),
      triggeredAt: new Date().toISOString(),
    },
  })

  logger.info('Cleanup event emitted')
}
