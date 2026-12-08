// src/utils/ui.js
// Colours and small helpers shared by the new screens.

export const COLORS = {
  primary: "#FFC107",      // Brew & Bites yellow (buttons, chips)
  primaryText: "#9A6B00", // darker yellow for text on white
  onPrimary: "#2B1D00", // text on yellow buttons
  error: "#c0392b",
  bg: "#FFFDF5",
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
