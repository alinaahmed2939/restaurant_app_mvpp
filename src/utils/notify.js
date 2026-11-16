// src/utils/notify.js
// Alert.alert does nothing in the web browser, so we use window.alert / window.confirm there.

import { Alert, Platform } from "react-native";

export function notify(title, message) {
  if (Platform.OS === "web") {
    window.alert(message ? `${title}\n\n${message}` : title);
  } else {
    Alert.alert(title, message);
  }
}

export function confirmAction(title, message, onConfirm) {
  if (Platform.OS === "web") {
    if (window.confirm(`${title}\n\n${message}`)) onConfirm();
  } else {
    Alert.alert(title, message, [
      { text: "Cancel", style: "cancel" },
      { text: "Yes", style: "destructive", onPress: onConfirm },
    ]);
  }
}
