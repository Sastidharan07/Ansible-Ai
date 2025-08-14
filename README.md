# Ansible AI Tool

A formal and attractive web-based Ansible AI assistant that helps users with automation queries and provides intelligent solutions from a comprehensive knowledge base.

## Features

- 🤖 **AI-Powered Search**: Advanced natural language processing with intent recognition
- 📊 **Session Management**: Robust session tracking with persistence and analytics
- 🎯 **Smart Matching**: Fuzzy search, semantic matching, and synonym handling
- 📈 **Analytics Dashboard**: Comprehensive usage statistics and performance metrics
- 🔒 **Security**: Session security, input validation, and error handling
- 📱 **Responsive Design**: Professional UI that works on all devices
- ⚡ **Performance**: Optimized for speed with caching and efficient algorithms

## Quick Start

### Prerequisites

- Node.js 14+ 
- npm or yarn

### Installation

1. **Clone or download the project files**

2. **Install dependencies**
   \`\`\`bash
   npm install
   \`\`\`

3. **Setup test data** (automatically runs before start)
   \`\`\`bash
   npm run setup
   \`\`\`

4. **Start the server**
   \`\`\`bash
   npm start
   \`\`\`

5. **Open your browser**
   Navigate to `http://localhost:3000`

## Usage

### Basic Usage

1. **Ask Questions**: Type your Ansible-related questions in natural language
2. **Get Solutions**: Receive intelligent responses from the knowledge base
3. **Provide Feedback**: Mark solutions as helpful to improve AI learning
4. **Track Progress**: Monitor your query attempts and session statistics

### Example Queries

- "How do I create a playbook?"
- "What are handlers in Ansible?"
- "How to use variables?"
- "Best practices for roles"
- "Troubleshoot playbook errors"

### Knowledge Base

The system uses an Excel file (`ansiblequery.xlsx`) with three columns:
- **Column A (Keyword)**: Search keywords
- **Column B (Reply)**: Alternative user queries  
- **Column C (Solution)**: AI responses and solutions

## Configuration

### Environment Variables

\`\`\`bash
# Server Configuration
PORT=3000
NODE_ENV=production

# Session Configuration  
SESSION_SECRET=your-secret-key-here

# Data Configuration
XLSX_FILE_PATH=ansiblequery.xlsx
\`\`\`

### Session Settings

- **Session Timeout**: 30 minutes of inactivity
- **Max Session Age**: 24 hours
- **Max Concurrent Sessions**: 1000
- **Session Persistence**: File-based storage in production

## API Endpoints

### User Endpoints

- `GET /` - Main application interface
- `POST /query` - Submit queries for AI processing
- `POST /satisfied` - Mark query as successfully resolved
- `POST /reset` - Reset session attempts

### Admin Endpoints

- `GET /admin/status` - Server and data statistics
- `GET /admin/sessions` - Active session information
- `GET /admin/analytics` - Search and usage analytics
- `POST /admin/reload` - Reload knowledge base data
- `GET /admin/export-sessions` - Export session data

## Testing

### Run All Tests

\`\`\`bash
npm test
\`\`\`

This will:
1. Start a test server on port 3001
2. Run comprehensive integration tests
3. Generate a detailed test report
4. Stop the test server

### Test Categories

- **Health Checks**: Server availability and data loading
- **Query Flow**: End-to-end user interactions
- **Session Management**: Session tracking and persistence
- **AI Features**: Search intelligence and learning
- **Error Handling**: Graceful failure management
- **Performance**: Concurrent request handling

### Manual Testing

\`\`\`bash
# Start server manually
npm start

# Run tests against running server
npm run test-only
\`\`\`

## Architecture

### Core Components

1. **Express Server** (`server.js`)
   - Route handling and middleware
   - Session management integration
   - Error handling and logging

2. **XLSX Handler** (`lib/xlsxHandler.js`)
   - Data loading and validation
   - Search coordination
   - Analytics integration

3. **AI Search Engine** (`lib/aiSearchEngine.js`)
   - Natural language processing
   - Intent recognition and classification
   - Semantic matching and scoring

4. **Session Manager** (`lib/sessionManager.js`)
   - Session lifecycle management
   - User tracking and analytics
   - Automatic cleanup and health monitoring

5. **Frontend Interface** (`views/`, `public/`)
   - Responsive EJS templates
   - Interactive JavaScript functionality
   - Professional CSS styling

### Data Flow

1. User submits query through web interface
2. Session manager tracks user context and attempts
3. AI search engine processes query with NLP
4. XLSX handler searches knowledge base
5. Results ranked and returned to user
6. User feedback captured for learning

## Deployment

### Production Setup

1. **Environment Configuration**
   \`\`\`bash
   export NODE_ENV=production
   export SESSION_SECRET=your-secure-secret
   export PORT=3000
   \`\`\`

2. **Process Management** (PM2 recommended)
   \`\`\`bash
   npm install -g pm2
   pm2 start server.js --name ansible-ai-tool
   pm2 save
   pm2 startup
   \`\`\`

3. **Reverse Proxy** (Nginx example)
   ```nginx
   server {
       listen 80;
       server_name your-domain.com;
       
       location / {
           proxy_pass http://localhost:3000;
           proxy_set_header Host $host;
           proxy_set_header X-Real-IP $remote_addr;
       }
   }
   \`\`\`

### Docker Deployment

\`\`\`dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
EXPOSE 3000
CMD ["npm", "start"]
\`\`\`

## Monitoring

### Health Monitoring

- Server status: `GET /admin/status`
- Session health: Automatic validation and cleanup
- Memory usage: Process monitoring included
- Error logging: Console and file-based logging

### Analytics

- Query success rates
- Session duration statistics  
- Popular search terms
- User interaction patterns
- Performance metrics

## Troubleshooting

### Common Issues

1. **XLSX File Not Found**
   \`\`\`bash
   npm run setup  # Regenerate sample data
   \`\`\`

2. **Session Issues**
   - Clear `sessions/` directory
   - Restart server
   - Check file permissions

3. **Performance Issues**
   - Monitor memory usage
   - Check session cleanup intervals
   - Optimize XLSX file size

4. **Search Not Working**
   - Verify XLSX file format
   - Check data validation logs
   - Test with sample queries

### Debug Mode

\`\`\`bash
DEBUG=* npm start  # Enable all debug output
\`\`\`

## Contributing

### Development Setup

\`\`\`bash
# Install with dev dependencies
npm install

# Start with auto-reload
npm run dev

# Run tests during development
npm test
\`\`\`

### Code Structure

- Follow existing patterns and conventions
- Add tests for new functionality
- Update documentation for API changes
- Maintain backward compatibility

## License

MIT License - see LICENSE file for details

## Support

For issues and questions:
1. Check the troubleshooting section
2. Review test results and logs
3. Create detailed issue reports
4. Include system information and error messages

---

**Ansible AI Tool** - Intelligent automation assistance powered by advanced search and session management.
