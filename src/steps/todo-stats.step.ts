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

  // 全Todoを取得
  const todos = await prisma.todo.findMany()

  const total = todos.length
  const completed = todos.filter((t) => t.completed).length
  const pending = total - completed
  const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0

  // 今日完了したTodo
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const todayCompleted = todos.filter(
    (t) => t.completed && new Date(t.updatedAt) >= today
  ).length

  // ストリークを計算（連続で完了した日数）
  const streakData = await state.get<{ streak: number; lastDate: string }>(
    'stats',
    'streak'
  )
  let streak = streakData?.streak || 0

  // ストリークの更新ロジック
  if (todayCompleted > 0) {
    const lastDate = streakData?.lastDate
    const todayStr = today.toISOString().split('T')[0]

    if (!lastDate) {
      streak = 1
    } else if (lastDate === todayStr) {
      // 今日すでにカウント済み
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
