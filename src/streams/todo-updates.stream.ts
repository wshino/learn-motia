import { StreamConfig } from 'motia'
import { todoSchema, type TodoDto } from '../lib/todo-dto'

export type TodoStreamItem = TodoDto

export const config: StreamConfig = {
  name: 'todoUpdates',
  schema: todoSchema,
  baseConfig: { storageType: 'default' },
}
