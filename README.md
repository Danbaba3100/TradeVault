# TradeVault

TradeVault is an educational paper-trading workspace for exploring simulated stocks, crypto, and forex.

## Features
- AppDeploy authentication
- Private practice portfolios with $100,000 in virtual starting funds
- Simulated buy/sell orders with server-side validation
- Holdings, cash balance, and order activity
- Market filters and introductory learning guide
- Responsive desktop and mobile interface

## Important limitations
- This is a simulation, not a brokerage. It does not accept deposits, process withdrawals, or execute real trades.
- Displayed prices and percentage movements are illustrative sample data, not live market quotes.
- Virtual balances have no cash value.
- The app uses AppDeploy-provided `@appdeploy/client` and `@appdeploy/sdk` runtime packages. This source snapshot is not a standalone generic Node/Vite deployment without replacing those platform integrations.

## Structure
```
backend/
  index.ts
  realtime-subscribers.ts
  realtime.ts
src/
  App.tsx
  index.css
  main.tsx
tests/
  tests.json
index.html
package.json
postcss.config.js
tailwind.config.js
tsconfig.json
vite.config.ts
```

## Development
The app was authored and deployed with AppDeploy. Run it in a compatible AppDeploy environment with the platform runtime packages and backend/auth services configured. For conventional standalone hosting, replace the AppDeploy client and server integrations with equivalent authentication, API, and persistence services.

TradeVault is for education and experimentation only, not financial advice.
