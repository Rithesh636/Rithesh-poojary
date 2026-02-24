import { Bell } from 'lucide-react';
import { useEffect, useState } from 'react';
import { AlertModal } from './components/AlertModal';
import { PineWorkspace } from './components/PineWorkspace';
import { PriceChart } from './components/PriceChart';

export function App() {
  const [showModal, setShowModal] = useState(false);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const ws = new WebSocket('ws://localhost:8787/notifications');
    ws.onmessage = (event) => {
      const payload = JSON.parse(event.data) as { message: string };
      setNotice(payload.message);
      const audio = new Audio('https://actions.google.com/sounds/v1/alarms/beep_short.ogg');
      audio.play().catch(() => undefined);
      setTimeout(() => setNotice(''), 6000);
    };
    return () => ws.close();
  }, []);

  return (
    <main className="app-shell">
      <header className="toolbar">
        <h1>Personal Supercharts</h1>
        <button className="alert-button" onClick={() => setShowModal(true)}>
          <Bell size={16} /> Alert
        </button>
      </header>

      {notice && <div className="toast">{notice}</div>}

      <section className="chart-grid">
        <PriceChart title="BTC/USDT (BingX)" stream="btc" />
        <PriceChart title="XAU/USD (Oanda)" stream="xau" />
      </section>

      <PineWorkspace />

      <AlertModal
        open={showModal}
        onClose={() => setShowModal(false)}
        pineVariables={['Long Signal', 'Short Signal', 'RSI Overbought']}
        onSaved={() => setNotice('Alert saved successfully.')}
      />
    </main>
  );
}
