import React from 'react';
import {
  Award,
  Flame,
  MessageSquare,
  Shield,
  Sparkles,
  Star,
  Target,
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
  { id: 'sparkles', label: 'Étincelle' },
  { id: 'target', label: 'Cible' },
  { id: 'flame', label: 'Flamme' },
  { id: 'star', label: 'Étoile' },
  { id: 'zap', label: 'Éclair' },
  { id: 'shield', label: 'Bouclier' },
  { id: 'message-square', label: 'Avis' },
  { id: 'vote', label: 'Vote' },
];

export const BadgeIcon: React.FC<BadgeIconProps> = ({ icon = 'award', size = 18, className, style }) => {
  switch (icon) {
    case 'trophy':
      return <Trophy size={size} className={className} style={style} />;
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
    case 'shield':
      return <Shield size={size} className={className} style={style} />;
    case 'message-square':
      return <MessageSquare size={size} className={className} style={style} />;
    case 'vote':
      return <Vote size={size} className={className} style={style} />;
    case 'award':
    default:
      return <Award size={size} className={className} style={style} />;
  }
};
