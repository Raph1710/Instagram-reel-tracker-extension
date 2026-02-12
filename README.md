# Reel Tracker Chrome Extension - UI Documentation

## 📁 File Structure

```
reel-tracker/
├── manifest.json          # Extension manifest (Manifest V3)
├── background.js          # Service worker for data management
├── popup.html            # Popup UI
├── popup.js              # Popup logic
├── dashboard.html        # Full dashboard UI
├── dashboard.js          # Dashboard logic
└── icons/                # Extension icons (create these)
    ├── icon16.png
    ├── icon32.png
    ├── icon48.png
    └── icon128.png
```

## 🚀 Setup Instructions

1. **Create the extension folder** and add all provided files
2. **Create icons folder** with required icon sizes (16x16, 32x32, 48x48, 128x128)
3. **Load extension in Chrome:**
   - Navigate to `chrome://extensions/`
   - Enable "Developer mode"
   - Click "Load unpacked"
   - Select your extension folder

## 🎨 CSS Customization Tips

### Color Scheme
The extension uses Instagram's color palette. You can customize by changing these variables:

**Primary Gradient:**
```css
background: linear-gradient(135deg, #833ab4 0%, #fd1d1d 50%, #fcb045 100%);
```

**Accent Colors:**
- Primary: `#833ab4` (Purple)
- Link Blue: `#0095f6`
- Text Dark: `#262626`
- Text Light: `#8e8e8e`
- Border: `#dbdbdb`
- Background: `#fafafa`

### Popup Customization

**Change popup width:**
```css
body {
  width: 360px; /* Adjust width here */
}
```

**Adjust stat card styling:**
```css
.stat-card {
  background: white;
  border: 1px solid #dbdbdb;
  border-radius: 8px;
  padding: 12px;
  /* Add shadow: */
  box-shadow: 0 2px 4px rgba(0,0,0,0.05);
}
```

### Dashboard Customization

**Change max width:**
```css
.container {
  max-width: 1200px; /* Adjust for wider/narrower layout */
}
```

**Reel card grid columns:**
```css
.reel-grid {
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  /* Change 300px to adjust card min-width */
}
```

**Card hover effects:**
```css
.reel-card:hover {
  border-color: #833ab4;
  box-shadow: 0 4px 12px rgba(131, 58, 180, 0.15);
  transform: translateY(-2px);
  /* Customize shadow and transform */
}
```

## 🔧 Feature Highlights

### Popup UI Features:
- **Search**: Real-time filtering by caption, creator, and hashtags
- **Stats**: Shows today's count and weekly count
- **Recent Reels**: Displays 5 most recent reels
- **Click to Open**: Click any reel to open in new tab
- **Dashboard Link**: Quick access to full dashboard

### Dashboard UI Features:
- **Timeline View**: Reels grouped by date (Today, Yesterday, specific dates)
- **Advanced Filters**:
  - Keyword search with live filtering
  - Creator dropdown (populated from your data)
  - Date range selector (Today, Yesterday, Week, Month, All)
  - Hashtag multi-filter (add multiple, AND logic)
- **Statistics Bar**: Total, Today, Week, and Filtered count
- **Reel Cards**: Full details with creator, caption, hashtags, audio, timestamp
- **Responsive Grid**: Automatically adjusts to screen size

## 💡 Usage Examples

### Adding Custom Styles

Create a `custom.css` file and inject it:

```javascript
// In popup.html or dashboard.html, add:
<link rel="stylesheet" href="custom.css">
```

### Dark Mode Example

```css
/* Add to custom.css */
body {
  background: #1a1a1a;
  color: #e4e6eb;
}

.header {
  background: linear-gradient(135deg, #6b3fa0 0%, #c41e3a 50%, #e67e22 100%);
}

.reel-card,
.stat-card,
.filters-section {
  background: #242526;
  border-color: #3a3b3c;
  color: #e4e6eb;
}

.filter-input,
.filter-select {
  background: #3a3b3c;
  color: #e4e6eb;
  border-color: #4a4b4c;
}
```

## 📊 Data Structure Reference

```javascript
{
  id: "1707123456789_abc123",
  url: "https://www.instagram.com/reel/ABC123/",
  creator: "username",
  caption: "Caption text here...",
  hashtags: ["travel", "photography", "sunset"],
  audio: "Original Audio - Username",
  watchedAt: "2024-02-11T14:30:00.000Z"
}
```

## 🎯 Filter Logic

### Keyword Search
- Searches in: caption, creator name, hashtags
- Case-insensitive
- Partial match supported
- 300ms debounce for performance

### Hashtag Filter
- AND logic: reel must contain ALL selected hashtags
- Case-insensitive matching
- Add/remove tags dynamically
- Visual tag display with remove buttons

### Date Range Filter
- **Today**: All reels from current day (00:00 to 23:59)
- **Yesterday**: All reels from previous day
- **Week**: Last 7 days including today
- **Month**: Last 30 days including today
- **All**: No date filtering

## 🔍 Timeline Grouping

Reels are automatically grouped by date:
1. **Today**: Current day's reels
2. **Yesterday**: Previous day's reels
3. **Specific Dates**: Older reels grouped by date (e.g., "February 10", "February 9, 2024")

Within each group, reels are sorted newest first.

## 🎨 Animation & Transitions

Current animations included:
- Loading spinner: 1s rotation
- Card hover: 0.2s transform and shadow
- Filter inputs: 0.2s border color on focus
- Button hover: 0.2s opacity

## 📱 Responsive Design

The dashboard automatically adapts to different screen sizes:
- Filters grid: Auto-fit with min 250px columns
- Stats bar: Auto-fit with min 200px columns
- Reel grid: Auto-fill with min 300px columns

## 🐛 Troubleshooting

**Popup doesn't show data:**
- Check that reels are being stored in `chrome.storage.local`
- Open DevTools on popup: Right-click popup → Inspect

**Dashboard filters not working:**
- Check console for JavaScript errors
- Verify chrome.storage permissions in manifest

**Styles look broken:**
- Clear browser cache
- Reload extension
- Check for CSS syntax errors

## 🚀 Performance Tips

1. **Debounced Search**: Already implemented (300ms delay)
2. **Efficient Filtering**: Uses array methods optimized for performance
3. **Lazy Loading**: Consider implementing for large datasets (>1000 reels)
4. **Virtual Scrolling**: For extreme datasets, consider libraries like react-window

## 📝 Next Steps

Potential enhancements:
- Export data as CSV/JSON
- Import/backup functionality
- Analytics charts (watch time trends, popular creators)
- Favorites/bookmarks feature
- Notes/tags on individual reels
- Share functionality
- Dark mode toggle
- Customizable themes

## 🤝 Contributing

To modify or extend:
1. Popup changes: Edit `popup.html` and `popup.js`
2. Dashboard changes: Edit `dashboard.html` and `dashboard.js`
3. Data management: Edit `background.js`
4. Styling: Modify inline `<style>` blocks or create external CSS files

## 📄 License

This is a development template. Add your own license as needed.