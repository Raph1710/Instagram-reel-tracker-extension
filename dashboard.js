/**
 * dashboard.js
 * Handles full dashboard UI logic for Reel Tracker extension
 * Features: Timeline view, advanced filters, search, stats
 */

// Storage key constant
const STORAGE_KEY = 'reels';

// State management
let allReels = [];
let filteredReels = [];
let selectedHashtags = [];

/**
 * Initialize dashboard when DOM is loaded
 */
document.addEventListener('DOMContentLoaded', async () => {
  await loadReels();
  populateCreatorFilter();
  setupEventListeners();
  updateStats();
  displayTimeline();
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
 * Setup all event listeners for filters and interactions
 */
function setupEventListeners() {
  // Keyword search with debouncing
  const keywordSearch = document.getElementById('keywordSearch');
  let debounceTimer;
  keywordSearch.addEventListener('input', (e) => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      applyFilters();
    }, 300);
  });

  // Creator filter
  const creatorFilter = document.getElementById('creatorFilter');
  creatorFilter.addEventListener('change', applyFilters);

  // Date range filter
  const dateRangeFilter = document.getElementById('dateRangeFilter');
  dateRangeFilter.addEventListener('change', applyFilters);

  // Hashtag filter - add on Enter
  const hashtagInput = document.getElementById('hashtagInput');
  hashtagInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      addHashtagFilter();
    }
  });

  // Clear all filters button
  const clearFiltersBtn = document.getElementById('clearFiltersBtn');
  clearFiltersBtn.addEventListener('click', clearAllFilters);
}

/**
 * Populate the creator dropdown with unique creators from all reels
 */
function populateCreatorFilter() {
  const creatorFilter = document.getElementById('creatorFilter');
  
  // Get unique creators
  const creators = [...new Set(allReels.map(reel => reel.creator))].filter(Boolean);
  creators.sort();

  // Clear existing options (except "All Creators")
  creatorFilter.innerHTML = '<option value="">All Creators</option>';

  // Add creator options
  creators.forEach(creator => {
    const option = document.createElement('option');
    option.value = creator;
    option.textContent = `@${creator}`;
    creatorFilter.appendChild(option);
  });
}

/**
 * Add a hashtag to the filter list
 */
function addHashtagFilter() {
  const hashtagInput = document.getElementById('hashtagInput');
  let hashtag = hashtagInput.value.trim();
  
  if (!hashtag) return;

  // Remove # if user added it
  hashtag = hashtag.replace(/^#/, '');

  // Check if already added
  if (selectedHashtags.includes(hashtag.toLowerCase())) {
    hashtagInput.value = '';
    return;
  }

  selectedHashtags.push(hashtag.toLowerCase());
  hashtagInput.value = '';
  
  displaySelectedHashtags();
  applyFilters();
}

/**
 * Remove a hashtag from the filter list
 * @param {string} hashtag - Hashtag to remove
 */
function removeHashtagFilter(hashtag) {
  selectedHashtags = selectedHashtags.filter(tag => tag !== hashtag);
  displaySelectedHashtags();
  applyFilters();
}

/**
 * Display selected hashtags as removable tags
 */
function displaySelectedHashtags() {
  const container = document.getElementById('selectedHashtags');
  container.innerHTML = '';

  selectedHashtags.forEach(hashtag => {
    const tag = document.createElement('div');
    tag.className = 'hashtag-tag';
    tag.innerHTML = `
      #${hashtag}
      <span class="hashtag-tag-remove" data-hashtag="${hashtag}">×</span>
    `;
    
    // Add click handler for remove button
    tag.querySelector('.hashtag-tag-remove').addEventListener('click', () => {
      removeHashtagFilter(hashtag);
    });

    container.appendChild(tag);
  });
}

/**
 * Clear all active filters and reset the view
 */
function clearAllFilters() {
  // Reset all filter inputs
  document.getElementById('keywordSearch').value = '';
  document.getElementById('creatorFilter').value = '';
  document.getElementById('dateRangeFilter').value = 'all';
  document.getElementById('hashtagInput').value = '';
  
  // Clear selected hashtags
  selectedHashtags = [];
  displaySelectedHashtags();

  // Reset filtered reels
  filteredReels = [...allReels];
  
  updateStats();
  displayTimeline();
}

/**
 * Apply all active filters to the reels list
 */
function applyFilters() {
  // Start with all reels
  filteredReels = [...allReels];

  // Apply keyword search filter
  const keyword = document.getElementById('keywordSearch').value.toLowerCase().trim();
  if (keyword) {
    filteredReels = filteredReels.filter(reel => {
      const captionMatch = reel.caption.toLowerCase().includes(keyword);
      const creatorMatch = reel.creator.toLowerCase().includes(keyword);
      const hashtagMatch = reel.hashtags.some(tag => 
        tag.toLowerCase().includes(keyword)
      );
      return captionMatch || creatorMatch || hashtagMatch;
    });
  }

  // Apply creator filter
  const selectedCreator = document.getElementById('creatorFilter').value;
  if (selectedCreator) {
    filteredReels = filteredReels.filter(reel => reel.creator === selectedCreator);
  }

  // Apply date range filter
  const dateRange = document.getElementById('dateRangeFilter').value;
  filteredReels = filterByDateRange(filteredReels, dateRange);

  // Apply hashtag filters (AND logic - reel must have all selected hashtags)
  if (selectedHashtags.length > 0) {
    filteredReels = filteredReels.filter(reel => {
      return selectedHashtags.every(selectedTag => 
        reel.hashtags.some(reelTag => 
          reelTag.toLowerCase() === selectedTag
        )
      );
    });
  }

  updateStats();
  displayTimeline();
}

/**
 * Filter reels by date range
 * @param {Array} reels - Array of reels to filter
 * @param {string} range - Date range option (all, today, yesterday, week, month)
 * @returns {Array} Filtered reels
 */
function filterByDateRange(reels, range) {
  if (range === 'all') return reels;

  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  switch (range) {
    case 'today':
      return reels.filter(reel => {
        const reelDate = new Date(reel.watchedAt);
        const reelDay = new Date(reelDate.getFullYear(), reelDate.getMonth(), reelDate.getDate());
        return reelDay.getTime() === today.getTime();
      });

    case 'yesterday':
      const yesterday = new Date(today);
      yesterday.setDate(yesterday.getDate() - 1);
      return reels.filter(reel => {
        const reelDate = new Date(reel.watchedAt);
        const reelDay = new Date(reelDate.getFullYear(), reelDate.getMonth(), reelDate.getDate());
        return reelDay.getTime() === yesterday.getTime();
      });

    case 'week':
      const weekAgo = new Date(today);
      weekAgo.setDate(weekAgo.getDate() - 7);
      return reels.filter(reel => {
        const reelDate = new Date(reel.watchedAt);
        return reelDate >= weekAgo;
      });

    case 'month':
      const monthAgo = new Date(today);
      monthAgo.setDate(monthAgo.getDate() - 30);
      return reels.filter(reel => {
        const reelDate = new Date(reel.watchedAt);
        return reelDate >= monthAgo;
      });

    default:
      return reels;
  }
}

/**
 * Update all statistics displays
 */
function updateStats() {
  // Total count (all reels, unfiltered)
  document.getElementById('totalCount').textContent = allReels.length;

  // Today count
  const todayCount = getReelsWatchedToday();
  document.getElementById('todayCount').textContent = todayCount;

  // Week count
  const weekCount = getReelsWatchedLast7Days();
  document.getElementById('weekCount').textContent = weekCount;

  // Filtered count
  document.getElementById('filteredCount').textContent = filteredReels.length;

  // Results count text
  const resultsCount = document.getElementById('resultsCount');
  resultsCount.textContent = `${filteredReels.length} reel${filteredReels.length !== 1 ? 's' : ''}`;
}

/**
 * Get count of reels watched today
 * @returns {number} Count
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
 * Get count of reels watched in last 7 days
 * @returns {number} Count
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
 * Display reels in timeline format grouped by date
 */
function displayTimeline() {
  const timelineContent = document.getElementById('timelineContent');
  
  // Handle empty state
  if (allReels.length === 0) {
    timelineContent.innerHTML = `
      <div class="empty-state">
        <svg viewBox="0 0 24 24" fill="currentColor">
          <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z"/>
        </svg>
        <h3>No Reels Yet</h3>
        <p>Start watching reels on Instagram and they'll appear here!</p>
      </div>
    `;
    return;
  }

  // Handle no filtered results
  if (filteredReels.length === 0) {
    timelineContent.innerHTML = `
      <div class="empty-state">
        <svg viewBox="0 0 24 24" fill="currentColor">
          <path d="M15.5 14h-.79l-.28-.27C15.41 12.59 16 11.11 16 9.5 16 5.91 13.09 3 9.5 3S3 5.91 3 9.5 5.91 16 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"/>
        </svg>
        <h3>No Results Found</h3>
        <p>Try adjusting your filters or search terms</p>
      </div>
    `;
    return;
  }

  // Group reels by date
  const groupedReels = groupReelsByDate(filteredReels);
  
  // Clear existing content
  timelineContent.innerHTML = '';

  // Create date groups
  Object.entries(groupedReels).forEach(([dateLabel, reels]) => {
    const dateGroup = createDateGroup(dateLabel, reels);
    timelineContent.appendChild(dateGroup);
  });
}

/**
 * Group reels by date (Today, Yesterday, Older dates)
 * @param {Array} reels - Array of reels to group
 * @returns {Object} Grouped reels by date label
 */
function groupReelsByDate(reels) {
  const groups = {};
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);

  reels.forEach(reel => {
    const reelDate = new Date(reel.watchedAt);
    const reelDay = new Date(reelDate.getFullYear(), reelDate.getMonth(), reelDate.getDate());
    
    let label;
    if (reelDay.getTime() === today.getTime()) {
      label = 'Today';
    } else if (reelDay.getTime() === yesterday.getTime()) {
      label = 'Yesterday';
    } else {
      // Format as "Month Day, Year" or "Month Day" if current year
      const options = reelDate.getFullYear() === now.getFullYear()
        ? { month: 'long', day: 'numeric' }
        : { month: 'long', day: 'numeric', year: 'numeric' };
      label = reelDate.toLocaleDateString('en-US', options);
    }

    if (!groups[label]) {
      groups[label] = [];
    }
    groups[label].push(reel);
  });

  return groups;
}

/**
 * Create a date group element with reels
 * @param {string} dateLabel - Date label (e.g., "Today", "Yesterday")
 * @param {Array} reels - Array of reels for this date
 * @returns {HTMLElement} Date group element
 */
function createDateGroup(dateLabel, reels) {
  const group = document.createElement('div');
  group.className = 'date-group';

  const header = document.createElement('div');
  header.className = 'date-header';
  header.textContent = `${dateLabel} (${reels.length})`;
  group.appendChild(header);

  const grid = document.createElement('div');
  grid.className = 'reel-grid';

  reels.forEach(reel => {
    const card = createReelCard(reel);
    grid.appendChild(card);
  });

  group.appendChild(grid);
  return group;
}

/**
 * Create a reel card element
 * @param {Object} reel - Reel object
 * @returns {HTMLElement} Reel card element
 */
function createReelCard(reel) {
  const card = document.createElement('div');
  card.className = 'reel-card';

  // Thumbnail
  if (reel.thumbnail) {
    const thumbnail = document.createElement('img');
    thumbnail.className = 'reel-thumbnail';
    thumbnail.src = reel.thumbnail;
    thumbnail.alt = `Reel by ${reel.creator}`;
    thumbnail.loading = 'lazy'; // Lazy load for performance
    
    // Handle image load errors - create colored placeholder
    thumbnail.onerror = () => {
      thumbnail.style.display = 'none';
      const placeholder = createThumbnailPlaceholder(reel.creator);
      card.insertBefore(placeholder, card.firstChild);
    };
    
    card.appendChild(thumbnail);
  } else {
    // Create colored placeholder if no thumbnail
    const placeholder = createThumbnailPlaceholder(reel.creator);
    card.appendChild(placeholder);
  }

  // Card content container
  const cardContent = document.createElement('div');
  cardContent.className = 'reel-card-content';

  // Card header with creator and time
  const header = document.createElement('div');
  header.className = 'reel-card-header';
  header.innerHTML = `
    <div class="reel-creator">@${reel.creator || 'Unknown'}</div>
    <div class="reel-time">${formatTimeAgo(reel.watchedAt)}</div>
  `;
  cardContent.appendChild(header);

  // Caption
  if (reel.caption) {
    const caption = document.createElement('div');
    caption.className = 'reel-caption';
    caption.textContent = reel.caption;
    cardContent.appendChild(caption);
  }

  // Hashtags
  if (reel.hashtags && reel.hashtags.length > 0) {
    const hashtagsContainer = document.createElement('div');
    hashtagsContainer.className = 'reel-hashtags';
    
    reel.hashtags.slice(0, 5).forEach(tag => {
      const hashtag = document.createElement('span');
      hashtag.className = 'hashtag';
      hashtag.textContent = `#${tag}`;
      hashtagsContainer.appendChild(hashtag);
    });

    if (reel.hashtags.length > 5) {
      const more = document.createElement('span');
      more.className = 'hashtag';
      more.textContent = `+${reel.hashtags.length - 5} more`;
      hashtagsContainer.appendChild(more);
    }

    cardContent.appendChild(hashtagsContainer);
  }

  // Audio
  if (reel.audio) {
    const audio = document.createElement('div');
    audio.className = 'reel-audio';
    audio.innerHTML = `
      <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
        <path d="M12 3v10.55c-.59-.34-1.27-.55-2-.55-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z"/>
      </svg>
      ${reel.audio}
    `;
    cardContent.appendChild(audio);
  }

  // Actions
  const actions = document.createElement('div');
  actions.className = 'reel-actions';
  
  const openBtn = document.createElement('button');
  openBtn.className = 'open-reel-btn';
  openBtn.textContent = 'Open Reel';
  openBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    chrome.tabs.create({ url: reel.url });
  });
  
  actions.appendChild(openBtn);
  cardContent.appendChild(actions);

  card.appendChild(cardContent);

  // Make entire card clickable
  card.addEventListener('click', () => {
    chrome.tabs.create({ url: reel.url });
  });

  return card;
}

/**
 * Format timestamp to relative time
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
    return `${minutes}m ago`;
  }

  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    return `${hours}h ago`;
  }

  const days = Math.floor(hours / 24);
  if (days < 7) {
    return `${days}d ago`;
  }

  // Return formatted date for older items
  const options = { month: 'short', day: 'numeric' };
  if (date.getFullYear() !== now.getFullYear()) {
    options.year = 'numeric';
  }
  return date.toLocaleDateString('en-US', options);
}

/**
 * Create a colored thumbnail placeholder based on creator name
 * @param {string} creator - Creator username
 * @returns {HTMLElement} Placeholder element
 */
function createThumbnailPlaceholder(creator) {
  const placeholder = document.createElement('div');
  placeholder.className = 'reel-thumbnail-placeholder';
  
  // Generate a consistent color based on creator name
  const gradients = [
    'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
    'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)',
    'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)',
    'linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)',
    'linear-gradient(135deg, #fa709a 0%, #fee140 100%)',
    'linear-gradient(135deg, #30cfd0 0%, #330867 100%)',
    'linear-gradient(135deg, #a8edea 0%, #fed6e3 100%)',
    'linear-gradient(135deg, #ff9a9e 0%, #fecfef 100%)',
    'linear-gradient(135deg, #ffecd2 0%, #fcb69f 100%)',
    'linear-gradient(135deg, #ff6e7f 0%, #bfe9ff 100%)',
    'linear-gradient(135deg, #e0c3fc 0%, #8ec5fc 100%)',
    'linear-gradient(135deg, #f77062 0%, #fe5196 100%)',
  ];
  
  // Use creator name to consistently pick a gradient
  let hash = 0;
  for (let i = 0; i < creator.length; i++) {
    hash = creator.charCodeAt(i) + ((hash << 5) - hash);
  }
  const gradientIndex = Math.abs(hash) % gradients.length;
  
  placeholder.style.background = gradients[gradientIndex];
  
  // Add creator initial or reel emoji
  const initial = creator && creator.length > 0 ? creator[0].toUpperCase() : '🎬';
  placeholder.innerHTML = `<span style="font-size: 64px; font-weight: 700; color: white; text-shadow: 0 2px 8px rgba(0,0,0,0.2);">${initial}</span>`;
  
  return placeholder;
}