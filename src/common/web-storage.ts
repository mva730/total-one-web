const PREFIX = 'totalone:';

function fullKey(key: string): string {
  return key.startsWith(PREFIX) ? key : `${PREFIX}${key}`;
}

/** AsyncStorage-compatible adapter for the browser. */
export const webStorage = {
  async getItem(key: string): Promise<string | null> {
    try {
      return localStorage.getItem(fullKey(key));
    } catch {
      return null;
    }
  },

  async setItem(key: string, value: string): Promise<void> {
    try {
      localStorage.setItem(fullKey(key), value);
    } catch (error) {
      console.error('webStorage.setItem failed', error);
    }
  },

  async removeItem(key: string): Promise<void> {
    try {
      localStorage.removeItem(fullKey(key));
    } catch (error) {
      console.error('webStorage.removeItem failed', error);
    }
  },

  async getAllKeys(): Promise<string[]> {
    try {
      const keys: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key?.startsWith(PREFIX)) {
          keys.push(key.slice(PREFIX.length));
        }
      }
      return keys;
    } catch {
      return [];
    }
  },

  async multiRemove(keys: string[]): Promise<void> {
    await Promise.all(keys.map(key => webStorage.removeItem(key)));
  },
};
