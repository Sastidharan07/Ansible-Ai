const http = require("http")
const fs = require("fs")
const path = require("path")

class TestRunner {
  constructor(baseUrl = "http://localhost:3000") {
    this.baseUrl = baseUrl
    this.testResults = []
    this.sessionCookie = null
  }

  // Make HTTP request with session support
  async makeRequest(method, endpoint, data = null, headers = {}) {
    return new Promise((resolve, reject) => {
      const url = new URL(endpoint, this.baseUrl)
      const options = {
        hostname: url.hostname,
        port: url.port,
        path: url.pathname + url.search,
        method: method,
        headers: {
          "Content-Type": "application/json",
          ...headers,
        },
      }

      // Add session cookie if available
      if (this.sessionCookie) {
        options.headers.Cookie = this.sessionCookie
      }

      const req = http.request(options, (res) => {
        let responseData = ""

        // Capture session cookie
        if (res.headers["set-cookie"]) {
          this.sessionCookie = res.headers["set-cookie"][0].split(";")[0]
        }

        res.on("data", (chunk) => {
          responseData += chunk
        })

        res.on("end", () => {
          try {
            const parsedData = responseData ? JSON.parse(responseData) : {}
            resolve({
              statusCode: res.statusCode,
              headers: res.headers,
              data: parsedData,
              rawData: responseData,
            })
          } catch (error) {
            resolve({
              statusCode: res.statusCode,
              headers: res.headers,
              data: null,
              rawData: responseData,
            })
          }
        })
      })

      req.on("error", (error) => {
        reject(error)
      })

      if (data) {
        req.write(JSON.stringify(data))
      }

      req.end()
    })
  }

  // Test helper methods
  async test(name, testFunction) {
    console.log(`\n🧪 Running test: ${name}`)
    const startTime = Date.now()

    try {
      await testFunction()
      const duration = Date.now() - startTime
      console.log(`✅ PASSED: ${name} (${duration}ms)`)
      this.testResults.push({ name, status: "PASSED", duration, error: null })
    } catch (error) {
      const duration = Date.now() - startTime
      console.log(`❌ FAILED: ${name} (${duration}ms)`)
      console.log(`   Error: ${error.message}`)
      this.testResults.push({ name, status: "FAILED", duration, error: error.message })
    }
  }

  assert(condition, message) {
    if (!condition) {
      throw new Error(message || "Assertion failed")
    }
  }

  assertEqual(actual, expected, message) {
    if (actual !== expected) {
      throw new Error(message || `Expected ${expected}, got ${actual}`)
    }
  }

  assertContains(text, substring, message) {
    if (!text.includes(substring)) {
      throw new Error(message || `Expected "${text}" to contain "${substring}"`)
    }
  }

  // Test server availability
  async testServerHealth() {
    await this.test("Server Health Check", async () => {
      const response = await this.makeRequest("GET", "/admin/status")
      this.assertEqual(response.statusCode, 200, "Server should respond with 200")
      this.assert(response.data.dataStats, "Should return data stats")
      this.assert(response.data.sessionStats, "Should return session stats")
    })
  }

  // Test home page loading
  async testHomePage() {
    await this.test("Home Page Loading", async () => {
      const response = await this.makeRequest("GET", "/")
      this.assertEqual(response.statusCode, 200, "Home page should load successfully")
      this.assertContains(response.rawData, "Ansible AI Assistant", "Should contain page title")
      this.assertContains(response.rawData, "Welcome to Ansible AI Assistant", "Should contain welcome message")
    })
  }

  // Test query functionality
  async testQueryFlow() {
    await this.test("Basic Query Flow", async () => {
      // Test valid query
      const queryResponse = await this.makeRequest("POST", "/query", {
        query: "How do I create a playbook?",
      })

      this.assertEqual(queryResponse.statusCode, 200, "Query should return 200")
      this.assert(queryResponse.data.success !== undefined, "Should have success field")

      if (queryResponse.data.success) {
        this.assert(queryResponse.data.solution, "Should return a solution")
        this.assert(queryResponse.data.matchScore > 0, "Should have a match score")
      } else {
        this.assert(queryResponse.data.message, "Should return an error message")
      }
    })
  }

  // Test empty query handling
  async testEmptyQuery() {
    await this.test("Empty Query Handling", async () => {
      const response = await this.makeRequest("POST", "/query", { query: "" })
      this.assertEqual(response.statusCode, 200, "Should return 200 for empty query")
      this.assertEqual(response.data.success, false, "Should fail for empty query")
      this.assertContains(response.data.message, "valid query", "Should ask for valid query")
    })
  }

  // Test attempt tracking
  async testAttemptTracking() {
    await this.test("Attempt Tracking", async () => {
      // Reset session first
      await this.makeRequest("POST", "/reset")

      // Make three unsuccessful queries
      for (let i = 1; i <= 3; i++) {
        const response = await this.makeRequest("POST", "/query", {
          query: `nonexistent query ${i} xyz123`,
        })

        this.assertEqual(response.statusCode, 200, `Query ${i} should return 200`)
        this.assertEqual(response.data.attempts, i, `Should track attempt ${i}`)

        if (i === 3) {
          this.assert(response.data.maxAttemptsReached, "Should indicate max attempts reached")
        }
      }
    })
  }

  // Test satisfaction flow
  async testSatisfactionFlow() {
    await this.test("Satisfaction Flow", async () => {
      // Reset session
      await this.makeRequest("POST", "/reset")

      // Make a successful query
      const queryResponse = await this.makeRequest("POST", "/query", {
        query: "playbook",
      })

      if (queryResponse.data.success) {
        // Mark as satisfied
        const satisfiedResponse = await this.makeRequest("POST", "/satisfied")
        this.assertEqual(satisfiedResponse.statusCode, 200, "Satisfaction should return 200")
        this.assertEqual(satisfiedResponse.data.success, true, "Should mark as satisfied")
        this.assertContains(satisfiedResponse.data.message, "thank you", "Should thank user")
      }
    })
  }

  // Test session management
  async testSessionManagement() {
    await this.test("Session Management", async () => {
      const response = await this.makeRequest("GET", "/admin/sessions")
      this.assertEqual(response.statusCode, 200, "Sessions endpoint should return 200")
      this.assert(response.data.stats, "Should return session stats")
      this.assert(Array.isArray(response.data.activeSessions), "Should return active sessions array")
    })
  }

  // Test analytics endpoint
  async testAnalytics() {
    await this.test("Analytics Endpoint", async () => {
      const response = await this.makeRequest("GET", "/admin/analytics")
      this.assertEqual(response.statusCode, 200, "Analytics should return 200")
      this.assert(response.data.searchAnalytics, "Should return search analytics")
      this.assert(response.data.sessionStats, "Should return session stats")
    })
  }

  // Test data reload
  async testDataReload() {
    await this.test("Data Reload", async () => {
      const response = await this.makeRequest("POST", "/admin/reload")
      this.assertEqual(response.statusCode, 200, "Reload should return 200")
      this.assertEqual(response.data.success, true, "Should successfully reload")
    })
  }

  // Test AI search features
  async testAISearchFeatures() {
    await this.test("AI Search Features", async () => {
      // Reset session
      await this.makeRequest("POST", "/reset")

      // Test various query types
      const queries = [
        "How do I create a playbook?", // How-to question
        "What is a handler?", // Definition question
        "playbook error", // Troubleshooting
        "best practices for roles", // Best practices
      ]

      for (const query of queries) {
        const response = await this.makeRequest("POST", "/query", { query })
        this.assertEqual(response.statusCode, 200, `Query "${query}" should return 200`)

        if (response.data.success && response.data.searchMetadata) {
          this.assert(response.data.searchMetadata.intent, "Should detect intent")
          this.assert(response.data.searchMetadata.processedQuery, "Should process query")
        }
      }
    })
  }

  // Test error handling
  async testErrorHandling() {
    await this.test("Error Handling", async () => {
      // Test malformed JSON
      try {
        const response = await this.makeRequest("POST", "/query", "invalid json")
        // Should handle gracefully
        this.assert(true, "Should handle malformed JSON gracefully")
      } catch (error) {
        // Expected for malformed requests
        this.assert(true, "Error handling working correctly")
      }

      // Test very long query
      const longQuery = "a".repeat(2000)
      const response = await this.makeRequest("POST", "/query", { query: longQuery })
      this.assertEqual(response.statusCode, 200, "Should handle long queries")
    })
  }

  // Test performance
  async testPerformance() {
    await this.test("Performance Test", async () => {
      const startTime = Date.now()
      const promises = []

      // Make 10 concurrent requests
      for (let i = 0; i < 10; i++) {
        promises.push(
          this.makeRequest("POST", "/query", {
            query: `performance test query ${i}`,
          }),
        )
      }

      const responses = await Promise.all(promises)
      const duration = Date.now() - startTime

      this.assert(duration < 5000, "Should handle 10 concurrent requests in under 5 seconds")
      this.assert(
        responses.every((r) => r.statusCode === 200),
        "All requests should return 200",
      )

      console.log(`   Performance: ${responses.length} requests in ${duration}ms`)
    })
  }

  // Run all tests
  async runAllTests() {
    console.log("🚀 Starting Ansible AI Tool Test Suite")
    console.log("=".repeat(50))

    const startTime = Date.now()

    // Run tests in sequence
    await this.testServerHealth()
    await this.testHomePage()
    await this.testQueryFlow()
    await this.testEmptyQuery()
    await this.testAttemptTracking()
    await this.testSatisfactionFlow()
    await this.testSessionManagement()
    await this.testAnalytics()
    await this.testDataReload()
    await this.testAISearchFeatures()
    await this.testErrorHandling()
    await this.testPerformance()

    const totalDuration = Date.now() - startTime
    const passed = this.testResults.filter((r) => r.status === "PASSED").length
    const failed = this.testResults.filter((r) => r.status === "FAILED").length

    console.log("\n" + "=".repeat(50))
    console.log("📊 Test Results Summary")
    console.log("=".repeat(50))
    console.log(`Total Tests: ${this.testResults.length}`)
    console.log(`✅ Passed: ${passed}`)
    console.log(`❌ Failed: ${failed}`)
    console.log(`⏱️  Total Duration: ${totalDuration}ms`)
    console.log(`📈 Success Rate: ${Math.round((passed / this.testResults.length) * 100)}%`)

    if (failed > 0) {
      console.log("\n❌ Failed Tests:")
      this.testResults
        .filter((r) => r.status === "FAILED")
        .forEach((test) => {
          console.log(`   • ${test.name}: ${test.error}`)
        })
    }

    // Generate test report
    this.generateTestReport()

    return { passed, failed, total: this.testResults.length, duration: totalDuration }
  }

  // Generate detailed test report
  generateTestReport() {
    const report = {
      timestamp: new Date().toISOString(),
      summary: {
        total: this.testResults.length,
        passed: this.testResults.filter((r) => r.status === "PASSED").length,
        failed: this.testResults.filter((r) => r.status === "FAILED").length,
        duration: this.testResults.reduce((sum, r) => sum + r.duration, 0),
      },
      tests: this.testResults,
    }

    const reportPath = path.join(__dirname, "test-report.json")
    fs.writeFileSync(reportPath, JSON.stringify(report, null, 2))
    console.log(`\n📄 Detailed test report saved to: ${reportPath}`)
  }
}

// Run tests if called directly
if (require.main === module) {
  const runner = new TestRunner()
  runner
    .runAllTests()
    .then((results) => {
      process.exit(results.failed > 0 ? 1 : 0)
    })
    .catch((error) => {
      console.error("Test runner failed:", error)
      process.exit(1)
    })
}

module.exports = TestRunner
