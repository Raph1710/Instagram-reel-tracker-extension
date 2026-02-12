/**
 * popup.js
 * Handles popup UI logic for Reel Tracker extension
 */

// Storage key constant
const STORAGE_KEY = 'reels';

// State variables
let allReels = [];
let filteredReels = [];

/**
 * Initialize popup when DOM is loaded
 */
document.addEventListener('DOMContentLoaded', async () => {
  await loadReels();
  setupEventListeners();
  updateStats();
  displayRecentReels();
});

/**
 * Load all reels from chrome.storage.local
 */
async function loadReels() {
  return new Promise((resolve) => {
    chrome.storage.local.get([STORAGE_KEY], (result) => {
      allReels = result[STORAGE_KEY] || [];
      // Sort by watchedAt descending (newest first)
      allReels.sort((a, b) => new Date(b.watchedAt) - new Date(a.watchedAt));
      filteredReels = [...allReels];
      resolve();
    });
  });
}

/**
 * Setup event listeners for UI interactions
 */
function setupEventListeners() {
  // Search input listener
  const searchInput = document.getElementById('searchInput');
  searchInput.addEventListener('input', handleSearch);

  // Open dashboard button
  const openDashboardBtn = document.getElementById('openDashboardBtn');
  openDashboardBtn.addEventListener('click', openDashboard);

  // View all button
  const viewAllBtn = document.getElementById('viewAllBtn');
  viewAllBtn.addEventListener('click', openDashboard);
}

/**
 * Handle search input changes
 * Filters reels by caption, creator, and hashtags
 */
function handleSearch(event) {
  const searchTerm = event.target.value.toLowerCase().trim();

  if (!searchTerm) {
    filteredReels = [...allReels];
  } else {
    filteredReels = allReels.filter(reel => {
      // Search in caption
      const captionMatch = reel.caption.toLowerCase().includes(searchTerm);
      
      // Search in creator
      const creatorMatch = reel.creator.toLowerCase().includes(searchTerm);
      
      // Search in hashtags
      const hashtagMatch = reel.hashtags.some(tag => 
        tag.toLowerCase().includes(searchTerm)
      );

      return captionMatch || creatorMatch || hashtagMatch;
    });
  }

  displayRecentReels();
}

/**
 * Update statistics display (Today and This Week counts)
 */
function updateStats() {
  const todayCount = getReelsWatchedToday();
  const weekCount = getReelsWatchedLast7Days();

  document.getElementById('todayCount').textContent = todayCount;
  document.getElementById('weekCount').textContent = weekCount;
}

/**
 * Get count of reels watched today
 * @returns {number} Count of reels watched today
 */
function getReelsWatchedToday() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  return allReels.filter(reel => {
    const reelDate = new Date(reel.watchedAt);
    reelDate.setHours(0, 0, 0, 0);
    return reelDate.getTime() === today.getTime();
  }).length;
}

/**
 * Get count of reels watched in the last 7 days
 * @returns {number} Count of reels watched in last 7 days
 */
function getReelsWatchedLast7Days() {
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
  sevenDaysAgo.setHours(0, 0, 0, 0);

  return allReels.filter(reel => {
    const reelDate = new Date(reel.watchedAt);
    return reelDate >= sevenDaysAgo;
  }).length;
}

/**
 * Display the 5 most recent reels (or filtered results)
 */
function displayRecentReels() {
  const reelList = document.getElementById('reelList');
  const recentReels = filteredReels.slice(0, 5);

  // Clear existing content
  reelList.innerHTML = '';

  // Handle empty state
  if (allReels.length === 0) {
    reelList.innerHTML = `
      <div class="empty-state">
        <svg viewBox="0 0 24 24" fill="currentColor">
          <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/>
        </svg>
        <p>No reels tracked yet.<br>Start watching reels on Instagram!</p>
      </div>
    `;
    return;
  }

  // Handle no search results
  if (filteredReels.length === 0) {
    reelList.innerHTML = `
      <div class="no-results">
        No reels match your search
      </div>
    `;
    return;
  }

  // Display reels
  recentReels.forEach(reel => {
    const reelItem = createReelItem(reel);
    reelList.appendChild(reelItem);
  });
}

/**
 * Create a DOM element for a single reel item
 * @param {Object} reel - Reel object
 * @returns {HTMLElement} Reel item element
 */
function createReelItem(reel) {
  const item = document.createElement('div');
  item.className = 'reel-item';
  
  const creator = document.createElement('div');
  creator.className = 'reel-creator';
  creator.textContent = `@${reel.creator || 'Unknown'}`;
  
  const caption = document.createElement('div');
  caption.className = 'reel-caption';
  caption.textContent = reel.caption || 'No caption';
  
  const time = document.createElement('div');
  time.className = 'reel-time';
  time.textContent = formatTimeAgo(reel.watchedAt);
  
  item.appendChild(creator);
  item.appendChild(caption);
  item.appendChild(time);
  
  // Click handler to open reel in new tab
  item.addEventListener('click', () => {
    chrome.tabs.create({ url: reel.url });
  });
  
  return item;
}

/**
 * Format timestamp to relative time (e.g., "2 hours ago")
 * @param {string} timestamp - ISO timestamp string
 * @returns {string} Formatted time string
 */
function formatTimeAgo(timestamp) {
  const now = new Date();
  const date = new Date(timestamp);
  const seconds = Math.floor((now - date) / 1000);

  if (seconds < 60) {
    return 'Just now';
  }

  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) {
    return `${minutes} minute${minutes !== 1 ? 's' : ''} ago`;
  }

  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    return `${hours} hour${hours !== 1 ? 's' : ''} ago`;
  }

  const days = Math.floor(hours / 24);
  if (days < 7) {
    return `${days} day${days !== 1 ? 's' : ''} ago`;
  }

  const weeks = Math.floor(days / 7);
  if (weeks < 4) {
    return `${weeks} week${weeks !== 1 ? 's' : ''} ago`;
  }

  const months = Math.floor(days / 30);
  if (months < 12) {
    return `${months} month${months !== 1 ? 's' : ''} ago`;
  }

  const years = Math.floor(days / 365);
  return `${years} year${years !== 1 ? 's' : ''} ago`;
}

/**
 * Open the full dashboard in a new tab
 */
function openDashboard(event) {
  event.preventDefault();
  chrome.tabs.create({ url: chrome.runtime.getURL('dashboard.html') });
}