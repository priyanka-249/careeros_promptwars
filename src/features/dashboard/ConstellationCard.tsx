import { Link } from 'react-router';
import type { ConstellationModel } from '../../three/constellationModel';
import { ConstellationView } from '../../three/ConstellationView';
import { ArrowUpRight } from '../../ui/icons';

interface ConstellationCardProps {
  model: ConstellationModel;
  roleTitle: string;
  reducedMotion: boolean;
  levelUps: string[];
  className?: string;
}

/** The 3D skill constellation, with a link to the accessible list view. */
export function ConstellationCard({ model, roleTitle, reducedMotion, levelUps, className }: ConstellationCardProps) {
  return (
    <section className={`card constellation-card ${className ?? ''}`} aria-labelledby="const-title">
      <div className="card__head">
        <h2 id="const-title" className="card-title">
          Skill constellation
        </h2>
        <Link to="/skills" className="link-btn">
          View as list <ArrowUpRight size={14} aria-hidden="true" />
        </Link>
      </div>
      <div className="constellation-card__stage">
        <ConstellationView model={model} reducedMotion={reducedMotion} levelUps={levelUps} />
      </div>
      <div className="constellation-card__foot">
        <p className="faint">The brighter a star, the closer you are to what {roleTitle} needs. Drag to turn it.</p>
      </div>
    </section>
  );
}
