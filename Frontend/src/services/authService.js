import { securityUtils } from '../utils/security.js';

const serverUrl = import.meta.env.VITE_API_URL || window.location.origin;

export class AuthService {
  constructor() {
    this.abortController = null;
  }

  // Create secure request headers
  createHeaders(credentials) {
    const headers = {
      "Content-Type": "application/json",
      "X-Requested-With": "XMLHttpRequest",
      "Authorization": `Basic ${credentials}`
    };

    // Add CSRF token if available
    const csrfToken = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content');
    if (csrfToken) {
      headers["X-CSRF-Token"] = csrfToken;
    }

    return headers;
  }

  // Handle different HTTP error responses
  handleHTTPError(response) {
    if (response.status === 429) {
      throw new Error("Rate limit exceeded");
    } else if (response.status === 401) {
      throw new Error("Invalid credentials");
    } else if (response.status >= 500) {
      throw new Error("Server error");
    } else {
      throw new Error("Authentication failed");
    }
  }

  // Validate and store session data
  storeSessionData(data) {
    // Validate response structure
    if (!data || typeof data !== 'object' || !data.access || typeof data.access !== 'string') {
      throw new Error("Invalid server response");
    }

    // Validate token format (basic JWT structure check)
    if (!securityUtils.validateJWTFormat(data.access)) {
      throw new Error("Invalid token format");
    }
    if (!data.user?.isInternal || !data.user?.isActive || !Number.isInteger(data.expire) ||
        data.expire * 1000 <= Date.now()) {
      throw new Error("An active internal account is required");
    }

    try {
        // Store in sessionStorage
        sessionStorage.setItem("user_logged_in", "true");
        sessionStorage.setItem("access_token", data.access);
        sessionStorage.setItem("session_data", JSON.stringify(data));
        sessionStorage.setItem("token_expire", data.expire);

        // Notify about user login state change
        window.dispatchEvent(new Event("userLoginChange"));
    } catch (storageError) {
        console.error("Storage error:", storageError);
      throw new Error("Failed to store session data", { cause: storageError });
    }
  }

  // Log errors securely
  logError(err) {
    console.error("Login error:", {
      type: err.name,
      message: err.message,
      timestamp: new Date().toISOString(),
      userAgent: navigator.userAgent.substring(0, 100) // Limit UA string length
    });
  }

  // Main login method
  async login(username, password, timeoutMs = 30000) {
    // Validate server URL
    if (!securityUtils.validateServerURL(serverUrl)) {
      throw new Error("Invalid server configuration");
    }

    // Abort any pending request
    this.abortController?.abort();

    // Create new abort controller
    const controller = new AbortController();
    this.abortController = controller;
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    try {
      // Encode credentials securely
      const credentials = securityUtils.encodeCredentials(username, password);
      const headers = this.createHeaders(credentials);

      // Make the API request
      const response = await fetch(`${serverUrl}/api/goldfren/v2/auth/`, {
        method: "POST",
        headers,
        signal: controller.signal,
        credentials: 'same-origin',
        mode: 'cors',
      });

      if (!response.ok) {
        this.handleHTTPError(response);
      }

      const data = await response.json();
      controller.signal.throwIfAborted();
      this.storeSessionData(data);

      return data;

    } catch (err) {
      if (this.abortController === controller) this.logError(err);
      throw err;
    } finally {
      clearTimeout(timeoutId);
      if (this.abortController === controller) this.abortController = null;
    }
  }

  // Cleanup method
  cleanup() {
    if (this.abortController) {
      this.abortController.abort();
      this.abortController = null;
    }
  }
}

// Create singleton instance
export const authService = new AuthService();
