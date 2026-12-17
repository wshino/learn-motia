import type { ApiRouteConfig, Handlers } from 'motia'
import { z } from 'zod'
import { prisma } from '../lib/prisma'
import { todoSchema, toTodoDto } from '../lib/todo-dto'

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
      data: z.array(todoSchema),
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
      data: todos.map(toTodoDto),
      meta: {
        total: todos.length,
      },
    },
  }
}
