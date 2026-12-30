import { menu } from "./menu";
export const dishes = menu.map(([type, name, original, discount], id) => {
  const cents = Math.round(original * 100);
  const saleCents = Math.round((cents * (100 - discount)) / 100);
  return {
    id,
    type,
    name,
    original,
    discount,
    price: saleCents / 100,
    saleCents,
  };
});
export const extras = [18, 7, 15, 3, 16, 6].map((id) => dishes[id]);
export const categories = menu.flatMap(([name], id) =>
  menu.findIndex(([type]) => type === name) === id ? [{ name, id }] : [],
);
export function list(q = "", category = "", page = 1, products = dishes) {
  const found = products.filter(
    ({ type, name }) =>
      (!category || category === type) &&
      (type + " " + name).toLowerCase().includes(q.toLowerCase().trim()),
  );
  const size = 6;
  return {
    items: found.slice((page - 1) * size, page * size),
    total: found.length,
    page,
    pages: Math.ceil(found.length / size),
  };
}
