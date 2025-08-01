import React, { useState, useEffect } from 'react';
import './App.css';

// Logger implementation (you can import from ../../Logging Middleware/logger.js in real implementation)
class Logger {
  constructor() {
    this.logs = [];
    this.logLevel = { ERROR: 0, WARN: 1, INFO: 2, DEBUG: 3 };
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
      
      const consoleMethod = level === 'ERROR' ? 'error' : 
                           level === 'WARN' ? 'warn' : 
                           level === 'INFO' ? 'info' : 'log';
      console[consoleMethod](`[${level}] ${message}`, metadata);
    }
  }

  error(message, metadata = {}) { this.log('ERROR', message, { ...metadata, source: 'URL_SHORTENER' }); }
  warn(message, metadata = {}) { this.log('WARN', message, { ...metadata, source: 'URL_SHORTENER' }); }
  info(message, metadata = {}) { this.log('INFO', message, { ...metadata, source: 'URL_SHORTENER' }); }
  debug(message, metadata = {}) { this.log('DEBUG', message, { ...metadata, source: 'URL_SHORTENER' }); }
}

const logger = new Logger();

function App() {
  const [urls, setUrls] = useState([{ original: '', validity: '', customCode: '' }]);
  const [shortenedUrls, setShortenedUrls] = useState([]);
  const [allUrls, setAllUrls] = useState([]);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const [analyticsOpen, setAnalyticsOpen] = useState(false);
  const [selectedUrl, setSelectedUrl] = useState(null);

  useEffect(() => {
    logger.info('URL Shortener App initialized');
    loadStoredUrls();
  }, []);

  const loadStoredUrls = () => {
    try {
      const stored = JSON.parse(localStorage.getItem('shortenedUrls') || '[]');
      setAllUrls(stored);
      logger.debug('Loaded stored URLs', { count: stored.length });
    } catch (err) {
      logger.error('Failed to load stored URLs', { error: err.message });
    }
  };

  const saveToStorage = (urlData) => {
    try {
      const existing = JSON.parse(localStorage.getItem('shortenedUrls') || '[]');
      const updated = [...existing, ...urlData];
      localStorage.setItem('shortenedUrls', JSON.stringify(updated));
      setAllUrls(updated);
      logger.info('URLs saved to storage', { count: urlData.length });
    } catch (err) {
      logger.error('Failed to save URLs to storage', { error: err.message });
    }
  };

  const validateUrl = (url) => {
    try {
      new URL(url);
      return true;
    } catch {
      return false;
    }
  };

  const generateShortCode = () => {
    const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let result = '';
    for (let i = 0; i < 6; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
  };

  const isShortCodeUnique = (code) => {
    return !allUrls.some(url => url.shortCode === code);
  };

  const addUrlField = () => {
    if (urls.length < 5) {
      setUrls([...urls, { original: '', validity: '', customCode: '' }]);
      logger.debug('Added new URL field', { totalFields: urls.length + 1 });
    }
  };

  const removeUrlField = (index) => {
    if (urls.length > 1) {
      const newUrls = urls.filter((_, i) => i !== index);
      setUrls(newUrls);
      logger.debug('Removed URL field', { index, remainingFields: newUrls.length });
    }
  };

  const updateUrl = (index, field, value) => {
    const newUrls = [...urls];
    newUrls[index][field] = value;
    setUrls(newUrls);
  };

  const handleSubmit = () => {
    setError('');
    setSuccess('');
    setLoading(true);
    
    logger.info('Starting URL shortening process', { urlCount: urls.length });

    const validUrls = [];
    const errors = [];

    urls.forEach((url, index) => {
      if (!url.original.trim()) {
        errors.push(`URL ${index + 1}: Original URL is required`);
        return;
      }

      if (!validateUrl(url.original)) {
        errors.push(`URL ${index + 1}: Invalid URL format`);
        return;
      }

      const validity = url.validity ? parseInt(url.validity) : 30;
      if (isNaN(validity) || validity <= 0) {
        errors.push(`URL ${index + 1}: Validity must be a positive number`);
        return;
      }

      if (url.customCode && !/^[a-zA-Z0-9]{3,10}$/.test(url.customCode)) {
        errors.push(`URL ${index + 1}: Custom code must be 3-10 alphanumeric characters`);
        return;
      }

      if (url.customCode && !isShortCodeUnique(url.customCode)) {
        errors.push(`URL ${index + 1}: Custom code already exists`);
        return;
      }

      validUrls.push({ ...url, validity });
    });

    if (errors.length > 0) {
      setError(errors.join('; '));
      setLoading(false);
      logger.warn('Validation failed', { errors });
      return;
    }

    const results = validUrls.map((url, index) => {
      let shortCode = url.customCode;
      if (!shortCode) {
        do {
          shortCode = generateShortCode();
        } while (!isShortCodeUnique(shortCode));
      }

      const now = new Date();
      const expiryDate = new Date(now.getTime() + url.validity * 60000);

      const urlData = {
        id: Date.now() + index,
        originalUrl: url.original,
        shortCode: shortCode,
        shortUrl: `http://localhost:3000/${shortCode}`,
        createdAt: now.toISOString(),
        expiresAt: expiryDate.toISOString(),
        clicks: 0,
        clickDetails: []
      };

      logger.info('URL shortened successfully', { 
        originalUrl: url.original, 
        shortCode, 
        validity: url.validity 
      });

      return urlData;
    });

    setShortenedUrls(results);
    saveToStorage(results);
    setSuccess(`Successfully shortened ${results.length} URL(s)`);
    setLoading(false);

    setUrls([{ original: '', validity: '', customCode: '' }]);
  };

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text).then(() => {
      logger.info('Short URL copied to clipboard', { url: text });
    });
  };

  const handleRedirect = (shortCode) => {
    const url = allUrls.find(u => u.shortCode === shortCode);
    if (!url) {
      logger.warn('Short URL not found', { shortCode });
      setError('Short URL not found');
      return;
    }

    if (new Date() > new Date(url.expiresAt)) {
      logger.warn('Short URL expired', { shortCode, expiresAt: url.expiresAt });
      setError('This short URL has expired');
      return;
    }

    const clickData = {
      timestamp: new Date().toISOString(),
      source: 'Direct',
      location: 'Unknown'
    };

    const updatedUrls = allUrls.map(u => {
      if (u.shortCode === shortCode) {
        return {
          ...u,
          clicks: u.clicks + 1,
          clickDetails: [...u.clickDetails, clickData]
        };
      }
      return u;
    });

    setAllUrls(updatedUrls);
    localStorage.setItem('shortenedUrls', JSON.stringify(updatedUrls));

    logger.info('Redirecting user', { shortCode, originalUrl: url.originalUrl });
    window.open(url.originalUrl, '_blank');
  };

  const showAnalytics = (url) => {
    setSelectedUrl(url);
    setAnalyticsOpen(true);
    logger.debug('Showing analytics', { shortCode: url.shortCode });
  };

  const deleteUrl = (id) => {
    const updatedUrls = allUrls.filter(url => url.id !== id);
    setAllUrls(updatedUrls);
    localStorage.setItem('shortenedUrls', JSON.stringify(updatedUrls));
    logger.info('URL deleted', { id });
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleString();
  };

  const isExpired = (expiresAt) => {
    return new Date() > new Date(expiresAt);
  };

  return (
    <div className="app-container">
      <h1 className="app-header">🔗 URL Shortener</h1>
      
      <div className="card">
        <h2>Shorten URLs (up to 5)</h2>
        
        {urls.map((url, index) => (
          <div key={index} className="url-box">
            <div className="form-row">
              <input
                className="input-field"
                placeholder={`Original URL ${index + 1} (required)`}
                value={url.original}
                onChange={(e) => updateUrl(index, 'original', e.target.value)}
              />
              <input
                className="input-field input-small"
                type="number"
                placeholder="Minutes (30)"
                value={url.validity}
                onChange={(e) => updateUrl(index, 'validity', e.target.value)}
              />
              <input
                className="input-field input-small"
                placeholder="Custom code"
                value={url.customCode}
                onChange={(e) => updateUrl(index, 'customCode', e.target.value)}
              />
              {urls.length > 1 && (
                <button
                  className="button-danger"
                  onClick={() => removeUrlField(index)}
                >
                  Remove
                </button>
              )}
              {index === urls.length - 1 && urls.length < 5 && (
                <button
                  className="button-secondary"
                  onClick={addUrlField}
                >
                  Add URL
                </button>
              )}
            </div>
          </div>
        ))}
        
        <button
          className={`button-primary ${loading ? 'loading' : ''}`}
          onClick={handleSubmit}
          disabled={loading}
        >
          {loading ? 'Shortening...' : 'Shorten URLs'}
        </button>
      </div>

      {error && (
        <div className="alert alert-error">
          {error}
          <button className="close-btn" onClick={() => setError('')}>✕</button>
        </div>
      )}

      {success && (
        <div className="alert alert-success">
          {success}
          <button className="close-btn" onClick={() => setSuccess('')}>✕</button>
        </div>
      )}

      {shortenedUrls.length > 0 && (
        <div className="card">
          <h2 className="success-header">✅ URLs Shortened Successfully</h2>
          {shortenedUrls.map((url, index) => (
            <div key={index} className="result-box">
              <p><strong>Original:</strong> {url.originalUrl}</p>
              <div className="short-url-row">
                <span className="short-url">{url.shortUrl}</span>
                <button
                  className="button-secondary"
                  onClick={() => copyToClipboard(url.shortUrl)}
                >
                  📋 Copy
                </button>
              </div>
              <p><strong>Expires:</strong> {formatDate(url.expiresAt)}</p>
            </div>
          ))}
        </div>
      )}

      {allUrls.length > 0 && (
        <div className="card">
          <h2>📊 All Shortened URLs & Statistics</h2>
          
          <div className="table-container">
            <table className="stats-table">
              <thead>
                <tr>
                  <th>Short URL</th>
                  <th>Original URL</th>
                  <th>Created</th>
                  <th>Expires</th>
                  <th>Clicks</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {allUrls.map((url) => (
                  <tr key={url.id}>
                    <td>
                      <div className="url-cell">
                        <button
                          className={`button-link ${isExpired(url.expiresAt) ? 'disabled' : ''}`}
                          onClick={() => handleRedirect(url.shortCode)}
                          disabled={isExpired(url.expiresAt)}
                        >
                          /{url.shortCode}
                        </button>
                        <button
                          className="button-icon"
                          onClick={() => copyToClipboard(url.shortUrl)}
                        >
                          📋
                        </button>
                      </div>
                    </td>
                    <td>
                      <div className="url-text">{url.originalUrl}</div>
                    </td>
                    <td>{formatDate(url.createdAt)}</td>
                    <td>{formatDate(url.expiresAt)}</td>
                    <td>
                      <span className="chip chip-primary">
                        👁 {url.clicks}
                      </span>
                    </td>
                    <td>
                      <span className={`chip ${isExpired(url.expiresAt) ? 'chip-error' : 'chip-success'}`}>
                        {isExpired(url.expiresAt) ? 'Expired' : 'Active'}
                      </span>
                    </td>
                    <td>
                      <button
                        className="button-secondary"
                        onClick={() => showAnalytics(url)}
                      >
                        📈 Stats
                      </button>
                      <button
                        className="button-danger"
                        onClick={() => deleteUrl(url.id)}
                        style={{marginLeft: '5px'}}
                      >
                        🗑 Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {analyticsOpen && (
        <div className="modal" onClick={() => setAnalyticsOpen(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h2>📈 Analytics for /{selectedUrl?.shortCode}</h2>
            
            {selectedUrl && (
              <div>
                <div className="analytics-grid">
                  <div className="analytics-card">
                    <h3 className="analytics-title">👁 Total Clicks</h3>
                    <h1 className="analytics-number">{selectedUrl.clicks}</h1>
                  </div>
                  <div className="analytics-card">
                    <h3 className="analytics-title">⏰ Created</h3>
                    <p>{formatDate(selectedUrl.createdAt)}</p>
                  </div>
                </div>

                <hr />

                <h3>Click Details</h3>
                
                {selectedUrl.clickDetails.length > 0 ? (
                  <table className="stats-table">
                    <thead>
                      <tr>
                        <th>⏰ Timestamp</th>
                        <th>Source</th>
                        <th>📍 Location</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedUrl.clickDetails.map((click, index) => (
                        <tr key={index}>
                          <td>{formatDate(click.timestamp)}</td>
                          <td>{click.source}</td>
                          <td>{click.location}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <p className="no-data">No clicks recorded yet.</p>
                )}
              </div>
            )}
            
            <div className="modal-actions">
              <button className="button-primary" onClick={() => setAnalyticsOpen(false)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;