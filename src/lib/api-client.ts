import axios from 'axios';

const apiClient = axios.create({
  baseURL: '/api',
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Inject x-user-id header from localStorage on every request
apiClient.interceptors.request.use((config) => {
  try {
    const raw = localStorage.getItem('finance-auth-storage');
    if (raw) {
      const parsed = JSON.parse(raw);
      const userId = parsed?.state?.user?.id;
      if (userId) {
        config.headers['x-user-id'] = userId;
      }
    }
  } catch {
    // ignore
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Handle unauthorized
    }
    return Promise.reject(error);
  }
);

export default apiClient;
