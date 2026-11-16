// src/context/CartContext.js
// Keeps the cart on the phone until the order is placed. The SERVER works out the real total.

import React, { createContext, useContext, useState, useCallback, useMemo } from "react";

const CartContext = createContext(null);

export function CartProvider({ children }) {
  const [items, setItems] = useState([]);

  // item = a menu item from the server: { id, name, price, image, ... }
  const addItem = useCallback((item) => {
    setItems((prev) => {
      const found = prev.find((i) => i.menuItemId === item.id);
      if (found) {
        return prev.map((i) =>
          i.menuItemId === item.id ? { ...i, quantity: Math.min(i.quantity + 1, 99) } : i
        );
      }
      return [
        ...prev,
        { menuItemId: item.id, name: item.name, price: item.price, image: item.image, quantity: 1 },
      ];
    });
  }, []);

  const changeQuantity = useCallback((menuItemId, delta) => {
    setItems((prev) =>
      prev
        .map((i) => (i.menuItemId === menuItemId ? { ...i, quantity: Math.min(i.quantity + delta, 99) } : i))
        .filter((i) => i.quantity > 0)
    );
  }, []);

  const removeItem = useCallback((menuItemId) => {
    setItems((prev) => prev.filter((i) => i.menuItemId !== menuItemId));
  }, []);

  const clearCart = useCallback(() => setItems([]), []);

  const value = useMemo(() => {
    const count = items.reduce((sum, i) => sum + i.quantity, 0);
    const estimate = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
    return { items, count, estimate, addItem, changeQuantity, removeItem, clearCart };
  }, [items, addItem, changeQuantity, removeItem, clearCart]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside a <CartProvider>");
  return ctx;
}
