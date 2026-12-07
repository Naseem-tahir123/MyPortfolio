import axios from 'axios';

const DEV_FALLBACK_URL = "http://localhost:8000/api/v1";
// In production the frontend and API share one origin through the vercel.json
// rewrite, so a relative base works and cookies stay same-site.
const PROD_DEFAULT_URL = "/api/v1";
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || import.meta.env.VITE_API_URL;

if (!API_BASE_URL && !import.meta.env.PROD) {
    console.warn(
        `VITE_API_BASE_URL is not set. Falling back to ${DEV_FALLBACK_URL} for development.`
    );
}

const resolvedBaseUrl = API_BASE_URL || (import.meta.env.PROD ? PROD_DEFAULT_URL : DEV_FALLBACK_URL);

// Create a base Axios instance
const api = axios.create({
    baseURL: resolvedBaseUrl,
});

// Public profile singleton (name, headline, about, contact links).
// `signal` is an AbortSignal so callers can cancel on unmount.
export const getProfile = async (signal) => {
    const response = await api.get('/profile', { signal });
    return response.data;
};

// Published skills in sort_order.
export const getSkills = async (signal) => {
    const response = await api.get('/skills', { signal });
    return response.data;
};


// Published projects in sort_order.
export const getProjects = async (signal) => {
    const response = await api.get('/projects', { signal });
    return response.data;
};

// One published project by slug. Unknown slugs and drafts reject with a 404.
export const getProject = async (slug, signal) => {
    const response = await api.get(`/projects/${encodeURIComponent(slug)}`, { signal });
    return response.data;
};

// Function to ask question to AI Assistant
export const askAI = async (question, history = []) => {
    const response = await api.post('/chat', {
        question,
        history
    });
    return response.data;
}

export default api;
