import { useState, useEffect } from "react";
import { FlatList, StyleSheet, View, Alert } from "react-native";
import {
  Appbar,
  Button,
  List,
  PaperProvider,
  Switch,
  Text,
  MD3LightTheme as DefaultTheme,
} from "react-native-paper";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Location from "expo-location";
import { openDatabaseAsync } from "expo-sqlite";

import myColors from "./assets/colors.json";
import myColorsDark from "./assets/colorsDark.json";

export default function App() {
  const [isSwitchOn, setIsSwitchOn] = useState(false); // controle darkMode
  const [isLoading, setIsLoading] = useState(false); // loading do botão
  const [locations, setLocations] = useState([]); // lista de localizações
  const [db, setDb] = useState(null); // referência do banco SQLite

  const [theme, setTheme] = useState({
    ...DefaultTheme,
    colors: myColors.colors,
  });

  // === Inicialização do app ===
  useEffect(() => {
    initDB();
    loadDarkMode();
  }, []);

  // Cria a tabela no banco
  async function initDB() {
    const database = await openDatabaseAsync("locations.db");
    await database.execAsync(`
      CREATE TABLE IF NOT EXISTS locations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        latitude REAL,
        longitude REAL,
        timestamp TEXT
      );
    `);
    setDb(database);
    await loadLocations(database);
  }

  // === 1. Carregar o tema Dark Mode do AsyncStorage ===
  async function loadDarkMode() {
    try {
      const saved = await AsyncStorage.getItem("darkMode");
      if (saved !== null) {
        const isDark = saved === "true";
        setIsSwitchOn(isDark);
        setTheme({ ...theme, colors: isDark ? myColorsDark.colors : myColors.colors });
      }
    } catch (error) {
      console.log("Erro ao carregar dark mode:", error);
    }
  }

  // === 2. Alternar o tema e salvar no AsyncStorage ===
  async function onToggleSwitch() {
    const newValue = !isSwitchOn;
    setIsSwitchOn(newValue);
    await AsyncStorage.setItem("darkMode", String(newValue));
  }

  // Atualiza o tema visual sempre que o switch mudar
  useEffect(() => {
    setTheme({ ...theme, colors: isSwitchOn ? myColorsDark.colors : myColors.colors });
  }, [isSwitchOn]);

  // === 3. Capturar localização real e salvar no SQLite ===
  async function getLocation() {
    try {
      setIsLoading(true);

      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("Permissão negada", "Ative o acesso à localização para continuar.");
        setIsLoading(false);
        return;
      }

      const location = await Location.getCurrentPositionAsync({});
      const { latitude, longitude } = location.coords;
      const timestamp = new Date().toLocaleString();

      if (!db) {
        Alert.alert("Erro", "Banco de dados ainda não inicializado!");
        setIsLoading(false);
        return;
      }

      await db.runAsync(
        "INSERT INTO locations (latitude, longitude, timestamp) VALUES (?, ?, ?);",
        [latitude, longitude, timestamp]
      );

      await loadLocations(db);
    } catch (error) {
      console.log("Erro ao capturar localização:", error);
    } finally {
      setIsLoading(false);
    }
  }

  // === 4. Ler localizações salvas no SQLite ===
  async function loadLocations(database = db) {
    if (!database) return;
    const rows = await database.getAllAsync("SELECT * FROM locations ORDER BY id DESC;");
    setLocations(rows);
  }

  return (
    <PaperProvider theme={theme}>
      <Appbar.Header>
        <Appbar.Content title="My Location BASE" />
      </Appbar.Header>

      <View style={{ backgroundColor: theme.colors.background, flex: 1 }}>
        <View style={styles.containerDarkMode}>
          <Text>Dark Mode</Text>
          <Switch value={isSwitchOn} onValueChange={onToggleSwitch} />
        </View>

        <Button
          style={styles.containerButton}
          icon="map"
          mode="contained"
          loading={isLoading}
          onPress={getLocation}
        >
          Capturar localização
        </Button>

        <FlatList
          style={styles.containerList}
          data={locations}
          keyExtractor={(item) => item.id.toString()}
          renderItem={({ item }) => (
            <List.Item
              title={`Localização ${item.id}`}
              description={`Latitude: ${item.latitude.toFixed(5)} | Longitude: ${item.longitude.toFixed(
                5
              )}\n${item.timestamp}`}
            />
          )}
        />
      </View>
    </PaperProvider>
  );
}

const styles = StyleSheet.create({
  containerDarkMode: {
    margin: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  containerButton: {
    margin: 10,
  },
  containerList: {
    margin: 10,
    height: "100%",
  },
});
