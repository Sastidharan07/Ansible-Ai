const XLSX = require("xlsx")
const path = require("path")
const AISearchEngine = require("./aiSearchEngine")

class XLSXHandler {
  constructor(filePath = "ansiblequery.xlsx") {
    this.filePath = filePath
    this.data = []
    this.isLoaded = false
    this.lastModified = null
    this.aiSearchEngine = new AISearchEngine()
  }

  // Load and parse XLSX file
  async loadData() {
    try {
      const fullPath = path.resolve(this.filePath)
      console.log(`Loading XLSX data from: ${fullPath}`)

      // Check if file exists
      const fs = require("fs")
      if (!fs.existsSync(fullPath)) {
        throw new Error(`XLSX file not found: ${fullPath}`)
      }

      // Get file stats for caching
      const stats = fs.statSync(fullPath)

      // Skip reload if file hasn't changed
      if (this.isLoaded && this.lastModified && stats.mtime <= this.lastModified) {
        console.log("XLSX file unchanged, using cached data")
        return this.data
      }

      // Load workbook
      const workbook = XLSX.readFile(fullPath)

      if (!workbook.SheetNames || workbook.SheetNames.length === 0) {
        throw new Error("No sheets found in XLSX file")
      }

      const sheetName = workbook.SheetNames[0]
      const worksheet = workbook.Sheets[sheetName]

      if (!worksheet) {
        throw new Error(`Sheet "${sheetName}" not found`)
      }

      // Convert to JSON with proper headers
      const rawData = XLSX.utils.sheet_to_json(worksheet, {
        header: ["keyword", "reply", "solution"],
        defval: "", // Default value for empty cells
      })

      // Validate and clean data
      this.data = this.validateAndCleanData(rawData)
      this.isLoaded = true
      this.lastModified = stats.mtime

      console.log(`Successfully loaded ${this.data.length} valid entries from XLSX`)
      return this.data
    } catch (error) {
      console.error("Error loading XLSX file:", error.message)
      this.isLoaded = false
      throw error
    }
  }

  // Validate and clean the loaded data
  validateAndCleanData(rawData) {
    const cleanData = []

    rawData.forEach((row, index) => {
      // Skip header row if it contains "Keyword", "Reply", "Solution"
      if (
        index === 0 &&
        (row.keyword?.toLowerCase().includes("keyword") ||
          row.reply?.toLowerCase().includes("reply") ||
          row.solution?.toLowerCase().includes("solution"))
      ) {
        return
      }

      // Validate required fields
      if (!row.keyword && !row.reply) {
        console.warn(`Row ${index + 1}: Missing both keyword and reply, skipping`)
        return
      }

      if (!row.solution || row.solution.trim() === "") {
        console.warn(`Row ${index + 1}: Missing solution, skipping`)
        return
      }

      // Clean and normalize data
      const cleanRow = {
        keyword: (row.keyword || "").toString().trim(),
        reply: (row.reply || "").toString().trim(),
        solution: row.solution.toString().trim(),
        rowIndex: index + 1,
      }

      cleanData.push(cleanRow)
    })

    return cleanData
  }

  // Enhanced search functionality with AI
  searchEntries(query, userContext = {}) {
    if (!this.isLoaded || !query) {
      return []
    }

    const searchResult = this.aiSearchEngine.intelligentSearch(query, this.data, userContext)

    // Return results in the expected format
    return searchResult.results.map((result) => ({
      ...result,
      searchMetadata: {
        intent: searchResult.intent,
        context: searchResult.context,
        totalMatches: searchResult.totalMatches,
        processedQuery: searchResult.processedQuery,
      },
    }))
  }

  // Get best match for a query with AI enhancements
  getBestMatch(query, userContext = {}) {
    const results = this.searchEntries(query, userContext)
    return results.length > 0 ? results[0] : null
  }

  markQuerySuccessful(query, result, userContext = {}) {
    this.aiSearchEngine.markQuerySuccessful(query, result, userContext)
  }

  getSearchAnalytics() {
    return this.aiSearchEngine.getAnalytics()
  }

  // Get data statistics
  getStats() {
    return {
      totalEntries: this.data.length,
      isLoaded: this.isLoaded,
      lastModified: this.lastModified,
      filePath: this.filePath,
      entriesWithKeywords: this.data.filter((entry) => entry.keyword).length,
      entriesWithReplies: this.data.filter((entry) => entry.reply).length,
    }
  }

  // Reload data (useful for development)
  async reloadData() {
    this.isLoaded = false
    this.lastModified = null
    return await this.loadData()
  }
}

module.exports = XLSXHandler
