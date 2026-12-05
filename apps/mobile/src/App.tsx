import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import RazorpayCheckout from "react-native-razorpay";
import { StatusBar } from "expo-status-bar";
import { brand } from "@bobal/shared";
import {
  ApiError,
  Booking,
  Show,
  clearSession,
  createBooking,
  createPaymentOrder,
  fetchMyTickets,
  fetchShow,
  fetchShows,
  getAccessToken,
  login,
  register,
  saveSession,
  verifyPayment,
} from "./api";

type Tab = "home" | "tickets" | "account";
type Screen =
  | { name: "tabs"; tab: Tab }
  | { name: "show"; showId: string }
  | { name: "checkout"; show: Show; showtimeId: string; ticketTypeId: string }
  | { name: "confirmation"; booking: Booking };

export default function App() {
  const [sessionChecked, setSessionChecked] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [screen, setScreen] = useState<Screen>({ name: "tabs", tab: "home" });

  useEffect(() => {
    void getAccessToken().then((token) => {
      setAuthenticated(Boolean(token));
      setSessionChecked(true);
    });
  }, []);

  async function handleLogin(email: string, password: string) {
    const session = await login(email, password);
    if (!session) throw new ApiError("The API did not return an access token", 401);
    await saveSession(session);
    setAuthenticated(true);
  }

  async function handleRegister(input: {
    name: string;
    email: string;
    mobile: string;
    password: string;
  }) {
    const session = await register(input);
    if (!session) throw new ApiError("The API did not return an access token", 401);
    await saveSession(session);
    setAuthenticated(true);
  }

  async function handleLogout() {
    await clearSession();
    setAuthenticated(false);
  }

  if (!sessionChecked) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={brand.colors.orange} />
      </View>
    );
  }

  if (!authenticated) {
    return (
      <AuthScreen
        mode={authMode}
        setMode={setAuthMode}
        onLogin={handleLogin}
        onRegister={handleRegister}
      />
    );
  }

  if (screen.name === "show") {
    return (
      <ShowScreen
        showId={screen.showId}
        onBack={() => setScreen({ name: "tabs", tab: "home" })}
        onCheckout={(show, showtimeId, ticketTypeId) =>
          setScreen({ name: "checkout", show, showtimeId, ticketTypeId })
        }
      />
    );
  }

  if (screen.name === "checkout") {
    return (
      <CheckoutScreen
        show={screen.show}
        showtimeId={screen.showtimeId}
        ticketTypeId={screen.ticketTypeId}
        onBack={() => setScreen({ name: "show", showId: screen.show.id })}
        onConfirmed={(booking) =>
          setScreen({ name: "confirmation", booking })
        }
      />
    );
  }

  if (screen.name === "confirmation") {
    return (
      <ConfirmationScreen
        booking={screen.booking}
        onViewBookings={() => setScreen({ name: "tabs", tab: "tickets" })}
      />
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="light" />
      {screen.tab === "home" ? (
        <HomeScreen
          onOpen={(showId) => setScreen({ name: "show", showId })}
        />
      ) : screen.tab === "tickets" ? (
        <TicketsScreen />
      ) : (
        <AccountScreen onLogout={handleLogout} />
      )}
      <View style={styles.tabBar}>
        {(["home", "tickets", "account"] as Tab[]).map((tab) => (
          <Pressable
            key={tab}
            accessibilityRole="tab"
            onPress={() => setScreen({ name: "tabs", tab })}
            style={styles.tabButton}
          >
            <Text
              style={[
                styles.tabText,
                screen.tab === tab && styles.tabTextActive,
              ]}
            >
              {tab === "home" ? "Discover" : tab === "tickets" ? "Bookings" : "Account"}
            </Text>
          </Pressable>
        ))}
      </View>
    </SafeAreaView>
  );
}

function AuthScreen(props: {
  mode: "login" | "register";
  setMode: (mode: "login" | "register") => void;
  onLogin: (email: string, password: string) => Promise<void>;
  onRegister: (input: {
    name: string;
    email: string;
    mobile: string;
    password: string;
  }) => Promise<void>;
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [mobile, setMobile] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!email || !password || (props.mode === "register" && (!name || !mobile))) {
      Alert.alert("Missing details", "Please complete all required fields.");
      return;
    }
    setBusy(true);
    try {
      if (props.mode === "register") {
        await props.onRegister({ name, email, mobile, password });
      } else {
        await props.onLogin(email, password);
      }
    } catch (error) {
      Alert.alert(
        props.mode === "register" ? "Registration failed" : "Sign in failed",
        error instanceof Error ? error.message : "Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={styles.authSafe}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={styles.authContent}>
        <Text style={styles.wordmark}>
          bobal<Text style={styles.wordmarkDot}>.</Text>
        </Text>
        <Text style={styles.authTagline}>Click. Book. Done!</Text>
        <View style={styles.authCard}>
          <Text style={styles.title}>
            {props.mode === "login" ? "Welcome back" : "Create account"}
          </Text>
          {props.mode === "register" ? (
            <TextInput
              style={styles.input}
              placeholder="Full name"
              value={name}
              onChangeText={setName}
              autoCapitalize="words"
            />
          ) : null}
          {props.mode === "register" ? (
            <TextInput
              style={styles.input}
              placeholder="Mobile number"
              value={mobile}
              onChangeText={setMobile}
              keyboardType="phone-pad"
            />
          ) : null}
          <TextInput
            style={styles.input}
            placeholder="Email"
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
            autoCapitalize="none"
          />
          <TextInput
            style={styles.input}
            placeholder="Password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
          />
          <Pressable
            accessibilityRole="button"
            style={[styles.primaryButton, busy && styles.buttonDisabled]}
            disabled={busy}
            onPress={() => void submit()}
          >
            {busy ? (
              <ActivityIndicator color="white" />
            ) : (
              <Text style={styles.primaryButtonText}>
                {props.mode === "login" ? "Sign in" : "Create account"}
              </Text>
            )}
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() =>
              props.setMode(props.mode === "login" ? "register" : "login")
            }
            style={styles.linkButton}
          >
            <Text style={styles.linkText}>
              {props.mode === "login"
                ? "New to Bobal? Create account"
                : "Already have an account? Sign in"}
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function HomeScreen(props: { onOpen: (showId: string) => void }) {
  const [shows, setShows] = useState<Show[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function load(query = "") {
    setLoading(true);
    setError("");
    try {
      setShows(await fetchShows({ search: query }));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not load shows");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <Text style={styles.wordmarkSmall}>
          bobal<Text style={styles.wordmarkDot}>.</Text>
        </Text>
        <Text style={styles.location}>Odisha</Text>
      </View>
      <View style={styles.searchRow}>
        <TextInput
          style={styles.searchInput}
          placeholder="Search shows"
          value={search}
          onChangeText={setSearch}
          onSubmitEditing={() => void load(search)}
          returnKeyType="search"
        />
        <Pressable style={styles.searchButton} onPress={() => void load(search)}>
          <Text style={styles.searchButtonText}>Go</Text>
        </Pressable>
      </View>
      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={brand.colors.orange} />
        </View>
      ) : error ? (
        <EmptyState title="Couldn’t load shows" subtitle={error} onRetry={() => void load(search)} />
      ) : shows.length === 0 ? (
        <EmptyState title="No shows yet" subtitle="Try another city or search." onRetry={() => void load()} />
      ) : (
        <ScrollView contentContainerStyle={styles.showList}>
          {shows.map((show) => (
            <Pressable
              key={show.id}
              accessibilityRole="button"
              style={styles.showCard}
              onPress={() => props.onOpen(show.id)}
            >
              <Text style={styles.showCategory}>
                {(show.category ?? "THEATRE").toUpperCase()}
              </Text>
              <Text style={styles.showName}>{show.name ?? show.title}</Text>
              <Text style={styles.showVenue}>
                {show.venueName ?? show.venue?.name ?? "Venue to be announced"}
              </Text>
              <Text style={styles.showPrice}>
                From ₹{Math.round((show.startingPrice ?? show.minPrice ?? 0) / 100)}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

function ShowScreen(props: {
  showId: string;
  onBack: () => void;
  onCheckout: (show: Show, showtimeId: string, ticketTypeId: string) => void;
}) {
  const [show, setShow] = useState<Show>();
  const [showtimeId, setShowtimeId] = useState("");
  const [ticketTypeId, setTicketTypeId] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    void fetchShow(props.showId)
      .then((value) => {
        setShow(value);
        const firstShowtime = value.showtimes?.[0];
        setShowtimeId(firstShowtime?.id ?? "");
        setTicketTypeId(firstShowtime?.ticketTypes?.[0]?.id ?? "");
      })
      .catch((error) => Alert.alert("Couldn’t open show", error.message))
      .finally(() => setLoading(false));
  }, [props.showId]);

  if (loading) return <LoadingScreen />;
  if (!show) return <BackScreen title="Show unavailable" onBack={props.onBack} />;

  const showtime = show.showtimes?.find((item) => item.id === showtimeId) ?? show.showtimes?.[0];
  const ticketTypes = showtime?.ticketTypes ?? [];

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.detailContent}>
        <Pressable onPress={props.onBack} style={styles.backButton}>
          <Text style={styles.backText}>‹ Back</Text>
        </Pressable>
        <Text style={styles.detailCategory}>{(show.category ?? "THEATRE").toUpperCase()}</Text>
        <Text style={styles.detailTitle}>{show.name ?? show.title}</Text>
        <Text style={styles.detailVenue}>
          {show.venueName ?? show.venue?.name ?? "Venue to be announced"}
        </Text>
        {show.description ? <Text style={styles.description}>{show.description}</Text> : null}

        <Text style={styles.sectionTitle}>Choose showtime</Text>
        {show.showtimes?.map((item) => (
          <Pressable
            key={item.id}
            style={[styles.option, showtimeId === item.id && styles.optionActive]}
            onPress={() => {
              setShowtimeId(item.id);
              setTicketTypeId(item.ticketTypes?.[0]?.id ?? "");
            }}
          >
            <Text style={styles.optionText}>
              {item.startsAt ?? item.startTime ?? item.dateTime ?? "Showtime"}
            </Text>
          </Pressable>
        ))}

        <Text style={styles.sectionTitle}>Choose ticket</Text>
        {ticketTypes.map((ticket) => (
          <Pressable
            key={ticket.id}
            style={[styles.option, ticketTypeId === ticket.id && styles.optionActive]}
            onPress={() => setTicketTypeId(ticket.id)}
          >
            <Text style={styles.optionText}>{ticket.name}</Text>
            <Text style={styles.optionPrice}>
              ₹{((ticket.pricePaise ?? ticket.price ?? 0) / 100).toFixed(2)}
            </Text>
          </Pressable>
        ))}

        <Pressable
          accessibilityRole="button"
          disabled={!showtimeId || !ticketTypeId}
          style={[
            styles.primaryButton,
            (!showtimeId || !ticketTypeId) && styles.buttonDisabled,
          ]}
          onPress={() => props.onCheckout(show, showtimeId, ticketTypeId)}
        >
          <Text style={styles.primaryButtonText}>Continue to checkout</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

function CheckoutScreen(props: {
  show: Show;
  showtimeId: string;
  ticketTypeId: string;
  onBack: () => void;
  onConfirmed: (booking: Booking) => void;
}) {
  const [name, setName] = useState("");
  const [mobile, setMobile] = useState("");
  const [email, setEmail] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [busy, setBusy] = useState(false);

  async function pay() {
    const parsedQuantity = Number(quantity);
    if (!name || !mobile || parsedQuantity < 1) {
      Alert.alert("Missing details", "Enter attendee name, mobile, and quantity.");
      return;
    }
    setBusy(true);
    try {
      const booking = await createBooking({
        showtimeId: props.showtimeId,
        ticketTypeId: props.ticketTypeId,
        quantity: parsedQuantity,
        attendeeName: name,
        attendeeMobile: mobile,
        attendeeEmail: email || undefined,
      });
      const order = await createPaymentOrder(booking.id);
      const result = await RazorpayCheckout.open({
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        name: "Bobal",
        description: props.show.name ?? props.show.title ?? "Show ticket",
        order_id: order.orderId,
        prefill: { name, contact: mobile, email },
        theme: { color: brand.colors.teal },
      });
      const confirmed = await verifyPayment({
        bookingId: booking.id,
        razorpay_payment_id: result.razorpay_payment_id,
        razorpay_order_id: result.razorpay_order_id,
        razorpay_signature: result.razorpay_signature,
      });
      props.onConfirmed(confirmed);
    } catch (error: any) {
      Alert.alert(
        "Payment not completed",
        error?.description ?? error?.message ?? "Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.detailContent}>
        <Pressable onPress={props.onBack} style={styles.backButton}>
          <Text style={styles.backText}>‹ Back</Text>
        </Pressable>
        <Text style={styles.detailTitle}>Checkout</Text>
        <Text style={styles.detailVenue}>
          {props.show.name ?? props.show.title}
        </Text>
        <TextInput
          style={styles.input}
          placeholder="Attendee name"
          value={name}
          onChangeText={setName}
        />
        <TextInput
          style={styles.input}
          placeholder="Mobile number"
          value={mobile}
          onChangeText={setMobile}
          keyboardType="phone-pad"
        />
        <TextInput
          style={styles.input}
          placeholder="Email (optional)"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
        />
        <Text style={styles.sectionTitle}>Quantity</Text>
        <View style={styles.quantityRow}>
          {["1", "2", "3", "4"].map((value) => (
            <Pressable
              key={value}
              style={[styles.quantityButton, quantity === value && styles.optionActive]}
              onPress={() => setQuantity(value)}
            >
              <Text style={styles.optionText}>{value}</Text>
            </Pressable>
          ))}
        </View>
        <Pressable
          accessibilityRole="button"
          style={[styles.primaryButton, busy && styles.buttonDisabled]}
          disabled={busy}
          onPress={() => void pay()}
        >
          {busy ? (
            <ActivityIndicator color="white" />
          ) : (
            <Text style={styles.primaryButtonText}>Pay securely with Razorpay</Text>
          )}
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

function ConfirmationScreen(props: {
  booking: Booking;
  onViewBookings: () => void;
}) {
  const reference =
    props.booking.ticketReference ??
    props.booking.reference ??
    props.booking.id;
  return (
    <SafeAreaView style={styles.confirmSafe}>
      <StatusBar style="light" />
      <View style={styles.confirmContent}>
        <View style={styles.confirmMark}>
          <Text style={styles.confirmMarkText}>✓</Text>
        </View>
        <Text style={styles.confirmTitle}>You’re going!</Text>
        <Text style={styles.confirmSubtitle}>Your ticket is confirmed</Text>
        <View style={styles.ticketCard}>
          <Text style={styles.ticketLabel}>Ticket reference</Text>
          <Text style={styles.ticketReference}>{reference}</Text>
          {props.booking.show?.name ? (
            <Text style={styles.ticketShow}>{props.booking.show.name}</Text>
          ) : null}
        </View>
        <Pressable
          accessibilityRole="button"
          style={styles.primaryButton}
          onPress={props.onViewBookings}
        >
          <Text style={styles.primaryButtonText}>View in Bookings</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

function TicketsScreen() {
  const [tickets, setTickets] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function load() {
    setLoading(true);
    setError("");
    try {
      setTickets(await fetchMyTickets());
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not load tickets");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <Text style={styles.pageTitle}>Your bookings</Text>
      </View>
      {loading ? (
        <View style={styles.center}><ActivityIndicator color={brand.colors.orange} /></View>
      ) : error ? (
        <EmptyState title="Couldn’t load bookings" subtitle={error} onRetry={() => void load()} />
      ) : tickets.length === 0 ? (
        <EmptyState title="No tickets yet" subtitle="Your confirmed tickets will appear here." />
      ) : (
        <ScrollView contentContainerStyle={styles.showList}>
          {tickets.map((ticket) => (
            <View key={ticket.id} style={styles.showCard}>
              <Text style={styles.showCategory}>
                {(ticket.status ?? "CONFIRMED").toUpperCase()}
              </Text>
              <Text style={styles.showName}>
                {ticket.show?.name ?? ticket.show?.title ?? "Bobal show"}
              </Text>
              <Text style={styles.showVenue}>
                Ticket ref: {ticket.ticketReference ?? ticket.reference ?? ticket.id}
              </Text>
            </View>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

function AccountScreen(props: { onLogout: () => void }) {
  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <Text style={styles.pageTitle}>Account</Text>
      </View>
      <View style={styles.showCard}>
        <Text style={styles.showName}>Bobal customer</Text>
        <Pressable style={styles.secondaryButton} onPress={props.onLogout}>
          <Text style={styles.secondaryButtonText}>Sign out</Text>
        </Pressable>
      </View>
    </View>
  );
}

function LoadingScreen() {
  return (
    <View style={styles.center}>
      <ActivityIndicator color={brand.colors.orange} />
    </View>
  );
}

function BackScreen(props: { title: string; onBack: () => void }) {
  return (
    <SafeAreaView style={styles.safe}>
      <Pressable onPress={props.onBack} style={styles.backButton}>
        <Text style={styles.backText}>‹ Back</Text>
      </Pressable>
      <Text style={styles.emptyTitle}>{props.title}</Text>
    </SafeAreaView>
  );
}

function EmptyState(props: {
  title: string;
  subtitle: string;
  onRetry?: () => void;
}) {
  return (
    <View style={styles.emptyState}>
      <Text style={styles.emptyTitle}>{props.title}</Text>
      <Text style={styles.emptySubtitle}>{props.subtitle}</Text>
      {props.onRetry ? (
        <Pressable style={styles.secondaryButton} onPress={props.onRetry}>
          <Text style={styles.secondaryButtonText}>Try again</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: brand.colors.cream },
  authSafe: { flex: 1, backgroundColor: brand.colors.teal },
  confirmSafe: { flex: 1, backgroundColor: brand.colors.teal },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  authContent: { padding: 24, paddingTop: 64 },
  wordmark: { color: "white", fontSize: 44, fontWeight: "800", letterSpacing: -3 },
  wordmarkSmall: { color: brand.colors.teal, fontSize: 32, fontWeight: "800", letterSpacing: -2 },
  wordmarkDot: { color: brand.colors.orange },
  authTagline: { color: brand.colors.yellow, marginTop: 4, letterSpacing: 1.5 },
  authCard: {
    marginTop: 48,
    padding: 20,
    borderRadius: 20,
    backgroundColor: "white",
  },
  title: { color: brand.colors.teal, fontSize: 24, fontWeight: "800", marginBottom: 16 },
  input: {
    height: 52,
    borderWidth: 1,
    borderColor: "#DDE4DF",
    borderRadius: 12,
    paddingHorizontal: 14,
    backgroundColor: "white",
    marginBottom: 12,
  },
  primaryButton: {
    minHeight: 52,
    borderRadius: 999,
    backgroundColor: brand.colors.orange,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 8,
  },
  primaryButtonText: { color: "white", fontWeight: "800", fontSize: 15 },
  buttonDisabled: { opacity: 0.55 },
  linkButton: { alignItems: "center", paddingVertical: 16 },
  linkText: { color: brand.colors.teal, fontWeight: "700" },
  screen: { flex: 1, backgroundColor: brand.colors.cream },
  header: {
    minHeight: 72,
    paddingHorizontal: 20,
    justifyContent: "center",
  },
  location: { color: "#66736D", marginTop: 2 },
  pageTitle: { color: brand.colors.teal, fontSize: 26, fontWeight: "800" },
  searchRow: { flexDirection: "row", paddingHorizontal: 20, gap: 8 },
  searchInput: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    backgroundColor: "white",
    paddingHorizontal: 14,
  },
  searchButton: {
    width: 52,
    height: 48,
    borderRadius: 12,
    backgroundColor: brand.colors.teal,
    alignItems: "center",
    justifyContent: "center",
  },
  searchButtonText: { color: "white", fontWeight: "800" },
  showList: { padding: 20, gap: 12 },
  showCard: {
    borderRadius: 18,
    backgroundColor: "white",
    padding: 18,
  },
  showCategory: { color: brand.colors.orange, fontSize: 11, fontWeight: "800" },
  showName: { color: brand.colors.teal, fontSize: 20, fontWeight: "800", marginTop: 6 },
  showVenue: { color: "#66736D", marginTop: 5 },
  showPrice: { color: brand.colors.teal, fontWeight: "800", marginTop: 12 },
  tabBar: {
    height: 72,
    backgroundColor: "white",
    flexDirection: "row",
    borderTopWidth: 1,
    borderTopColor: "#E6ECE8",
  },
  tabButton: { flex: 1, alignItems: "center", justifyContent: "center" },
  tabText: { color: "#7A857F", fontWeight: "700" },
  tabTextActive: { color: brand.colors.teal },
  backButton: { marginBottom: 20 },
  backText: { color: brand.colors.teal, fontSize: 18, fontWeight: "800" },
  detailContent: { padding: 20, paddingBottom: 40 },
  detailCategory: { color: brand.colors.orange, fontSize: 12, fontWeight: "800" },
  detailTitle: { color: brand.colors.teal, fontSize: 32, fontWeight: "900", marginTop: 6 },
  detailVenue: { color: "#66736D", fontSize: 16, marginTop: 8 },
  description: { color: "#34433D", lineHeight: 22, marginTop: 20 },
  sectionTitle: { color: brand.colors.teal, fontSize: 17, fontWeight: "800", marginTop: 24, marginBottom: 10 },
  option: {
    minHeight: 52,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#DDE4DF",
    backgroundColor: "white",
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  optionActive: { borderColor: brand.colors.orange, borderWidth: 2 },
  optionText: { color: brand.colors.teal, fontWeight: "700" },
  optionPrice: { color: brand.colors.teal, fontWeight: "900" },
  quantityRow: { flexDirection: "row", gap: 8, marginBottom: 16 },
  quantityButton: {
    width: 64,
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#DDE4DF",
    backgroundColor: "white",
    alignItems: "center",
    justifyContent: "center",
  },
  confirmContent: { flex: 1, padding: 24, alignItems: "center", justifyContent: "center" },
  confirmMark: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: brand.colors.yellow,
    alignItems: "center",
    justifyContent: "center",
  },
  confirmMarkText: { color: brand.colors.teal, fontSize: 36, fontWeight: "900" },
  confirmTitle: { color: "white", fontSize: 34, fontWeight: "900", marginTop: 18 },
  confirmSubtitle: { color: brand.colors.yellow, marginTop: 4 },
  ticketCard: {
    width: "100%",
    backgroundColor: "white",
    borderRadius: 18,
    padding: 20,
    alignItems: "center",
    marginTop: 28,
  },
  ticketLabel: { color: "#66736D", fontSize: 12, textTransform: "uppercase" },
  ticketReference: { color: brand.colors.teal, fontSize: 22, fontWeight: "900", marginTop: 6 },
  ticketShow: { color: "#34433D", marginTop: 14 },
  emptyState: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  emptyTitle: { color: brand.colors.teal, fontSize: 22, fontWeight: "800", textAlign: "center" },
  emptySubtitle: { color: "#66736D", textAlign: "center", marginTop: 8 },
  secondaryButton: {
    minHeight: 48,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: brand.colors.teal,
    paddingHorizontal: 18,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 16,
  },
  secondaryButtonText: { color: brand.colors.teal, fontWeight: "800" },
});
