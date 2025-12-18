import { IsNumber } from 'class-validator';

export class ConfirmOrderDto {
  @IsNumber()
  totalCents: number;
}
