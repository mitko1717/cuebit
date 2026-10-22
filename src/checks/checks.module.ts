import { Module } from '@nestjs/common';
import { ItemsModule } from '../items/items.module';
import { ChecksService } from './checks.service';

@Module({
  imports: [ItemsModule],
  providers: [ChecksService],
  exports: [ChecksService],
})
export class ChecksModule {}
