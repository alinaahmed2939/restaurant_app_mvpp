// src/screens/OrdersScreen.js
// "My Orders" + Order Tracking. Asks the server for the status every 10 seconds
// while this screen is open, and STOPS when the user leaves the screen.

import React, { useState, useCallback } from "react";
import { View, Text, FlatList, TouchableOpacity, ActivityIndicator, RefreshControl, StyleSheet } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { apiRequest } from "../api/client";
import { COLORS, STATUS_COLORS, money } from "../utils/ui";

const POLL_MS = 10000; // 10 seconds

export default function OrdersScreen({ navigation }) {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  // silent = true for the automatic refresh (no big spinner)
  const load = useCallback(async (silent) => {
    if (!silent) setLoading(true);
    try {
      const data = await apiRequest("/api/orders/my");
      setOrders(data);
      setError(null);
      setLastUpdated(new Date());
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  // Runs when the screen gets focus; the cleanup runs when the user leaves it.
  useFocusEffect(
    useCallback(() => {
      load(false);
      const timer = setInterval(() => load(true), POLL_MS);
      return () => clearInterval(timer); // stop polling when leaving the screen
    }, [load])
  );

  const onPullRefresh = async () => {
    setRefreshing(true);
    await load(true);
    setRefreshing(false);
  };

  const renderOrder = ({ item }) => (
    <View style={styles.card}>
      <View style={styles.cardTop}>
        <Text style={styles.orderId}>Order #{item.id}</Text>
        <View style={[styles.badge, { backgroundColor: STATUS_COLORS[item.status] || "#999" }]}>
          <Text style={styles.badgeText}>{item.status}</Text>
        </View>
      </View>
      <Text style={styles.sub}>
        {item.orderType === "Dine-in" ? `Dine-in at ${item.tableName || "table"}` : `Takeaway at ${item.pickupTime}`}
      </Text>
      {item.items.map((i) => (
        <Text key={`${item.id}-${i.menuItemId}`} style={styles.line}>
          {i.quantity} x {i.name} - {money(i.unitPrice * i.quantity)}
        </Text>
      ))}
      <Text style={styles.total}>Total: {money(item.total)}</Text>
    </View>
  );

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.navigate("Menu")}>
          <Text style={styles.back}>← Menu</Text>
        </TouchableOpacity>
        <Text style={styles.title}>My Orders</Text>
        <View style={{ width: 60 }} />
      </View>

      <Text style={styles.live}>
        Status refreshes every 10 seconds
        {lastUpdated ? ` · updated ${lastUpdated.toLocaleTimeString()}` : ""}
      </Text>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={COLORS.primary} />
        </View>
      ) : (
        <FlatList
          data={orders}
          keyExtractor={(o) => String(o.id)}
          renderItem={renderOrder}
          contentContainerStyle={styles.list}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onPullRefresh} colors={[COLORS.primary]} />}
          ListHeaderComponent={
            error ? (
              <TouchableOpacity onPress={() => load(false)}>
                <Text style={styles.error}>{error} (tap to retry)</Text>
              </TouchableOpacity>
            ) : null
          }
          ListEmptyComponent={<Text style={styles.empty}>You have no orders yet.</Text>}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 16, paddingTop: 24, backgroundColor: COLORS.card },
  back: { color: COLORS.primaryText, fontWeight: "700", width: 60 },
  title: { fontSize: 18, fontWeight: "700", color: COLORS.text },
  live: { textAlign: "center", color: COLORS.sub, fontSize: 12, paddingVertical: 8 },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  list: { padding: 16, paddingTop: 4 },
  card: { backgroundColor: COLORS.card, borderRadius: 10, padding: 12, marginBottom: 10 },
  cardTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 4 },
  orderId: { fontWeight: "700", fontSize: 16, color: COLORS.text },
  badge: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 12 },
  badgeText: { color: "#fff", fontWeight: "700", fontSize: 12 },
  sub: { color: COLORS.sub, marginBottom: 6 },
  line: { color: COLORS.text, marginBottom: 2 },
  total: { marginTop: 6, fontWeight: "700", color: COLORS.primaryText },
  error: { color: "#c0392b", textAlign: "center", marginBottom: 8 },
  empty: { textAlign: "center", color: COLORS.sub, marginTop: 40 },
});
