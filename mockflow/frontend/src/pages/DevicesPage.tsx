import { useEffect, useState } from 'react';
import { Smartphone, Plus, Wifi, WifiOff, Trash2, Edit2, QrCode, X, Check } from 'lucide-react';
import QRCode from 'react-qr-code';
import type { DeviceSession } from '../types';
import { devicesApi } from '../api/client';
import { useStore } from '../store/useStore';

export default function DevicesPage() {
  const { devices, setDevices } = useStore();
  const [loading, setLoading] = useState(true);
  const [showPairModal, setShowPairModal] = useState(false);
  const [editingDevice, setEditingDevice] = useState<DeviceSession | null>(null);
  const [newName, setNewName] = useState('');
  const [renaming, setRenaming] = useState<string | null>(null);
  const [renameInput, setRenameInput] = useState('');

  const loadDevices = async () => {
    try {
      const data = await devicesApi.list();
      setDevices(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDevices();
  }, []);

  const handleDisconnect = async (sessionId: string) => {
    if (!confirm('Disconnect this device?')) return;
    await devicesApi.disconnect(sessionId);
    setDevices(devices.filter((d) => d.session_id !== sessionId));
  };

  const handleRename = async (sessionId: string) => {
    if (!renameInput.trim()) return;
    await devicesApi.rename(sessionId, renameInput);
    setDevices(devices.map((d) => d.session_id === sessionId ? { ...d, name: renameInput } : d));
    setRenaming(null);
  };

  const onlineCount = devices.filter((d) => d.is_online).length;

  return (
    <div className="h-full flex flex-col">
      <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-900/30">
        <div>
          <h1 className="text-lg font-semibold text-slate-100">Connected Devices</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {onlineCount} online, {devices.length - onlineCount} offline
          </p>
        </div>
        <button
          onClick={() => setShowPairModal(true)}
          className="btn-primary text-sm flex items-center gap-1.5"
        >
          <Plus size={14} /> Pair New Device
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-6 py-4">
        {loading ? (
          <div className="flex items-center justify-center h-40">
            <div className="w-6 h-6 border-2 border-cyan-500/30 border-t-cyan-500 rounded-full animate-spin" />
          </div>
        ) : devices.length === 0 ? (
          <div className="text-center text-slate-500 py-16">
            <Smartphone size={48} className="mx-auto mb-3 text-slate-700" />
            <p>No devices paired yet</p>
            <p className="text-sm mt-1">Click "Pair New Device" to generate a QR code</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {devices.map((device) => (
              <DeviceCard
                key={device.session_id}
                device={device}
                onDisconnect={() => handleDisconnect(device.session_id)}
                isRenaming={renaming === device.session_id}
                renameInput={renameInput}
                onStartRename={() => {
                  setRenaming(device.session_id);
                  setRenameInput(device.name);
                }}
                onRenameChange={setRenameInput}
                onRenameConfirm={() => handleRename(device.session_id)}
                onRenameCancel={() => setRenaming(null)}
              />
            ))}
          </div>
        )}
      </div>

      {showPairModal && (
        <PairModal
          onClose={() => setShowPairModal(false)}
          onPaired={(device) => {
            setDevices([...devices, device]);
          }}
        />
      )}
    </div>
  );
}

interface DeviceCardProps {
  device: DeviceSession;
  onDisconnect: () => void;
  isRenaming: boolean;
  renameInput: string;
  onStartRename: () => void;
  onRenameChange: (v: string) => void;
  onRenameConfirm: () => void;
  onRenameCancel: () => void;
}

function DeviceCard({
  device, onDisconnect, isRenaming, renameInput,
  onStartRename, onRenameChange, onRenameConfirm, onRenameCancel
}: DeviceCardProps) {
  return (
    <div className="card p-4">
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
            device.is_online ? 'bg-emerald-500/20' : 'bg-slate-700'
          }`}>
            <Smartphone size={16} className={device.is_online ? 'text-emerald-400' : 'text-slate-500'} />
          </div>
          <div>
            {isRenaming ? (
              <div className="flex items-center gap-1">
                <input
                  value={renameInput}
                  onChange={(e) => onRenameChange(e.target.value)}
                  className="bg-slate-700 text-sm text-slate-200 rounded px-2 py-0.5 w-28 focus:outline-none"
                  autoFocus
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') onRenameConfirm();
                    if (e.key === 'Escape') onRenameCancel();
                  }}
                />
                <button onClick={onRenameConfirm} className="p-0.5 text-emerald-400 hover:text-emerald-300">
                  <Check size={12} />
                </button>
                <button onClick={onRenameCancel} className="p-0.5 text-slate-400 hover:text-slate-200">
                  <X size={12} />
                </button>
              </div>
            ) : (
              <p className="text-sm font-medium text-slate-200">{device.name}</p>
            )}
            <div className="flex items-center gap-1.5 mt-0.5">
              {device.is_online ? (
                <Wifi size={11} className="text-emerald-400" />
              ) : (
                <WifiOff size={11} className="text-slate-500" />
              )}
              <span className={`text-xs ${device.is_online ? 'text-emerald-400' : 'text-slate-500'}`}>
                {device.is_online ? 'Online' : 'Offline'}
              </span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1">
          {!isRenaming && (
            <button
              onClick={onStartRename}
              className="p-1.5 rounded hover:bg-slate-700 text-slate-500 hover:text-slate-200 transition-colors"
            >
              <Edit2 size={12} />
            </button>
          )}
          <button
            onClick={onDisconnect}
            className="p-1.5 rounded hover:bg-red-500/10 text-slate-500 hover:text-red-400 transition-colors"
          >
            <Trash2 size={12} />
          </button>
        </div>
      </div>
      <div className="text-xs text-slate-600 font-mono space-y-0.5">
        <p>ID: {device.session_id.slice(0, 8)}...</p>
        {device.last_seen && (
          <p>Last: {new Date(device.last_seen).toLocaleString()}</p>
        )}
        <p>Created: {new Date(device.created_at).toLocaleDateString()}</p>
      </div>
    </div>
  );
}

interface PairModalProps {
  onClose: () => void;
  onPaired: (device: DeviceSession) => void;
}

function PairModal({ onClose }: PairModalProps) {
  const [deviceName, setDeviceName] = useState('My iPhone');
  const [loading, setLoading] = useState(false);
  const [pairData, setPairData] = useState<{
    sessionId: string;
    wsUrl: string;
    qrCode: string;
    pairingToken: string;
  } | null>(null);

  const handleGenerateQR = async () => {
    setLoading(true);
    try {
      const data = await devicesApi.pair(deviceName);
      setPairData(data);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-md">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <QrCode size={16} className="text-cyan-400" />
            <h2 className="text-base font-semibold text-slate-100">Pair New Device</h2>
          </div>
          <button onClick={onClose} className="p-1 rounded hover:bg-slate-700 text-slate-400">
            <X size={16} />
          </button>
        </div>

        <div className="px-6 py-5 space-y-4">
          {!pairData ? (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">Device Name</label>
                <input
                  value={deviceName}
                  onChange={(e) => setDeviceName(e.target.value)}
                  className="input-field w-full"
                  placeholder="e.g. My iPhone"
                />
              </div>
              <button
                onClick={handleGenerateQR}
                disabled={loading}
                className="btn-primary w-full flex items-center justify-center gap-2"
              >
                {loading ? (
                  <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : <QrCode size={16} />}
                Generate QR Code
              </button>
              <p className="text-xs text-slate-500 text-center">
                Scan the QR code with your mobile device running the MockFlow SDK
              </p>
            </>
          ) : (
            <div className="flex flex-col items-center gap-4">
              {/* QR Code */}
              <div className="bg-white p-4 rounded-xl">
                <QRCode
                  value={JSON.stringify({ wsUrl: pairData.wsUrl, sessionId: pairData.sessionId, pairingToken: pairData.pairingToken })}
                  size={200}
                />
              </div>

              <div className="w-full space-y-2 text-xs">
                <div className="bg-slate-800 rounded-lg p-3 font-mono">
                  <p className="text-slate-500 mb-1">WSS Endpoint</p>
                  <p className="text-cyan-400 break-all">{pairData.wsUrl}</p>
                </div>
                <div className="bg-slate-800 rounded-lg p-3 font-mono">
                  <p className="text-slate-500 mb-1">Pairing Token</p>
                  <p className="text-slate-300 break-all">{pairData.pairingToken}</p>
                </div>
              </div>

              <div className="flex items-center gap-2 text-sm text-emerald-400">
                <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                Waiting for device to connect...
              </div>

              <button onClick={onClose} className="btn-secondary w-full text-sm">
                Done
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
