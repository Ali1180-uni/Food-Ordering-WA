export const destinations = [
  "/",
  "/menu",
  "/bag",
  "/buy",
  "/profile",
  "/address",
  "/tracking",
  "/orders",
];
export function safePath(path: string) {
  return destinations.includes(path) || /^\/menu\?review=\d{1,4}$/.test(path)
    ? path
    : "/profile";
}
