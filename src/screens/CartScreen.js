// src/screens/CartScreen.js
// Shows the cart and places the order with POST /api/orders.
// The SERVER calculates the real total from the database prices.

import React, { useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
} from "react-native";
import useApi from "../hooks/useApi";
import { apiRequest } from "../api/client";
import { useCart } from "../context/CartContext";
import { notify } from "../utils/notify";
import { COLORS, money } from "../utils/ui";

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

export default function CartScreen({ navigation }) {
  const { items, estimate, changeQuantity, removeItem, clearCart } = useCart();
  const tables = useApi("/api/tables");

  const [orderType, setOrderType] = useState("Dine-in");
  const [tableId, setTableId] = useState(null);
  const [pickupTime, setPickupTime] = useState("");
  const [isPlacing, setIsPlacing] = useState(false);

  const placeOrder = async () => {
    if (items.length === 0) return notify("Cart is empty", "Add some dishes first.");
    if (orderType === "Dine-in" && !tableId) return notify("Choose a table", "Please pick your table.");
    if (orderType === "Takeaway" && !TIME_RE.test(pickupTime.trim())) {
      return notify("Pickup time", "Enter the time like 18:30.");
    }

    setIsPlacing(true);
    try {
      const body = {
        orderType,
        items: items.map((i) => ({ menuItemId: i.menuItemId, quantity: i.quantity })),
      };
      if (orderType === "Dine-in") body.tableId = tableId;
      else body.pickupTime = pickupTime.trim();

      const order = await apiRequest("/api/orders", { method: "POST", body });
      clearCart();
      notify("Order placed", `Order #${order.id} - total ${money(order.total)} (calculated by the server).`);
      navigation.replace("Orders");
    } catch (err) {
      notify("Could not place order", err.message);
    } finally {
      setIsPlacing(false);
    }
  };

  const tableList = tables.data || [];

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={styles.back}>← Menu</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Your Cart</Text>
        <View style={{ width: 60 }} />
      </View>

      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {items.length === 0 ? (
          <Text style={styles.empty}>Your cart is empty. Go back to the menu and add some dishes.</Text>
        ) : (
          items.map((i) => (
            <View key={i.menuItemId} style={styles.row}>
              <Text style={styles.emoji}>{i.image}</Text>
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{i.name}</Text>
                <Text style={styles.sub}>{money(i.price)} each</Text>
              </View>
              <View style={styles.qtyBox}>
                <TouchableOpacity style={styles.qtyBtn} onPress={() => changeQuantity(i.menuItemId, -1)}>
                  <Text style={styles.qtyBtnText}>−</Text>
                </TouchableOpacity>
                <Text style={styles.qty}>{i.quantity}</Text>
                <TouchableOpacity style={styles.qtyBtn} onPress={() => changeQuantity(i.menuItemId, 1)}>
                  <Text style={styles.qtyBtnText}>+</Text>
                </TouchableOpacity>
              </View>
              <TouchableOpacity onPress={() => removeItem(i.menuItemId)}>
                <Text style={styles.remove}>✕</Text>
              </TouchableOpacity>
            </View>
          ))
        )}

        <Text style={styles.sectionTitle}>Order type</Text>
        <View style={styles.toggleRow}>
          {["Dine-in", "Takeaway"].map((t) => (
            <TouchableOpacity
              key={t}
              style={[styles.toggle, orderType === t && styles.toggleActive]}
              onPress={() => setOrderType(t)}
            >
              <Text style={[styles.toggleText, orderType === t && styles.toggleTextActive]}>{t}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {orderType === "Dine-in" ? (
          <View>
            <Text style={styles.sectionTitle}>Choose your table</Text>
            {tables.loading && <ActivityIndicator color={COLORS.primary} />}
            {tables.error && (
              <TouchableOpacity onPress={() => tables.refetch(false)}>
                <Text style={styles.errorText}>{tables.error} (tap to retry)</Text>
              </TouchableOpacity>
            )}
            <View style={styles.chipWrap}>
              {tableList.map((t) => (
                <TouchableOpacity
                  key={t.id}
                  style={[styles.chip, tableId === t.id && styles.chipActive]}
                  onPress={() => setTableId(t.id)}
                >
                  <Text style={[styles.chipText, tableId === t.id && styles.chipTextActive]}>
                    {t.name} ({t.seats} seats)
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        ) : (
          <View>
            <Text style={styles.sectionTitle}>Pickup time (HH:MM)</Text>
            <TextInput
              style={styles.input}
              value={pickupTime}
              onChangeText={setPickupTime}
              placeholder="18:30"
              keyboardType="numbers-and-punctuation"
              maxLength={5}
            />
          </View>
        )}

        <View style={styles.totalRow}>
          <Text style={styles.totalLabel}>Estimated total</Text>
          <Text style={styles.totalValue}>{money(estimate)}</Text>
        </View>
        <Text style={styles.sub}>The server confirms the final total when you place the order.</Text>

        <TouchableOpacity
          style={[styles.placeBtn, (isPlacing || items.length === 0) && styles.placeBtnDisabled]}
          disabled={isPlacing || items.length === 0}
          onPress={placeOrder}
        >
          {isPlacing ? <ActivityIndicator color="#2B1D00" /> : <Text style={styles.placeBtnText}>Place Order</Text>}
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 16, paddingTop: 24, backgroundColor: COLORS.card },
  back: { color: COLORS.primaryText, fontWeight: "700", width: 60 },
  title: { fontSize: 18, fontWeight: "700", color: COLORS.text },
  content: { padding: 16, paddingBottom: 40 },
  empty: { textAlign: "center", color: COLORS.sub, marginVertical: 30 },
  row: { flexDirection: "row", alignItems: "center", backgroundColor: COLORS.card, borderRadius: 10, padding: 10, marginBottom: 8 },
  emoji: { fontSize: 26, marginRight: 10 },
  name: { fontWeight: "700", color: COLORS.text },
  sub: { color: COLORS.sub, fontSize: 12 },
  qtyBox: { flexDirection: "row", alignItems: "center", marginRight: 10 },
  qtyBtn: { width: 28, height: 28, borderRadius: 14, backgroundColor: COLORS.primary, alignItems: "center", justifyContent: "center" },
  qtyBtnText: { color: "#2B1D00", fontWeight: "700", fontSize: 16 },
  qty: { marginHorizontal: 10, fontWeight: "700", color: COLORS.text },
  remove: { color: COLORS.sub, fontSize: 16, paddingHorizontal: 4 },
  sectionTitle: { marginTop: 16, marginBottom: 6, fontWeight: "700", color: COLORS.text },
  toggleRow: { flexDirection: "row", borderRadius: 8, overflow: "hidden", borderWidth: 1, borderColor: COLORS.border },
  toggle: { flex: 1, paddingVertical: 10, alignItems: "center", backgroundColor: "#f4f4f4" },
  toggleActive: { backgroundColor: COLORS.primary },
  toggleText: { fontWeight: "600", color: "#555" },
  toggleTextActive: { color: "#2B1D00" },
  chipWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 18, backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.border },
  chipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  chipText: { color: COLORS.text, fontWeight: "600", fontSize: 12 },
  chipTextActive: { color: "#2B1D00" },
  input: { borderWidth: 1, borderColor: COLORS.border, borderRadius: 8, backgroundColor: COLORS.card, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15 },
  errorText: { color: "#c0392b", marginBottom: 6 },
  totalRow: { flexDirection: "row", justifyContent: "space-between", marginTop: 20, marginBottom: 4 },
  totalLabel: { fontSize: 16, fontWeight: "700", color: COLORS.text },
  totalValue: { fontSize: 18, fontWeight: "700", color: COLORS.primaryText },
  placeBtn: { backgroundColor: COLORS.primary, borderRadius: 8, paddingVertical: 14, alignItems: "center", marginTop: 16 },
  placeBtnDisabled: { opacity: 0.5 },
  placeBtnText: { color: "#2B1D00", fontWeight: "700", fontSize: 16 },
});
