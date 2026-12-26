const E = import.meta.env, SET: Record<string, string | undefined> = { firm: E.VITE_FIRM_URL, platform: E.VITE_PLATFORM_URL, ops: E.VITE_OPS_URL }, PORT: Record<string, number> = { firm: 5174, platform: 5175, ops: 5176 };
/** Where the other staff apps are. Set the addresses in .env when each app has its own domain. Otherwise they are folders on this domain. */
export const appUrl = (a: string) => SET[a] || (E.DEV ? `http://localhost:${PORT[a]}/` : `/${a}/`);
