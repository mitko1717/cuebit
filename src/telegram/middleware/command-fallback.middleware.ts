import type { Context } from 'grammy';
import type { Message, MessageEntity } from 'grammy/types';

const COMMAND_RE = /^\/[A-Za-z0-9_]{1,32}(?:@\w+)?/;

/**
 * Commands pasted as a code block arrive without a `bot_command` entity, so grammY ignores them.
 * Adds the missing entity when the text (or caption) starts with `/command`.
 */
export async function commandFallback(ctx: Context, next: () => Promise<void>): Promise<void> {
  const message = ctx.message;

  if (message) {
    message.entities = withCommandEntity(message.text, message.entities);
    message.caption_entities = withCommandEntity(message.caption, message.caption_entities);
  }

  await next();
}

function withCommandEntity(text: Message['text'], entities: MessageEntity[] | undefined): MessageEntity[] | undefined {
  if (!text) return entities;

  const match = COMMAND_RE.exec(text);
  if (!match) return entities;

  const hasCommand = entities?.some((entity) => entity.type === 'bot_command' && entity.offset === 0);
  if (hasCommand) return entities;

  const command: MessageEntity = { type: 'bot_command', offset: 0, length: match[0].length };

  return [command, ...(entities ?? [])];
}
