import { useState, useEffect } from 'react';
import { Copy, Check, Bookmark, Cpu, Clock } from 'lucide-react';
import type { RequestLog } from '../types';
import { getStatusColor, getMethodColor, parseJson } from '../types';
import JsonViewer, { HeadersTable } from './JsonViewer';
import { requestsApi, mocksApi } from '../api/client';

interface RequestDetailProps {
  requestId: number | null;
}

type Tab = 'request' | 'response' | 'timing';

export default function RequestDetail({ requestId }: RequestDetailProps) {
  const [log, setLog] = useState<RequestLog | null>(null);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<Tab>('response');
  const [copied, setCopied] = useState(false);
  const [showSaveMock, setShowSaveMock] = useState(false);
  const [mockName, setMockName] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  useEffect(() => {
    if (!requestId) {
      setLog(null);
      return;
    }
    setLoading(true);
    requestsApi.get(requestId)
      .then(setLog)
      .catch(() => setLog(null))
      .finally(() => setLoading(false));
  }, [requestId]);

  const handleCopyCurl = async () => {
    if (!requestId) return;
    try {
      const { curl } = await requestsApi.getCurl(requestId);
      await navigator.clipboard.writeText(curl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleSaveMock = async () => {
    if (!log || !mockName.trim()) return;
    setSaving(true);
    try {
      await mocksApi.fromRequest(log.id, mockName, '200 OK');
      setSaveSuccess(true);
      setShowSaveMock(false);
      setMockName('');
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch {
      // ignore
    } finally {
      setSaving(false);
    }
  };

  if (!requestId) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-slate-600">
        <div className="text-4xl mb-3">👆</div>
        <p className="text-sm">Select a request to view details</p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="w-6 h-6 border-2 border-cyan-500/30 border-t-cyan-500 rounded-full animate-spin" />
      </div>
    );
  }

  if (!log) {
    return (
      <div className="flex items-center justify-center h-full text-slate-500 text-sm">
        Request not found
      </div>
    );
  }

  const statusColor = getStatusColor(log.response_status);
  const methodColor = getMethodColor(log.method);
  const requestHeaders = parseJson(log.request_headers) as Record<string, string> || {};
  const responseHeaders = parseJson(log.response_headers) as Record<string, string> || {};

  return (
    <div className="flex flex-col h-full">
      {/* Header bar */}
      <div className="px-4 py-3 border-b border-slate-800 bg-slate-900/50">
        <div className="flex items-center gap-2 mb-2">
          <span className={`px-2 py-0.5 rounded text-xs font-bold font-mono ${methodColor}`}>
            {log.method}
          </span>
          {log.response_status && (
            <span className={`text-sm font-bold font-mono status-${statusColor}`}>
              {log.response_status}
            </span>
          )}
          {log.duration_ms !== null && (
            <span className="text-xs text-slate-400">{log.duration_ms}ms</span>
          )}
          {log.is_mocked === 1 && (
            <span className="px-2 py-0.5 rounded text-xs font-bold bg-emerald-500/20 text-emerald-400">
              MOCKED
            </span>
          )}
          <div className="flex-1" />
          {saveSuccess && (
            <span className="text-xs text-emerald-400 flex items-center gap-1">
              <Check size={12} /> Saved!
            </span>
          )}
          <button
            onClick={() => setShowSaveMock(true)}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-400 text-xs transition-colors"
          >
            <Bookmark size={12} />
            Save as Mock
          </button>
          <button
            onClick={handleCopyCurl}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-300 text-xs transition-colors"
          >
            {copied ? <Check size={12} className="text-green-400" /> : <Copy size={12} />}
            {copied ? 'Copied!' : 'cURL'}
          </button>
        </div>
        <p className="text-xs font-mono text-slate-300 break-all">{log.url}</p>
      </div>

      {/* Save Mock Dialog */}
      {showSaveMock && (
        <div className="mx-4 mt-3 p-3 bg-slate-800 border border-slate-700 rounded-lg">
          <p className="text-xs font-medium text-slate-200 mb-2">Save as Mock</p>
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Rule name (e.g. Get User API)"
              value={mockName}
              onChange={(e) => setMockName(e.target.value)}
              className="flex-1 bg-slate-900 border border-slate-600 text-slate-200 text-xs rounded px-2 py-1.5 focus:outline-none focus:ring-1 focus:ring-cyan-500 placeholder:text-slate-600"
              autoFocus
            />
            <button
              onClick={handleSaveMock}
              disabled={saving || !mockName.trim()}
              className="px-3 py-1.5 bg-cyan-600 hover:bg-cyan-500 text-white text-xs rounded transition-colors disabled:opacity-50"
            >
              Save
            </button>
            <button
              onClick={() => setShowSaveMock(false)}
              className="px-3 py-1.5 bg-slate-700 hover:bg-slate-600 text-slate-300 text-xs rounded transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex border-b border-slate-800 px-4 pt-2">
        {(['response', 'request', 'timing'] as Tab[]).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-3 py-2 text-xs font-medium capitalize transition-colors border-b-2 mr-1
              ${activeTab === tab
                ? 'border-cyan-500 text-cyan-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Tab content */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {activeTab === 'response' && (
          <>
            <Section title="Response Headers">
              <HeadersTable headers={responseHeaders} />
            </Section>
            <Section title="Response Body">
              <JsonViewer data={parseJson(log.response_body) ?? log.response_body} />
            </Section>
          </>
        )}

        {activeTab === 'request' && (
          <>
            <Section title="Request Headers">
              <HeadersTable headers={requestHeaders} />
            </Section>
            {log.request_body && (
              <Section title="Request Body">
                <JsonViewer data={parseJson(log.request_body) ?? log.request_body} />
              </Section>
            )}
          </>
        )}

        {activeTab === 'timing' && (
          <TimingPanel log={log} />
        )}
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">{title}</p>
      {children}
    </div>
  );
}

function TimingPanel({ log }: { log: RequestLog }) {
  const total = log.duration_ms || 0;
  const ttfb = log.ttfb_ms || 0;
  const connect = log.connect_ms || 0;
  const dns = log.dns_ms || 0;
  const transfer = Math.max(0, total - ttfb);

  const bars = [
    { label: 'DNS Lookup', value: dns, color: 'bg-purple-500' },
    { label: 'TCP Connect', value: connect - dns, color: 'bg-blue-500' },
    { label: 'TTFB', value: ttfb - connect, color: 'bg-cyan-500' },
    { label: 'Transfer', value: transfer, color: 'bg-emerald-500' },
  ].filter((b) => b.value > 0);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Clock size={14} className="text-cyan-400" />
        <span className="text-sm font-semibold text-slate-200">Total: {total}ms</span>
      </div>

      {total > 0 ? (
        <div>
          {/* Visual timeline */}
          <div className="w-full h-5 rounded overflow-hidden flex mb-3">
            {bars.map((bar) => (
              <div
                key={bar.label}
                className={`${bar.color} h-full`}
                style={{ width: `${(bar.value / total) * 100}%` }}
                title={`${bar.label}: ${bar.value}ms`}
              />
            ))}
          </div>

          {/* Legend */}
          <div className="space-y-2">
            {bars.map((bar) => (
              <div key={bar.label} className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2">
                  <div className={`w-3 h-3 rounded-sm ${bar.color}`} />
                  <span className="text-slate-400">{bar.label}</span>
                </div>
                <span className="font-mono text-slate-300">{bar.value}ms</span>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <p className="text-sm text-slate-500 italic">No timing data available</p>
      )}

      <div className="pt-2 border-t border-slate-800 space-y-1 text-xs">
        <div className="flex justify-between">
          <span className="text-slate-500">Time</span>
          <span className="font-mono text-slate-300">{new Date(log.created_at).toLocaleString()}</span>
        </div>
        {log.session_id && (
          <div className="flex justify-between">
            <span className="text-slate-500">Session</span>
            <span className="font-mono text-slate-300 text-[10px]">{log.session_id.slice(0, 8)}...</span>
          </div>
        )}
      </div>
    </div>
  );
}
