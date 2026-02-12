/**
 * content.js
 * Content script that runs on Instagram pages to track Reels watching activity
 * Detects when user watches a Reel and extracts metadata
 */

// Configuration
const STORAGE_KEY = 'reels';
const CHECK_INTERVAL = 2000; // Check every 2 seconds if on a reel
const REEL_URL_PATTERN = /\/reels?\/([A-Za-z0-9_-]+)/; // Matches both /reel/ and /reels/

// State tracking
let lastTrackedUrl = null;
let isTracking = false;
let checkIntervalId = null;

/**
 * Initialize the content script
 */
function init() {
  console.log('[Reel Tracker] Content script initialized');
  
  // Start tracking when page loads
  startTracking();
  
  // Listen for URL changes (Instagram is a SPA - Single Page Application)
  observeUrlChanges();
  
  // Listen for visibility changes (user switches tabs)
  document.addEventListener('visibilitychange', handleVisibilityChange);
}

/**
 * Start tracking reels
 */
function startTracking() {
  if (isTracking) return;
  
  isTracking = true;
  console.log('[Reel Tracker] Started tracking');
  
  // Check immediately
  checkForReel();
  
  // Set up periodic checking
  checkIntervalId = setInterval(checkForReel, CHECK_INTERVAL);
}

/**
 * Stop tracking reels
 */
function stopTracking() {
  if (!isTracking) return;
  
  isTracking = false;
  console.log('[Reel Tracker] Stopped tracking');
  
  if (checkIntervalId) {
    clearInterval(checkIntervalId);
    checkIntervalId = null;
  }
}

/**
 * Handle browser tab visibility changes
 * Stop tracking when tab is hidden, resume when visible
 */
function handleVisibilityChange() {
  if (document.hidden) {
    stopTracking();
  } else {
    startTracking();
  }
}

/**
 * Observe URL changes in the SPA
 * Instagram uses client-side routing, so we need to detect URL changes
 */
function observeUrlChanges() {
  let lastUrl = location.href;
  
  // Use MutationObserver to detect DOM changes that might indicate navigation
  const observer = new MutationObserver(() => {
    const currentUrl = location.href;
    if (currentUrl !== lastUrl) {
      lastUrl = currentUrl;
      console.log('[Reel Tracker] URL changed:', currentUrl);
      
      // Reset last tracked URL when navigating away from a reel
      if (!isReelPage(currentUrl)) {
        lastTrackedUrl = null;
      }
      
      // Check for reel immediately on URL change
      checkForReel();
    }
  });
  
  observer.observe(document.body, {
    childList: true,
    subtree: true
  });
  
  // Also listen to popstate events (back/forward navigation)
  window.addEventListener('popstate', () => {
    console.log('[Reel Tracker] Navigation detected (popstate)');
    checkForReel();
  });
}

/**
 * Check if current page is a Reel page
 * @param {string} url - URL to check (defaults to current URL)
 * @returns {boolean} True if on a reel page
 */
function isReelPage(url = window.location.href) {
  return REEL_URL_PATTERN.test(url);
}

/**
 * Main function to check if user is watching a reel and track it
 */
async function checkForReel() {
  const currentUrl = window.location.href;
  
  console.log('[Reel Tracker] Checking URL:', currentUrl);
  
  // Check if we're on a reel page
  if (!isReelPage(currentUrl)) {
    console.log('[Reel Tracker] Not a reel page');
    return;
  }
  
  console.log('[Reel Tracker] On reel page!');
  
  // Don't track the same reel twice in a row
  if (currentUrl === lastTrackedUrl) {
    console.log('[Reel Tracker] Already tracked this reel');
    return;
  }
  
  // Wait a bit for Instagram to load the content
  // This helps ensure meta tags and images are available
  await new Promise(resolve => setTimeout(resolve, 1000));
  
  // Extract reel data
  const reelData = extractReelData();
  
  if (!reelData) {
    console.error('[Reel Tracker] Could not extract reel data');
    return;
  }
  
  // If thumbnail extraction failed, try again after another delay
  if (!reelData.thumbnail) {
    console.log('[Reel Tracker] Thumbnail not found, retrying...');
    await new Promise(resolve => setTimeout(resolve, 1000));
    reelData.thumbnail = extractThumbnail();
  }
  
  console.log('[Reel Tracker] Extracted reel data:', reelData);
  
  // Save the reel
  await saveReel(reelData);
  
  // Update last tracked URL
  lastTrackedUrl = currentUrl;
  
  console.log('[Reel Tracker] Successfully tracked reel!');
}

/**
 * Extract reel metadata from the current page
 * @returns {Object|null} Reel data object or null if extraction fails
 */
function extractReelData() {
  try {
    console.log('[Reel Tracker] Starting data extraction...');
    
    const url = window.location.href;
    console.log('[Reel Tracker] URL:', url);
    
    // Extract creator username
    const creator = extractCreator();
    console.log('[Reel Tracker] Creator:', creator);
    
    // Extract caption
    const caption = extractCaption();
    console.log('[Reel Tracker] Caption:', caption ? caption.substring(0, 50) + '...' : 'none');
    
    // Extract hashtags from caption
    const hashtags = extractHashtags(caption);
    console.log('[Reel Tracker] Hashtags:', hashtags);
    
    // Extract audio/music name
    const audio = extractAudio();
    console.log('[Reel Tracker] Audio:', audio);
    
    // Extract thumbnail
    const thumbnail = extractThumbnail();
    console.log('[Reel Tracker] Thumbnail:', thumbnail);
    
    const reelData = {
      url,
      creator,
      caption,
      hashtags,
      audio,
      thumbnail,
      watchedAt: new Date().toISOString()
    };
    
    console.log('[Reel Tracker] Complete reel data:', reelData);
    
    return reelData;
  } catch (error) {
    console.error('[Reel Tracker] Error extracting reel data:', error);
    return null;
  }
}

/**
 * Extract creator username from the page
 * @returns {string} Creator username
 */
function extractCreator() {
  try {
    console.log('[Reel Tracker] Extracting creator...');
    
    // Method 1: Extract from URL in address bar (most reliable for /reels/ format)
    const currentPath = window.location.pathname;
    
    // Pattern 1: /username/reels/id or /username/reel/id
    const urlMatch1 = currentPath.match(/^\/([^\/]+)\/reels?\//);
    if (urlMatch1 && urlMatch1[1] && 
        urlMatch1[1] !== 'reels' && 
        urlMatch1[1] !== 'reel' &&
        urlMatch1[1] !== 'explore') {
      console.log('[Reel Tracker] Found creator via URL pattern 1:', urlMatch1[1]);
      return urlMatch1[1];
    }
    
    // Pattern 2: /reels/id (need to look elsewhere for username)
    if (currentPath.startsWith('/reels/')) {
      console.log('[Reel Tracker] URL is /reels/ format, checking DOM...');
      
      // Look for profile links in the page
      const profileLinks = document.querySelectorAll('a[href^="/"]');
      for (const link of profileLinks) {
        const href = link.getAttribute('href');
        if (href && 
            !href.includes('/reels/') && 
            !href.includes('/reel/') &&
            !href.includes('/explore/') &&
            !href.includes('/direct/') &&
            !href.includes('/accounts/') &&
            href !== '/' && 
            href.length > 2 &&
            href.length < 50) {
          
          const username = href.replace(/^\//, '').replace(/\/$/, '').split('/')[0];
          
          // Validate it looks like a username
          if (username && 
              username.length > 0 && 
              username.length < 31 &&
              /^[a-zA-Z0-9._]+$/.test(username)) {
            console.log('[Reel Tracker] Found creator via profile link:', username);
            return username;
          }
        }
      }
    }
    
    // Method 2: Look for the username in header links
    const headerLinks = document.querySelectorAll('header a[role="link"]');
    for (const link of headerLinks) {
      const href = link.getAttribute('href');
      if (href && href.startsWith('/') && !href.includes('/reels/') && !href.includes('/reel/')) {
        const username = href.replace(/^\//, '').replace(/\/$/, '').split('/')[0];
        if (username && username.length > 0) {
          console.log('[Reel Tracker] Found creator via header link:', username);
          return username;
        }
      }
    }
    
    console.log('[Reel Tracker] Could not find creator, using "unknown"');
    return 'unknown';
  } catch (error) {
    console.error('[Reel Tracker] Error extracting creator:', error);
    return 'unknown';
  }
}

/**
 * Extract caption text from the page
 * @returns {string} Caption text
 */
function extractCaption() {
  try {
    console.log('[Reel Tracker] Extracting caption...');
    
    // Method 1: Look for h1 elements (Instagram sometimes uses these)
    const h1Elements = document.querySelectorAll('h1');
    for (const h1 of h1Elements) {
      const text = h1.textContent.trim();
      if (text && text.length > 0 && text.length < 2200) {
        console.log('[Reel Tracker] Found caption via h1:', text.substring(0, 50) + '...');
        return text;
      }
    }
    
    // Method 2: Look for caption in common Instagram selectors
    // Try to find elements that contain captions (usually near images/videos)
    const captionSelectors = [
      'div[role="button"] span',
      'article span',
      'li[role="menuitem"] span',
      'span'
    ];
    
    let longestText = '';
    
    for (const selector of captionSelectors) {
      const elements = document.querySelectorAll(selector);
      for (const element of elements) {
        const text = element.textContent.trim();
        
        // Look for text that's likely a caption
        // Must be: not too short, not too long, not a UI element
        if (text.length > 15 && text.length < 2200) {
          // Skip common UI text patterns
          const isUIText = 
            text.match(/^@[\w.]+$/) || // Just a username
            text.match(/^\d+[smhd]( ago)?$/i) || // Time stamps
            text.match(/^(Like|Comment|Share|Save|Following|Follow)$/i) || // Buttons
            text.match(/^Notifications$/i) ||
            text.match(/^(More|Close|Play|Pause)$/i) ||
            text === 'Notifications' ||
            text.length < 20;
          
          if (!isUIText && text.length > longestText.length) {
            longestText = text;
          }
        }
      }
      
      if (longestText.length > 20) {
        break; // Found a good caption
      }
    }
    
    if (longestText.length > 0) {
      console.log('[Reel Tracker] Found caption via span search:', longestText.substring(0, 50) + '...');
      return longestText;
    }
    
    // Method 3: Check meta description as last resort
    const metaDescription = document.querySelector('meta[property="og:description"]');
    if (metaDescription) {
      const content = metaDescription.getAttribute('content');
      if (content && content.length > 0) {
        console.log('[Reel Tracker] Found caption via meta:', content.substring(0, 50) + '...');
        return content;
      }
    }
    
    console.log('[Reel Tracker] No caption found');
    return '';
  } catch (error) {
    console.error('[Reel Tracker] Error extracting caption:', error);
    return '';
  }
}

/**
 * Extract hashtags from caption text
 * @param {string} caption - Caption text
 * @returns {Array<string>} Array of hashtags (without # symbol)
 */
function extractHashtags(caption) {
  if (!caption) return [];
  
  try {
    // Match all hashtags in the caption
    const hashtagRegex = /#([a-zA-Z0-9_]+)/g;
    const matches = caption.matchAll(hashtagRegex);
    const hashtags = [...matches].map(match => match[1]);
    
    // Remove duplicates and return
    return [...new Set(hashtags)];
  } catch (error) {
    console.error('[Reel Tracker] Error extracting hashtags:', error);
    return [];
  }
}

/**
 * Extract audio/music name from the page
 * @returns {string} Audio name
 */
function extractAudio() {
  try {
    console.log('[Reel Tracker] Extracting audio...');
    
    // Method 1: Look for audio link and check nearby text
    const audioLinks = document.querySelectorAll('a[href*="/audio/"]');
    console.log('[Reel Tracker] Found', audioLinks.length, 'audio links');
    
    if (audioLinks.length > 0) {
      // Try to get text from the link itself
      for (const link of audioLinks) {
        const linkText = link.textContent.trim();
        if (linkText && linkText.length > 0 && linkText.length < 150) {
          console.log('[Reel Tracker] Found audio via link text:', linkText);
          return linkText;
        }
        
        // Try to get text from parent or sibling elements
        const parent = link.parentElement;
        if (parent) {
          const parentText = parent.textContent.trim();
          if (parentText && parentText.length > 0 && parentText.length < 150) {
            console.log('[Reel Tracker] Found audio via parent text:', parentText);
            return parentText;
          }
        }
        
        // Try to find span siblings
        const spans = link.querySelectorAll('span');
        for (const span of spans) {
          const spanText = span.textContent.trim();
          if (spanText && spanText.length > 0 && spanText.length < 150) {
            console.log('[Reel Tracker] Found audio via span:', spanText);
            return spanText;
          }
        }
      }
    }
    
    // Method 2: Look for text containing "original audio" or music-related keywords
    const allElements = document.querySelectorAll('span, a, div');
    for (const element of allElements) {
      const text = element.textContent.trim().toLowerCase();
      if ((text.includes('original audio') || 
           text.includes('audio · ') ||
           text.includes('• audio')) &&
          text.length < 150) {
        const cleanText = element.textContent.trim().replace(/[·•]/g, '').trim();
        console.log('[Reel Tracker] Found audio via text search:', cleanText);
        return cleanText;
      }
    }
    
    // Method 3: Check for music/audio icon near text
    // Instagram sometimes uses SVG icons for audio
    const svgs = document.querySelectorAll('svg');
    for (const svg of svgs) {
      // Check if this might be an audio icon
      const ariaLabel = svg.getAttribute('aria-label');
      if (ariaLabel && ariaLabel.toLowerCase().includes('audio')) {
        // Look for nearby text
        let current = svg.parentElement;
        for (let i = 0; i < 3 && current; i++) {
          const text = current.textContent.trim();
          if (text && text.length > 0 && text.length < 150) {
            console.log('[Reel Tracker] Found audio via SVG context:', text);
            return text;
          }
          current = current.parentElement;
        }
      }
    }
    
    console.log('[Reel Tracker] No audio found');
    return '';
  } catch (error) {
    console.error('[Reel Tracker] Error extracting audio:', error);
    return '';
  }
}

/**
 * Extract thumbnail image URL from the page
 * @returns {string} Thumbnail URL
 */
function extractThumbnail() {
  try {
    console.log('[Reel Tracker] Extracting thumbnail...');
    
    // Method 1: Check for og:image meta tag (most reliable)
    const ogImage = document.querySelector('meta[property="og:image"]');
    if (ogImage) {
      const content = ogImage.getAttribute('content');
      if (content && content.startsWith('http')) {
        console.log('[Reel Tracker] Found thumbnail via og:image:', content);
        return content;
      }
    }
    
    // Method 2: Check twitter:image meta tag
    const twitterImage = document.querySelector('meta[name="twitter:image"]');
    if (twitterImage) {
      const content = twitterImage.getAttribute('content');
      if (content && content.startsWith('http')) {
        console.log('[Reel Tracker] Found thumbnail via twitter:image:', content);
        return content;
      }
    }
    
    // Method 3: Look for video poster attribute
    const videos = document.querySelectorAll('video[poster]');
    if (videos.length > 0) {
      const poster = videos[0].getAttribute('poster');
      if (poster && poster.startsWith('http')) {
        console.log('[Reel Tracker] Found thumbnail via video poster:', poster);
        return poster;
      }
    }
    
    // Method 4: Look for the main reel image
    // Instagram uses img tags with specific patterns
    const images = document.querySelectorAll('img[src]');
    for (const img of images) {
      const src = img.getAttribute('src');
      // Look for images that are likely thumbnails
      // Instagram CDN URLs typically contain specific patterns
      if (src && 
          src.startsWith('http') &&
          (src.includes('scontent') || src.includes('fbcdn')) &&
          !src.includes('profile') && 
          !src.includes('avatar') &&
          !src.includes('static') &&
          !src.includes('emoji') &&
          (img.width > 200 || img.naturalWidth > 200)) {
        console.log('[Reel Tracker] Found thumbnail via img tag:', src);
        return src;
      }
    }
    
    // Method 5: Check link[rel="image_src"]
    const linkImage = document.querySelector('link[rel="image_src"]');
    if (linkImage) {
      const href = linkImage.getAttribute('href');
      if (href && href.startsWith('http')) {
        console.log('[Reel Tracker] Found thumbnail via link[rel]:', href);
        return href;
      }
    }
    
    console.log('[Reel Tracker] No thumbnail found');
    return '';
  } catch (error) {
    console.error('[Reel Tracker] Error extracting thumbnail:', error);
    return '';
  }
}

/**
 * Save reel to chrome.storage.local via background script
 * @param {Object} reelData - Reel data to save
 */
async function saveReel(reelData) {
  try {
    console.log('[Reel Tracker] Attempting to save reel...');
    console.log('[Reel Tracker] Reel data to save:', reelData);
    
    // Send message to background script to save the reel
    const response = await chrome.runtime.sendMessage({
      action: 'saveReel',
      data: reelData
    });
    
    console.log('[Reel Tracker] Response from background:', response);
    
    if (response && response.success) {
      console.log('[Reel Tracker] ✅ Reel saved successfully!', response.reel);
      
      // Show a subtle notification
      showNotification('Reel tracked! 🎬');
    } else {
      console.error('[Reel Tracker] ❌ Failed to save reel:', response?.error);
    }
  } catch (error) {
    console.error('[Reel Tracker] ❌ Error saving reel:', error);
    console.error('[Reel Tracker] Error details:', error.message, error.stack);
  }
}

/**
 * Show a subtle notification to the user
 * @param {string} message - Message to display
 */
function showNotification(message) {
  // Create notification element
  const notification = document.createElement('div');
  notification.textContent = message;
  notification.style.cssText = `
    position: fixed;
    top: 20px;
    right: 20px;
    background: linear-gradient(135deg, #833ab4 0%, #fd1d1d 50%, #fcb045 100%);
    color: white;
    padding: 12px 20px;
    border-radius: 8px;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    font-size: 14px;
    font-weight: 600;
    z-index: 999999;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
    animation: slideIn 0.3s ease-out, slideOut 0.3s ease-in 2.7s;
    pointer-events: none;
  `;
  
  // Add animation styles
  const style = document.createElement('style');
  style.textContent = `
    @keyframes slideIn {
      from {
        transform: translateX(400px);
        opacity: 0;
      }
      to {
        transform: translateX(0);
        opacity: 1;
      }
    }
    @keyframes slideOut {
      from {
        transform: translateX(0);
        opacity: 1;
      }
      to {
        transform: translateX(400px);
        opacity: 0;
      }
    }
  `;
  document.head.appendChild(style);
  
  // Add to page
  document.body.appendChild(notification);
  
  // Remove after 3 seconds
  setTimeout(() => {
    notification.remove();
    style.remove();
  }, 3000);
}

/**
 * Listen for messages from background script or popup
 */
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'getPageInfo') {
    // Return current page info
    sendResponse({
      url: window.location.href,
      isReelPage: isReelPage(),
      isTracking: isTracking
    });
  }
  
  if (request.action === 'forceTrack') {
    // Force track current reel
    checkForReel();
    sendResponse({ success: true });
  }
  
  return true;
});

// Initialize when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}

console.log('[Reel Tracker] Content script loaded');