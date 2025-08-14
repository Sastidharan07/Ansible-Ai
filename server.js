const express = require("express")
const bodyParser = require("body-parser")
const path = require("path")
const XLSXHandler = require("./lib/xlsxHandler")
const SessionManager = require("./lib/sessionManager")

const app = express()
const PORT = process.env.PORT || 3000

// Initialize XLSX handler
const xlsxHandler = new XLSXHandler("ansiblequery.xlsx")

// Initialize Session Manager
const sessionManager = new SessionManager({
  secret: process.env.SESSION_SECRET || "ansible-ai-secret-key-" + Date.now(),
  maxAge: 24 * 60 * 60 * 1000, // 24 hours
  sessionTimeout: 30 * 60 * 1000, // 30 minutes
  persistSessions: process.env.NODE_ENV === "production",
  maxSessions: 1000,
})

// Configure middleware
app.use(bodyParser.urlencoded({ extended: true }))
app.use(bodyParser.json())
app.use(express.static("public"))

// Apply session middleware
app.use(sessionManager.getSessionMiddleware())
app.use(sessionManager.getTrackingMiddleware())

// Set EJS as template engine
app.set("view engine", "ejs")
app.set("views", path.join(__dirname, "views"))

// Load XLSX data on startup
async function initializeData() {
  try {
    await xlsxHandler.loadData()
    console.log("XLSX data loaded successfully")
    console.log("Data stats:", xlsxHandler.getStats())
  } catch (error) {
    console.error("Failed to load XLSX data:", error.message)
    console.log("The application will continue but search functionality will be limited")
  }
}

// Session health check middleware
function checkSessionHealth(req, res, next) {
  const health = sessionManager.validateSessionHealth(req)

  if (!health.healthy) {
    console.warn(`Session health issues for ${req.sessionID}:`, health.issues)

    // Try to recover session
    if (req.session && !req.session.initialized) {
      sessionManager.initializeSession(req)
    }
  }

  // Add health info to request for debugging
  req.sessionHealth = health
  next()
}

// Apply session health check to all routes
app.use(checkSessionHealth)

// Routes
app.get("/", (req, res) => {
  const stats = xlsxHandler.getStats()
  const sessionSummary = req.session.getSummary()

  res.render("index", {
    title: "Ansible AI Assistant",
    attempts: req.session.attempts || 0,
    dataLoaded: stats.isLoaded,
    totalEntries: stats.totalEntries,
    sessionInfo: {
      id: sessionSummary.id.substring(0, 8) + "...", // Show partial ID for privacy
      age: Math.round(sessionSummary.age / 60000), // Age in minutes
      queries: sessionSummary.queries,
    },
  })
})

app.post("/query", async (req, res) => {
  const userInput = req.body.query?.trim()

  if (!userInput) {
    return res.json({
      success: false,
      message: "Please enter a valid query.",
    })
  }

  // Check session health
  if (req.session.isExpired()) {
    return res.json({
      success: false,
      message: "Your session has expired. Please refresh the page to start a new session.",
      sessionExpired: true,
    })
  }

  // Check if data is loaded
  if (!xlsxHandler.isLoaded) {
    try {
      await xlsxHandler.loadData()
    } catch (error) {
      return res.json({
        success: false,
        message: "Sorry, the knowledge base is currently unavailable. Please try again later.",
      })
    }
  }

  // Increment attempts
  req.session.attempts = (req.session.attempts || 0) + 1

  // Create user context for AI search
  const userContext = {
    userId: req.sessionID,
    sessionId: req.sessionID,
    attempts: req.session.attempts,
    userAgent: req.headers["user-agent"],
    timestamp: Date.now(),
    sessionAge: req.session.getAge(),
    queryHistory: req.session.aiContext?.queryHistory || [],
    preferredTopics: req.session.aiContext?.preferredTopics || [],
  }

  // Search for matches using enhanced AI search
  const bestMatch = xlsxHandler.getBestMatch(userInput, userContext)

  if (bestMatch && bestMatch.matchScore > 15) {
    // Add query to session history
    req.session.addQuery(userInput, {
      keyword: bestMatch.keyword,
      reply: bestMatch.reply,
      matchScore: bestMatch.matchScore,
    })

    // Store for satisfaction tracking
    req.session.lastQuery = userInput
    req.session.lastResult = bestMatch

    return res.json({
      success: true,
      solution: bestMatch.solution,
      attempts: req.session.attempts,
      maxAttempts: 3,
      matchScore: bestMatch.matchScore,
      matchedKeyword: bestMatch.keyword,
      matchedReply: bestMatch.reply,
      matchType: bestMatch.matchType,
      searchMetadata: bestMatch.searchMetadata,
      sessionInfo: {
        queries: req.session.queries?.length || 0,
        successRate:
          req.session.aiContext?.totalQueries > 0
            ? Math.round((req.session.aiContext.successfulQueries / req.session.aiContext.totalQueries) * 100)
            : 0,
      },
    })
  } else {
    // Add failed query to session history
    req.session.addQuery(userInput, null)

    if (req.session.attempts >= 3) {
      return res.json({
        success: false,
        message:
          "I apologize, but I was unable to resolve your issue after three attempts. I recommend creating an incident assigned to TPAS Ansible for further assistance.",
        maxAttemptsReached: true,
        attempts: req.session.attempts,
        sessionSummary: req.session.getSummary(),
      })
    } else {
      // Provide AI-enhanced suggestions based on partial matches
      const partialMatches = xlsxHandler.searchEntries(userInput, userContext).slice(0, 3)
      let suggestionText = `I couldn't find a direct solution for your query. Please provide more details or rephrase your question. (Attempt ${req.session.attempts}/3)`

      if (partialMatches.length > 0) {
        const suggestions = partialMatches.map((match) => match.keyword || match.reply).filter(Boolean)
        if (suggestions.length > 0) {
          suggestionText += `\n\nBased on your query, you might be looking for help with: ${suggestions.join(", ")}`

          // Add intent-based suggestions
          if (partialMatches[0].searchMetadata?.intent?.type) {
            const intent = partialMatches[0].searchMetadata.intent.type
            suggestionText += `\n\nI detected you're asking about "${intent.replace("_", " ")}". Try being more specific about your Ansible use case.`
          }
        }
      }

      return res.json({
        success: false,
        message: suggestionText,
        attempts: req.session.attempts,
        maxAttempts: 3,
        suggestions: partialMatches.slice(0, 3),
        searchMetadata: partialMatches[0]?.searchMetadata,
      })
    }
  }
})

app.post("/reset", (req, res) => {
  req.session.resetAttempts()
  res.json({
    success: true,
    sessionInfo: req.session.getSummary(),
  })
})

app.post("/satisfied", (req, res) => {
  // Mark query as successful for AI learning
  const lastQuery = req.session.lastQuery
  const lastResult = req.session.lastResult

  if (lastQuery && lastResult) {
    const userContext = {
      userId: req.sessionID,
      sessionId: req.sessionID,
    }
    xlsxHandler.markQuerySuccessful(lastQuery, lastResult, userContext)
    req.session.markQuerySuccessful(lastQuery)
  }

  req.session.resetAttempts()
  res.json({
    success: true,
    message: "Thank you for using Ansible AI Assistant! I'm glad I could help you.",
    sessionSummary: req.session.getSummary(),
  })
})

// Session management endpoints
app.get("/admin/sessions", (req, res) => {
  try {
    const stats = sessionManager.getStats()
    const activeSessions = sessionManager.getActiveSessions()

    res.json({
      stats: stats,
      activeSessions: activeSessions.slice(0, 50), // Limit for performance
      timestamp: new Date().toISOString(),
    })
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    })
  }
})

app.get("/admin/session/:sessionId", (req, res) => {
  try {
    const sessionId = req.params.sessionId
    const sessionData = sessionManager.getSession(sessionId)

    if (!sessionData) {
      return res.status(404).json({
        success: false,
        message: "Session not found",
      })
    }

    res.json({
      success: true,
      session: sessionData,
    })
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    })
  }
})

app.delete("/admin/session/:sessionId", (req, res) => {
  try {
    const sessionId = req.params.sessionId
    const removed = sessionManager.forceCleanupSession(sessionId)

    res.json({
      success: removed,
      message: removed ? "Session removed successfully" : "Session not found",
    })
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    })
  }
})

app.get("/admin/export-sessions", (req, res) => {
  try {
    const exportData = sessionManager.exportSessionData()
    res.json(exportData)
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    })
  }
})

app.get("/admin/analytics", async (req, res) => {
  try {
    const analytics = xlsxHandler.getSearchAnalytics()
    const stats = xlsxHandler.getStats()
    const sessionStats = sessionManager.getStats()

    res.json({
      searchAnalytics: analytics,
      dataStats: stats,
      sessionStats: sessionStats,
      timestamp: new Date().toISOString(),
    })
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    })
  }
})

app.get("/admin/status", async (req, res) => {
  const stats = xlsxHandler.getStats()
  const sessionStats = sessionManager.getStats()

  res.json({
    dataStats: stats,
    sessionStats: sessionStats,
    serverUptime: process.uptime(),
    memoryUsage: process.memoryUsage(),
    timestamp: new Date().toISOString(),
  })
})

app.post("/admin/reload", async (req, res) => {
  try {
    await xlsxHandler.reloadData()
    res.json({
      success: true,
      message: "Data reloaded successfully",
      stats: xlsxHandler.getStats(),
    })
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    })
  }
})

// Graceful shutdown handling
process.on("SIGTERM", () => {
  console.log("SIGTERM received, shutting down gracefully...")
  sessionManager.shutdown()
  process.exit(0)
})

process.on("SIGINT", () => {
  console.log("SIGINT received, shutting down gracefully...")
  sessionManager.shutdown()
  process.exit(0)
})

// Initialize data and start server
initializeData()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Ansible AI Tool server running on http://localhost:${PORT}`)
      console.log(`Admin status available at http://localhost:${PORT}/admin/status`)
      console.log(`Session management at http://localhost:${PORT}/admin/sessions`)
    })
  })
  .catch((error) => {
    console.error("Failed to initialize application:", error)
    process.exit(1)
  })
