import { StreamConfig } from 'motia'
import { z } from 'zod'

export const todoSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string().nullable(),
  completed: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
})

export type TodoStreamItem = z.infer<typeof todoSchema>

export const config: StreamConfig = {
  name: 'todoUpdates',
  schema: todoSchema,
  baseConfig: { storageType: 'default' },
}
