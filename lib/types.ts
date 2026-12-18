export const bikes = ["Road", "Mountain", "Hybrid", "Kids"];
export const categories = [...bikes, "Helmets", "Accessories"];
export type Variant = {
  id: number;
  size: string;
  stock: number;
  stockVersion: number;
};
export type Product = {
  id: number;
  name: string;
  category: string;
  price: number;
  photo: number;
  description: string;
  gears: number;
  variants: Variant[];
  rating: number;
  count: number;
};
export type CartItem = { variant: number; qty: number };
export type Order = {
  id: number;
  created: string;
  total: number;
  service: boolean;
  address: string;
  pin: string;
  items: { name: string; size: string; qty: number; price: number }[];
};
export type Review = { name: string; rating: number; body: string };
export type Customer = {
  id: number;
  name: string;
  email: string;
  admin: boolean;
};
export type Fit = { low: number; high: number; size: string };
export type Data = {
  products: Product[];
  pins: string[];
  fits: Fit[];
  user: Customer | null;
  cart: CartItem[];
  saved: number[];
  orders: Order[];
  reviews: Review[];
  canReview: boolean;
  summary: { text: string; tags: string[] } | null;
};
export function fit(fits: Fit[], cm: number) {
  return fits.find((f) => cm >= f.low && cm < f.high)?.size;
}
export const money = (n: number) => "₹" + n.toLocaleString("en-IN");
export const summary = (p: Product) =>
  p.gears ? p.category + " · " + p.gears + " speed" : p.category;
export const photo = (p: Product) => "/media/" + p.photo + ".jpg";
