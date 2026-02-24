import { createChart, ISeriesApi, UTCTimestamp } from 'lightweight-charts';
import { useEffect, useRef } from 'react';
import { PricePoint } from '../types';

interface PriceChartProps {
  title: string;
  stream: 'btc' | 'xau';
}

export function PriceChart({ title, stream }: PriceChartProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const seriesRef = useRef<ISeriesApi<'Line'> | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    const chart = createChart(containerRef.current, {
      layout: {
        background: { color: '#131722' },
        textColor: '#B2B5BE'
      },
      width: containerRef.current.clientWidth,
      height: 340,
      grid: {
        vertLines: { color: '#1f2937' },
        horzLines: { color: '#1f2937' }
      },
      crosshair: {
        vertLine: { color: '#758696' },
        horzLine: { color: '#758696' }
      }
    });

    const series = chart.addLineSeries({ color: '#33C759', lineWidth: 2 });
    seriesRef.current = series;

    const ws = new WebSocket(`ws://localhost:8787/stream/${stream}`);
    ws.onmessage = (event) => {
      const data = JSON.parse(event.data) as PricePoint;
      series.update({ time: data.time as UTCTimestamp, value: data.value });
    };

    const observer = new ResizeObserver(() => {
      if (containerRef.current) {
        chart.applyOptions({ width: containerRef.current.clientWidth });
      }
    });

    observer.observe(containerRef.current);

    return () => {
      observer.disconnect();
      ws.close();
      chart.remove();
    };
  }, [stream]);

  return (
    <section className="chart-pane">
      <div className="pane-title">{title}</div>
      <div ref={containerRef} className="chart-container" />
    </section>
  );
}
