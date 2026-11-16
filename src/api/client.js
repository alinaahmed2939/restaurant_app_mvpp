// src/api/client.js
// The ONLY place that knows the server address.

import AsyncStorage from "@react-native-async-storage/async-storage";

// Public address of the server (ngrok tunnel to the laptop). No port number needed.
export const BASE_URL = "https://yonder-septum-dimly.ngrok-free.dev";

// Sends a request to the server and returns the JSON answer.
// Adds the JSON header and the token (if the user is logged in).
// Throws an Error with the server's message if something goes wrong.
export async function apiRequest(path, { method = "GET", body } = {}) {
  const token = await AsyncStorage.getItem("token");

  const headers = {
    "Content-Type": "application/json",
    // Stops the free ngrok warning page from blocking the app's requests.
    "ngrok-skip-browser-warning": "true",
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch (err) {
    throw new Error("Cannot reach the server. Check your internet connection and that the server is running.");
  }

  let data = null;
  try {
    data = await response.json();
  } catch (err) {
    // some responses have no body
  }

  if (!response.ok) {
    throw new Error((data && data.message) || `Request failed (${response.status})`);
  }
  return data;
}