const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

// Get auth token from localStorage
function getAuthToken(): string | null {
  return localStorage.getItem('echolive_token');
}

// Create headers with auth token if available
function createHeaders(): HeadersInit {
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
  };
  
  const token = getAuthToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  
  return headers;
}

// Generic fetch wrapper with error handling
async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const url = `${API_BASE_URL}${endpoint}`;
  
  const response = await fetch(url, {
    ...options,
    headers: {
      ...createHeaders(),
      ...options.headers,
    },
  });
  
  const data = await response.json();
  
  if (!response.ok) {
    throw new Error(data.message || 'API request failed');
  }
  
  return data;
}

// Auth API
export const authAPI = {
  async createGuest(displayName: string) {
    return apiRequest<{
      token: string;
      user: { id: string; displayName: string };
    }>('/auth/guest', {
      method: 'POST',
      body: JSON.stringify({ displayName }),
    });
  },
  
  async verifyToken() {
    return apiRequest<{
      valid: boolean;
      user: { id: string; displayName: string };
    }>('/auth/verify');
  },
};

// Sessions API
export const sessionsAPI = {
  async createSession(sessionData: {
    type: 'public' | 'private' | 'mock';
    title: string;
    description?: string;
    maxParticipants?: number;
    mockConfig?: any;
  }) {
    return apiRequest<{
      session: any;
      joinLink: string;
    }>('/sessions', {
      method: 'POST',
      body: JSON.stringify(sessionData),
    });
  },
  
  async getSession(id: string, inviteCode?: string) {
    const params = inviteCode ? `?code=${inviteCode}` : '';
    return apiRequest<{
      session: any;
    }>(`/sessions/${id}${params}`);
  },
  
  async joinSession(id: string, inviteCode?: string) {
    return apiRequest<{
      ok: boolean;
      message: string;
    }>(`/sessions/${id}/join`, {
      method: 'POST',
      body: JSON.stringify({ inviteCode }),
    });
  },
  
  async generateInvite(id: string) {
    return apiRequest<{
      code: string;
      joinLink: string;
    }>(`/sessions/${id}/invite`, {
      method: 'POST',
    });
  },
  
  async endSession(id: string) {
    return apiRequest<{
      ok: boolean;
      message: string;
    }>(`/sessions/${id}`, {
      method: 'DELETE',
    });
  },
  
  async getActiveSessions() {
    return apiRequest<{
      sessions: any[];
    }>('/active-sessions');
  },
};

export default { authAPI, sessionsAPI };