// src/utils/ui.js
// Colours and small helpers shared by the new screens.

export const COLORS = {
  primary: "#c0392b",
  bg: "#f6f6f6",
  card: "#ffffff",
  text: "#222222",
  sub: "#777777",
  border: "#dddddd",
};

export const STATUS_COLORS = {
  Pending: "#e67e22",
  Preparing: "#2980b9",
  Ready: "#8e44ad",
  Served: "#27ae60",
  Cancelled: "#7f8c8d",
  Accepted: "#27ae60",
  Declined: "#c0392b",
};

export const money = (n) => `$${Number(n).toFixed(2)}`;

// The next status an order can move to (the server enforces the same rule).
export const NEXT_ORDER_STATUS = { Pending: "Preparing", Preparing: "Ready", Ready: "Served" };
