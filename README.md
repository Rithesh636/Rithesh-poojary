# Personal Supercharts Platform

A TradingView-inspired personal trading platform with:

- Professional dark UI (`#131722`) and dual real-time chart layout.
- BTC/USDT feed from BingX WebSocket.
- XAU/USD feed from Oanda streaming API (with simulation fallback when credentials are missing).
- Bottom workspace tabs for Pine Editor (Monaco), Strategy Tester, and Alert Log.
- Alert creation modal (condition, frequency, webhook settings).
- Node.js headless engine that monitors streams continuously, triggers UI notifications, and sends webhook POST payloads.
- Alert persistence in Supabase (`alerts` table), with in-memory fallback.

## Quick start

```bash
npm install
npm run dev
```

Open http://localhost:5173.

## Environment variables

Create `.env`:

```bash
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
OANDA_ACCOUNT_ID=
OANDA_API_TOKEN=
```

### Supabase schema

```sql
create table if not exists alerts (
  id uuid primary key default gen_random_uuid(),
  condition text not null,
  frequency text not null,
  webhook_enabled boolean not null default false,
  webhook_url text,
  message text,
  created_at timestamptz not null default now()
);
```

## Scripts

- `npm run dev` - start web + server.
- `npm run check` - type checks.
- `npm run build` - production builds.
