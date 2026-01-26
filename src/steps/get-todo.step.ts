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
  name: 'GetTodo',
  type: 'api',
  path: '/todos/:id',
  method: 'GET',
  description: 'Get a single todo item by ID',
  emits: [],
  flows: ['todo-flow'],
  responseSchema: {
    200: z.object({
      data: todoResponseSchema,
    }),
    404: z.object({
      error: z.object({
        code: z.string(),
        message: z.string(),
      }),
    }),
  },
}

export const handler: Handlers['GetTodo'] = async (req, { logger }) => {
  const { id } = req.pathParams

  logger.info('Getting todo', { id })

  const todo = await prisma.todo.findUnique({
    where: { id },
  })

  if (!todo) {
    logger.warn('Todo not found', { id })
    return {
      status: 404,
      body: {
        error: {
          code: 'NOT_FOUND',
          message: `Todo with id ${id} not found`,
        },
      },
    }
  }

  logger.info('Todo retrieved', { id })

  return {
    status: 200,
    body: {
      data: {
        id: todo.id,
        title: todo.title,
        description: todo.description,
        completed: todo.completed,
        createdAt: todo.createdAt.toISOString(),
        updatedAt: todo.updatedAt.toISOString(),
      },
    },
  }
}
