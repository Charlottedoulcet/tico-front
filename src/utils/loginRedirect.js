const ADMIN_ONLY_PATHS = ["/all-tickets", "/assigned", "/users", "/labels"];

// Returns where to go after login: the requested internal path if the role allows it, else the role default.
export const getPostLoginPath = (from, isAdmin) => {
    const fallback = isAdmin ? "/all-tickets" : "/my-tickets";
    if (typeof from !== "string" || !/^\/(?![/\\])/.test(from)) return fallback;
    const pathname = from.split(/[?#]/)[0];
    if (pathname === "/login") return fallback;
    if (!isAdmin && ADMIN_ONLY_PATHS.includes(pathname)) return fallback;
    return from;
};
