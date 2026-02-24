import { useEffect, useRef, useState } from 'react';

const starterCode = `//@version=5
indicator("Dual Market Strategy", overlay=true)
fast = ta.ema(close, 10)
slow = ta.ema(close, 20)
longSignal = ta.crossover(fast, slow)
shortSignal = ta.crossunder(fast, slow)
`;

export function PineWorkspace() {
  const editorHostRef = useRef<HTMLDivElement | null>(null);
  const [activeTab, setActiveTab] = useState<'Pine Editor' | 'Strategy Tester' | 'Alert Log'>('Pine Editor');

  useEffect(() => {
    if (activeTab !== 'Pine Editor' || !editorHostRef.current) return;
    let editorInstance: { dispose: () => void } | undefined;

    import('monaco-editor').then((monaco) => {
      editorInstance = monaco.editor.create(editorHostRef.current!, {
        value: starterCode,
        language: 'javascript',
        theme: 'vs-dark',
        minimap: { enabled: false },
        automaticLayout: true
      });
    });

    return () => editorInstance?.dispose();
  }, [activeTab]);

  return (
    <section className="workspace">
      <div className="tab-header">
        {['Pine Editor', 'Strategy Tester', 'Alert Log'].map((tab) => (
          <button
            key={tab}
            className={tab === activeTab ? 'active-tab' : ''}
            onClick={() => setActiveTab(tab as typeof activeTab)}
          >
            {tab}
          </button>
        ))}
      </div>
      {activeTab === 'Pine Editor' && <div ref={editorHostRef} className="editor-area" />}
      {activeTab === 'Strategy Tester' && <div className="panel-copy">Backtest summary and PnL metrics will appear here.</div>}
      {activeTab === 'Alert Log' && <div className="panel-copy" id="alert-log">Waiting for trigger events...</div>}
    </section>
  );
}
