import type { ApiRouteConfig, Handlers } from 'motia'
import { z } from 'zod'
import { prisma } from '../lib/prisma'

const bodySchema = z.object({
  title: z.string().min(1, 'Title is required'),
  description: z.string().optional(),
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
      data: todoResponseSchema,
    }),
    400: z.object({
      error: z.object({
        code: z.string(),
        message: z.string(),
      }),
    }),
  },
}

export const handler: Handlers['CreateTodo'] = async (req, { logger }) => {
  const { title, description } = req.body

  logger.info('Creating todo', { title })

  try {
    const todo = await prisma.todo.create({
      data: {
        title,
        description,
      },
    })

    logger.info('Todo created', { id: todo.id })

    return {
      status: 201,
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
