import { Module } from '@nestjs/common';
import { ItemsModule } from '../items/items.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { ProjectsModule } from '../projects/projects.module';
import { PromptsModule } from '../prompts/prompts.module';
import { UsersModule } from '../users/users.module';
import { BotProfileService } from './bot-profile.service';
import { BotService } from './bot.service';
import { ActionsHandler } from './handlers/actions.handler';
import { AdminHandler } from './handlers/admin.handler';
import { GeneralHandler } from './handlers/general.handler';
import { ItemsHandler } from './handlers/items.handler';
import { OverviewHandler } from './handlers/overview.handler';
import { ProjectsHandler } from './handlers/projects.handler';
import { TransferHandler } from './handlers/transfer.handler';
import { AuthMiddleware } from './middleware/auth.middleware';
import { ErrorBoundaryMiddleware } from './middleware/error-boundary.middleware';

/** Inbound side of Telegram: commands, buttons, files. */
@Module({
  imports: [UsersModule, ItemsModule, ProjectsModule, NotificationsModule, PromptsModule],
  providers: [
    BotService,
    BotProfileService,
    AuthMiddleware,
    ErrorBoundaryMiddleware,
    AdminHandler,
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
