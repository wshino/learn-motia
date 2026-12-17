import type { ApiRouteConfig, Handlers } from 'motia'
import { z } from 'zod'
import { prisma } from '../lib/prisma'
import { todoSchema, toTodoDto } from '../lib/todo-dto'

const bodySchema = z.object({
  title: z.string().min(1, 'Title is required'),
  description: z.string().optional(),
})

export const config: ApiRouteConfig = {
  name: 'CreateTodo',
  type: 'api',
  path: '/todos',
  method: 'POST',
  description: 'Create a new todo item',
  emits: [],
  flows: ['todo-flow'],
  bodySchema,
  responseSchema: {
    201: z.object({
      data: todoSchema,
    }),
    400: z.object({
      error: z.object({
        code: z.string(),
        message: z.string(),
      }),
    }),
  },
}

export const handler: Handlers['CreateTodo'] = async (req, { logger, streams }) => {
  const { title, description } = req.body

  logger.info('Creating todo', { title })

  try {
    const todo = await prisma.todo.create({
      data: {
        title,
        description,
      },
    })

    const todoData = toTodoDto(todo)

    // ストリームにTodoを追加（リアルタイム配信）
    await streams.todoUpdates.set('todos', todo.id, todoData)

    // 作成イベントを通知
    await streams.todoUpdates.send(
      { groupId: 'todos' },
      { type: 'created', data: todoData }
    )

    logger.info('Todo created and streamed', { id: todo.id })

    return {
      status: 201,
      body: {
        data: todoData,
      },
    }
  } catch (error) {
    logger.error('Failed to create todo', { error })
    return {
      status: 400,
      body: {
        error: {
          code: 'CREATE_FAILED',
          message: 'Failed to create todo',
        },
      },
    }
  }
}
