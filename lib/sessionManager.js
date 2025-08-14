const session = require("express-session")
const FileStore = require("session-file-store")(session)
const path = require("path")
const fs = require("fs")

class SessionManager {
  constructor(options = {}) {
    this.options = {
      secret: options.secret || "ansible-ai-secret-key-" + Date.now(),
      maxAge: options.maxAge || 24 * 60 * 60 * 1000, // 24 hours
      sessionTimeout: options.sessionTimeout || 30 * 60 * 1000, // 30 minutes of inactivity
      cleanupInterval: options.cleanupInterval || 60 * 60 * 1000, // 1 hour
      maxSessions: options.maxSessions || 1000,
      persistSessions: options.persistSessions !== false,
      ...options,
    }

    this.activeSessions = new Map()
    this.sessionStats = {
      totalSessions: 0,
      activeSessions: 0,
      expiredSessions: 0,
      averageSessionDuration: 0,
      peakConcurrentSessions: 0,
    }

    this.setupSessionStore()
    this.startCleanupTimer()
  }

  // Setup session store (file-based for persistence)
  setupSessionStore() {
    const sessionsDir = path.join(process.cwd(), "sessions")

    // Create sessions directory if it doesn't exist
    if (!fs.existsSync(sessionsDir)) {
      fs.mkdirSync(sessionsDir, { recursive: true })
    }

    if (this.options.persistSessions) {
      this.store = new FileStore({
        path: sessionsDir,
        ttl: Math.floor(this.options.maxAge / 1000),
        retries: 3,
        factor: 2,
        minTimeout: 50,
        maxTimeout: 100,
        reapInterval: this.options.cleanupInterval / 1000,
        reapMaxConcurrent: 10,
        reapAsync: true,
        reapSync: false,
        logFn: (message) => {
          if (message.includes("ERROR")) {
            console.error("Session Store Error:", message)
          }
        },
      })
    } else {
      // Use memory store for development
      this.store = new session.MemoryStore()
    }
  }

  // Get Express session middleware
  getSessionMiddleware() {
    return session({
      store: this.store,
      secret: this.options.secret,
      resave: false,
      saveUninitialized: false,
      rolling: true, // Reset expiration on activity
      cookie: {
        secure: process.env.NODE_ENV === "production",
        httpOnly: true,
        maxAge: this.options.maxAge,
        sameSite: "strict",
      },
      name: "ansible-ai-session",
      genid: () => {
        return this.generateSessionId()
      },
    })
  }

  // Generate secure session ID
  generateSessionId() {
    const crypto = require("crypto")
    return crypto.randomBytes(32).toString("hex")
  }

  // Session tracking middleware
  getTrackingMiddleware() {
    return (req, res, next) => {
      const sessionId = req.sessionID

      // Initialize session data if new
      if (!req.session.initialized) {
        this.initializeSession(req)
      }

      // Update session activity
      this.updateSessionActivity(req)

      // Track session in memory for analytics
      this.trackSession(sessionId, req)

      // Add session helper methods
      this.addSessionHelpers(req)

      // Handle session cleanup on response
      res.on("finish", () => {
        this.onResponseFinish(req)
      })

      next()
    }
  }

  // Initialize new session
  initializeSession(req) {
    const now = Date.now()

    req.session.initialized = true
    req.session.createdAt = now
    req.session.lastActivity = now
    req.session.attempts = 0
    req.session.queries = []
    req.session.userAgent = req.headers["user-agent"]
    req.session.ipAddress = req.ip || req.connection.remoteAddress
    req.session.sessionVersion = "1.0"

    // Initialize AI context
    req.session.aiContext = {
      preferredTopics: [],
      queryHistory: [],
      successfulQueries: 0,
      totalQueries: 0,
    }

    this.sessionStats.totalSessions++
    console.log(`New session initialized: ${req.sessionID}`)
  }

  // Update session activity
  updateSessionActivity(req) {
    const now = Date.now()
    const lastActivity = req.session.lastActivity || now

    // Check for session timeout
    if (now - lastActivity > this.options.sessionTimeout) {
      this.expireSession(req)
      return
    }

    req.session.lastActivity = now
    req.session.requestCount = (req.session.requestCount || 0) + 1

    // Update session duration
    if (req.session.createdAt) {
      req.session.duration = now - req.session.createdAt
    }
  }

  // Track session for analytics
  trackSession(sessionId, req) {
    if (!this.activeSessions.has(sessionId)) {
      this.activeSessions.set(sessionId, {
        id: sessionId,
        createdAt: req.session.createdAt,
        lastActivity: req.session.lastActivity,
        requestCount: req.session.requestCount || 0,
        queries: req.session.queries?.length || 0,
        userAgent: req.session.userAgent,
        ipAddress: req.session.ipAddress,
      })

      this.sessionStats.activeSessions++
      if (this.sessionStats.activeSessions > this.sessionStats.peakConcurrentSessions) {
        this.sessionStats.peakConcurrentSessions = this.sessionStats.activeSessions
      }
    } else {
      // Update existing session tracking
      const tracked = this.activeSessions.get(sessionId)
      tracked.lastActivity = req.session.lastActivity
      tracked.requestCount = req.session.requestCount || 0
      tracked.queries = req.session.queries?.length || 0
    }
  }

  // Add helper methods to session
  addSessionHelpers(req) {
    // Helper to check if session is expired
    req.session.isExpired = () => {
      const now = Date.now()
      const lastActivity = req.session.lastActivity || now
      return now - lastActivity > this.options.sessionTimeout
    }

    // Helper to get session age
    req.session.getAge = () => {
      if (!req.session.createdAt) return 0
      return Date.now() - req.session.createdAt
    }

    // Helper to add query to history
    req.session.addQuery = (query, result = null) => {
      if (!req.session.queries) req.session.queries = []

      const queryData = {
        query: query,
        timestamp: Date.now(),
        result: result,
        attempt: req.session.attempts,
      }

      req.session.queries.push(queryData)

      // Keep only last 50 queries per session
      if (req.session.queries.length > 50) {
        req.session.queries = req.session.queries.slice(-50)
      }

      // Update AI context
      if (req.session.aiContext) {
        req.session.aiContext.totalQueries++
        req.session.aiContext.queryHistory.push(queryData)

        if (req.session.aiContext.queryHistory.length > 20) {
          req.session.aiContext.queryHistory = req.session.aiContext.queryHistory.slice(-20)
        }
      }
    }

    // Helper to mark query as successful
    req.session.markQuerySuccessful = (query) => {
      if (req.session.aiContext) {
        req.session.aiContext.successfulQueries++
      }

      // Find and update the query in history
      if (req.session.queries) {
        const queryIndex = req.session.queries
          .slice()
          .reverse()
          .findIndex((q) => q.query.toLowerCase() === query.toLowerCase())

        if (queryIndex !== -1) {
          const actualIndex = req.session.queries.length - 1 - queryIndex
          req.session.queries[actualIndex].successful = true
        }
      }
    }

    // Helper to reset attempts
    req.session.resetAttempts = () => {
      req.session.attempts = 0
    }

    // Helper to get session summary
    req.session.getSummary = () => {
      return {
        id: req.sessionID,
        age: req.session.getAge(),
        attempts: req.session.attempts,
        queries: req.session.queries?.length || 0,
        successfulQueries: req.session.aiContext?.successfulQueries || 0,
        requestCount: req.session.requestCount || 0,
        isExpired: req.session.isExpired(),
      }
    }
  }

  // Handle response finish
  onResponseFinish(req) {
    // Update session statistics
    if (req.session && req.session.createdAt) {
      const duration = Date.now() - req.session.createdAt
      this.updateAverageSessionDuration(duration)
    }
  }

  // Expire a session
  expireSession(req) {
    console.log(`Session expired: ${req.sessionID}`)

    // Remove from active sessions
    if (this.activeSessions.has(req.sessionID)) {
      this.activeSessions.delete(req.sessionID)
      this.sessionStats.activeSessions--
      this.sessionStats.expiredSessions++
    }

    // Destroy the session
    req.session.destroy((err) => {
      if (err) {
        console.error("Error destroying expired session:", err)
      }
    })
  }

  // Update average session duration
  updateAverageSessionDuration(duration) {
    const currentAvg = this.sessionStats.averageSessionDuration
    const totalSessions = this.sessionStats.totalSessions

    if (totalSessions === 1) {
      this.sessionStats.averageSessionDuration = duration
    } else {
      this.sessionStats.averageSessionDuration = (currentAvg * (totalSessions - 1) + duration) / totalSessions
    }
  }

  // Start cleanup timer
  startCleanupTimer() {
    setInterval(() => {
      this.cleanupExpiredSessions()
    }, this.options.cleanupInterval)

    console.log(`Session cleanup timer started (interval: ${this.options.cleanupInterval}ms)`)
  }

  // Cleanup expired sessions
  cleanupExpiredSessions() {
    const now = Date.now()
    let cleanedCount = 0

    // Clean up tracked sessions
    for (const [sessionId, sessionData] of this.activeSessions.entries()) {
      if (now - sessionData.lastActivity > this.options.sessionTimeout) {
        this.activeSessions.delete(sessionId)
        this.sessionStats.activeSessions--
        this.sessionStats.expiredSessions++
        cleanedCount++
      }
    }

    // Limit active sessions if too many
    if (this.activeSessions.size > this.options.maxSessions) {
      const excess = this.activeSessions.size - this.options.maxSessions
      const oldestSessions = Array.from(this.activeSessions.entries())
        .sort(([, a], [, b]) => a.lastActivity - b.lastActivity)
        .slice(0, excess)

      oldestSessions.forEach(([sessionId]) => {
        this.activeSessions.delete(sessionId)
        this.sessionStats.activeSessions--
        cleanedCount++
      })
    }

    if (cleanedCount > 0) {
      console.log(`Cleaned up ${cleanedCount} expired/excess sessions`)
    }
  }

  // Get session statistics
  getStats() {
    return {
      ...this.sessionStats,
      activeSessions: this.activeSessions.size,
      averageSessionDurationMinutes: Math.round(this.sessionStats.averageSessionDuration / 60000),
      sessionTimeoutMinutes: Math.round(this.options.sessionTimeout / 60000),
      maxAgeHours: Math.round(this.options.maxAge / 3600000),
    }
  }

  // Get active sessions info
  getActiveSessions() {
    return Array.from(this.activeSessions.values()).map((session) => ({
      ...session,
      ageMinutes: Math.round((Date.now() - session.createdAt) / 60000),
      inactiveMinutes: Math.round((Date.now() - session.lastActivity) / 60000),
    }))
  }

  // Force cleanup of a specific session
  forceCleanupSession(sessionId) {
    if (this.activeSessions.has(sessionId)) {
      this.activeSessions.delete(sessionId)
      this.sessionStats.activeSessions--
      return true
    }
    return false
  }

  // Get session by ID
  getSession(sessionId) {
    return this.activeSessions.get(sessionId)
  }

  // Validate session health
  validateSessionHealth(req) {
    const issues = []

    if (!req.session) {
      issues.push("Session object missing")
      return { healthy: false, issues }
    }

    if (!req.session.initialized) {
      issues.push("Session not properly initialized")
    }

    if (req.session.isExpired && req.session.isExpired()) {
      issues.push("Session has expired")
    }

    if (!req.session.createdAt) {
      issues.push("Session creation time missing")
    }

    if (!req.session.lastActivity) {
      issues.push("Session activity tracking missing")
    }

    return {
      healthy: issues.length === 0,
      issues: issues,
      sessionAge: req.session.getAge ? req.session.getAge() : 0,
      sessionId: req.sessionID,
    }
  }

  // Export session data for backup
  exportSessionData() {
    return {
      stats: this.getStats(),
      activeSessions: this.getActiveSessions(),
      timestamp: new Date().toISOString(),
      options: {
        maxAge: this.options.maxAge,
        sessionTimeout: this.options.sessionTimeout,
        maxSessions: this.options.maxSessions,
      },
    }
  }

  // Graceful shutdown
  shutdown() {
    console.log("Shutting down session manager...")

    // Clear cleanup timer
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer)
    }

    // Close session store if it has a close method
    if (this.store && typeof this.store.close === "function") {
      this.store.close()
    }

    console.log("Session manager shutdown complete")
  }
}

module.exports = SessionManager
