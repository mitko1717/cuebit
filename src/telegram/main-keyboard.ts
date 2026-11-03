import { Keyboard, type Context, type NextFunction } from 'grammy';

interface MainButton {
  command: string;
  uk: string;
  en: string;
}

const MAIN_BUTTONS: MainButton[][] = [
  [
    { command: 'list', uk: '📋 Список', en: '📋 List' },
    { command: 'today', uk: '☀️ Сьогодні', en: '☀️ Today' },
  ],
  [
    { command: 'add', uk: '➕ Додати', en: '➕ Add' },
    { command: 'settings', uk: '⚙️ Налаштування', en: '⚙️ Settings' },
  ],
];

const COMMAND_BY_LABEL = buildCommandMap();

function buildCommandMap(): Map<string, string> {
  const map = new Map<string, string>();

  for (const button of MAIN_BUTTONS.flat()) {
    map.set(button.uk, button.command);
    map.set(button.en, button.command);
  }

  return map;
}

/** Persistent reply keyboard with the most used commands. */
export function buildMainKeyboard(language: string): Keyboard {
  const lang = language === 'en' ? 'en' : 'uk';
  const keyboard = new Keyboard();

  for (const row of MAIN_BUTTONS) {
    for (const button of row) keyboard.text(button[lang]);
    keyboard.row();
  }

  return keyboard.resized().persistent();
}

/** Turns a keyboard button press into its command; must run before commandFallback. */
export async function mainKeyboardButtons(ctx: Context, next: NextFunction): Promise<void> {
  const message = ctx.message;
  const command = message?.text ? COMMAND_BY_LABEL.get(message.text.trim()) : undefined;
  if (message && command) message.text = `/${command}`;

  await next();
}
