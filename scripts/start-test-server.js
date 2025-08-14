const { spawn } = require("child_process")
const http = require("http")
const path = require("path")

class TestServerManager {
  constructor() {
    this.serverProcess = null
    this.serverUrl = "http://localhost:3001"
  }

  // Start server for testing
  async startServer() {
    return new Promise((resolve, reject) => {
      console.log("🚀 Starting test server...")

      // Set test environment
      const env = { ...process.env, PORT: "3001", NODE_ENV: "test" }

      // Start server process
      this.serverProcess = spawn("node", ["server.js"], {
        cwd: path.join(__dirname, ".."),
        env: env,
        stdio: ["pipe", "pipe", "pipe"],
      })

      let serverOutput = ""

      this.serverProcess.stdout.on("data", (data) => {
        const output = data.toString()
        serverOutput += output
        console.log("Server:", output.trim())

        // Check if server is ready
        if (output.includes("server running on")) {
          setTimeout(() => resolve(), 1000) // Give server a moment to fully initialize
        }
      })

      this.serverProcess.stderr.on("data", (data) => {
        console.error("Server Error:", data.toString())
      })

      this.serverProcess.on("error", (error) => {
        reject(new Error(`Failed to start server: ${error.message}`))
      })

      this.serverProcess.on("exit", (code) => {
        if (code !== 0) {
          reject(new Error(`Server exited with code ${code}`))
        }
      })

      // Timeout after 10 seconds
      setTimeout(() => {
        if (this.serverProcess && !this.serverProcess.killed) {
          reject(new Error("Server startup timeout"))
        }
      }, 10000)
    })
  }

  // Stop server
  async stopServer() {
    if (this.serverProcess && !this.serverProcess.killed) {
      console.log("🛑 Stopping test server...")
      this.serverProcess.kill("SIGTERM")

      return new Promise((resolve) => {
        this.serverProcess.on("exit", () => {
          console.log("✅ Test server stopped")
          resolve()
        })

        // Force kill after 5 seconds
        setTimeout(() => {
          if (!this.serverProcess.killed) {
            this.serverProcess.kill("SIGKILL")
            resolve()
          }
        }, 5000)
      })
    }
  }

  // Check if server is responding
  async checkServerHealth() {
    return new Promise((resolve) => {
      const req = http.get(`${this.serverUrl}/admin/status`, (res) => {
        resolve(res.statusCode === 200)
      })

      req.on("error", () => {
        resolve(false)
      })

      req.setTimeout(2000, () => {
        req.destroy()
        resolve(false)
      })
    })
  }

  // Run full test cycle
  async runTests() {
    try {
      // Start server
      await this.startServer()

      // Wait for server to be healthy
      let attempts = 0
      while (attempts < 10) {
        const healthy = await this.checkServerHealth()
        if (healthy) {
          console.log("✅ Server is healthy and ready for testing")
          break
        }
        attempts++
        await new Promise((resolve) => setTimeout(resolve, 1000))
      }

      if (attempts >= 10) {
        throw new Error("Server health check failed")
      }

      // Run tests
      const TestRunner = require("../test/testRunner")
      const runner = new TestRunner("http://localhost:3001")
      const results = await runner.runAllTests()

      return results
    } finally {
      // Always stop server
      await this.stopServer()
    }
  }
}

// Run if called directly
if (require.main === module) {
  const manager = new TestServerManager()
  manager
    .runTests()
    .then((results) => {
      console.log("\n🎉 Test cycle complete!")
      process.exit(results.failed > 0 ? 1 : 0)
    })
    .catch((error) => {
      console.error("❌ Test cycle failed:", error.message)
      process.exit(1)
    })
}

module.exports = TestServerManager
