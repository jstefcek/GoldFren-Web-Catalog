// Check credentials for completeness before submitting them to the login endpoint.
export const validateInput = (input, type) => {
  if (!input || typeof input !== 'string') return false;
  if (type === 'username') {
    // Basic authentication uses the first colon to separate the credentials.
    return input.trim().length > 0 && !input.includes(':');
  }
  return type === 'password';
};

// Security utilities
export const securityUtils = {
  // Generate random nonce for CSP if needed
  generateNonce: () => {
    const array = new Uint8Array(16);
    crypto.getRandomValues(array);
    return btoa(String.fromCharCode(...array));
  },

  // Secure credential encoding
  encodeCredentials: (username, password) => {
    try {
      // Use TextEncoder for proper UTF-8 encoding
      const encoder = new TextEncoder();
      const credentials = `${username}:${password}`;
      const encoded = encoder.encode(credentials);
      
      // Convert to base64
      let binary = '';
      encoded.forEach(byte => binary += String.fromCharCode(byte));
      return btoa(binary);
    } catch (error) {
      console.error('Credential encoding error:', error);
      throw new Error('Failed to encode credentials', { cause: error });
    }
  },

  // Secure data clearing
  clearSensitiveData: (formElement) => {
    if (formElement) {
      const inputs = formElement.querySelectorAll('input[type="password"], input[name="password"]');
      inputs.forEach(input => {
        input.value = '';
        input.setAttribute('value', '');
      });
    }
  },

  // Generate CSRF token if needed
  generateCSRFToken: () => {
    const array = new Uint8Array(32);
    crypto.getRandomValues(array);
    return Array.from(array, byte => byte.toString(16).padStart(2, '0')).join('');
  },

  // Validate JWT token format (basic structure check)
  validateJWTFormat: (token) => {
    if (!token || typeof token !== 'string') return false;
    const tokenParts = token.split('.');
    return tokenParts.length === 3;
  },

  // Validate server URL
  validateServerURL: (url) => {
    return url && typeof url === 'string' && url.startsWith('http');
  }
};

// Form validation helper
export const validateLoginForm = (username, password) => {
  const errors = {};
  
  if (!validateInput(username, 'username')) {
    errors.username = username ? "login_screen.invalid_username" : "login_screen.username_required";
  }
  
  if (!validateInput(password, 'password')) {
    errors.password = "login_screen.invalid_password";
  }
  
  return errors;
};
