import { useApi } from '../hooks/useApi';
import { getProfile, getProject, getProjects, getSkills } from './api';

/** Shared profile query: every caller shares one request and one cached result. */
export const useProfile = () => useApi('profile', getProfile);

/** Published skills in sort_order. */
export const useSkills = () => useApi('skills', getSkills);

/** Published projects in sort_order, shared by the home section, index and detail pages. */
export const useProjects = () => useApi('projects', getProjects);

/** One project by slug. */
export const useProject = (slug) => useApi(`project:${slug}`, (signal) => getProject(slug, signal));

/** True when a request failed with HTTP 404. */
export const isNotFound = (error) => error?.response?.status === 404;
