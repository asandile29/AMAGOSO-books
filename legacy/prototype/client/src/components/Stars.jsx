import { useState } from 'react';

function Star({ fill }) {
  // fill: 0..1
  const id = `g${Math.round(fill * 100)}`;
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <defs>
        <linearGradient id={id} className="star-half-def">
          <stop offset={`${fill * 100}%`} stopOpacity="1" />
          <stop offset={`${fill * 100}%`} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path
        d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4 6.1 20.5l1.2-6.5L2.5 9.4l6.6-.9z"
        className={fill >= 1 ? 'star-full' : 'star-empty'}
        fill={fill > 0 && fill < 1 ? `url(#${id})` : undefined}
        style={fill > 0 && fill < 1 ? { fill: `url(#${id})` } : undefined}
      />
    </svg>
  );
}

export default function Stars({ value = 0, size = 'md', interactive = false, onChange }) {
  const [hover, setHover] = useState(0);
  const shown = hover || value;
  const cls = `stars${size === 'lg' ? ' lg' : ''}${size === 'sm' ? ' sm' : ''}${interactive ? ' interactive' : ''}`;
  return (
    <span className={cls} role={interactive ? 'radiogroup' : undefined} aria-label={`${value} out of 5 stars`} style={size === 'sm' ? { '--s': '12px' } : undefined}>
      {[1, 2, 3, 4, 5].map((n) => {
        const fill = Math.max(0, Math.min(1, shown - (n - 1)));
        const star = <Star fill={fill} />;
        if (!interactive) return <span key={n} style={size === 'sm' ? { display: 'inline-flex', width: 12, height: 12 } : undefined}>{star}</span>;
        return (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={value === n}
            aria-label={`${n} star${n > 1 ? 's' : ''}`}
            onMouseEnter={() => setHover(n)}
            onMouseLeave={() => setHover(0)}
            onClick={() => onChange?.(n)}
          >
            {star}
          </button>
        );
      })}
    </span>
  );
}
