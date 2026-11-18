import { Injectable } from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import { ClientSession, Connection } from 'mongoose';

/**
 * The transaction seam the hotel services depend on (`modules.md` 2): the
 * callback may be re-run whole on a transient error, so it must not send,
 * call Stripe or write outside the session.
 */
export const TRANSACTIONS = Symbol('HotelTransactions');

export interface Transactions {
  run<T>(fn: (session: ClientSession) => Promise<T>): Promise<T>;
}

/**
 * TODO(P1): replace with TransactionRunner. Only the provider bound to
 * TRANSACTIONS changes; the services inject the interface.
 * `withTransaction` already retries TransientTransactionError and
 * UnknownTransactionCommitResult, which is all the runner adds.
 */
@Injectable()
export class TransactionStandIn implements Transactions {
  constructor(@InjectConnection() private readonly connection: Connection) {}

  async run<T>(fn: (session: ClientSession) => Promise<T>): Promise<T> {
    const session = await this.connection.startSession();
    try {
      let result!: T;
      await session.withTransaction(async () => {
        result = await fn(session);
      });
      return result;
    } finally {
      await session.endSession();
    }
  }
}
