import React, { useState } from 'react';
import { Search, Plus, Sparkles, Send, ArrowLeft } from 'lucide-react';
import { AI_RECENT_CHATS } from '../data/hkData';

const SUGGESTED_PROMPTS = [
  'Summarize current Hong Kong congestion hotspots',
  'Compare Cross Harbour Tunnel vs Western Harbour Crossing',
  'How does the Red Rainstorm Warning affect evening peak?',
  'Check West Kowloon Highway speed & V/C ratio',
];

function generateTdasAiReply(prompt) {
  const p = prompt.toLowerCase();
  if (p.includes('tunnel') || p.includes('harbour') || p.includes('cross')) {
    return (
      'Cross-Harbour Tunnel Comparison (Live 14:42 HKT):\n' +
      '• **Cross Harbour Tunnel (CHT)**: To Sha Tin 5.1 min (↑ 25.6%, Congested, Avg 22.8 km/h at approach); To Aberdeen 2.9 min (↓ 12.4%).\n' +
      '• **Eastern Harbour Crossing (EHC)**: To Quarry Bay 2.2 min (↓ 13.2%); To Ma Liu Shui 3.8 min (↑ 9.8%).\n' +
      '• **Western Harbour Crossing (WHC)**: To West Kowloon 2.6 min (↓ 4.1%, Free-flow, Avg 61.2 km/h).\n\n' +
      'Recommendation: Divert northbound Wan Chai / Admiralty traffic toward **Western Harbour Crossing** to save ~9 minutes.'
    );
  }
  if (p.includes('rain') || p.includes('weather') || p.includes('evening')) {
    return (
      'Weather Impact Assessment — **Red Rainstorm Warning (56 mm/h)**:\n' +
      '• Current Territory Congestion Index: **4.4** (↑ 2.3%).\n' +
      '• Historical rainfall models indicate evening peak (17:00–19:00 HKT) congestion will build 25 minutes earlier than normal, peaking around **7.1**.\n' +
      '• Primary bottlenecks: Aberdeen Tunnel Northbound, Gloucester Road Eastbound, and Boundary Street near Waterloo Road.'
    );
  }
  if (p.includes('west kowloon')) {
    return (
      '**West Kowloon Highway (Road ID: 13085)** Status:\n' +
      '• Length: 7.2 km (57 monitored segments) · Speed Limit: 55 km/h\n' +
      '• Congestion Index: **5.0** (↑ 4.7%) · Average Speed: **38.4 km/h** (↑ 6.8%)\n' +
      '• V/C Ratio: **0.50** · Forecast: Improving to Slow-moving over the next 30 minutes.'
    );
  }
  return (
    'TDAS Territory-Wide Snapshot (23 Jul 2026, 14:42 HKT):\n' +
    '• **Congestion Index**: 4.4 (↑ 2.3%) | **Average Speed**: 38.4 km/h (↑ 6.0%)\n' +
    '• **Public Transport Speeds**: Bus 29.2 km/h · GMB 38.5 km/h · Taxi 33.2 km/h\n' +
    '• **Top Active Incidents**: Boundary Street Traffic Accident (High, Ongoing 1h 20m) & East Rail Line Technical Fault near Hung Hom.\n' +
    '• **Network Split**: 32.8% Slow-moving (1,207.0 km), 26.7% Congested (983.4 km), 6.6% Severely Congested (243.3 km).'
  );
}

export default function AiModeView({ onExitAiMode }) {
  const [chats, setChats] = useState(AI_RECENT_CHATS);
  const [activeChatId, setActiveChatId] = useState(null);
  const [chatSearch, setChatSearch] = useState('');
  const [inputVal, setInputVal] = useState('');

  const activeChat = chats.find((c) => c.id === activeChatId) || null;
  const filteredChats = chats.filter((c) =>
    c.title.toLowerCase().includes(chatSearch.trim().toLowerCase())
  );

  const sendMessage = (text) => {
    const clean = text.trim();
    if (!clean) return;
    const reply = generateTdasAiReply(clean);

    if (!activeChat) {
      const newChat = {
        id: `chat-${Date.now()}`,
        title: clean.length > 34 ? `${clean.slice(0, 34)}...` : clean,
        date: 'Just now',
        messages: [
          { role: 'user', text: clean },
          { role: 'assistant', text: reply },
        ],
      };
      setChats((prev) => [newChat, ...prev]);
      setActiveChatId(newChat.id);
    } else {
      setChats((prev) =>
        prev.map((c) =>
          c.id === activeChat.id
            ? {
                ...c,
                messages: [
                  ...c.messages,
                  { role: 'user', text: clean },
                  { role: 'assistant', text: reply },
                ],
              }
            : c
        )
      );
    }
    setInputVal('');
  };

  return (
    <div className="ai-mode-shell">
      {/* Left Chat History Sidebar (matching 1.1.1.0) */}
      <aside className="ai-history-panel">
        <div className="header-search-box" style={{ height: '34px' }}>
          <Search size={14} className="header-search-icon" />
          <input
            type="text"
            className="header-search-input"
            placeholder="Search chats..."
            value={chatSearch}
            onChange={(e) => setChatSearch(e.target.value)}
          />
        </div>

        <button
          type="button"
          className="ai-new-chat-btn"
          onClick={() => setActiveChatId(null)}
        >
          <Plus size={15} />
          <span>New Chat</span>
        </button>

        <div style={{ fontSize: '11.5px', fontWeight: 600, color: 'var(--text-tertiary)', marginTop: '4px' }}>
          Recent
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', overflowY: 'auto', flex: 1 }}>
          {filteredChats.map((c) => (
            <button
              key={c.id}
              type="button"
              className={`ai-chat-item ${activeChatId === c.id ? 'active' : ''}`}
              onClick={() => setActiveChatId(c.id)}
            >
              <div style={{ fontSize: '13px', fontWeight: 500, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {c.title}
              </div>
              <div style={{ fontSize: '11px', color: 'var(--text-tertiary)', marginTop: '2px' }}>
                {c.date}
              </div>
            </button>
          ))}
        </div>
      </aside>

      {/* Main Conversational Canvas */}
      <section className="ai-main-panel">
        <div className="ai-main-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 600, fontSize: '14px' }}>
            <Sparkles size={16} color="var(--primary-400)" />
            <span>AI Mode</span>
          </div>
          <button
            type="button"
            className="btn-pill-outline"
            style={{ height: '30px', fontSize: '12px' }}
            onClick={onExitAiMode}
          >
            <ArrowLeft size={13} /> Back to Map Dashboard
          </button>
        </div>

        <div className="ai-messages-area">
          {!activeChat ? (
            <div className="ai-welcome-center">
              <div className="ai-greeting">
                Good afternoon, <span>William</span>
              </div>
              <p style={{ fontSize: '13.5px', color: 'var(--text-secondary)', lineHeight: '20px' }}>
                Ask TDAS AI about live Hong Kong traffic corridors, cross-harbour journey times,
                rainstorm impact forecasts, or cross-boundary passenger volumes.
              </p>
              <div className="ai-prompt-chips">
                {SUGGESTED_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    className="ai-prompt-chip"
                    onClick={() => sendMessage(prompt)}
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            activeChat.messages.map((msg, idx) => (
              <div key={idx} className={`ai-msg ${msg.role}`}>
                {msg.text}
              </div>
            ))
          )}
        </div>

        <form
          className="ai-composer-wrap"
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage(inputVal);
          }}
        >
          <div className="ai-composer">
            <input
              type="text"
              className="ai-composer-input"
              placeholder="How can I help you today?"
              value={inputVal}
              onChange={(e) => setInputVal(e.target.value)}
            />
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '11.5px', color: 'var(--text-tertiary)' }}>
                Connected to HK TDAS Traffic Telemetry (Dummy Dataset)
              </span>
              <button type="submit" className="btn-primary" style={{ height: '32px', padding: '0 14px' }}>
                <Send size={13} /> Send
              </button>
            </div>
          </div>
        </form>
      </section>
    </div>
  );
}
