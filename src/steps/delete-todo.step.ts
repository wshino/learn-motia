import type { ApiRouteConfig, Handlers } from 'motia'
import { z } from 'zod'
import { prisma } from '../lib/prisma'

export const config: ApiRouteConfig = {
  name: 'DeleteTodo',
  type: 'api',
  path: '/todos/:id',
  method: 'DELETE',
  description: 'Delete a todo item',
  emits: [],
  flows: ['todo-flow'],
  responseSchema: {
    204: z.object({}),
    404: z.object({
      error: z.object({
        code: z.string(),
        message: z.string(),
      }),
    }),
  },
}

export const handler: Handlers['DeleteTodo'] = async (req, { logger, streams }) => {
  const { id } = req.pathParams

  logger.info('Deleting todo', { id })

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

  await prisma.todo.delete({
    where: { id },
  })

  // ストリームからTodoを削除（リアルタイム配信）
  await streams.todoUpdates.delete('todos', id)

  // 削除イベントを通知
  await streams.todoUpdates.send(
    { groupId: 'todos' },
    { type: 'deleted', data: { id } }
  )

  logger.info('Todo deleted and streamed', { id })

  return {
    status: 204,
    body: {},
  }
}
