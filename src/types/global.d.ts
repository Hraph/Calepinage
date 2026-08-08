export {};

declare global {
  interface Window {
    /**
     * Optional Claude artifact storage API. Absent on GitHub Pages, where the
     * code falls back to `localStorage`.
     */
    storage?: {
      get?(key: string): Promise<{ value?: string } | null>;
      set?(key: string, value: string): Promise<void>;
      delete?(key: string): Promise<void>;
    };
  }
}
