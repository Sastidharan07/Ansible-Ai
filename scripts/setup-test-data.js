const { createSampleXLSX } = require("../lib/sampleDataGenerator")
const path = require("path")

console.log("🔧 Setting up test data for Ansible AI Tool...")

try {
  // Create sample XLSX file
  const xlsxPath = path.join(__dirname, "..", "ansiblequery.xlsx")
  createSampleXLSX(xlsxPath)

  console.log("✅ Test data setup complete!")
  console.log(`📁 Sample XLSX file created at: ${xlsxPath}`)
  console.log("\n🚀 You can now start the server with: npm start")
  console.log("🧪 Run tests with: npm test")
} catch (error) {
  console.error("❌ Failed to setup test data:", error.message)
  process.exit(1)
}
