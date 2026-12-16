import { randomUUID } from 'node:crypto';
import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { BlackjackGame, GameError } from '../../../../packages/shared/src/game';
import type { ActionType, RoundResponse } from '../../../../packages/shared/src/types';

const IDLE_LIMIT_MS = 2 * 60 * 60 * 1000;
const MAX_SESSIONS = 1000;

type Session = { game: BlackjackGame; expiresAt: number };
type SessionResponse = RoundResponse & { sessionId: string };

@Injectable()
export class GameService {
  // One game per practice session. Map order tracks the last successful request.
  private readonly sessions = new Map<string, Session>();

  startRound(bet: number, decks?: number, reshuffle?: boolean, bots?: number, sessionId?: string) {
    const play = (game: BlackjackGame) => game.startRound(bet, decks, reshuffle, bots);
    if (sessionId === undefined) {
      return this.run(randomUUID(), new BlackjackGame(), play);
    }
    return this.run(sessionId, this.lookup(sessionId), play);
  }

  act(sessionId: string, roundId: string, action: ActionType, handId?: string) {
    return this.run(sessionId, this.lookup(sessionId), game => game.act(roundId, action, handId));
  }

  resume(sessionId: string) {
    return this.run(sessionId, this.lookup(sessionId), game => {
      const state = game.getState();
      if (!state) throw new NotFoundException('No round in this session.');
      return { state, events: [], shuffled: false };
    });
  }

  private lookup(sessionId: string): BlackjackGame {
    if (typeof sessionId !== 'string' || !sessionId.trim()) {
      throw new BadRequestException('A session ID is required.');
    }
    const session = this.sessions.get(sessionId);
    if (!session || session.expiresAt <= Date.now()) {
      this.sessions.delete(sessionId);
      throw new NotFoundException('This practice session expired. Start a new session to continue.');
    }
    return session.game;
  }

  private run(
    sessionId: string,
    game: BlackjackGame,
    operation: (game: BlackjackGame) => RoundResponse,
  ): SessionResponse {
    let result: RoundResponse;
    try {
      result = operation(game);
    } catch (error) {
      if (!(error instanceof GameError)) throw error;
      if (error.kind === 'input') throw new BadRequestException(error.message);
      throw new ConflictException(error.message);
    }

    // Evict idle games first, then the least recently used game if at capacity.
    const now = Date.now();
    this.sessions.delete(sessionId);
    for (const [id, session] of this.sessions) {
      if (session.expiresAt > now && this.sessions.size < MAX_SESSIONS) break;
      this.sessions.delete(id);
    }
    this.sessions.set(sessionId, { game, expiresAt: now + IDLE_LIMIT_MS });
    return { sessionId, ...result };
  }
}
