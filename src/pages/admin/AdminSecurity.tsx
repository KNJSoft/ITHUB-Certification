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
            d.id === deviceId ? { ...d, active: false } : d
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
        (d.ip_address || '').toLowerCase().includes(q)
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
        (ip.device_id || '').toLowerCase().includes(q)
    );
  }, [securityData, searchTerm]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-[#7c3aed] border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-[#7c3aed]/15 rounded-lg border border-[#7c3aed]/25">
              <Shield className="text-[#a78bfa]" size={20} />
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-white uppercase tracking-tight">
              Sécurité & Sessions
            </h1>
          </div>
          <p className="text-[#94a3b8] text-sm sm:text-base mt-1">
            Surveillance des appareils connectés, adresses IP et révocation de sessions.
          </p>
        </div>
        <button
          type="button"
          onClick={loadSecurityData}
          className="px-5 py-2.5 bg-[#7c3aed] hover:bg-[#6d28d9] text-white rounded-xl flex items-center justify-center gap-2 transition-colors text-xs font-black uppercase tracking-widest shadow-lg shadow-[#7c3aed]/20"
        >
          <Activity size={16} />
          Actualiser
        </button>
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/20 text-red-400 px-4 py-3 rounded-xl text-sm font-medium">
          {error}
        </div>
      )}

      {feedback && (
        <div className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 px-4 py-3 rounded-xl text-sm font-medium">
          {feedback}
        </div>
      )}

      {/* Stats - Violet Theme */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#0a0f1d] p-5 rounded-2xl border border-[#7c3aed25]">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[#94a3b8] text-xs font-bold uppercase tracking-wider">Total Appareils</p>
              <p className="text-2xl sm:text-3xl font-black text-white mt-1 tabular-nums">
                {securityData?.devices?.length || 0}
              </p>
            </div>
            <div className="w-11 h-11 bg-[#7c3aed]/20 border border-[#7c3aed]/30 rounded-xl flex items-center justify-center">
              <Smartphone className="text-[#a78bfa]" size={20} />
            </div>
          </div>
        </div>

        <div className="bg-[#0a0f1d] p-5 rounded-2xl border border-[#7c3aed25]">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[#94a3b8] text-xs font-bold uppercase tracking-wider">Appareils Actifs</p>
              <p className="text-2xl sm:text-3xl font-black text-white mt-1 tabular-nums">
                {securityData?.devices?.filter((d: any) => d.active).length || 0}
              </p>
            </div>
            <div className="w-11 h-11 bg-emerald-500/15 border border-emerald-500/25 rounded-xl flex items-center justify-center">
              <CheckCircle className="text-emerald-400" size={20} />
            </div>
          </div>
        </div>

        <div className="bg-[#0a0f1d] p-5 rounded-2xl border border-[#7c3aed25]">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[#94a3b8] text-xs font-bold uppercase tracking-wider">Total IP</p>
              <p className="text-2xl sm:text-3xl font-black text-white mt-1 tabular-nums">
                {securityData?.ips?.length || 0}
              </p>
            </div>
            <div className="w-11 h-11 bg-amber-500/15 border border-amber-500/25 rounded-xl flex items-center justify-center">
              <Globe className="text-amber-400" size={20} />
            </div>
          </div>
        </div>

        <div className="bg-[#0a0f1d] p-5 rounded-2xl border border-[#7c3aed25]">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[#94a3b8] text-xs font-bold uppercase tracking-wider">Utilisateurs Uniques</p>
              <p className="text-2xl sm:text-3xl font-black text-white mt-1 tabular-nums">
                {
                  new Set([
                    ...(securityData?.devices?.map((d: any) => d.user) || []),
                    ...(securityData?.ips?.map((i: any) => i.user) || []),
                  ]).size
                }
              </p>
            </div>
            <div className="w-11 h-11 bg-purple-500/20 border border-purple-500/30 rounded-xl flex items-center justify-center">
              <Shield className="text-purple-400" size={20} />
            </div>
          </div>
        </div>
      </div>

      {/* Tabs + Search */}
      <div className="bg-[#0a0f1d] rounded-2xl border border-[#7c3aed20] overflow-hidden shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 sm:px-6 pt-3 pb-3 border-b border-[#7c3aed15]">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('devices')}
              className={cn(
                'px-4 py-2.5 rounded-xl font-bold transition-colors text-xs sm:text-sm flex items-center gap-2',
                activeTab === 'devices'
                  ? 'bg-[#7c3aed] text-white shadow-lg shadow-[#7c3aed]/20'
                  : 'text-[#94a3b8] hover:text-white hover:bg-[#7c3aed15]'
              )}
            >
              <Smartphone size={15} />
              Appareils ({filteredDevices.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('ips')}
              className={cn(
                'px-4 py-2.5 rounded-xl font-bold transition-colors text-xs sm:text-sm flex items-center gap-2',
                activeTab === 'ips'
                  ? 'bg-[#7c3aed] text-white shadow-lg shadow-[#7c3aed]/20'
                  : 'text-[#94a3b8] hover:text-white hover:bg-[#7c3aed15]'
              )}
            >
              <Globe size={15} />
              Adresses IP ({filteredIps.length})
            </button>
          </div>

          <div className="relative w-full sm:w-72">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#64748b]" />
            <input
              type="text"
              aria-label="Rechercher un appareil ou une adresse IP"
              placeholder="Filtrer par email, IP, appareil..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-[#0f172a] border border-[#7c3aed20] rounded-xl text-white text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#7c3aed]/40 placeholder:text-[#64748b]"
            />
          </div>
        </div>

        <div className="p-4 sm:p-6">
          {activeTab === 'devices' ? (
            filteredDevices.length === 0 ? (
              <p className="text-center py-8 text-sm text-[#64748b]">Aucun appareil trouvé.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr className="text-[#94a3b8] text-[10px] font-black uppercase tracking-widest border-b border-[#7c3aed15]">
                      <th className="pb-3 pr-4">Utilisateur</th>
                      <th className="pb-3 pr-4 hidden sm:table-cell">Appareil</th>
                      <th className="pb-3 pr-4 hidden md:table-cell">OS / Navigateur</th>
                      <th className="pb-3 pr-4 hidden lg:table-cell">IP</th>
                      <th className="pb-3 pr-4 hidden md:table-cell">Dernière connexion</th>
                      <th className="pb-3 pr-4">Statut</th>
                      <th className="pb-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="text-[#f8fafc] text-xs sm:text-sm divide-y divide-[#7c3aed10]">
                    {filteredDevices.map((device: any) => (
                      <tr key={device.id} className="hover:bg-[#7c3aed08]">
                        <td className="py-3.5 pr-4 font-semibold">{device.user}</td>
                        <td className="py-3.5 pr-4 hidden sm:table-cell text-[#cbd5e1]">{device.name}</td>
                        <td className="py-3.5 pr-4 hidden md:table-cell text-[#94a3b8]">
                          {[device.os, device.browser].filter(Boolean).join(' · ') || '-'}
                        </td>
                        <td className="py-3.5 pr-4 hidden lg:table-cell font-mono text-xs text-[#cbd5e1]">
                          {device.ip_address || '-'}
                        </td>
                        <td className="py-3.5 pr-4 hidden md:table-cell text-[#94a3b8]">
                          {formatDate(device.last_login)}
                        </td>
                        <td className="py-3.5 pr-4">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {device.active ? (
                              <span className="inline-flex items-center gap-1 text-emerald-400 text-xs font-bold">
                                <CheckCircle size={13} />
                                Actif
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-red-400 text-xs font-bold">
                                <XCircle size={13} />
                                Inactif
                              </span>
                            )}
                            {device.is_primary && (
                              <span className="px-2 py-0.5 bg-[#7c3aed]/20 text-[#c4b5fd] text-[10px] font-bold rounded-full border border-[#7c3aed]/30">
                                Principal
                              </span>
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
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-500/10 hover:bg-red-500 text-red-400 hover:text-white border border-red-500/20 text-xs font-bold transition-colors disabled:opacity-50"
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
                  <tr className="text-[#94a3b8] text-[10px] font-black uppercase tracking-widest border-b border-[#7c3aed15]">
                    <th className="pb-3 pr-4">Utilisateur</th>
                    <th className="pb-3 pr-4">Adresse IP</th>
                    <th className="pb-3 pr-4 hidden sm:table-cell">Date d'enregistrement</th>
                    <th className="pb-3 hidden md:table-cell">Device ID</th>
                  </tr>
                </thead>
                <tbody className="text-[#f8fafc] text-xs sm:text-sm divide-y divide-[#7c3aed10]">
                  {filteredIps.map((ip: any) => (
                    <tr key={ip.id} className="hover:bg-[#7c3aed08]">
                      <td className="py-3.5 pr-4 font-semibold">{ip.user}</td>
                      <td className="py-3.5 pr-4 font-mono text-xs text-[#c4b5fd]">{ip.ip}</td>
                      <td className="py-3.5 pr-4 hidden sm:table-cell text-[#94a3b8]">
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

      <div className="bg-[#7c3aed]/10 border border-[#7c3aed]/25 rounded-2xl p-5">
        <div className="flex items-start gap-3">
          <AlertTriangle className="text-[#a78bfa] flex-shrink-0 mt-0.5" size={18} />
          <div>
            <h3 className="text-white text-sm font-bold mb-1">Journalisation & contrôle des accès</h3>
            <p className="text-[#94a3b8] text-xs sm:text-sm leading-relaxed">
              Chaque appareil et adresse IP associés à une connexion est enregistré automatiquement. Vous pouvez révoquer l'accès d'un appareil actif à tout moment depuis ce tableau.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
