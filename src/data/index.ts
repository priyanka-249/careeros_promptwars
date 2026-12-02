import type { Catalog, Opportunity, Project, Question, Quiz, Role, Skill } from '../core/types';
import questionsJson from './skill-questions.json';
import rolesJson from './roles.json';
import skillsJson from './skills.json';
import projectsJson from './projects.json';
import opportunitiesJson from './opportunities.json';
import quizJson from './onboarding-quiz.json';

// JSON is bundled at build time (small), so there are no runtime fetches.
export const catalog: Catalog = {
  roles: rolesJson as Role[],
  skills: skillsJson as Skill[],
  projects: projectsJson as Project[],
  opportunities: opportunitiesJson as Opportunity[],
};

export const quiz = quizJson as Quiz;

/** Skill-check questions. In each, options[0] is correct; the UI shuffles them. */
export const questions = questionsJson as Question[];
