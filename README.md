# Saint Foy Challenge

A small web page for ticking off the pistes and bars at Sainte-Foy. It has a leaderboard of runs and km, the four sections by lift, and a map you can tap.

## Files

- `index.html`: the page
- `styles.css`, `menus.css`: the styles
- `data.js`, `sectors.js`: the runs, bars and sections. Positions and lengths are approximate.
- `mapview.js`, `terrain.js`: the map and its terrain
- `app.js`: ticks, the leaderboard, the run card and the snow
- `backend.js`: the shared board on the GitHub Pages site, kept in Supabase
- `supabase/board.sql`: the board table and its security rules

## Running it

Open `index.html` in a browser. Ticks are saved on that device. On the GitHub Pages site, the leaderboard is shared through the Supabase database: each skier's ticks are saved there, and everyone sees the same board.

## Not set up yet

- Turning on GitHub Pages: Settings, then Pages, then deploy from the main branch, root folder
- Turning on anonymous sign-ins in the Supabase project (Authentication settings), so the shared board can save
- Reading Strava activities automatically
