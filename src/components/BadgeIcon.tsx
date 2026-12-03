import React from 'react';
import {
  Award,
  CheckCircle2,
  Clock,
  Code2,
  Compass,
  Cpu,
  Crown,
  Flame,
  Globe2,
  Medal,
  MessageSquare,
  Rocket,
  Shield,
  Sparkles,
  Star,
  Target,
  Terminal,
  Trophy,
  Vote,
  Zap,
} from 'lucide-react';

interface BadgeIconProps {
  icon?: string;
  size?: number;
  className?: string;
  style?: React.CSSProperties;
}

export const BADGE_ICON_OPTIONS = [
  { id: 'award', label: 'Médaille' },
  { id: 'trophy', label: 'Trophée' },
  { id: 'crown', label: 'Couronne' },
  { id: 'medal', label: 'Insigne' },
  { id: 'target', label: 'Cible' },
  { id: 'flame', label: 'Flamme' },
  { id: 'zap', label: 'Éclair' },
  { id: 'rocket', label: 'Fusée' },
  { id: 'sparkles', label: 'Étincelle' },
  { id: 'star', label: 'Étoile' },
  { id: 'shield', label: 'Bouclier' },
  { id: 'terminal', label: 'Terminal' },
  { id: 'code', label: 'Code' },
  { id: 'cpu', label: 'CPU' },
  { id: 'compass', label: 'Boussole' },
  { id: 'clock', label: 'Chrono' },
  { id: 'globe', label: 'Globe' },
  { id: 'check-circle', label: 'Validé' },
  { id: 'message-square', label: 'Avis' },
  { id: 'vote', label: 'Vote' },
];

export const BadgeIcon: React.FC<BadgeIconProps> = ({ icon = 'award', size = 18, className, style }) => {
  switch (icon) {
    case 'trophy':
      return <Trophy size={size} className={className} style={style} />;
    case 'crown':
      return <Crown size={size} className={className} style={style} />;
    case 'medal':
      return <Medal size={size} className={className} style={style} />;
    case 'sparkles':
      return <Sparkles size={size} className={className} style={style} />;
    case 'target':
      return <Target size={size} className={className} style={style} />;
    case 'flame':
      return <Flame size={size} className={className} style={style} />;
    case 'star':
      return <Star size={size} className={className} style={style} />;
    case 'zap':
      return <Zap size={size} className={className} style={style} />;
    case 'rocket':
      return <Rocket size={size} className={className} style={style} />;
    case 'shield':
      return <Shield size={size} className={className} style={style} />;
    case 'terminal':
      return <Terminal size={size} className={className} style={style} />;
    case 'code':
      return <Code2 size={size} className={className} style={style} />;
    case 'cpu':
      return <Cpu size={size} className={className} style={style} />;
    case 'compass':
      return <Compass size={size} className={className} style={style} />;
    case 'clock':
      return <Clock size={size} className={className} style={style} />;
    case 'globe':
      return <Globe2 size={size} className={className} style={style} />;
    case 'check-circle':
      return <CheckCircle2 size={size} className={className} style={style} />;
    case 'message-square':
      return <MessageSquare size={size} className={className} style={style} />;
    case 'vote':
      return <Vote size={size} className={className} style={style} />;
    case 'award':
    default:
      return <Award size={size} className={className} style={style} />;
  }
};
