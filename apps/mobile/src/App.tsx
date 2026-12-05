import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import { brand, type HealthResponse } from "@bobal/shared";

const defaultApiUrl =
  Platform.OS === "android"
    ? "http://10.0.2.2:3001/api/v1"
    : "http://localhost:3001/api/v1";
const apiUrl = process.env.EXPO_PUBLIC_API_URL ?? defaultApiUrl;

export default function App() {
  const [status, setStatus] = useState<"loading" | "online" | "offline">(
    "loading",
  );
  const [timestamp, setTimestamp] = useState<string>();

  const checkHealth = useCallback(async () => {
    setStatus("loading");
    try {
      const response = await fetch(`${apiUrl}/health`);
      if (!response.ok) {
        throw new Error(`Health check failed with HTTP ${response.status}`);
      }
      const health: HealthResponse = await response.json();
      setTimestamp(health.timestamp);
      setStatus("online");
    } catch {
      setTimestamp(undefined);
      setStatus("offline");
    }
  }, []);

  useEffect(() => {
    void checkHealth();
  }, [checkHealth]);

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="light" />
      <View style={styles.content}>
        <Text style={styles.wordmark}>bobal<Text style={styles.dot}>.</Text></Text>
        <Text style={styles.tagline}>Click. Book. Done!</Text>
        <View style={styles.statusCard}>
          <Text style={styles.heading}>Your next good time starts here.</Text>
          <View style={styles.statusRow}>
            {status === "loading" ? (
              <ActivityIndicator color={brand.colors.orange} />
            ) : (
              <View
                style={[
                  styles.indicator,
                  status === "online" ? styles.online : styles.offline,
                ]}
              />
            )}
            <Text style={styles.statusText}>
              {status === "loading"
                ? "Checking your connection..."
                : status === "online"
                  ? "Bobal is ready to go"
                  : "Can’t reach the Bobal API"}
            </Text>
          </View>
          {timestamp ? <Text style={styles.timestamp}>Connected at {new Date(timestamp).toLocaleTimeString()}</Text> : null}
          <Pressable
            accessibilityRole="button"
            onPress={() => void checkHealth()}
            style={styles.button}
          >
            <Text style={styles.buttonText}>
              {status === "offline" ? "Try again" : "Check connection"}
            </Text>
          </Pressable>
        </View>
        <Text style={styles.footer}>Made for brighter days ☀</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: brand.colors.teal },
  content: {
    flex: 1,
    paddingHorizontal: 28,
    justifyContent: "center",
  },
  wordmark: { color: brand.colors.white, fontSize: 44, fontWeight: "800", letterSpacing: -3 },
  dot: { color: brand.colors.orange },
  tagline: { marginTop: 4, color: brand.colors.yellow, fontSize: 13, letterSpacing: 1.5 },
  statusCard: {
    marginTop: 54,
    borderRadius: 22,
    backgroundColor: brand.colors.cream,
    padding: 24,
  },
  heading: { color: brand.colors.teal, fontSize: 23, lineHeight: 30, fontWeight: "700" },
  statusRow: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 24 },
  indicator: { width: 10, height: 10, borderRadius: 5 },
  online: { backgroundColor: "#38865A" },
  offline: { backgroundColor: brand.colors.orange },
  statusText: { color: brand.colors.teal, fontSize: 14, fontWeight: "600" },
  timestamp: { marginTop: 8, color: "#66736D", fontSize: 12 },
  button: {
    marginTop: 24,
    minHeight: 48,
    borderRadius: 999,
    backgroundColor: brand.colors.orange,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonText: { color: brand.colors.white, fontSize: 14, fontWeight: "700" },
  footer: { marginTop: 36, textAlign: "center", color: "rgba(255,255,255,.65)", fontSize: 13 },
});
