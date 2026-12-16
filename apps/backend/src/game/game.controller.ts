import { Body, Controller, HttpCode, Param, Post } from '@nestjs/common';
import type { ActionType } from '../../../../packages/shared/src/types';
import { GameService } from './game.service';

@Controller('game')
export class GameController {
  constructor(private readonly service: GameService) {}

  @Post('rounds')
  startRound(
    @Body('bet') bet: number,
    @Body('decks') decks?: number,
    @Body('reshuffle') reshuffle?: boolean,
    @Body('bots') bots?: number,
    @Body('sessionId') sessionId?: string,
  ) {
    // The shared engine validates the raw arguments for both local and HTTP play.
    return this.service.startRound(bet, decks, reshuffle, bots, sessionId);
  }

  @Post('rounds/:roundId/actions')
  @HttpCode(200)
  actOnRound(
    @Param('roundId') roundId: string,
    @Body('sessionId') sessionId: string,
    @Body('action') action: ActionType,
    @Body('handId') handId?: string,
  ) {
    return this.service.act(sessionId, roundId, action, handId);
  }

  // Keep the session token out of URLs and access logs.
  @Post('state')
  @HttpCode(200)
  resume(@Body('sessionId') sessionId: string) {
    return this.service.resume(sessionId);
  }
}
