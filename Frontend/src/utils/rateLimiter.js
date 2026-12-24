export class RateLimiter {
  constructor(maxAttempts = 5, windowMs = 15 * 60 * 1000, blockDuration = 30 * 60 * 1000) {
    this.maxAttempts = maxAttempts;
    this.windowMs = windowMs;
    this.blockDuration = blockDuration;
    this.attempts = this.getStoredAttempts();
    this.blockUntil = this.getBlockTime();
  }

  getStoredAttempts() {
    try {
      const stored = JSON.parse(sessionStorage.getItem('login_attempts'));
      if (!Array.isArray(stored)) return [];
      const now = Date.now();
      return stored.filter(attempt => Number.isFinite(attempt) && attempt > 0 && attempt <= now);
    } catch {
      return [];
    }
  }

  getBlockTime() {
    try {
      const time = Number(sessionStorage.getItem('login_block_until'));
      return Number.isFinite(time) ? time : 0;
    } catch {
      return 0;
    }
  }

  saveAttempts() {
    try {
      if (this.attempts.length) sessionStorage.setItem('login_attempts', JSON.stringify(this.attempts));
      else sessionStorage.removeItem('login_attempts');
      if (this.blockUntil > Date.now()) sessionStorage.setItem('login_block_until', String(this.blockUntil));
      else sessionStorage.removeItem('login_block_until');
    } catch {
      // Keep tracking attempts in memory if storage is unavailable.
    }
  }

  recordAttempt() {
    const now = Date.now();
    this.attempts = this.attempts.filter(attempt => now - attempt < this.windowMs);
    this.attempts.push(now);
    if (this.attempts.length >= this.maxAttempts) this.blockUntil = now + this.blockDuration;
    this.saveAttempts();
  }

  getRemainingTime() {
    const now = Date.now();
    if (this.blockUntil > now) return Math.ceil((this.blockUntil - now) / 60_000);

    // Honor attempt counts saved before a cooldown timestamp was stored.
    const recent = this.attempts.filter(attempt => now - attempt < this.windowMs);
    if (recent.length < this.maxAttempts) return 0;
    return Math.ceil((Math.min(...recent) + this.windowMs - now) / 60_000);
  }

  clear() {
    this.attempts = [];
    this.blockUntil = 0;
    this.saveAttempts();
  }
}
