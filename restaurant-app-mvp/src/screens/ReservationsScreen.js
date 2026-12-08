// src/screens/ReservationsScreen.js
// Book a table (POST /api/reservations) and see "My reservations".
// The SERVER checks that the table is free and has enough seats.

import React, { useState, useCallback } from "react";
import {
  View,
  Text,
  ScrollView,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  StyleSheet,
} from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import useApi from "../hooks/useApi";
import { apiRequest } from "../api/client";
import { notify } from "../utils/notify";
import { COLORS, STATUS_COLORS } from "../utils/ui";

const POLL_MS = 10000;

export default function ReservationsScreen({ navigation }) {
  const tables = useApi("/api/tables");

  const [tableId, setTableId] = useState(null);
  const [date, setDate] = useState("");
  const [timeSlot, setTimeSlot] = useState("");
  const [partySize, setPartySize] = useState("2");
  const [phone, setPhone] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  const [mine, setMine] = useState([]);
  const [loadingMine, setLoadingMine] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadMine = useCallback(async (silent) => {
    if (!silent) setLoadingMine(true);
    try {
      setMine(await apiRequest("/api/reservations/my"));
    } catch (err) {
      if (!silent) notify("Could not load reservations", err.message);
    } finally {
      setLoadingMine(false);
    }
  }, []);

  // Refresh my reservations every 10 s while this screen is open (so "Accepted" shows up).
  useFocusEffect(
    useCallback(() => {
      loadMine(false);
      const timer = setInterval(() => loadMine(true), POLL_MS);
      return () => clearInterval(timer);
    }, [loadMine])
  );

  const submit = async () => {
    if (!tableId) return notify("Choose a table", "Please pick a table.");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date.trim())) return notify("Date", "Enter the date like 2026-12-20.");
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(timeSlot.trim())) return notify("Time", "Enter the time like 19:00.");
    if (!/^[0-9+\-\s]{7,15}$/.test(phone.trim())) return notify("Phone", "Enter a phone number (7 to 15 digits).");

    setIsSaving(true);
    try {
      await apiRequest("/api/reservations", {
        method: "POST",
        body: {
          tableId,
          date: date.trim(),
          timeSlot: timeSlot.trim(),
          partySize: Number(partySize),
          contactPhone: phone.trim(),
        },
      });
      notify("Reservation sent", "The manager will accept or decline it. This screen updates by itself.");
      setDate("");
      setTimeSlot("");
      loadMine(true);
    } catch (err) {
      // For example 409: "This table is already booked at that date and time"
      notify("Could not book", err.message);
    } finally {
      setIsSaving(false);
    }
  };

  const onPullRefresh = async () => {
    setRefreshing(true);
    await Promise.all([tables.refetch(true), loadMine(true)]);
    setRefreshing(false);
  };

  const tableList = tables.data || [];

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.navigate("Menu")}>
          <Text style={styles.back}>← Menu</Text>
        </TouchableOpacity>
        <Text style={styles.title}>Reservations</Text>
        <View style={{ width: 60 }} />
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onPullRefresh} colors={[COLORS.primary]} />}
      >
        <Text style={styles.sectionTitle}>Book a table</Text>

        {tables.loading && <ActivityIndicator color={COLORS.primary} />}
        {tables.error && (
          <TouchableOpacity onPress={() => tables.refetch(false)}>
            <Text style={styles.error}>{tables.error} (tap to retry)</Text>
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

        <Text style={styles.label}>Date (YYYY-MM-DD)</Text>
        <TextInput style={styles.input} value={date} onChangeText={setDate} placeholder="2026-12-20" maxLength={10} />

        <Text style={styles.label}>Time (HH:MM)</Text>
        <TextInput style={styles.input} value={timeSlot} onChangeText={setTimeSlot} placeholder="19:00" maxLength={5} />

        <Text style={styles.label}>Number of guests</Text>
        <TextInput style={styles.input} value={partySize} onChangeText={setPartySize} keyboardType="number-pad" maxLength={2} />

        <Text style={styles.label}>Contact phone</Text>
        <TextInput style={styles.input} value={phone} onChangeText={setPhone} placeholder="03001234567" keyboardType="phone-pad" maxLength={15} />

        <TouchableOpacity style={[styles.btn, isSaving && styles.btnDisabled]} disabled={isSaving} onPress={submit}>
          {isSaving ? <ActivityIndicator color="#2B1D00" /> : <Text style={styles.btnText}>Book Table</Text>}
        </TouchableOpacity>

        <Text style={[styles.sectionTitle, { marginTop: 28 }]}>My reservations</Text>
        {loadingMine ? (
          <ActivityIndicator color={COLORS.primary} />
        ) : mine.length === 0 ? (
          <Text style={styles.empty}>You have no reservations yet.</Text>
        ) : (
          mine.map((r) => (
            <View key={r.id} style={styles.card}>
              <View style={styles.cardTop}>
                <Text style={styles.cardTitle}>{r.tableName}</Text>
                <View style={[styles.badge, { backgroundColor: STATUS_COLORS[r.status] || "#999" }]}>
                  <Text style={styles.badgeText}>{r.status}</Text>
                </View>
              </View>
              <Text style={styles.sub}>
                {r.date} at {r.timeSlot} · {r.partySize} guests
              </Text>
            </View>
          ))
        )}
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
  sectionTitle: { fontSize: 16, fontWeight: "700", color: COLORS.text, marginBottom: 8 },
  label: { marginTop: 12, marginBottom: 4, fontWeight: "600", color: COLORS.text },
  input: { borderWidth: 1, borderColor: COLORS.border, borderRadius: 8, backgroundColor: COLORS.card, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15 },
  chipWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 18, backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.border },
  chipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  chipText: { color: COLORS.text, fontWeight: "600", fontSize: 12 },
  chipTextActive: { color: "#2B1D00" },
  btn: { backgroundColor: COLORS.primary, borderRadius: 8, paddingVertical: 14, alignItems: "center", marginTop: 18 },
  btnDisabled: { opacity: 0.6 },
  btnText: { color: "#2B1D00", fontWeight: "700", fontSize: 16 },
  error: { color: "#c0392b", marginBottom: 6 },
  empty: { color: COLORS.sub, textAlign: "center", marginTop: 10 },
  card: { backgroundColor: COLORS.card, borderRadius: 10, padding: 12, marginBottom: 8 },
  cardTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  cardTitle: { fontWeight: "700", fontSize: 15, color: COLORS.text },
  sub: { color: COLORS.sub, marginTop: 4 },
  badge: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 12 },
  badgeText: { color: "#fff", fontWeight: "700", fontSize: 12 },
});
