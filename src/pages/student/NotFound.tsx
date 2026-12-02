import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Home } from 'lucide-react';

export const NotFound: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="py-16 sm:py-24 flex items-center justify-center">
      <div className="w-full max-w-md bg-[#1e293b]/70 border border-[#334155]/80 rounded-2xl p-8 text-center">
        <div className="w-14 h-14 rounded-2xl bg-[#2563eb]/15 text-[#60a5fa] mx-auto flex items-center justify-center mb-5">
          <AlertCircle size={28} />
        </div>

        <p className="text-4xl sm:text-5xl font-bold font-mono tabular-nums text-[#f8fafc]">404</p>
        <h1 className="text-xl font-bold text-[#f8fafc] mt-2">Page introuvable</h1>
        <p className="text-sm text-[#94a3b8] mt-2">
          La page demandée n’existe pas ou a été déplacée.
        </p>

        <div className="flex flex-col sm:flex-row gap-3 justify-center mt-6">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#0b1222] hover:bg-[#334155]/60 border border-[#334155] text-[#f8fafc] text-sm font-semibold rounded-xl transition-colors whitespace-nowrap"
          >
            <ArrowLeft size={15} />
            <span>Retour</span>
          </button>

          <Link
            to="/app/dashboard"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#2563eb] hover:bg-[#1d4ed8] text-white text-sm font-semibold rounded-xl transition-colors whitespace-nowrap"
          >
            <Home size={15} />
            <span>Tableau de bord</span>
          </Link>
        </div>
      </div>
    </div>
  );
};
