export const sessionCookieName = "propertyhub.sid";

export function sessionCookieOptions(isProduction, sameOrigin = true) {
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction && !sameOrigin ? "none" : "lax",
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: "/",
  };
}

export function clearSessionCookie(response, isProduction) {
  const { maxAge: _maxAge, ...options } = sessionCookieOptions(isProduction);
  response.clearCookie(sessionCookieName, options);
}
