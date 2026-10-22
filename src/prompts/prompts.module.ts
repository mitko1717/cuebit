import { Module } from '@nestjs/common';
import { ItemsModule } from '../items/items.module';
import { PromptsService } from './prompts.service';

@Module({
  imports: [ItemsModule],
  providers: [PromptsService],
  exports: [PromptsService],
})
export class PromptsModule {}
