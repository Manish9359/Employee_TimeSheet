const BASE_URL = '/api';

class ApiClient {
  constructor() {
    this.accessToken = localStorage.getItem('access_token') || null;
    this.refreshToken = localStorage.getItem('refresh_token') || null;
  }

  setTokens(access, refresh) {
    this.accessToken = access;
    this.refreshToken = refresh;
    if (access) {
      localStorage.setItem('access_token', access);
    } else {
      localStorage.removeItem('access_token');
    }
    if (refresh) {
      localStorage.setItem('refresh_token', refresh);
    } else {
      localStorage.removeItem('refresh_token');
    }
  }

  async request(url, options = {}) {
    options.headers = options.headers || {};
    
    // Inject Authorization header if token exists
    if (this.accessToken) {
      options.headers['Authorization'] = `Bearer ${this.accessToken}`;
    }

    // Auto convert object payload to JSON
    if (options.body && typeof options.body === 'object' && !(options.body instanceof FormData)) {
      options.headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(options.body);
    }

    let response = await fetch(`${BASE_URL}${url}`, options);

    // If unauthorized, attempt token refresh
    if (response.status === 401 && this.refreshToken) {
      try {
        const refreshResponse = await fetch(`${BASE_URL}/auth/refresh/`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refresh: this.refreshToken }),
        });

        if (refreshResponse.ok) {
          const refreshData = await refreshResponse.json();
          this.setTokens(refreshData.access, refreshData.refresh || this.refreshToken);
          
          // Re-attempt original request
          options.headers['Authorization'] = `Bearer ${this.accessToken}`;
          response = await fetch(`${BASE_URL}${url}`, options);
        } else {
          // If refresh fails, log out
          this.setTokens(null, null);
          window.dispatchEvent(new Event('auth-logout'));
        }
      } catch (err) {
        this.setTokens(null, null);
        window.dispatchEvent(new Event('auth-logout'));
      }
    }

    return response;
  }

  async get(url, options = {}) {
    return this.request(url, { ...options, method: 'GET' });
  }

  async post(url, body, options = {}) {
    return this.request(url, { ...options, method: 'POST', body });
  }

  async put(url, body, options = {}) {
    return this.request(url, { ...options, method: 'PUT', body });
  }

  async patch(url, body, options = {}) {
    return this.request(url, { ...options, method: 'PATCH', body });
  }

  async delete(url, options = {}) {
    return this.request(url, { ...options, method: 'DELETE' });
  }
}

export const api = new ApiClient();
export default api;
