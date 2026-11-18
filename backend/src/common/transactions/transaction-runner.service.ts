import { InjectConnection } from '@nestjs/mongoose';
import { Injectable } from '@nestjs/common';
import { ClientSession, Connection } from 'mongoose';

/**
 * docs/design/modules.md 2. The only place a session is opened.
 *
 * withTransaction retries TransientTransactionError and
 * UnknownTransactionCommitResult and nothing else; the callback is re-run
 * whole, so it must not send mail, call Stripe or write outside the session.
 * A guard that finds nothing must throw, never return null: a null return
 * commits an empty transaction and reads as success.
 */
@Injectable()
export class TransactionRunner {
  constructor(@InjectConnection() private readonly connection: Connection) {}

  async run<T>(fn: (session: ClientSession) => Promise<T>): Promise<T> {
    const session = await this.connection.startSession();
    try {
      let box: { value: T } | undefined;

      await session.withTransaction(async () => {
        box = { value: await fn(session) };
      });

      if (!box) {
        throw new Error('Transaction completed without running its callback.');
      }
      return box.value;
    } finally {
      await session.endSession();
    }
  }
}
