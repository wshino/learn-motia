import type { EventConfig, Handlers } from 'motia';
import { z } from 'zod';

const inputSchema = z.object({
  timestamp: z.string(),
  appName: z.string(),
  greetingPrefix: z.string(),
  requestId: z.string()
});

export const config: EventConfig = {
  name: 'ProcessGreeting',
  type: 'event',
  description: 'Processes greeting in the background',
  subscribes: ['process-greeting'],
  emits: [],
  flows: ['hello-world-flow'],
  input: inputSchema
};

export const handler: Handlers['ProcessGreeting'] = async (input, { logger, state }) => {
  const { timestamp, appName, greetingPrefix, requestId } = input;
  
  logger.info('Processing greeting', { requestId, appName });
  
  const greeting = `${greetingPrefix} ${appName}!`;

  await state.set('greetings', requestId, {
    greeting,
    processedAt: new Date().toISOString(),
    originalTimestamp: timestamp
  });

  logger.info('Greeting processed successfully', { 
    requestId, 
    greeting,
    storedInState: true 
  });
};
