import { MapPin } from 'lucide-react';

/** Named steps from low to high with a pin, so the score makes sense without knowing the numbers. */
export function ScoreScale({ score }) {
  const levels = score.levels.map((level, i) => ({ ...level, max: score.levels[i + 1]?.min ?? score.max }));
  return (
    <div className="score-scale" role="img"
      aria-label={`Score ${score.value}, from ${score.min} to ${score.max}. Level: ${score.category}.`}>
      {levels.map((level) => {
        const current = level.label === score.category;
        const position = ((score.value - level.min) / (level.max - level.min)) * 100;
        return (
          <div key={level.label} className={`level ${current ? 'current' : ''}`} style={{ flex: level.max - level.min }}>
            {current && <MapPin className="marker" size={22} fill="currentColor" stroke="#fff" style={{ left: `${position}%` }} />}
            <span className="bar" />
            <span>{level.label}</span>
          </div>
        );
      })}
    </div>
  );
}
