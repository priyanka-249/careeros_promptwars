// Icons come from Phosphor (one family, one weight convention: regular for UI,
// fill for the streak flame). Only the logo mark and the score ring are drawn
// here, as simple geometric shapes.

export {
  ArrowRight,
  ArrowUpRight,
  CalendarPlus,
  BookOpen,
  Check,
  CheckCircle,
  Gauge,
  Lightning,
  Target,
  Timer,
  Trophy,
  XCircle,
  Flame,
  Hammer,
  PaperPlaneTilt,
  ShuffleSimple,
  Snowflake,
  Sparkle,
  Star,
  X,
} from '@phosphor-icons/react';

export function LogoMark({ className = 'brand__mark' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <circle cx="16" cy="16" r="5.5" fill="#ff7438" />
      <circle cx="16" cy="16" r="12" fill="none" stroke="#efe7da" strokeOpacity="0.35" strokeWidth="1.25" />
      <circle cx="28" cy="16" r="2.4" fill="#efe7da" />
      <circle cx="7.5" cy="8" r="1.6" fill="#efe7da" fillOpacity="0.6" />
    </svg>
  );
}

export function ScoreRing({ score, size = 84 }: { score: number; size?: number }) {
  const r = (size - 10) / 2;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, score));
  return (
    <svg
      className="ring"
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-label={`Match score ${pct} out of 100`}
    >
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,245,230,0.08)" strokeWidth="6" />
      <circle
        className="ring__arc"
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke="#ff7438"
        strokeWidth="6"
        strokeLinecap="round"
        strokeDasharray={`${(pct / 100) * c} ${c}`}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
      <text x="50%" y="50%" dominantBaseline="central" textAnchor="middle" fontSize={size * 0.3}>
        {pct}
      </text>
    </svg>
  );
}
