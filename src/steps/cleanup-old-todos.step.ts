import type { CronConfig, Handlers } from 'motia'
import { prisma } from '../lib/prisma'

export const config: CronConfig = {
  name: 'CleanupOldTodos',
  type: 'cron',
  description: 'Find and cleanup completed todos older than 7 days',
  // why: runs every minute in dev; production should use '0 0 * * *' (daily)
  cron: '*/1 * * * *',
  emits: ['cleanup-todos'],
  flows: ['todo-flow'],
}

export const handler: Handlers['CleanupOldTodos'] = async ({ logger, emit }) => {
  logger.info('Cleanup cron job started')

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
