// Data model from docs/careeros-spec.md §6. Pure types: no runtime code.

export type Level = 0 | 1 | 2 | 3; // none, basics, comfortable, strong
export type Branch = 'CSE' | 'CSE-AIML' | 'CSE-DS' | 'IT' | 'ECE' | 'EEE' | 'MECH' | 'CIVIL';
export type Interest = 'visual' | 'systems' | 'data' | 'hardware' | 'security' | 'people';
export type Value = 'stability' | 'creativity' | 'impact' | 'earning';
export type Year = 1 | 2 | 3 | 4;

export const BRANCHES: readonly Branch[] = ['CSE', 'CSE-AIML', 'CSE-DS', 'IT', 'ECE', 'EEE', 'MECH', 'CIVIL'];
export const INTERESTS: readonly Interest[] = ['visual', 'systems', 'data', 'hardware', 'security', 'people'];

export interface Profile {
  name: string; // first name only, max 40 chars
  year: Year;
  branch: Branch;
  hoursPerWeek: number; // 2–20
  interests: Record<Interest, number>; // 0–1, from quiz
  values: Value[]; // top 2 from quiz
  skills: Record<string, Level>; // skillId → level
}

export interface Role {
  id: string;
  title: string;
  blurb: string;
  interests: Record<Interest, number>;
  values: Value[];
  branchFit: Partial<Record<Branch, number>>; // 0–1, missing = 0.5
  skills: { id: string; need: Level }[];
}

export interface Resource {
  title: string;
  url: string;
  free: boolean;
}

export interface Skill {
  id: string;
  name: string;
  prereqs: string[];
  hoursPerLevel: number;
  resources: Resource[];
}

export interface Milestone {
  title: string;
  hours: number;
}

export interface Project {
  id: string;
  title: string;
  skills: string[];
  difficulty: 1 | 2 | 3;
  milestones: Milestone[];
}

export type OpportunityType = 'hackathon' | 'internship' | 'contest' | 'program' | 'course';

export interface Opportunity {
  id: string;
  title: string;
  org: string;
  type: OpportunityType;
  url: string;
  deadline: string | null; // ISO date
  recurring?: 'weekly' | 'monthly';
  weekday?: number; // 0 = Sunday, for weekly recurring items
  eligibility: { years: number[]; branches: Branch[] | 'any'; skills: string[] };
  illustrative: true;
}

export interface QuizQuestion {
  id: string;
  a: { label: string; adds: Interest[] };
  b: { label: string; adds: Interest[] };
}

export interface Quiz {
  questions: QuizQuestion[];
  values: { id: Value; label: string }[];
  ratedSkills: string[];
}

export type TaskKind = 'learn' | 'build' | 'apply';
export type TaskStatus = 'todo' | 'done' | 'partial' | 'missed';

export interface Task {
  id: string;
  kind: TaskKind;
  /** skillId for learn, `${projectId}#${milestoneIndex}` for build, opportunityId for apply. */
  refId: string;
  title: string;
  hours: number;
  status: TaskStatus;
  carriedOver: number;
  reason: string;
}

export interface Week {
  index: number;
  start: string; // ISO date
  tasks: Task[];
  checkedIn: boolean;
  completion: number; // 0–1, hours-weighted
  capacity: number; // hours available when the week was planned
  changes?: string[]; // what changed from last week, shown to the student and the coach
  /** An exam week: one small task, the streak is paused and the load is left alone. */
  exam?: boolean;
}

export interface Catalog {
  roles: Role[];
  skills: Skill[];
  projects: Project[];
  opportunities: Opportunity[];
}

/** A multiple-choice question. options[0] is the correct answer; options are shuffled at display time. */
export interface Question {
  id: string;
  skill: string;
  q: string;
  options: [string, string, string, string];
  why: string;
}

export interface QuizAttempt {
  skillId: string;
  date: string;
  score: number;
  total: number;
}

export interface DailyAnswer {
  date: string;
  correct: boolean;
}

export type MotionPref = 'system' | 'reduce';
export type TextSize = 'normal' | 'large';

export interface AppState {
  version: 1;
  profile: Profile | null;
  targetRoleId: string | null;
  activeProjectId: string | null;
  nextMilestone: number; // 0-based index into active project
  finishedProjects: string[];
  loadFactor: number; // starts 1.0
  weeks: Week[];
  savedOpportunities: string[];
  freezesLeft: number;
  completionLog: string[]; // ISO dates, one per finished task
  /** skillId → ISO date the skill quiz was last passed. */
  verified: Record<string, string>;
  /** Recent quiz attempts, newest last (capped). */
  quizLog: QuizAttempt[];
  /** One entry per day the daily question was answered. */
  dailyLog: DailyAnswer[];
  /** Gemini text cached per item, so each explanation is generated once. */
  aiCache: Record<string, string>;
  /** Upcoming exam dates (ISO), so check-in can suggest an exam week. */
  examDates: string[];
  settings: { motion: MotionPref; textSize: TextSize };
}
