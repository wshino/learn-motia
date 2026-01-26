import type { ApiRouteConfig, Handlers } from 'motia'
import { z } from 'zod'
import { prisma } from '../lib/prisma'

const todoResponseSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string().nullable(),
  completed: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
})

export const config: ApiRouteConfig = {
  name: 'ListTodos',
  type: 'api',
  path: '/todos',
  method: 'GET',
  description: 'List all todo items',
  emits: [],
  flows: ['todo-flow'],
  responseSchema: {
    200: z.object({
      data: z.array(todoResponseSchema),
      meta: z.object({
        total: z.number(),
      }),
    }),
  },
}

export const handler: Handlers['ListTodos'] = async (_, { logger }) => {
  logger.info('Listing todos')

  const todos = await prisma.todo.findMany({
    orderBy: { createdAt: 'desc' },
  })

  logger.info('Todos retrieved', { count: todos.length })

  return {
    status: 200,
    body: {
      data: todos.map((todo) => ({
        id: todo.id,
        title: todo.title,
        description: todo.description,
        completed: todo.completed,
        createdAt: todo.createdAt.toISOString(),
        updatedAt: todo.updatedAt.toISOString(),
      })),
      meta: {
        total: todos.length,
      },
    },
  }
}
