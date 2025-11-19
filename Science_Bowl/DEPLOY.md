# Deploy Science Bowl Quiz to a Website

Your app is now a **static website** - no Python server needed! 🎉

## Files Needed for Deployment

Only these files are required:
- `index.html`
- `main.js`
- `styles.css`
- `questions.json`

You can delete:
- `main.py` (not needed anymore!)
- `scrape_questions.py` (only needed if you want to re-scrape questions)
- `requirements.txt` (not needed anymore!)
- `start.bat` (not needed anymore!)

## Free Hosting Options

### Option 1: GitHub Pages (Easiest!)

1. Create a GitHub account at https://github.com
2. Create a new repository
3. Upload: `index.html`, `main.js`, `styles.css`, `questions.json`
4. Go to Settings → Pages
5. Select "main" branch as source
6. Your site will be live at: `https://yourusername.github.io/repositoryname`

### Option 2: Netlify

1. Go to https://netlify.com
2. Drag and drop your folder (with the 4 files)
3. Your site is live instantly!
4. Free custom domain available

### Option 3: Vercel

1. Go to https://vercel.com
2. Import your project
3. Deploy with one click
4. Free hosting with custom domain

### Option 4: Neocities

1. Go to https://neocities.org
2. Sign up for free
3. Upload the 4 files
4. Site is live!

## Testing Locally

Before deploying, test locally:

**Option A: Using Python (simple)**
```bash
python -m http.server 8000
```
Then open: http://localhost:8000

**Option B: Using VS Code Live Server**
1. Install "Live Server" extension
2. Right-click `index.html`
3. Select "Open with Live Server"

## How It Works Now

- Questions are loaded from `questions.json` (pre-scraped)
- All game logic runs in the browser
- No server needed!
- Works offline (after first load)

## Re-scraping Questions

If you want fresh questions:
```bash
python scrape_questions.py
```
This will update `questions.json`

## Troubleshooting

**"Error loading questions"**
- Make sure `questions.json` is in the same folder as `index.html`
- Check browser console for errors

**TTS not working**
- Check browser audio permissions
- Try a different browser (Chrome works best)

**Questions seem wrong**
- Re-run `scrape_questions.py` to get fresh data
- The scraper got mostly bonuses because the PDF format varies

Enjoy your Science Bowl quiz! 🧪🧬
