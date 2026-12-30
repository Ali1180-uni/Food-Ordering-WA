import { Login } from "../../features/auth/Login";
import { safePath } from "../../features/auth/paths";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  return (
    <Login
      signup={false}
      next={safePath(typeof next === "string" ? next : "/profile")}
    />
  );
}
