export const destinations = [
  "/",
  "/menu",
  "/bag",
  "/buy",
  "/profile",
  "/address",
  "/tracking",
  "/orders",
  "/admin",
];
export function safePath(path: string) {
  return destinations.some((from) =>
    ["/address", "/profile"].some(
      (pathname) => path === pathname + "?from=" + encodeURIComponent(from),
    ),
  ) ||
    destinations.includes(path) ||
    /^\/menu\?review=\d{1,4}$/.test(path)
    ? path
    : "/profile";
}
