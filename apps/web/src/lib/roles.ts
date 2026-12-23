import { ROLE_SKILLS } from "../../../../packages/resume/role-skills.js";

export const ROLES = Object.entries(ROLE_SKILLS as Record<string, { name: string; skills: string[] }>).map(([id, { name }]) => ({ id, name }));
