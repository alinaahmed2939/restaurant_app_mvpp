// src/screens/DashboardScreen.js
// Manager Dashboard: Menu management, all Orders (change status), all Reservations (accept / decline).
// Every action calls a MANAGER-ONLY endpoint on the server.

import React, { useState, useCallback } from "react";
import {
  View,
  Text,
  FlatList,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  StyleSheet,
} from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import useApi from "../hooks/useApi";
import { apiRequest } from "../api/client";
import { useAuth } from "../context/AuthContext";
import { notify, confirmAction } from "../utils/notify";
import { COLORS, STATUS_COLORS, NEXT_ORDER_STATUS, money } from "../utils/ui";

const CATEGORIES = ["Starters", "Mains", "Desserts", "Drinks"];
const POLL_MS = 10000;

export default function DashboardScreen({ navigation }) {
  const { currentUser, logout } = useAuth();
  const [tab, setTab] = useState("menu");

  const handleLogout = () => {
    confirmAction("Log out?", "You'll need to sign in again.", async () => {
      await logout();
      navigation.reset({ index: 0, routes: [{ name: "Login" }] });
    });
  };

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Manager Dashboard</Text>
          <Text style={styles.sub}>{currentUser?.fullName}</Text>
        </View>
        <TouchableOpacity onPress={handleLogout}>
          <Text style={styles.logout}>Logout</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.tabs}>
        {[
          ["menu", "Menu"],
          ["orders", "Orders"],
          ["reservations", "Reservations"],
        ].map(([id, label]) => (
          <TouchableOpacity key={id} style={[styles.tab, tab === id && styles.tabActive]} onPress={() => setTab(id)}>
            <Text style={[styles.tabText, tab === id && styles.tabTextActive]}>{label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {tab === "menu" && <MenuManager />}
      {tab === "orders" && <OrdersManager />}
      {tab === "reservations" && <ReservationsManager />}
    </View>
  );
}

// ---------------------------------------------------------------- MENU
function MenuManager() {
  const { data, loading, error, refetch } = useApi("/api/menu");
  const [form, setForm] = useState({ name: "", price: "", category: "Mains", description: "" });
  const [prices, setPrices] = useState({}); // id -> text typed in the price box
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // Runs one server action, then reloads the list from the server.
  const run = async (action, successMessage) => {
    setBusy(true);
    try {
      await action();
      await refetch(true);
      if (successMessage) notify(successMessage);
      return true;
    } catch (err) {
      notify("Error", err.message);
      return false;
    } finally {
      setBusy(false);
    }
  };

  const addDish = async () => {
    const price = Number(form.price);
    if (!form.name.trim()) return notify("Name", "Enter the dish name.");
    if (form.price.trim() === "" || !Number.isFinite(price) || price < 0) return notify("Price", "Enter a valid price.");
    const body = { name: form.name.trim(), price, category: form.category };
    if (form.description.trim()) body.description = form.description.trim();
    const ok = await run(() => apiRequest("/api/menu", { method: "POST", body }), "Dish added");
    if (ok) setForm({ name: "", price: "", category: "Mains", description: "" });
  };

  const savePrice = (item) => {
    const price = Number(prices[item.id]);
    if (prices[item.id] === undefined || !Number.isFinite(price) || price < 0) return notify("Price", "Enter a valid price.");
    run(() => apiRequest(`/api/menu/${item.id}`, { method: "PUT", body: { price } }), "Price updated");
  };

  const toggleAvailable = (item) =>
    run(() => apiRequest(`/api/menu/${item.id}`, { method: "PUT", body: { isAvailable: !item.isAvailable } }));

  const removeDish = (item) =>
    confirmAction("Delete dish?", `Delete "${item.name}"?`, () =>
      run(() => apiRequest(`/api/menu/${item.id}`, { method: "DELETE" }), "Dish deleted")
    );

  const header = (
    <View style={styles.formCard}>
      <Text style={styles.formTitle}>Add a new dish</Text>
      <TextInput style={styles.input} placeholder="Name" value={form.name} onChangeText={(v) => setForm({ ...form, name: v })} />
      <TextInput
        style={styles.input}
        placeholder="Price (e.g. 7.5)"
        value={form.price}
        keyboardType="decimal-pad"
        onChangeText={(v) => setForm({ ...form, price: v })}
      />
      <TextInput
        style={styles.input}
        placeholder="Description (optional)"
        value={form.description}
        onChangeText={(v) => setForm({ ...form, description: v })}
      />
      <View style={styles.chipWrap}>
        {CATEGORIES.map((c) => (
          <TouchableOpacity
            key={c}
            style={[styles.chip, form.category === c && styles.chipActive]}
            onPress={() => setForm({ ...form, category: c })}
          >
            <Text style={[styles.chipText, form.category === c && styles.chipTextActive]}>{c}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <TouchableOpacity style={[styles.btn, busy && styles.btnDisabled]} disabled={busy} onPress={addDish}>
        <Text style={styles.btnText}>Add Dish</Text>
      </TouchableOpacity>
    </View>
  );

  if (loading) return <Center><ActivityIndicator size="large" color={COLORS.primary} /></Center>;
  if (error) return <ErrorBox message={error} onRetry={() => refetch(false)} />;

  return (
    <FlatList
      data={data || []}
      keyExtractor={(i) => String(i.id)}
      contentContainerStyle={styles.list}
      keyboardShouldPersistTaps="handled"
      ListHeaderComponent={header}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          colors={[COLORS.primary]}
          onRefresh={async () => {
            setRefreshing(true);
            await refetch(true);
            setRefreshing(false);
          }}
        />
      }
      renderItem={({ item }) => (
        <View style={[styles.card, !item.isAvailable && { opacity: 0.6 }]}>
          <View style={styles.cardTop}>
            <Text style={styles.cardTitle}>
              {item.image} {item.name}
            </Text>
            <Text style={styles.cardSub}>{item.category}</Text>
          </View>
          <Text style={styles.cardSub}>Current price: {money(item.price)}</Text>
          <View style={styles.priceRow}>
            <TextInput
              style={[styles.input, styles.priceInput]}
              placeholder="New price"
              keyboardType="decimal-pad"
              value={prices[item.id] ?? ""}
              onChangeText={(v) => setPrices({ ...prices, [item.id]: v })}
            />
            <TouchableOpacity style={styles.smallBtn} disabled={busy} onPress={() => savePrice(item)}>
              <Text style={styles.smallBtnText}>Save price</Text>
            </TouchableOpacity>
          </View>
          <View style={styles.actionRow}>
            <TouchableOpacity style={styles.outlineBtn} disabled={busy} onPress={() => toggleAvailable(item)}>
              <Text style={styles.outlineBtnText}>{item.isAvailable ? "Mark unavailable" : "Mark available"}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.outlineBtn} disabled={busy} onPress={() => removeDish(item)}>
              <Text style={styles.outlineBtnText}>Delete</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    />
  );
}

// -------------------------------------------------------------- ORDERS
function OrdersManager() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (silent) => {
    if (!silent) setLoading(true);
    try {
      setOrders(await apiRequest("/api/orders"));
      setError(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  // New orders show up by themselves every 10 seconds; polling stops when this tab or screen closes.
  useFocusEffect(
    useCallback(() => {
      load(false);
      const timer = setInterval(() => load(true), POLL_MS);
      return () => clearInterval(timer);
    }, [load])
  );

  const setStatus = async (order, status) => {
    setBusy(true);
    try {
      await apiRequest(`/api/orders/${order.id}/status`, { method: "PATCH", body: { status } });
      await load(true);
    } catch (err) {
      notify("Could not change status", err.message);
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <Center><ActivityIndicator size="large" color={COLORS.primary} /></Center>;
  if (error && orders.length === 0) return <ErrorBox message={error} onRetry={() => load(false)} />;

  return (
    <FlatList
      data={orders}
      keyExtractor={(o) => String(o.id)}
      contentContainerStyle={styles.list}
      ListHeaderComponent={<Text style={styles.live}>New orders appear automatically (every 10 seconds)</Text>}
      ListEmptyComponent={<Text style={styles.empty}>No orders yet.</Text>}
      renderItem={({ item: o }) => (
        <View style={styles.card}>
          <View style={styles.cardTop}>
            <Text style={styles.cardTitle}>Order #{o.id}</Text>
            <Badge status={o.status} />
          </View>
          <Text style={styles.cardSub}>
            {o.customerName} · {o.orderType === "Dine-in" ? o.tableName : `pickup ${o.pickupTime}`}
          </Text>
          {o.items.map((i) => (
            <Text key={`${o.id}-${i.menuItemId}`} style={styles.line}>
              {i.quantity} x {i.name}
            </Text>
          ))}
          <Text style={styles.total}>Total: {money(o.total)}</Text>
          <View style={styles.actionRow}>
            {NEXT_ORDER_STATUS[o.status] && (
              <TouchableOpacity style={styles.smallBtn} disabled={busy} onPress={() => setStatus(o, NEXT_ORDER_STATUS[o.status])}>
                <Text style={styles.smallBtnText}>Mark {NEXT_ORDER_STATUS[o.status]}</Text>
              </TouchableOpacity>
            )}
            {o.status === "Pending" && (
              <TouchableOpacity style={styles.outlineBtn} disabled={busy} onPress={() => setStatus(o, "Cancelled")}>
                <Text style={styles.outlineBtnText}>Cancel order</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      )}
    />
  );
}

// -------------------------------------------------------- RESERVATIONS
function ReservationsManager() {
  const [list, setList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (silent) => {
    if (!silent) setLoading(true);
    try {
      setList(await apiRequest("/api/reservations"));
      setError(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load(false);
      const timer = setInterval(() => load(true), POLL_MS);
      return () => clearInterval(timer);
    }, [load])
  );

  const setStatus = async (r, status) => {
    setBusy(true);
    try {
      await apiRequest(`/api/reservations/${r.id}`, { method: "PATCH", body: { status } });
      await load(true);
    } catch (err) {
      notify("Could not change reservation", err.message);
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <Center><ActivityIndicator size="large" color={COLORS.primary} /></Center>;
  if (error && list.length === 0) return <ErrorBox message={error} onRetry={() => load(false)} />;

  return (
    <FlatList
      data={list}
      keyExtractor={(r) => String(r.id)}
      contentContainerStyle={styles.list}
      ListHeaderComponent={<Text style={styles.live}>New reservations appear automatically (every 10 seconds)</Text>}
      ListEmptyComponent={<Text style={styles.empty}>No reservations yet.</Text>}
      renderItem={({ item: r }) => (
        <View style={styles.card}>
          <View style={styles.cardTop}>
            <Text style={styles.cardTitle}>{r.tableName}</Text>
            <Badge status={r.status} />
          </View>
          <Text style={styles.cardSub}>
            {r.customerName} · {r.date} at {r.timeSlot}
          </Text>
          <Text style={styles.line}>
            {r.partySize} guests · phone {r.contactPhone}
          </Text>
          {r.status === "Pending" && (
            <View style={styles.actionRow}>
              <TouchableOpacity style={styles.smallBtn} disabled={busy} onPress={() => setStatus(r, "Accepted")}>
                <Text style={styles.smallBtnText}>Accept</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.outlineBtn} disabled={busy} onPress={() => setStatus(r, "Declined")}>
                <Text style={styles.outlineBtnText}>Decline</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      )}
    />
  );
}

// --------------------------------------------------------------- small pieces
function Center({ children }) {
  return <View style={styles.center}>{children}</View>;
}

function ErrorBox({ message, onRetry }) {
  return (
    <View style={styles.center}>
      <Text style={styles.errorText}>{message}</Text>
      <TouchableOpacity style={styles.btn} onPress={onRetry}>
        <Text style={styles.btnText}>Retry</Text>
      </TouchableOpacity>
    </View>
  );
}

function Badge({ status }) {
  return (
    <View style={[styles.badge, { backgroundColor: STATUS_COLORS[status] || "#999" }]}>
      <Text style={styles.badgeText}>{status}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", padding: 16, paddingTop: 24, backgroundColor: COLORS.card },
  title: { fontSize: 18, fontWeight: "700", color: COLORS.text },
  sub: { color: COLORS.sub, fontSize: 12 },
  logout: { color: COLORS.primaryText, fontWeight: "700" },
  tabs: { flexDirection: "row", backgroundColor: COLORS.card, paddingHorizontal: 12, paddingBottom: 8, gap: 8 },
  tab: { flex: 1, paddingVertical: 9, alignItems: "center", borderRadius: 8, backgroundColor: "#f0f0f0" },
  tabActive: { backgroundColor: COLORS.primary },
  tabText: { fontWeight: "700", color: "#555", fontSize: 13 },
  tabTextActive: { color: "#2B1D00" },
  center: { flex: 1, justifyContent: "center", alignItems: "center", padding: 24 },
  list: { padding: 16, paddingBottom: 60 },
  live: { textAlign: "center", color: COLORS.sub, fontSize: 12, marginBottom: 10 },
  empty: { textAlign: "center", color: COLORS.sub, marginTop: 40 },
  errorText: { color: COLORS.sub, textAlign: "center", marginBottom: 12 },
  formCard: { backgroundColor: COLORS.card, borderRadius: 10, padding: 12, marginBottom: 14 },
  formTitle: { fontWeight: "700", fontSize: 15, marginBottom: 8, color: COLORS.text },
  input: { borderWidth: 1, borderColor: COLORS.border, borderRadius: 8, backgroundColor: "#fff", paddingHorizontal: 10, paddingVertical: 8, fontSize: 14, marginBottom: 8 },
  chipWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 10 },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 16, backgroundColor: "#f0f0f0" },
  chipActive: { backgroundColor: COLORS.primary },
  chipText: { fontWeight: "600", color: "#555", fontSize: 12 },
  chipTextActive: { color: "#2B1D00" },
  btn: { backgroundColor: COLORS.primary, borderRadius: 8, paddingVertical: 12, paddingHorizontal: 20, alignItems: "center" },
  btnDisabled: { opacity: 0.5 },
  btnText: { color: "#2B1D00", fontWeight: "700" },
  card: { backgroundColor: COLORS.card, borderRadius: 10, padding: 12, marginBottom: 10 },
  cardTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 4 },
  cardTitle: { fontWeight: "700", fontSize: 15, color: COLORS.text, flex: 1 },
  cardSub: { color: COLORS.sub, fontSize: 13, marginBottom: 4 },
  line: { color: COLORS.text, marginBottom: 2 },
  total: { marginTop: 6, fontWeight: "700", color: COLORS.primaryText },
  priceRow: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 4 },
  priceInput: { flex: 1, marginBottom: 0 },
  actionRow: { flexDirection: "row", gap: 8, marginTop: 10, flexWrap: "wrap" },
  smallBtn: { backgroundColor: COLORS.primary, borderRadius: 8, paddingVertical: 8, paddingHorizontal: 14 },
  smallBtnText: { color: "#2B1D00", fontWeight: "700", fontSize: 13 },
  outlineBtn: { borderWidth: 1, borderColor: COLORS.primary, borderRadius: 8, paddingVertical: 8, paddingHorizontal: 14 },
  outlineBtnText: { color: COLORS.primaryText, fontWeight: "700", fontSize: 13 },
  badge: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 12 },
  badgeText: { color: "#fff", fontWeight: "700", fontSize: 12 },
});
