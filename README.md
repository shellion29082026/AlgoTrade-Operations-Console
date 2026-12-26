# Operations console

For your support team: system health, incidents, emergency stop and order checks.

Made with Vite, React and TypeScript. It needs the `backend` folder running, because all data and every check live there.

## Run it on your computer

Start the backend first. Then:

    npm install
    npm run dev      # http://localhost:5176

To look around with sample data and no backend: `npm run demo`

## Checks and build

    npm test
    npm run build    # result in dist

## Put it on Vercel

1. Put this folder in its own repository, or choose it as the Root Directory in Vercel.
2. Run `npm run set-backend -- https://api.yourfirm.com` with the address of your backend, and commit `vercel.json`.
3. On the backend, add this app's address to `APP_ORIGIN` and to `STAFF_URLS`, and set `LIVE_URL`.
4. In Vercel, set `VITE_FIRM_URL`, `VITE_PLATFORM_URL` and `VITE_OPS_URL`, so the links between the staff apps work. Then build again.

To run all apps on your VPS instead, see the backend's README.

## Folders

- `src` the screens of this app
- `src/shared/core` trading rules and types. Used here for names, limits and sample data
- `src/shared/ui` design parts
- `src/shared/admin` sign-in, approvals and audit log

`src/shared` is a copy that also exists in the other web folders. If you change it here, make the same change there.
