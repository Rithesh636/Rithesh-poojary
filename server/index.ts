import cors from 'cors';
import dotenv from 'dotenv';
import express from 'express';
import { WebSocket, WebSocketServer } from 'ws';

dotenv.config();

interface AlertConfig {
  id?: string;
  condition: string;
  frequency: 'Only Once' | 'Once Per Bar' | 'Once Per Bar Close';
  webhookEnabled: boolean;
  webhookUrl?: string;
  message?: string;
}

interface Tick {
  symbol: 'btc' | 'xau';
  price: number;
  time: number;
}

const app = express();
app.use(cors());
app.use(express.json());

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const localAlerts: AlertConfig[] = [];

const hasSupabase = Boolean(supabaseUrl && supabaseKey);

async function supabaseRequest(path: string, init?: RequestInit) {
  if (!supabaseUrl || !supabaseKey) throw new Error('Supabase not configured');
  return fetch(`${supabaseUrl}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: supabaseKey,
      Authorization: `Bearer ${supabaseKey}`,
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
      ...(init?.headers ?? {})
    }
  });
}

async function persistAlert(config: AlertConfig) {
  if (!hasSupabase) {
    localAlerts.push(config);
    return;
  }

  await supabaseRequest('alerts', {
    method: 'POST',
    body: JSON.stringify({
      condition: config.condition,
      frequency: config.frequency,
      webhook_enabled: config.webhookEnabled,
      webhook_url: config.webhookUrl,
      message: config.message
    })
  });
}

async function loadAlerts(): Promise<AlertConfig[]> {
  if (!hasSupabase) return localAlerts;

  const response = await supabaseRequest('alerts?select=*&order=created_at.desc');
  if (!response.ok) return [];

  const data = (await response.json()) as Array<Record<string, unknown>>;
  return data.map((item) => ({
    id: String(item.id),
    condition: String(item.condition),
    frequency: item.frequency as AlertConfig['frequency'],
    webhookEnabled: Boolean(item.webhook_enabled),
    webhookUrl: item.webhook_url ? String(item.webhook_url) : undefined,
    message: item.message ? String(item.message) : undefined
  }));
}

app.post('/api/alerts', async (req, res) => {
  const alert = req.body as AlertConfig;
  await persistAlert(alert);
  res.status(201).json({ ok: true });
});

app.get('/api/alerts', async (_, res) => {
  res.json(await loadAlerts());
});

const server = app.listen(8787, () => {
  console.log('Server listening on http://localhost:8787');
});

const wss = new WebSocketServer({ server });
const btcClients = new Set<WebSocket>();
const xauClients = new Set<WebSocket>();
const notificationClients = new Set<WebSocket>();
const onceTriggered = new Set<string>();

wss.on('connection', (socket, req) => {
  const path = req.url ?? '';
  if (path === '/stream/btc') btcClients.add(socket);
  if (path === '/stream/xau') xauClients.add(socket);
  if (path === '/notifications') notificationClients.add(socket);

  socket.on('close', () => {
    btcClients.delete(socket);
    xauClients.delete(socket);
    notificationClients.delete(socket);
  });
});

function broadcast(clients: Set<WebSocket>, payload: unknown) {
  const json = JSON.stringify(payload);
  clients.forEach((client) => {
    if (client.readyState === WebSocket.OPEN) client.send(json);
  });
}

function evaluateCondition(condition: string, tick: Tick) {
  if (condition === 'Long Signal') return tick.price % 2 > 1;
  if (condition === 'Short Signal') return tick.price % 2 < 1;
  return tick.price > 0;
}

async function processAlerts(tick: Tick) {
  const alerts = await loadAlerts();
  for (const alert of alerts) {
    const key = `${alert.condition}:${alert.frequency}`;
    if (alert.frequency === 'Only Once' && onceTriggered.has(key)) continue;

    if (evaluateCondition(alert.condition, tick)) {
      if (alert.frequency === 'Only Once') onceTriggered.add(key);
      broadcast(notificationClients, {
        message: `Triggered ${alert.condition} on ${tick.symbol.toUpperCase()} @ ${tick.price.toFixed(2)}`
      });

      if (alert.webhookEnabled && alert.webhookUrl) {
        await fetch(alert.webhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: alert.message || '{}'
        }).catch(() => undefined);
      }
    }
  }
}

function startBingX() {
  const ws = new WebSocket('wss://open-api-swap.bingx.com/swap-market');

  ws.on('open', () => {
    ws.send(JSON.stringify({
      id: 'btc-book',
      reqType: 'sub',
      dataType: 'BTC-USDT@lastPrice'
    }));
  });

  ws.on('message', async (raw) => {
    try {
      const packet = JSON.parse(raw.toString());
      const price = Number(packet?.data?.[0]?.p ?? packet?.data?.p);
      if (!Number.isFinite(price)) return;
      const tick: Tick = { symbol: 'btc', price, time: Math.floor(Date.now() / 1000) };
      broadcast(btcClients, { time: tick.time, value: tick.price });
      await processAlerts(tick);
    } catch {
      // Ignore malformed ping/pong payloads.
    }
  });

  ws.on('close', () => setTimeout(startBingX, 3000));
}

async function pollOanda() {
  const account = process.env.OANDA_ACCOUNT_ID;
  const token = process.env.OANDA_API_TOKEN;
  if (!account || !token) {
    const simulated = 2000 + Math.sin(Date.now() / 100000) * 10;
    const tick: Tick = { symbol: 'xau', price: simulated, time: Math.floor(Date.now() / 1000) };
    broadcast(xauClients, { time: tick.time, value: tick.price });
    await processAlerts(tick);
    return;
  }

  const response = await fetch(`https://stream-fxpractice.oanda.com/v3/accounts/${account}/pricing/stream?instruments=XAU_USD`, {
    headers: { Authorization: `Bearer ${token}` }
  });
  const reader = response.body?.getReader();
  if (!reader) return;

  const decoder = new TextDecoder();
  while (true) {
    const chunk = await reader.read();
    if (chunk.done) break;
    const lines = decoder.decode(chunk.value).split('\n').filter(Boolean);
    for (const line of lines) {
      try {
        const packet = JSON.parse(line);
        const price = Number(packet?.bids?.[0]?.price);
        if (!Number.isFinite(price)) continue;
        const tick: Tick = { symbol: 'xau', price, time: Math.floor(Date.now() / 1000) };
        broadcast(xauClients, { time: tick.time, value: tick.price });
        await processAlerts(tick);
      } catch {
        // Ignore malformed packets.
      }
    }
  }
}

startBingX();
setInterval(() => {
  pollOanda().catch(() => undefined);
}, 5000);
