import type { ApiRouteConfig, Handlers } from 'motia'
import { z } from 'zod'
import { prisma } from '../lib/prisma'

const statsSchema = z.object({
  total: z.number(),
  completed: z.number(),
  pending: z.number(),
  completionRate: z.number(),
  todayCompleted: z.number(),
  streak: z.number(),
})

export const config: ApiRouteConfig = {
  name: 'TodoStats',
  type: 'api',
  path: '/todos/stats',
  method: 'GET',
  description: 'Get Todo statistics dashboard data',
  emits: [],
  flows: ['todo-flow'],
  responseSchema: {
    200: z.object({ data: statsSchema }),
  },
}

export const handler: Handlers['TodoStats'] = async (req, { logger, state }) => {
  logger.info('Fetching todo statistics')

  const todos = await prisma.todo.findMany()

  const total = todos.length
  const completed = todos.filter((t) => t.completed).length
  const pending = total - completed
  const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0

  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const todayCompleted = todos.filter(
    (t) => t.completed && new Date(t.updatedAt) >= today
  ).length

  const streakData = await state.get<{ streak: number; lastDate: string }>(
    'stats',
    'streak'
  )
  let streak = streakData?.streak || 0

  if (todayCompleted > 0) {
    const lastDate = streakData?.lastDate
    const todayStr = today.toISOString().split('T')[0]

    if (!lastDate) {
      streak = 1
    } else if (lastDate === todayStr) {
    } else {
      const yesterday = new Date(today)
      yesterday.setDate(yesterday.getDate() - 1)
      const yesterdayStr = yesterday.toISOString().split('T')[0]

      if (lastDate === yesterdayStr) {
        streak += 1
      } else {
        streak = 1
      }
    }

    await state.set('stats', 'streak', {
      streak,
      lastDate: todayStr,
    })
  }

  const stats = {
    total,
    completed,
    pending,
    completionRate,
    todayCompleted,
    streak,
  }

  logger.info('Statistics calculated', stats)

  return {
    status: 200,
    body: { data: stats },
  }
}
