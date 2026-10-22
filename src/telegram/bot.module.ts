import { Module } from '@nestjs/common';
import { ItemsModule } from '../items/items.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { ProjectsModule } from '../projects/projects.module';
import { PromptsModule } from '../prompts/prompts.module';
import { UsersModule } from '../users/users.module';
import { BotService } from './bot.service';
import { ActionsHandler } from './handlers/actions.handler';
import { GeneralHandler } from './handlers/general.handler';
import { ItemsHandler } from './handlers/items.handler';
import { OverviewHandler } from './handlers/overview.handler';
import { ProjectsHandler } from './handlers/projects.handler';
import { TransferHandler } from './handlers/transfer.handler';

/** Inbound side of Telegram: commands, buttons, files. */
@Module({
  imports: [UsersModule, ItemsModule, ProjectsModule, NotificationsModule, PromptsModule],
  providers: [
    BotService,
    GeneralHandler,
    OverviewHandler,
    ItemsHandler,
    ProjectsHandler,
    TransferHandler,
    ActionsHandler,
  ],
  exports: [BotService],
})
export class BotModule {}
