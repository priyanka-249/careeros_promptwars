import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { useApp } from '../../state/AppContext';
import { catalog } from '../../data';
import { findRole, LEVEL_LABELS, skillName } from '../../core/lookup';
import { streakInfo } from '../../core/streaks';
import { rankOpportunities } from '../../core/opportunities';
import { appliedOpportunities } from '../../core/planner';
import { checkInDue } from '../../core/checkin';
import { formatShort } from '../../core/date';
import { constellationModel } from '../../three/constellationModel';
import { ConstellationView } from '../../three/ConstellationView';
import { WeekCard } from './WeekCard';
import { StreakCard } from './StreakCard';
import { CoachCard } from '../coach/CoachCard';
import { QuickPlanCard } from './QuickPlanCard';
import { ReadinessCard } from './ReadinessCard';
import { DailyCard } from './DailyCard';
import { CheckIn } from '../checkin/CheckIn';
import { ArrowRight, ArrowUpRight, CalendarPlus } from '../../ui/icons';
import { downloadText } from '../../ui/download';
import { buildCalendar } from '../../core/calendar';
import type { Week } from '../../core/types';

export default function Dashboard() {
  const { state, today, demo, reducedMotion, levelUps, setLevelUps, notice, setNotice, advanceDemoWeek } = useApp();
  const [checkInOpen, setCheckInOpen] = useState(false);
  const [openAfterSimulate, setOpenAfterSimulate] = useState(false);
  const [announce, setAnnounce] = useState('');

  const profile = state.profile!;
  const role = findRole(catalog, state.targetRoleId)!;
  const week = state.weeks[state.weeks.length - 1] as Week;
  const prevWeek = state.weeks[state.weeks.length - 2];
  const streak = useMemo(() => streakInfo(state.weeks, state.completionLog, today), [state.weeks, state.completionLog, today]);
  const model = useMemo(() => constellationModel(role, profile, catalog), [role, profile]);
  const due = checkInDue(state, today);

  const deadlines = useMemo(() => {
    const applied = appliedOpportunities(state.weeks);
    return rankOpportunities(profile, catalog.opportunities, today)
      .filter((r) => r.oneOff && !applied.has(r.opp.id))
      .sort((a, b) => a.daysLeft - b.daysLeft)
      .slice(0, 3);
  }, [profile, today, state.weeks]);

  // Demo: "Simulate next week" moves today forward, then opens the check-in.
  useEffect(() => {
    if (openAfterSimulate) {
      setOpenAfterSimulate(false);
      setCheckInOpen(true);
    }
  }, [openAfterSimulate, today]);

  const onAccepted = useCallback(
    (ups: string[]) => {
      setLevelUps(ups);
      const names = ups.map((id) => skillName(catalog, id));
      setAnnounce(names.length ? `Plan accepted. ${names.join(', ')} levelled up.` : 'Plan accepted. Your new week is ready.');
    },
    [setLevelUps],
  );
  const closeCheckIn = useCallback(() => setCheckInOpen(false), []);

  function exportCalendar() {
    const list = deadlines.filter((r) => r.dueDate).map((r) => ({ id: r.opp.id, title: r.opp.title, org: r.opp.org, date: r.dueDate!, url: r.opp.url }));
    downloadText(`careeros-week-${week.index}.ics`, buildCalendar(week, list, state.examDates, today), 'text/calendar');
    setAnnounce('Calendar file downloaded. Open it to add this week and your deadlines to your calendar.');
  }

  return (
    <div className="page">
      <div className="page-head">
        <div>
          <p className="eyebrow">
            <span className="mono">{formatShort(today)}</span>, week {week.index} toward {role.title}
          </p>
          <h1 className="dash-hello" style={{ marginTop: 8 }}>
            Hi {profile.name}<span className="accent">.</span>
          </h1>
        </div>
        <div className="btn-row">
          {demo && (
            <button
              type="button"
              className="btn"
              onClick={() => {
                advanceDemoWeek();
                setOpenAfterSimulate(true);
              }}
            >
              Simulate next week
            </button>
          )}
          <Link to="/match" className="btn btn--ghost">
            Change goal
          </Link>
          <button type="button" className="btn btn--ghost" onClick={exportCalendar}>
            <CalendarPlus size={18} aria-hidden="true" /> Add to calendar
          </button>
          <button type="button" className="btn btn--primary" onClick={() => setCheckInOpen(true)}>
            {due ? 'Check in now' : 'Check in'} <ArrowRight className="nudge" size={18} weight="bold" aria-hidden="true" />
          </button>
        </div>
      </div>

      {notice && (
        <div className="notice" role="status">
          <span>{notice}</span>
          <button type="button" className="btn btn--ghost btn--small" onClick={() => setNotice(null)}>
            Dismiss
          </button>
        </div>
      )}
      <p className="visually-hidden" aria-live="polite">
        {announce}
      </p>

      <div className="dash-grid stagger">
        <WeekCard week={week} className="a-week" />
        <CoachCard week={week} prevCompletion={prevWeek?.completion ?? 0} streak={streak.current} className="a-coach" />
        <QuickPlanCard className="a-quick" />
        <ReadinessCard className="a-ready" />
        <DailyCard className="a-daily" />
        <StreakCard info={streak} today={today} className="a-streak" />

        <section className="card constellation-card a-const" aria-labelledby="const-title">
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
            <p className="faint">The brighter a star, the closer you are to what {role.title} needs. Drag to turn it.</p>
          </div>
        </section>

        <section className="card a-soon" aria-labelledby="soon-title">
          <div className="card__head">
            <h2 id="soon-title" className="card-title">
              Closing soon
            </h2>
            <Link to="/opportunities" className="link-btn">
              All <ArrowUpRight size={14} aria-hidden="true" />
            </Link>
          </div>
          {deadlines.length === 0 ? (
            <p className="muted">No fixed deadlines coming up for you right now.</p>
          ) : (
            <ul className="deadlines">
              {deadlines.map((r) => (
                <li key={r.opp.id} className="deadline">
                  <span className={`countdown${r.urgency === 'closing-soon' ? ' countdown--soon' : ''}`}>
                    {r.daysLeft}
                    <small>day{r.daysLeft === 1 ? '' : 's'}</small>
                  </span>
                  <span>
                    <span className="deadline__title">{r.opp.title}</span>
                    <br />
                    <span className="faint">
                      {r.opp.org}, {r.status === 'eligible' ? 'you qualify' : 'a stretch'}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
          <p className="sample" style={{ marginTop: 12 }}>
            Sample listings. Check dates on the official sites.
          </p>
        </section>

        <section className="card a-gap" aria-labelledby="gap-title">
          <div className="card__head">
            <h2 id="gap-title" className="card-title">
              Where you are vs. where {role.title} needs you
            </h2>
            <Link to="/skills" className="link-btn">
              Skill map <ArrowUpRight size={14} aria-hidden="true" />
            </Link>
          </div>
          <ul className="pips-list">
            {role.skills.map((s) => {
              const level = profile.skills[s.id] ?? 0;
              const justUp = levelUps.includes(s.id);
              return (
                <li key={s.id} className="pip-row">
                  <span>{skillName(catalog, s.id)}</span>
                  <span
                    className="pips"
                    role="img"
                    aria-label={`${skillName(catalog, s.id)}: ${LEVEL_LABELS[level]}, needs ${LEVEL_LABELS[s.need]}`}
                  >
                    {Array.from({ length: s.need }, (_, i) => {
                      const have = i < level;
                      const cls = have ? (level >= s.need ? 'pip pip--done' : 'pip pip--have') : 'pip';
                      return <span key={i} className={`${cls}${justUp && i === level - 1 ? ' pip--up' : ''}`} />;
                    })}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      <CheckIn open={checkInOpen} onClose={closeCheckIn} onAccepted={onAccepted} />
    </div>
  );
}
