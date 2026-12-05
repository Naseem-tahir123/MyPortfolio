import { invalidate, invalidateWhere } from '../hooks/useApi';

/**
 * After an admin write, drop the public queries that show the same content, so the
 * public pages fetch fresh data on their next visit in this tab.
 */
export const refreshPublicProjects = () => {
    invalidate('projects');
    invalidateWhere((key) => key.startsWith('project:'));
};

export const refreshPublicSkills = () => invalidate('skills');

export const refreshPublicProfile = () => invalidate('profile');
