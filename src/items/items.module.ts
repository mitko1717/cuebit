import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Item } from '../entities/item.entity';
import { ProjectsModule } from '../projects/projects.module';
import { ItemsService } from './items.service';
import { TransferService } from './transfer.service';

@Module({
  imports: [TypeOrmModule.forFeature([Item]), ProjectsModule],
  providers: [ItemsService, TransferService],
  exports: [ItemsService, TransferService],
})
export class ItemsModule {}
