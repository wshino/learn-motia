import type { ApiRouteConfig, Handlers } from 'motia'
import { z } from 'zod'
import { prisma } from '../lib/prisma'

const bodySchema = z.object({
  title: z.string().min(1).optional(),
  description: z.string().nullable().optional(),
  completed: z.boolean().optional(),
})

const todoResponseSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string().nullable(),
  completed: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
})

export const config: ApiRouteConfig = {
  name: 'UpdateTodo',
  type: 'api',
  path: '/todos/:id',
  method: 'PATCH',
  description: 'Update a todo item',
  emits: [],
  flows: ['todo-flow'],
  bodySchema,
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

export const handler: Handlers['UpdateTodo'] = async (req, { logger, streams }) => {
  const { id } = req.pathParams
  const { title, description, completed } = req.body

  logger.info('Updating todo', { id, title, description, completed })

  const existingTodo = await prisma.todo.findUnique({
    where: { id },
  })

  if (!existingTodo) {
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

  const todo = await prisma.todo.update({
    where: { id },
    data: {
      ...(title !== undefined && { title }),
      ...(description !== undefined && { description }),
      ...(completed !== undefined && { completed }),
    },
  })

  const todoData = {
    id: todo.id,
    title: todo.title,
    description: todo.description,
    completed: todo.completed,
    createdAt: todo.createdAt.toISOString(),
    updatedAt: todo.updatedAt.toISOString(),
  }

  // ストリームを更新（リアルタイム配信）
  await streams.todoUpdates.set('todos', todo.id, todoData)

  // 更新イベントを通知
  await streams.todoUpdates.send(
    { groupId: 'todos' },
    { type: 'updated', data: todoData }
  )

  logger.info('Todo updated and streamed', { id })

  return {
    status: 200,
    body: {
      data: todoData,
    },
  }
}
