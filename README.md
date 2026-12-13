# Citizenship Prep — 2025 Civics Test

A phone study app for the USCIS 2025 naturalization civics test: all 128 questions with Dari translations, flashcards that repeat the missed ones, and a mock interview (20 questions; it stops at 12 right or 9 wrong).

Plain static files with no build step. Progress is saved on the phone (localStorage), and the app works offline after the first visit.

## Put it online (GitHub Pages)
1. Upload these files to the root of a GitHub repo.
2. Repo → **Settings → Pages** → Source: *Deploy from a branch* → `main` / `(root)` → Save.
3. Open `https://<username>.github.io/<repo>/` on the phone.
   - **iPhone:** Safari → Share → *Add to Home Screen*
   - **Android:** Chrome → ⋮ → *Add to Home screen* / *Install app*

## Updating answers
Answers that depend on the person or place are in `window.LOCAL` at the bottom of `data.js`. These are the Illinois senators, the representative for ZIP 60645, the governor and the capital, plus the President, Vice President, Speaker and Chief Justice. Each entry can have a `from`/`until` date, so the app shows the right name for the current date.
After editing any file, bump `VERSION` in `sw.js` so phones load the new copy.

Before the interview, check https://www.uscis.gov/citizenship/testupdates.

Source: USCIS *128 Civics Questions and Answers (2025 version)*, M-1778 (09/25). The Dari translations are only a study aid. The interview is in English.
