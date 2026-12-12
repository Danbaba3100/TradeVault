import { router, json, error, requireAuth, db } from '@appdeploy/sdk';

type Holding = { symbol: string; quantity: number; averagePrice: number };
type Portfolio = { cash: number; holdings: Holding[] };
type TradeInput = {
  symbol?: unknown;
  side?: unknown;
  quantity?: unknown;
  requestId?: unknown;
};
type TradeRecord = {
  id: string;
  userId: string;
  symbol: string;
  side: 'buy' | 'sell';
  quantity: number;
  price: number;
  total: number;
  createdAt: string;
};

const STARTING_CASH = 100000;
const QUOTES: Record<string, number> = {
  AAPL: 213.25,
  NVDA: 142.8,
  MSFT: 428.76,
  TSLA: 342.15,
  BTC: 97250,
  ETH: 3642.5,
  SOL: 218.42,
  'EUR/USD': 1.0842,
  'GBP/USD': 1.2718,
  'USD/JPY': 149.82,
};

async function loadPortfolio(userId: string): Promise<Portfolio> {
  await db.tx.add('portfolios', [
    { id: userId, cash: STARTING_CASH, holdings: [] },
  ]);
  const [portfolio] = await db.get<Portfolio>('portfolios', [userId], {
    consistent: true,
  });
  if (!portfolio) throw new Error('Could not open your practice portfolio.');
  return portfolio;
}

export const handler = router({
  'GET /api/_healthcheck': [
    async () => json({ message: 'TradeVault API ready' }),
  ],
  'GET /api/portfolio': [
    requireAuth(),
    async ctx => {
      try {
        const portfolio = await loadPortfolio(ctx.user!.userId);
        return json({ portfolio });
      } catch {
        return error('Unable to load your practice portfolio.', 503);
      }
    },
  ],
  'GET /api/trades': [
    requireAuth(),
    async ctx => {
      try {
        const page = await db.list<TradeRecord>('trades', {
          limit: 50,
          appdeploy_system_id: true,
        });
        const trades = page.items
          .filter(t => t.userId === ctx.user!.userId)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
          .slice(0, 50);
        return json({ trades });
      } catch {
        return error('Unable to load practice activity.', 503);
      }
    },
  ],
  'POST /api/trades': [
    requireAuth(),
    async ctx => {
      const body = (ctx.body ?? {}) as TradeInput;
      const symbol = typeof body.symbol === 'string' ? body.symbol : '';
      const side =
        body.side === 'buy' || body.side === 'sell' ? body.side : null;
      const quantity =
        typeof body.quantity === 'number' ? body.quantity : Number.NaN;
      const requestId =
        typeof body.requestId === 'string' ? body.requestId : '';
      const price = QUOTES[symbol];

      if (
        !side ||
        !Number.isFinite(quantity) ||
        quantity <= 0 ||
        quantity > 1000000 ||
        !Number.isFinite(price) ||
        !/^[0-9a-f-]{36}$/i.test(requestId)
      ) {
        return error('Check the asset, side, quantity and order details.', 400);
      }

      const userId = ctx.user!.userId;
      try {
        const [existing] = await db.get<TradeRecord>('trades', [requestId], {
          consistent: true,
        });
        if (existing) {
          if (existing.userId !== userId)
            return error('Order reference conflict. Please try again.', 409);
          const portfolio = await loadPortfolio(userId);
          return json({ trade: existing, portfolio, replayed: true });
        }

        const portfolio = await loadPortfolio(userId);
        const total = Number((price * quantity).toFixed(8));
        const holdings = [...portfolio.holdings];
        const index = holdings.findIndex(h => h.symbol === symbol);
        const current =
          index >= 0
            ? holdings[index]
            : { symbol, quantity: 0, averagePrice: price };

        let nextCash = portfolio.cash;
        if (side === 'buy') {
          if (total > portfolio.cash)
            return error(
              'Not enough virtual cash for this practice order.',
              400
            );
          const nextQuantity = current.quantity + quantity;
          const nextAverage =
            (current.quantity * current.averagePrice + total) / nextQuantity;
          if (index >= 0)
            holdings[index] = {
              symbol,
              quantity: nextQuantity,
              averagePrice: nextAverage,
            };
          else
            holdings.push({
              symbol,
              quantity: nextQuantity,
              averagePrice: nextAverage,
            });
          nextCash = Number((portfolio.cash - total).toFixed(8));
        } else {
          if (index < 0 || current.quantity + 1e-10 < quantity)
            return error('You do not hold enough of this asset to sell.', 400);
          const remaining = Number((current.quantity - quantity).toFixed(10));
          if (remaining <= 1e-10) holdings.splice(index, 1);
          else holdings[index] = { ...current, quantity: remaining };
          nextCash = Number((portfolio.cash + total).toFixed(8));
        }

        const createdAt = new Date().toISOString();
        const trade: TradeRecord = {
          id: requestId,
          userId,
          symbol,
          side,
          quantity,
          price,
          total,
          createdAt,
        };
        const updatePortfolio = db.tx.update(
          'portfolios',
          [
            {
              id: userId,
              record: { cash: nextCash, holdings },
              if: { cash: portfolio.cash },
            },
          ],
          { patch: true }
        );
        const addTrade = db.tx.add('trades', [
          {
            id: requestId,
            userId,
            symbol,
            side,
            quantity,
            price,
            total,
            createdAt,
          },
        ]);
        await db.transact([updatePortfolio, addTrade]);
        return json({ trade, portfolio: { cash: nextCash, holdings } });
      } catch {
        return error(
          'The order could not be completed. Refresh your portfolio and try again.',
          409
        );
      }
    },
  ],
});
