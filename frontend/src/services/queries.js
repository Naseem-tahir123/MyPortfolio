import { useApi } from '../hooks/useApi';
import { getProfile } from './api';

/** Shared profile query: every caller shares one request and one cached result. */
export const useProfile = () => useApi('profile', getProfile);
