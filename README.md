# Reelpick

Reelpick is a Flask app with a browser UI served from public/static. Python 3.12 is used for local testing.

## Local development on Windows

From the repository root run these PowerShell commands.

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m unittest test_cinema
.\.venv\Scripts\python.exe app.py
```

Open http://127.0.0.1:5000. The development server is for local use.

## Vercel

Import the repository root with the Flask preset and default build settings. Vercel imports the app object in app.py. No background worker, persistent server or writable runtime directory is required. Serve public/static via the CDN. Keep movies.csv, links.csv, data/ratings.csv and templates in the function bundle. The health route /api/health returns counts for the local catalog even when third-party APIs are offline. Smoke-test the preview with /, /static/reel.js, /library, /api/health and a search for Stranger Things. The local test suite does not prove Vercel connectivity.

Guests browse without logging in. Personal features use Supabase. Optional Vercel environment variables follow.

- TMDB_TOKEN enables JustWatch provider data via TMDB. Use an API read token. No token is needed for the regional JustWatch search links.
- SUPABASE_URL is the project's https://<ref>.supabase.co URL.
- SUPABASE_PUBLISHABLE_KEY must be a browser-safe sb_publishable_ key. Never enter a service-role key. Only the URL and publishable key are returned by /api/config.

For optional accounts, apply supabase/profile.sql to your own database. Configure email and password sign-in and email links under Authentication. Add the app origin with a trailing slash to the allowed redirects. Redeploy after setting variables. Test with two separate accounts before production. Profile updates sync automatically. Legacy browser-only data is never imported into accounts. Squad links encode preferences in their URL fragment and are readable by anyone with the link.

## Data and limitations

GroupLens MovieLens ratings are bundled from ml-latest-small for this research/demo project. See data/MovieLens-README.txt for usage terms and citation. Commercial use requires prior permission. Cinemeta provides live catalog, search and title facts. Images load from MetaHub. Live results may vary by host. No cloud service is needed for local movie matching. Series require connectivity.

Mood and FAQ features use a small English TF-IDF vocabulary. Episode runtimes are estimates. No plot details are used in answers. The optional subscription filter checks the first 12 matches. Provider data by JustWatch via TMDB. This product uses the TMDB API when configured and is not endorsed or certified by TMDB.
