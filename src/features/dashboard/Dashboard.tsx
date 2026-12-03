import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { useApp } from '../../state/AppContext';
import { catalog } from '../../data';
import { findRole, skillName } from '../../core/lookup';
import { streakInfo } from '../../core/streaks';
import { rankOpportunities } from '../../core/opportunities';
import { appliedOpportunities } from '../../core/planner';
import { checkInDue } from '../../core/checkin';
import { formatShort } from '../../core/date';
import { constellationModel } from '../../three/constellationModel';
import { WeekCard } from './WeekCard';
import { StreakCard } from './StreakCard';
import { CoachCard } from '../coach/CoachCard';
import { QuickPlanCard } from './QuickPlanCard';
import { ReadinessCard } from './ReadinessCard';
import { DailyCard } from './DailyCard';
import { CheckIn } from '../checkin/CheckIn';
import { ArrowRight, CalendarPlus } from '../../ui/icons';
import { ConstellationCard } from './ConstellationCard';
import { DeadlinesCard } from './DeadlinesCard';
import { GapCard } from './GapCard';
import { downloadText } from '../../ui/download';
import { buildCalendar } from '../../core/calendar';
import type { Week } from '../../core/types';

/** Home screen: this week's plan, coaching, streak, constellation, deadlines and skill gaps. */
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

        <ConstellationCard model={model} roleTitle={role.title} reducedMotion={reducedMotion} levelUps={levelUps} className="a-const" />
        <DeadlinesCard deadlines={deadlines} className="a-soon" />
        <GapCard role={role} profile={profile} levelUps={levelUps} className="a-gap" />
      </div>

      <CheckIn open={checkInOpen} onClose={closeCheckIn} onAccepted={onAccepted} />
    </div>
  );
}
