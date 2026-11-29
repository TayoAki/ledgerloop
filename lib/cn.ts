import clsx, { type ClassValue } from "clsx";
export const cn = (...a: ClassValue[]) => clsx(a);
export const money = (n: number) => "$" + n.toLocaleString("en-US");
