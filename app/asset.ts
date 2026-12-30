export function asset(id: string) {
  const cloud = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME;
  return cloud
    ? "https://res.cloudinary.com/" +
        cloud +
        "/image/upload/f_webp,q_auto/crave/" +
        id
    : "/" + id + ".webp";
}
