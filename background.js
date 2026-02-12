// background.js - Chrome Extension Background Script for Reel Tracking

/**
 * Storage key for reels data
 */
const STORAGE_KEY = 'reels';

/**
 * Generate a unique ID for a reel
 * @returns {string} Unique identifier
 */
function generateId() {
  return `${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Get all reels from storage
 * @returns {Promise<Array>} Array of reel objects sorted by watchedAt (newest first)
 */
async function getAllReels() {
  return new Promise((resolve, reject) => {
    chrome.storage.local.get([STORAGE_KEY], (result) => {
      if (chrome.runtime.lastError) {
        reject(chrome.runtime.lastError);
        return;
      }
      
      const reels = result[STORAGE_KEY] || [];
      // Sort by watchedAt descending (newest first)
      const sorted = reels.sort((a, b) => new Date(b.watchedAt) - new Date(a.watchedAt));
      resolve(sorted);
    });
  });
}

/**
 * Save a reel to storage (prevents duplicates based on URL)
 * @param {Object} reelData - Reel object containing url, creator, caption, hashtags, audio, thumbnail
 * @returns {Promise<Object>} The saved reel object with id and watchedAt
 */
async function saveReel(reelData) {
  const { url, creator, caption, hashtags, audio, thumbnail } = reelData;
  
  if (!url) {
    throw new Error('Reel URL is required');
  }
  
  return new Promise((resolve, reject) => {
    chrome.storage.local.get([STORAGE_KEY], (result) => {
      if (chrome.runtime.lastError) {
        reject(chrome.runtime.lastError);
        return;
      }
      
      const reels = result[STORAGE_KEY] || [];
      
      // Check for duplicate URL
      const existingReel = reels.find(reel => reel.url === url);
      
      if (existingReel) {
        // Update watchedAt timestamp for existing reel
        existingReel.watchedAt = new Date().toISOString();
        existingReel.creator = creator || existingReel.creator;
        existingReel.caption = caption || existingReel.caption;
        existingReel.hashtags = hashtags || existingReel.hashtags;
        existingReel.audio = audio || existingReel.audio;
        existingReel.thumbnail = thumbnail || existingReel.thumbnail;
        
        chrome.storage.local.set({ [STORAGE_KEY]: reels }, () => {
          if (chrome.runtime.lastError) {
            reject(chrome.runtime.lastError);
            return;
          }
          resolve(existingReel);
        });
      } else {
        // Create new reel
        const newReel = {
          id: generateId(),
          url,
          creator: creator || '',
          caption: caption || '',
          hashtags: hashtags || [],
          audio: audio || '',
          thumbnail: thumbnail || '',
          watchedAt: new Date().toISOString()
        };
        
        reels.push(newReel);
        
        chrome.storage.local.set({ [STORAGE_KEY]: reels }, () => {
          if (chrome.runtime.lastError) {
            reject(chrome.runtime.lastError);
            return;
          }
          resolve(newReel);
        });
      }
    });
  });
}

/**
 * Get reels watched today
 * @returns {Promise<Array>} Array of reels watched today sorted by watchedAt (newest first)
 */
async function getReelsWatchedToday() {
  const reels = await getAllReels();
  
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  
  const todayReels = reels.filter(reel => {
    const reelDate = new Date(reel.watchedAt);
    reelDate.setHours(0, 0, 0, 0);
    return reelDate.getTime() === today.getTime();
  });
  
  return todayReels;
}

/**
 * Get reels watched in the last 7 days
 * @returns {Promise<Array>} Array of reels watched in last 7 days sorted by watchedAt (newest first)
 */
async function getReelsWatchedLast7Days() {
  const reels = await getAllReels();
  
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
  sevenDaysAgo.setHours(0, 0, 0, 0);
  
  const last7DaysReels = reels.filter(reel => {
    const reelDate = new Date(reel.watchedAt);
    return reelDate >= sevenDaysAgo;
  });
  
  return last7DaysReels;
}

/**
 * Delete a reel by ID
 * @param {string} reelId - The ID of the reel to delete
 * @returns {Promise<boolean>} True if deleted, false if not found
 */
async function deleteReel(reelId) {
  return new Promise((resolve, reject) => {
    chrome.storage.local.get([STORAGE_KEY], (result) => {
      if (chrome.runtime.lastError) {
        reject(chrome.runtime.lastError);
        return;
      }
      
      const reels = result[STORAGE_KEY] || [];
      const initialLength = reels.length;
      const filteredReels = reels.filter(reel => reel.id !== reelId);
      
      if (filteredReels.length === initialLength) {
        resolve(false); // Reel not found
        return;
      }
      
      chrome.storage.local.set({ [STORAGE_KEY]: filteredReels }, () => {
        if (chrome.runtime.lastError) {
          reject(chrome.runtime.lastError);
          return;
        }
        resolve(true);
      });
    });
  });
}

/**
 * Clear all reels from storage
 * @returns {Promise<void>}
 */
async function clearAllReels() {
  return new Promise((resolve, reject) => {
    chrome.storage.local.set({ [STORAGE_KEY]: [] }, () => {
      if (chrome.runtime.lastError) {
        reject(chrome.runtime.lastError);
        return;
      }
      resolve();
    });
  });
}

/**
 * Get reel by URL
 * @param {string} url - The URL to search for
 * @returns {Promise<Object|null>} The reel object or null if not found
 */
async function getReelByUrl(url) {
  const reels = await getAllReels();
  return reels.find(reel => reel.url === url) || null;
}

/**
 * Get statistics about stored reels
 * @returns {Promise<Object>} Statistics object
 */
async function getReelStats() {
  const reels = await getAllReels();
  const todayReels = await getReelsWatchedToday();
  const last7DaysReels = await getReelsWatchedLast7Days();
  
  return {
    total: reels.length,
    today: todayReels.length,
    last7Days: last7DaysReels.length,
    oldestWatched: reels.length > 0 ? reels[reels.length - 1].watchedAt : null,
    newestWatched: reels.length > 0 ? reels[0].watchedAt : null
  };
}

// Listen for messages from content scripts or popup
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  const { action, data } = request;
  
  switch (action) {
    case 'saveReel':
      saveReel(data)
        .then(reel => sendResponse({ success: true, reel }))
        .catch(error => sendResponse({ success: false, error: error.message }));
      return true; // Will respond asynchronously
      
    case 'getAllReels':
      getAllReels()
        .then(reels => sendResponse({ success: true, reels }))
        .catch(error => sendResponse({ success: false, error: error.message }));
      return true;
      
    case 'getReelsToday':
      getReelsWatchedToday()
        .then(reels => sendResponse({ success: true, reels }))
        .catch(error => sendResponse({ success: false, error: error.message }));
      return true;
      
    case 'getReelsLast7Days':
      getReelsWatchedLast7Days()
        .then(reels => sendResponse({ success: true, reels }))
        .catch(error => sendResponse({ success: false, error: error.message }));
      return true;
      
    case 'deleteReel':
      deleteReel(data.id)
        .then(deleted => sendResponse({ success: true, deleted }))
        .catch(error => sendResponse({ success: false, error: error.message }));
      return true;
      
    case 'clearAllReels':
      clearAllReels()
        .then(() => sendResponse({ success: true }))
        .catch(error => sendResponse({ success: false, error: error.message }));
      return true;
      
    case 'getReelByUrl':
      getReelByUrl(data.url)
        .then(reel => sendResponse({ success: true, reel }))
        .catch(error => sendResponse({ success: false, error: error.message }));
      return true;
      
    case 'getStats':
      getReelStats()
        .then(stats => sendResponse({ success: true, stats }))
        .catch(error => sendResponse({ success: false, error: error.message }));
      return true;
      
    default:
      sendResponse({ success: false, error: 'Unknown action' });
  }
});

// Export functions for testing or direct use (if needed)
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    saveReel,
    getAllReels,
    getReelsWatchedToday,
    getReelsWatchedLast7Days,
    deleteReel,
    clearAllReels,
    getReelByUrl,
    getReelStats
  };
}