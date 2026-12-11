import * as SecureStore from "expo-secure-store";

const SESSION_KEY = "velora.session.token";

const OPTIONS: SecureStore.SecureStoreOptions = {
  keychainAccessible:
    SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

async function ensureAvailable(): Promise<void> {
  const available = await SecureStore.isAvailableAsync();

  if (!available) {
    throw new Error(
      "Armazenamento seguro indisponivel.",
    );
  }
}

export async function saveSessionToken(
  token: string,
): Promise<void> {
  await ensureAvailable();

  await SecureStore.setItemAsync(
    SESSION_KEY,
    token,
    OPTIONS,
  );
}

export async function getSessionToken(): Promise<string | null> {
  await ensureAvailable();

  return SecureStore.getItemAsync(
    SESSION_KEY,
    OPTIONS,
  );
}

export async function removeSessionToken(): Promise<void> {
  await ensureAvailable();

  await SecureStore.deleteItemAsync(
    SESSION_KEY,
    OPTIONS,
  );
}