# Nathan Gold Silver, demo website

    npm install
    npm run dev      # http://localhost:5180
    npm test         # money rules and data flows

- `/`: landing page (`src/versions/b`)
- `/portofolio`: customer login and portfolio

All data is invented and kept in the browser's localStorage.

Connecting the real POS: write one file that implements `Gateway` in `src/core/gateway.ts`
(Supabase or Firebase) and swap it in at the top of `src/core/hooks.ts`. The money rules in
`src/core/money.ts` stay the same. Login needs real verification at that point.
