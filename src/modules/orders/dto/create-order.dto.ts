import { IsOptional, IsNumber } from 'class-validator';

export class CreateOrderDto {
  @IsOptional()
  @IsNumber()
  totalCents?: number;
}
