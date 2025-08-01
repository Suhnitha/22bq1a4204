class Logger {
  constructor() {
    this.logs = [];
    this.logLevel = {
      ERROR: 0,
      WARN: 1,
      INFO: 2,
      DEBUG: 3
    };
    this.currentLevel = this.logLevel.DEBUG;
  }

  formatMessage(level, message, metadata = {}) {
    return {
      timestamp: new Date().toISOString(),
      level: level,
      message: message,
      metadata: metadata,
      id: Date.now() + Math.random()
    };
  }

  log(level, message, metadata = {}) {
    if (this.logLevel[level] <= this.currentLevel) {
      const logEntry = this.formatMessage(level, message, metadata);
      this.logs.push(logEntry);
      
      // Also output to console for development
      const consoleMethod = level === 'ERROR' ? 'error' : 
                           level === 'WARN' ? 'warn' : 
                           level === 'INFO' ? 'info' : 'log';
      console[consoleMethod](`[${level}] ${message}`, metadata);
    }
  }

  error(message, metadata = {}) {
    this.log('ERROR', message, { ...metadata, source: 'URL_SHORTENER' });
  }

  warn(message, metadata = {}) {
    this.log('WARN', message, { ...metadata, source: 'URL_SHORTENER' });
  }

  info(message, metadata = {}) {
    this.log('INFO', message, { ...metadata, source: 'URL_SHORTENER' });
  }

  debug(message, metadata = {}) {
    this.log('DEBUG', message, { ...metadata, source: 'URL_SHORTENER' });
  }

  getLogs(level = null) {
    if (level) {
      return this.logs.filter(log => log.level === level);
    }
    return this.logs;
  }

  clearLogs() {
    this.logs = [];
  }

  setLogLevel(level) {
    if (this.logLevel.hasOwnProperty(level)) {
      this.currentLevel = this.logLevel[level];
      this.info(`Log level set to ${level}`);
    }
  }
}

// Create singleton instance
const logger = new Logger();

export default logger;