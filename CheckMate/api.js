// API Configuration for CheckMate
const API_BASE_URL = 'http://localhost:8000/api/v1';

// API Endpoints
const API_ENDPOINTS = {
  AUTH: {
    REGISTER: '/auth/register',
    TOKEN: '/auth/token',
  },
  FACT_CHECK: {
    VERIFY: '/fact-check/verify',
    HISTORY: '/fact-check/history',
  }
};

// Helper function to make API calls
async function apiCall(endpoint, options = {}) {
  const url = `${API_BASE_URL}${endpoint}`;
  
  // Get user token from storage
  const storage = await chrome.storage.local.get(['user']);
  const token = storage.user?.token;
  
  const defaultHeaders = {
    'Content-Type': 'application/json',
  };
  
  // Add authorization if token exists
  if (token) {
    defaultHeaders['Authorization'] = `Bearer ${token}`;
  }
  
  const config = {
    ...options,
    headers: {
      ...defaultHeaders,
      ...options.headers,
    },
  };
  
  try {
    const response = await fetch(url, config);
    
    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.message || 'API request failed');
    }
    
    return await response.json();
  } catch (error) {
    console.error('API Error:', error);
    throw error;
  }
}

// Auth API
const AuthAPI = {
  /**
   * Register a new user
   * POST /api/v1/auth/register
   * @param {Object} data - { name, email, password }
   * @returns {Promise<Object>} { user: { id, name, email }, access_token }
   */
  register: async (data) => {
    const response = await apiCall(API_ENDPOINTS.AUTH.REGISTER, {
      method: 'POST',
      body: JSON.stringify({
        email: data.email,
        username: data.name, // Backend expects 'username' field
        password: data.password
      }),
    });
    
    // Backend returns { access_token }, add user info
    return {
      access_token: response.access_token,
      user: {
        email: data.email,
        name: data.name
      }
    };
  },

  /**
   * Login and get token
   * POST /api/v1/auth/token
   * @param {Object} credentials - { email, password }
   * @returns {Promise<Object>} { access_token: string }
   */
  login: async (credentials) => {
    const url = `${API_BASE_URL}${API_ENDPOINTS.AUTH.TOKEN}`;
    
    // Get user token from storage if exists
    const storage = await chrome.storage.local.get(['user']);
    const token = storage.user?.token;
    
    // OAuth2 expects form data, not JSON
    const formData = new URLSearchParams();
    formData.append('username', credentials.email); // OAuth2 uses 'username' field for email
    formData.append('password', credentials.password);
    
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: formData
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.detail || 'Login failed');
      }
      
      const data = await response.json();
      
      // Get user info from the token or make a separate call if needed
      // For now, we'll extract from email
      return {
        access_token: data.access_token,
        user: {
          email: credentials.email,
          name: credentials.email.split('@')[0] // Extract name from email
        }
      };
    } catch (error) {
      console.error('Login error:', error);
      throw error;
    }
  },
};

// Fact Check API
const FactCheckAPI = {
  /**
   * Verify content for fact-checking
   * POST /api/v1/fact-check/verify
   * @param {Object} data - { 
   *   content_text?: string,
   *   content_type?: string,
   *   image_urls?: string[], 
   *   language?: 'en'|'fil' 
   * }
   * @returns {Promise<Object>} { 
   *   credibility_score: number,
   *   overall_verdict: string,
   *   analysis: object,
   *   sources: Array,
   *   confidence_explanation: string,
   *   from_cache: boolean,
   *   from_database: boolean,
   *   language: string
   * }
   */
  verify: async (data) => {
    // Transform extension format to backend format
    const requestBody = {
      content: data.content_text || data.content || '',
      content_type: data.content_type || 'text',
      language: data.language || 'en',
      image_urls: data.image_urls || null
    };
    
    return apiCall(API_ENDPOINTS.FACT_CHECK.VERIFY, {
      method: 'POST',
      body: JSON.stringify(requestBody),
    });
  },

  /**
   * Get fact-check history
   * GET /api/v1/fact-check/history?limit=10&offset=0
   * @param {Object} params - { limit?: number, offset?: number }
   * @returns {Promise<Object>} { 
   *   items: Array<{
   *     id: number,
   *     content_text: string,
   *     content_type: string,
   *     ai_analysis: object,
   *     credibility_score: number,
   *     created_at: string
   *   }>,
   *   total: number
   * }
   */
  getHistory: async (params = {}) => {
    const { limit = 10, offset = 0 } = params;
    const queryString = new URLSearchParams({ limit, offset }).toString();
    return apiCall(`${API_ENDPOINTS.FACT_CHECK.HISTORY}?${queryString}`, {
      method: 'GET',
    });
  },
};

// Export for use in other files
window.API = {
  Auth: AuthAPI,
  FactCheck: FactCheckAPI,
  BASE_URL: API_BASE_URL,
};
