import React, { useState, useEffect, useMemo } from 'react';
import { adminService } from '../../api/services';
import {
  Shield,
  Smartphone,
  Globe,
  Activity,
  AlertTriangle,
  CheckCircle,
  XCircle,
  Search,
  PowerOff,
} from 'lucide-react';
import { cn } from '../../lib/utils';

export const AdminSecurity: React.FC = () => {
  const [securityData, setSecurityData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [activeTab, setActiveTab] = useState<'devices' | 'ips'>('devices');
  const [searchTerm, setSearchTerm] = useState('');
  const [revokingId, setRevokingId] = useState<string | null>(null);

  useEffect(() => {
    loadSecurityData();
  }, []);

  const loadSecurityData = async () => {
    try {
      setLoading(true);
      setError('');
      const data = await adminService.getSecurityData();
      setSecurityData(data);
    } catch (err: any) {
      setError(err.message || 'Erreur lors du chargement des données de sécurité');
    } finally {
      setLoading(false);
    }
  };

  const handleRevokeDevice = async (deviceId: string) => {
    try {
      setRevokingId(deviceId);
      setFeedback('');
      setError('');
      await adminService.revokeDevice(deviceId);
      setSecurityData((prev: any) => {
        if (!prev) return prev;
        return {
          ...prev,
          devices: (prev.devices || []).map((d: any) =>
            d.id === deviceId ? { ...d, active: false } : d,
          ),
        };
      });
      setFeedback('Appareil révoqué avec succès.');
    } catch (err: any) {
      setError(err.message || 'Impossible de révoquer cet appareil');
    } finally {
      setRevokingId(null);
    }
  };

  const formatDate = (dateString: string) => {
    if (!dateString) return '-';
    const date = new Date(dateString);
    return date.toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const filteredDevices = useMemo(() => {
    const devices = securityData?.devices || [];
    const q = searchTerm.trim().toLowerCase();
    if (!q) return devices;
    return devices.filter(
      (d: any) =>
        (d.user || '').toLowerCase().includes(q) ||
        (d.name || '').toLowerCase().includes(q) ||
        (d.os || '').toLowerCase().includes(q) ||
        (d.browser || '').toLowerCase().includes(q) ||
        (d.ip_address || '').toLowerCase().includes(q),
    );
  }, [securityData, searchTerm]);

  const filteredIps = useMemo(() => {
    const ips = securityData?.ips || [];
    const q = searchTerm.trim().toLowerCase();
    if (!q) return ips;
    return ips.filter(
      (ip: any) =>
        (ip.user || '').toLowerCase().includes(q) ||
        (ip.ip || '').toLowerCase().includes(q) ||
        (ip.device_id || '').toLowerCase().includes(q),
    );
  }, [securityData, searchTerm]);

  if (loading) {
    return (
      <div className="space-y-6" aria-busy="true" aria-label="Chargement sécurité">
        <div className="h-12 w-72 bg-[#161f33] rounded-lg animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-24 bg-[#0f1524] border border-[#1e293b] rounded-xl animate-pulse" />
          ))}
        </div>
        <div className="h-80 bg-[#0f1524] border border-[#1e293b] rounded-xl animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#1e293b]">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#f8fafc]">
            Sécurité & sessions
          </h1>
          <p className="text-[#94a3b8] text-sm mt-1">
            Surveillance des appareils connectés, adresses IP et révocation de sessions.
          </p>
        </div>
        <button
          type="button"
          onClick={loadSecurityData}
          className="px-4 py-2.5 bg-[#7c3aed] hover:bg-[#6d28d9] text-white rounded-xl inline-flex items-center justify-center gap-2 transition-colors text-sm font-semibold shadow-md shadow-[#7c3aed]/20 whitespace-nowrap shrink-0"
        >
          <Activity size={15} />
          <span>Actualiser</span>
        </button>
      </header>

      {error && (
        <div role="alert" className="bg-red-500/10 border border-red-500/25 text-red-400 px-4 py-3 rounded-xl text-sm font-medium">
          {error}
        </div>
      )}

      {feedback && (
        <div role="status" className="bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 px-4 py-3 rounded-xl text-sm font-medium">
          {feedback}
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#0f1524] p-5 rounded-xl border border-[#1e293b] flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-[#94a3b8]">Total appareils</p>
            <p className="text-2xl sm:text-3xl font-bold text-white mt-1 font-mono tabular-nums">
              {securityData?.devices?.length || 0}
            </p>
          </div>
          <Smartphone className="text-[#a78bfa]" size={18} />
        </div>

        <div className="bg-[#0f1524] p-5 rounded-xl border border-[#1e293b] flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-[#94a3b8]">Appareils actifs</p>
            <p className="text-2xl sm:text-3xl font-bold text-emerald-400 mt-1 font-mono tabular-nums">
              {securityData?.devices?.filter((d: any) => d.active).length || 0}
            </p>
          </div>
          <CheckCircle className="text-emerald-400" size={18} />
        </div>

        <div className="bg-[#0f1524] p-5 rounded-xl border border-[#1e293b] flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-[#94a3b8]">Adresses IP</p>
            <p className="text-2xl sm:text-3xl font-bold text-white mt-1 font-mono tabular-nums">
              {securityData?.ips?.length || 0}
            </p>
          </div>
          <Globe className="text-amber-400" size={18} />
        </div>

        <div className="bg-[#0f1524] p-5 rounded-xl border border-[#1e293b] flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-[#94a3b8]">Utilisateurs uniques</p>
            <p className="text-2xl sm:text-3xl font-bold text-white mt-1 font-mono tabular-nums">
              {
                new Set([
                  ...(securityData?.devices?.map((d: any) => d.user) || []),
                  ...(securityData?.ips?.map((i: any) => i.user) || []),
                ]).size
              }
            </p>
          </div>
          <Shield className="text-[#a78bfa]" size={18} />
        </div>
      </div>

      {/* Tabs + Search */}
      <div className="bg-[#0f1524] rounded-xl border border-[#1e293b] overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 sm:px-5 py-3.5 border-b border-[#1e293b]">
          <div className="inline-flex p-1 bg-[#080b14] border border-[#1e293b] rounded-lg self-start sm:self-auto">
            <button
              type="button"
              onClick={() => setActiveTab('devices')}
              className={cn(
                'px-3.5 py-1.5 rounded-md font-semibold transition-colors text-xs inline-flex items-center gap-1.5',
                activeTab === 'devices'
                  ? 'bg-[#7c3aed] text-white'
                  : 'text-[#94a3b8] hover:text-white',
              )}
            >
              <Smartphone size={14} />
              <span>Appareils ({filteredDevices.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('ips')}
              className={cn(
                'px-3.5 py-1.5 rounded-md font-semibold transition-colors text-xs inline-flex items-center gap-1.5',
                activeTab === 'ips'
                  ? 'bg-[#7c3aed] text-white'
                  : 'text-[#94a3b8] hover:text-white',
              )}
            >
              <Globe size={14} />
              <span>Adresses IP ({filteredIps.length})</span>
            </button>
          </div>

          <div className="relative w-full sm:w-72">
            <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#64748b]" />
            <input
              type="search"
              aria-label="Rechercher un appareil ou une adresse IP"
              placeholder="Filtrer par email, IP, appareil..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3.5 py-2 bg-[#080b14] border border-[#1e293b] rounded-lg text-white text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#7c3aed]/50 placeholder:text-[#64748b]"
            />
          </div>
        </div>

        <div className="p-4 sm:p-5">
          {activeTab === 'devices' ? (
            filteredDevices.length === 0 ? (
              <p className="text-center py-8 text-sm text-[#64748b]">Aucun appareil trouvé.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr className="text-[#94a3b8] text-xs font-medium border-b border-[#1e293b]">
                      <th className="pb-3 pr-4">Utilisateur</th>
                      <th className="pb-3 pr-4 hidden sm:table-cell">Appareil</th>
                      <th className="pb-3 pr-4 hidden md:table-cell">OS / Navigateur</th>
                      <th className="pb-3 pr-4 hidden lg:table-cell">IP</th>
                      <th className="pb-3 pr-4 hidden md:table-cell">Dernière connexion</th>
                      <th className="pb-3 pr-4">Statut</th>
                      <th className="pb-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="text-[#f8fafc] text-xs sm:text-sm divide-y divide-[#1e293b]/80">
                    {filteredDevices.map((device: any) => (
                      <tr key={device.id} className="hover:bg-[#7c3aed]/[0.04]">
                        <td className="py-3.5 pr-4 font-semibold">{device.user}</td>
                        <td className="py-3.5 pr-4 hidden sm:table-cell text-[#cbd5e1]">{device.name}</td>
                        <td className="py-3.5 pr-4 hidden md:table-cell text-[#94a3b8]">
                          {[device.os, device.browser].filter(Boolean).join(' · ') || '-'}
                        </td>
                        <td className="py-3.5 pr-4 hidden lg:table-cell font-mono text-xs text-[#cbd5e1]">
                          {device.ip_address || '-'}
                        </td>
                        <td className="py-3.5 pr-4 hidden md:table-cell text-[#94a3b8] font-mono tabular-nums text-xs">
                          {formatDate(device.last_login)}
                        </td>
                        <td className="py-3.5 pr-4">
                          <div className="flex items-center gap-2 text-xs">
                            {device.active ? (
                              <span className="inline-flex items-center gap-1 text-emerald-400 font-semibold">
                                <CheckCircle size={13} />
                                Actif
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-red-400 font-semibold">
                                <XCircle size={13} />
                                Inactif
                              </span>
                            )}
                            {device.is_primary && (
                              <span className="text-[#a78bfa] font-medium">· Principal</span>
                            )}
                          </div>
                        </td>
                        <td className="py-3.5 text-right">
                          {device.active ? (
                            <button
                              type="button"
                              disabled={revokingId === device.id}
                              onClick={() => handleRevokeDevice(device.id)}
                              aria-label={`Révoquer l'appareil de ${device.user}`}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-500/10 hover:bg-red-500 text-red-400 hover:text-white border border-red-500/20 text-xs font-semibold transition-colors disabled:opacity-50"
                            >
                              <PowerOff size={13} />
                              {revokingId === device.id ? '...' : 'Révoquer'}
                            </button>
                          ) : (
                            <span className="text-xs text-[#64748b]">Révoqué</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          ) : filteredIps.length === 0 ? (
            <p className="text-center py-8 text-sm text-[#64748b]">Aucune adresse IP trouvée.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="text-[#94a3b8] text-xs font-medium border-b border-[#1e293b]">
                    <th className="pb-3 pr-4">Utilisateur</th>
                    <th className="pb-3 pr-4">Adresse IP</th>
                    <th className="pb-3 pr-4 hidden sm:table-cell">Date d&apos;enregistrement</th>
                    <th className="pb-3 hidden md:table-cell">Device ID</th>
                  </tr>
                </thead>
                <tbody className="text-[#f8fafc] text-xs sm:text-sm divide-y divide-[#1e293b]/80">
                  {filteredIps.map((ip: any) => (
                    <tr key={ip.id} className="hover:bg-[#7c3aed]/[0.04]">
                      <td className="py-3.5 pr-4 font-semibold">{ip.user}</td>
                      <td className="py-3.5 pr-4 font-mono text-xs text-[#c4b5fd]">{ip.ip}</td>
                      <td className="py-3.5 pr-4 hidden sm:table-cell text-[#94a3b8] font-mono tabular-nums text-xs">
                        {formatDate(ip.created_at)}
                      </td>
                      <td className="py-3.5 font-mono text-xs text-[#94a3b8] hidden md:table-cell">
                        {ip.device_id || '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <div className="bg-[#7c3aed]/10 border border-[#7c3aed]/25 rounded-xl p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <AlertTriangle className="text-[#a78bfa] shrink-0 mt-0.5" size={17} />
          <div>
            <h3 className="text-white text-sm font-semibold mb-0.5">Journalisation & contrôle des accès</h3>
            <p className="text-[#94a3b8] text-xs sm:text-sm leading-relaxed">
              Chaque appareil et adresse IP associés à une connexion est enregistré automatiquement. Vous pouvez révoquer l&apos;accès d&apos;un appareil actif à tout moment depuis ce tableau.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
