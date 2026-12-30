export const restaurant = {
  name: "Crave",
  accent: "#ec4c17",
  currency: "USD",
  locale: "en-US",
  delivery: "25–35 min",
  tagline: "From our kitchen to your doorstep.",
};
const format = new Intl.NumberFormat(restaurant.locale, {
  style: "currency",
  currency: restaurant.currency,
});
export const money = (value: number) => format.format(value);
