class AISearchEngine {
  constructor() {
    this.queryHistory = []
    this.userPreferences = new Map()
    this.synonyms = this.initializeSynonyms()
    this.intentPatterns = this.initializeIntentPatterns()
    this.contextKeywords = this.initializeContextKeywords()
  }

  // Initialize synonym mappings for better search
  initializeSynonyms() {
    return new Map([
      // Ansible-specific synonyms
      ["playbook", ["play", "script", "automation", "task file", "yaml file"]],
      ["inventory", ["hosts", "host file", "inventory file", "target hosts"]],
      ["variables", ["vars", "variable", "parameters", "config", "settings"]],
      ["handlers", ["handler", "notifications", "triggers", "events"]],
      ["roles", ["role", "modules", "components", "packages"]],
      ["vault", ["encryption", "secrets", "secure", "encrypted", "password"]],
      ["loops", ["loop", "iteration", "iterate", "repeat", "foreach"]],
      ["conditionals", ["conditional", "if", "when", "conditions", "logic"]],
      ["templates", ["template", "jinja", "jinja2", "templating", "dynamic"]],
      ["tasks", ["task", "actions", "steps", "commands", "operations"]],
      ["modules", ["module", "plugins", "extensions", "components"]],
      ["facts", ["fact", "system info", "host info", "gather facts"]],
      ["tags", ["tag", "labels", "categories", "groups"]],
      ["become", ["sudo", "privilege", "escalation", "root", "admin"]],
      ["connection", ["connect", "ssh", "remote", "host connection"]],
      ["debug", ["debugging", "troubleshoot", "error", "issue", "problem"]],
      ["install", ["installation", "setup", "deploy", "configure"]],
      ["service", ["services", "daemon", "process", "systemd"]],
      ["file", ["files", "copy", "transfer", "filesystem"]],
      ["package", ["packages", "software", "applications", "programs"]],
      ["user", ["users", "accounts", "authentication", "permissions"]],
      ["group", ["groups", "team", "collection", "set"]],
      ["directory", ["folder", "path", "location", "dir"]],
      ["command", ["cmd", "execute", "run", "shell"]],
      ["configuration", ["config", "settings", "setup", "parameters"]],
      ["error", ["errors", "failure", "issue", "problem", "bug"]],
      ["syntax", ["format", "structure", "yaml", "formatting"]],
      ["best practices", ["best practice", "recommendations", "guidelines", "tips"]],
    ])
  }

  // Initialize intent recognition patterns
  initializeIntentPatterns() {
    return [
      {
        intent: "how_to",
        patterns: [
          /^how\s+(do\s+i|to|can\s+i)\s+/i,
          /^what\s+is\s+the\s+way\s+to\s+/i,
          /^how\s+does\s+one\s+/i,
          /^what\s+are\s+the\s+steps\s+to\s+/i,
        ],
        weight: 1.2,
      },
      {
        intent: "what_is",
        patterns: [/^what\s+(is|are)\s+/i, /^define\s+/i, /^explain\s+/i, /^tell\s+me\s+about\s+/i],
        weight: 1.1,
      },
      {
        intent: "troubleshooting",
        patterns: [
          /\b(error|issue|problem|fail|broken|not\s+working|trouble|debug)\b/i,
          /^why\s+(is|does|doesn't|won't)\s+/i,
          /\b(fix|solve|resolve)\b/i,
        ],
        weight: 1.3,
      },
      {
        intent: "example",
        patterns: [/\b(example|sample|demo|show\s+me)\b/i, /^give\s+me\s+an?\s+example/i, /^can\s+you\s+show\s+me/i],
        weight: 1.1,
      },
      {
        intent: "best_practices",
        patterns: [
          /\b(best\s+practice|recommendation|guideline|tip|advice)\b/i,
          /^what\s+is\s+the\s+best\s+way/i,
          /\b(should\s+i|recommended)\b/i,
        ],
        weight: 1.2,
      },
      {
        intent: "comparison",
        patterns: [
          /\b(vs|versus|compare|difference|better|alternative)\b/i,
          /^what\s+is\s+the\s+difference/i,
          /\b(which\s+is\s+better|pros\s+and\s+cons)\b/i,
        ],
        weight: 1.1,
      },
    ]
  }

  // Initialize context keywords for better understanding
  initializeContextKeywords() {
    return {
      beginner: ["new", "beginner", "start", "basic", "simple", "first time", "getting started"],
      advanced: ["advanced", "complex", "optimize", "performance", "scale", "enterprise"],
      urgent: ["urgent", "quickly", "asap", "emergency", "critical", "immediate"],
      specific: ["specific", "particular", "exact", "precise", "detailed"],
    }
  }

  // Main search function with AI enhancements
  intelligentSearch(query, data, userContext = {}) {
    // Preprocess the query
    const processedQuery = this.preprocessQuery(query)

    // Detect intent
    const intent = this.detectIntent(processedQuery.normalized)

    // Expand query with synonyms
    const expandedQuery = this.expandQueryWithSynonyms(processedQuery.normalized)

    // Extract context
    const context = this.extractContext(processedQuery.original)

    // Perform multi-stage search
    const results = this.performMultiStageSearch(expandedQuery, data, intent, context, userContext)

    // Learn from this query
    this.learnFromQuery(query, results, userContext)

    return {
      results: results,
      intent: intent,
      context: context,
      processedQuery: processedQuery,
      totalMatches: results.length,
    }
  }

  // Preprocess query for better matching
  preprocessQuery(query) {
    const original = query.trim()
    let normalized = original.toLowerCase()

    // Remove common stop words but keep important ones for Ansible
    const stopWords = ["the", "a", "an", "and", "or", "but", "in", "on", "at", "to", "for", "of", "with", "by"]
    const importantWords = ["how", "what", "why", "when", "where", "which", "can", "do", "does", "is", "are"]

    const words = normalized.split(/\s+/)
    const filteredWords = words.filter((word) => !stopWords.includes(word) || importantWords.includes(word))

    // Extract key technical terms
    const technicalTerms = this.extractTechnicalTerms(normalized)

    // Clean up punctuation but preserve important characters
    normalized = normalized.replace(/[^\w\s\-_.]/g, " ").replace(/\s+/g, " ")

    return {
      original: original,
      normalized: normalized,
      filtered: filteredWords.join(" "),
      technicalTerms: technicalTerms,
      wordCount: words.length,
    }
  }

  // Extract technical terms from query
  extractTechnicalTerms(query) {
    const technicalPatterns = [
      /\b(ansible|playbook|inventory|yaml|yml|jinja2?|ssh|sudo|systemd)\b/gi,
      /\b(vars?|handlers?|roles?|tasks?|modules?|facts?|tags?)\b/gi,
      /\b(become|vault|loops?|conditionals?|templates?)\b/gi,
      /\b(debug|install|service|file|package|user|group)\b/gi,
      /\b(command|shell|copy|template|lineinfile|replace)\b/gi,
    ]

    const terms = []
    technicalPatterns.forEach((pattern) => {
      const matches = query.match(pattern)
      if (matches) {
        terms.push(...matches.map((match) => match.toLowerCase()))
      }
    })

    return [...new Set(terms)] // Remove duplicates
  }

  // Detect user intent from query
  detectIntent(query) {
    for (const intentData of this.intentPatterns) {
      for (const pattern of intentData.patterns) {
        if (pattern.test(query)) {
          return {
            type: intentData.intent,
            confidence: 0.8,
            weight: intentData.weight,
          }
        }
      }
    }

    // Default intent based on query structure
    if (query.includes("?")) {
      return { type: "question", confidence: 0.6, weight: 1.0 }
    }

    return { type: "general", confidence: 0.5, weight: 1.0 }
  }

  // Expand query with synonyms
  expandQueryWithSynonyms(query) {
    let expandedQuery = query
    const queryWords = query.split(/\s+/)

    for (const [term, synonyms] of this.synonyms) {
      if (queryWords.some((word) => word.includes(term) || term.includes(word))) {
        // Add relevant synonyms to expand search scope
        expandedQuery += " " + synonyms.slice(0, 3).join(" ")
      }
    }

    return expandedQuery
  }

  // Extract context clues from query
  extractContext(query) {
    const context = {
      level: "intermediate",
      urgency: "normal",
      specificity: "general",
      keywords: [],
    }

    // Determine user level
    for (const [level, keywords] of Object.entries(this.contextKeywords)) {
      if (keywords.some((keyword) => query.toLowerCase().includes(keyword))) {
        context.level = level
        context.keywords.push(...keywords.filter((k) => query.toLowerCase().includes(k)))
      }
    }

    // Detect urgency
    if (this.contextKeywords.urgent.some((keyword) => query.toLowerCase().includes(keyword))) {
      context.urgency = "high"
    }

    // Detect specificity
    if (this.contextKeywords.specific.some((keyword) => query.toLowerCase().includes(keyword))) {
      context.specificity = "detailed"
    }

    return context
  }

  // Perform multi-stage search with different strategies
  performMultiStageSearch(expandedQuery, data, intent, context, userContext) {
    const allResults = new Map()

    // Stage 1: Exact matches (highest priority)
    const exactMatches = this.findExactMatches(expandedQuery, data)
    exactMatches.forEach((result) => {
      const key = `${result.keyword}-${result.reply}`
      allResults.set(key, { ...result, matchType: "exact", baseScore: 100 })
    })

    // Stage 2: Semantic matches
    const semanticMatches = this.findSemanticMatches(expandedQuery, data)
    semanticMatches.forEach((result) => {
      const key = `${result.keyword}-${result.reply}`
      if (!allResults.has(key)) {
        allResults.set(key, { ...result, matchType: "semantic", baseScore: 80 })
      }
    })

    // Stage 3: Fuzzy matches
    const fuzzyMatches = this.findFuzzyMatches(expandedQuery, data)
    fuzzyMatches.forEach((result) => {
      const key = `${result.keyword}-${result.reply}`
      if (!allResults.has(key)) {
        allResults.set(key, { ...result, matchType: "fuzzy", baseScore: 60 })
      }
    })

    // Stage 4: Context-based matches
    const contextMatches = this.findContextMatches(expandedQuery, data, context)
    contextMatches.forEach((result) => {
      const key = `${result.keyword}-${result.reply}`
      if (!allResults.has(key)) {
        allResults.set(key, { ...result, matchType: "context", baseScore: 40 })
      }
    })

    // Convert to array and calculate final scores
    const results = Array.from(allResults.values()).map((result) => {
      const finalScore = this.calculateFinalScore(result, intent, context, userContext)
      return { ...result, matchScore: finalScore }
    })

    // Sort by final score and return top results
    return results.sort((a, b) => b.matchScore - a.matchScore).slice(0, 10)
  }

  // Find exact matches
  findExactMatches(query, data) {
    const queryLower = query.toLowerCase()
    return data.filter((entry) => {
      const keyword = entry.keyword.toLowerCase()
      const reply = entry.reply.toLowerCase()
      return (
        keyword === queryLower || reply === queryLower || keyword.includes(queryLower) || reply.includes(queryLower)
      )
    })
  }

  // Find semantic matches using word relationships
  findSemanticMatches(query, data) {
    const queryWords = query.toLowerCase().split(/\s+/)
    const results = []

    data.forEach((entry) => {
      let semanticScore = 0
      const entryWords = `${entry.keyword} ${entry.reply}`.toLowerCase().split(/\s+/)

      // Calculate semantic similarity
      queryWords.forEach((queryWord) => {
        entryWords.forEach((entryWord) => {
          // Direct match
          if (queryWord === entryWord) {
            semanticScore += 10
          }
          // Partial match
          else if (queryWord.includes(entryWord) || entryWord.includes(queryWord)) {
            semanticScore += 5
          }
          // Synonym match
          else if (this.areSynonyms(queryWord, entryWord)) {
            semanticScore += 7
          }
        })
      })

      if (semanticScore > 15) {
        results.push({ ...entry, semanticScore })
      }
    })

    return results
  }

  // Find fuzzy matches with improved algorithm
  findFuzzyMatches(query, data) {
    const results = []
    const queryLower = query.toLowerCase()

    data.forEach((entry) => {
      const keyword = entry.keyword.toLowerCase()
      const reply = entry.reply.toLowerCase()

      const keywordSimilarity = this.calculateSimilarity(queryLower, keyword)
      const replySimilarity = this.calculateSimilarity(queryLower, reply)
      const maxSimilarity = Math.max(keywordSimilarity, replySimilarity)

      if (maxSimilarity > 0.3) {
        results.push({
          ...entry,
          fuzzyScore: maxSimilarity * 100,
          keywordSimilarity,
          replySimilarity,
        })
      }
    })

    return results
  }

  // Find context-based matches
  findContextMatches(query, data, context) {
    const results = []
    const contextKeywords = context.keywords

    if (contextKeywords.length === 0) return results

    data.forEach((entry) => {
      let contextScore = 0
      const entryText = `${entry.keyword} ${entry.reply} ${entry.solution}`.toLowerCase()

      contextKeywords.forEach((keyword) => {
        if (entryText.includes(keyword.toLowerCase())) {
          contextScore += 5
        }
      })

      // Boost score based on context level
      if (context.level === "beginner" && entryText.includes("basic")) contextScore += 10
      if (context.level === "advanced" && entryText.includes("advanced")) contextScore += 10
      if (context.urgency === "high" && entryText.includes("quick")) contextScore += 5

      if (contextScore > 5) {
        results.push({ ...entry, contextScore })
      }
    })

    return results
  }

  // Calculate final score with all factors
  calculateFinalScore(result, intent, context, userContext) {
    let score = result.baseScore || 0

    // Add component scores
    if (result.semanticScore) score += result.semanticScore
    if (result.fuzzyScore) score += result.fuzzyScore
    if (result.contextScore) score += result.contextScore

    // Apply intent weight
    if (intent && intent.weight) {
      score *= intent.weight
    }

    // Apply context modifiers
    if (context.urgency === "high") score *= 1.1
    if (context.specificity === "detailed") score *= 1.05

    // Apply user preference learning
    if (userContext.userId && this.userPreferences.has(userContext.userId)) {
      const preferences = this.userPreferences.get(userContext.userId)
      if (preferences.preferredTopics) {
        const entryText = `${result.keyword} ${result.reply}`.toLowerCase()
        preferences.preferredTopics.forEach((topic) => {
          if (entryText.includes(topic.toLowerCase())) {
            score *= 1.2
          }
        })
      }
    }

    // Boost recent successful matches
    const entryKey = `${result.keyword}-${result.reply}`
    if (this.queryHistory.some((h) => h.successfulMatch === entryKey && Date.now() - h.timestamp < 86400000)) {
      score *= 1.15
    }

    return Math.round(score)
  }

  // Check if two words are synonyms
  areSynonyms(word1, word2) {
    for (const [term, synonyms] of this.synonyms) {
      if ((term === word1 || synonyms.includes(word1)) && (term === word2 || synonyms.includes(word2))) {
        return true
      }
    }
    return false
  }

  // Calculate similarity between two strings
  calculateSimilarity(str1, str2) {
    if (!str1 || !str2) return 0

    const longer = str1.length > str2.length ? str1 : str2
    const shorter = str1.length > str2.length ? str2 : str1

    if (longer.length === 0) return 1.0

    const distance = this.levenshteinDistance(longer, shorter)
    return (longer.length - distance) / longer.length
  }

  // Calculate Levenshtein distance
  levenshteinDistance(str1, str2) {
    const matrix = []

    for (let i = 0; i <= str2.length; i++) {
      matrix[i] = [i]
    }

    for (let j = 0; j <= str1.length; j++) {
      matrix[0][j] = j
    }

    for (let i = 1; i <= str2.length; i++) {
      for (let j = 1; j <= str1.length; j++) {
        if (str2.charAt(i - 1) === str1.charAt(j - 1)) {
          matrix[i][j] = matrix[i - 1][j - 1]
        } else {
          matrix[i][j] = Math.min(matrix[i - 1][j - 1] + 1, matrix[i][j - 1] + 1, matrix[i - 1][j] + 1)
        }
      }
    }

    return matrix[str2.length][str1.length]
  }

  // Learn from user interactions
  learnFromQuery(query, results, userContext) {
    const queryData = {
      query: query,
      timestamp: Date.now(),
      resultsCount: results.length,
      topResult: results[0] || null,
      userContext: userContext,
    }

    this.queryHistory.push(queryData)

    // Keep only recent history (last 100 queries)
    if (this.queryHistory.length > 100) {
      this.queryHistory.shift()
    }

    // Update user preferences if user ID is provided
    if (userContext.userId) {
      this.updateUserPreferences(userContext.userId, query, results)
    }
  }

  // Update user preferences based on successful interactions
  updateUserPreferences(userId, query, results) {
    if (!this.userPreferences.has(userId)) {
      this.userPreferences.set(userId, {
        preferredTopics: [],
        queryPatterns: [],
        successfulMatches: [],
      })
    }

    const preferences = this.userPreferences.get(userId)

    // Extract topics from successful queries
    if (results.length > 0) {
      const topResult = results[0]
      const topics = this.extractTechnicalTerms(query)
      topics.forEach((topic) => {
        if (!preferences.preferredTopics.includes(topic)) {
          preferences.preferredTopics.push(topic)
        }
      })

      // Limit preferred topics to prevent memory bloat
      if (preferences.preferredTopics.length > 20) {
        preferences.preferredTopics = preferences.preferredTopics.slice(-20)
      }
    }
  }

  // Mark a query result as successful (called when user is satisfied)
  markQuerySuccessful(query, result, userContext) {
    const entryKey = `${result.keyword}-${result.reply}`

    // Update query history
    const recentQuery = this.queryHistory
      .slice()
      .reverse()
      .find((h) => h.query.toLowerCase() === query.toLowerCase())

    if (recentQuery) {
      recentQuery.successfulMatch = entryKey
      recentQuery.userSatisfied = true
    }

    // Update user preferences
    if (userContext.userId) {
      const preferences = this.userPreferences.get(userContext.userId)
      if (preferences) {
        preferences.successfulMatches.push({
          query: query,
          result: entryKey,
          timestamp: Date.now(),
        })

        // Keep only recent successful matches
        if (preferences.successfulMatches.length > 50) {
          preferences.successfulMatches = preferences.successfulMatches.slice(-50)
        }
      }
    }
  }

  // Get search analytics
  getAnalytics() {
    const totalQueries = this.queryHistory.length
    const successfulQueries = this.queryHistory.filter((h) => h.userSatisfied).length
    const averageResults = this.queryHistory.reduce((sum, h) => sum + h.resultsCount, 0) / totalQueries || 0

    const topQueries = this.queryHistory
      .reduce((acc, h) => {
        acc[h.query] = (acc[h.query] || 0) + 1
        return acc
      }, {})
      .entries()
      .sort(([, a], [, b]) => b - a)
      .slice(0, 10)

    return {
      totalQueries,
      successfulQueries,
      successRate: totalQueries > 0 ? (successfulQueries / totalQueries) * 100 : 0,
      averageResults,
      topQueries: Object.fromEntries(topQueries),
      totalUsers: this.userPreferences.size,
    }
  }
}

module.exports = AISearchEngine
