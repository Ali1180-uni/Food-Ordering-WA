"use client";
import Alerts from "./Alerts";
import { useRef } from "react";
import { usePathname } from "next/navigation";
import {
  ChefHat,
  Menu,
  House,
  Utensils,
  MapPin,
  ShoppingBag,
  Bike,
  X,
  UserRound,
  ReceiptText,
} from "lucide-react";
import { restaurant } from "../restaurant";
import { useCart } from "../features/cart/basket";
import { useIdentity } from "../features/auth/session";
export default function Navigation({ enabled }: { enabled: boolean }) {
  const { count } = useCart();
  const { user, admin } = useIdentity();
  const path = usePathname();
  const drawer = useRef<HTMLDialogElement>(null);
  if (path === "/login" || path === "/signup") return null;
  return (
    <>
      <header>
        <div className="wrap bar">
          <button
            aria-label="Open navigation"
            onClick={() => drawer.current?.showModal()}
          >
            <Menu />
          </button>
          <a className="logo" href="/">
            <ChefHat size={36} />
            {restaurant.name}
          </a>
          <a
            className="location"
            href={"/address?from=" + encodeURIComponent(path)}
          >
            <MapPin size={19} />
            Delivery address
          </a>
          <nav>
            <a aria-current={path === "/" ? "page" : undefined} href="/">
              Home
            </a>
            <a
              aria-current={path === "/menu" ? "page" : undefined}
              href="/menu"
            >
              Menu
            </a>
            <a href="/tracking">Track order</a>
          </nav>
          <a
            className="bag"
            href="/bag"
            aria-label={"Cart, " + count + " items"}
          >
            <ShoppingBag />
            <b>{count}</b>
          </a>
          <a
            className="primary"
            href={user ? "/profile?from=" + encodeURIComponent(path) : "/login"}
          >
            <UserRound size={18} />
            {user ? "Account" : "Sign in"}
          </a>
        </div>
      </header>
      <dialog className="drawer" aria-label="Navigation" ref={drawer}>
        <button
          aria-label="Close"
          className="close"
          onClick={() => drawer.current?.close()}
        >
          <X />
        </button>
        <div className="flex flex-col gap-2">
          <h2>{restaurant.name}</h2>
          {admin && (
            <a href="/admin">
              <ChefHat />
              Restaurant admin
            </a>
          )}
          {user && <Alerts key={user.uid} uid={user.uid} enabled={enabled} />}
          <a href="/">
            <House />
            Home
          </a>
          <a href="/menu">
            <Utensils />
            Menu
          </a>
          <a href="/bag">
            <ShoppingBag />
            My bag ({count})
          </a>
          <a href={"/profile?from=" + encodeURIComponent(path)}>
            <UserRound />
            Profile
          </a>
          <a href={"/address?from=" + encodeURIComponent(path)}>
            <MapPin />
            Address
          </a>
          <a href="/orders">
            <ReceiptText />
            My orders
          </a>
          <a href="/tracking">
            <Bike />
            Track order
          </a>
        </div>
      </dialog>
    </>
  );
}
