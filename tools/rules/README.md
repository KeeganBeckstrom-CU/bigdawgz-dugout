# Ask the rulebook
- `answers_a.py`, `answers_b.py`: the answers, in our own words, each with its sources (book, rule, a few exact words).
- `build.py <folder>`: finds every quote in the books, works out the page, and writes `assets/rules-data.js`. It stops if a quote isn't in the book or sits on a page for another rule. The folder holds the books' text (`pdftotext -layout`, one page per form feed): `ob.sq` (MLB 2026), `um.sq` (MLB Umpire Manual 2019), `us.sq` (USSSA). The books are copyrighted, so they are not in this repo.
- `ask_check.js`: asks 274 questions the way coaches say them. Run it after any change to the answers or the matching.
- New edition of a book: get its text, change the link and edition in `build.py`, run it, and fix whatever it can't find.
