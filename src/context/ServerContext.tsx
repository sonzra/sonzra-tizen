import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { Album, Artist, Audiobook, PodcastShow, Playlist, ServerConfig } from '../types/music';
import { loadServerConfig, saveServerConfig } from '../services/storage';
import { SonzraApiClient } from '../services/sonzraApi';

interface ServerContextType {
  config: ServerConfig;
  updateConfig: (newConfig: Partial<ServerConfig>) => void;
  apiClient: SonzraApiClient;
  albums: Album[];
  artists: Artist[];
  playlists: Playlist[];
  audiobooks: Audiobook[];
  podcasts: PodcastShow[];
  loading: boolean;
  loadingAlbumLetter: string | null;
  loadingArtistLetter: string | null;
  refreshLibrary: () => Promise<void>;
  refreshPlaylists: () => Promise<void>;
  refreshAudiobooks: () => Promise<void>;
  refreshPodcasts: () => Promise<void>;
  loadAlbumsByLetter: (letter: string) => Promise<void>;
  loadArtistsByLetter: (letter: string) => Promise<void>;
  testConnection: (url: string, id: string) => Promise<{ success: boolean; message: string; latency?: number }>;
}

const ServerContext = createContext<ServerContextType | null>(null);

export const ServerProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [config, setConfig] = useState<ServerConfig>(() => loadServerConfig());
  const [albums, setAlbums] = useState<Album[]>([]);
  const [artists, setArtists] = useState<Artist[]>([]);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [audiobooks, setAudiobooks] = useState<Audiobook[]>([]);
  const [podcasts, setPodcasts] = useState<PodcastShow[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadingAlbumLetter, setLoadingAlbumLetter] = useState<string | null>(null);
  const [loadingArtistLetter, setLoadingArtistLetter] = useState<string | null>(null);

  const loadedAlbumLettersRef = useRef<Set<string>>(new Set());
  const inFlightAlbumLettersRef = useRef<Set<string>>(new Set());
  const loadedArtistLettersRef = useRef<Set<string>>(new Set());
  const inFlightArtistLettersRef = useRef<Set<string>>(new Set());

  const apiClient = useMemo(() => new SonzraApiClient(config), [config]);

  const updateConfig = useCallback((newConfig: Partial<ServerConfig>) => {
    setConfig((prev) => {
      const updated = { ...prev, ...newConfig };
      saveServerConfig(updated);
      apiClient.updateConfig(updated);
      return updated;
    });
  }, [apiClient]);

  const refreshPlaylists = useCallback(async () => {
    try {
      const fetched = await apiClient.fetchPlaylists();
      setPlaylists(fetched);
    } catch (err) {
      console.warn('Failed to refresh playlists:', err);
    }
  }, [apiClient]);

  const refreshAudiobooks = useCallback(async () => {
    try {
      const fetched = await apiClient.fetchAudiobooks();
      setAudiobooks(fetched);
    } catch (err) {
      console.warn('Failed to refresh audiobooks:', err);
    }
  }, [apiClient]);

  const refreshPodcasts = useCallback(async () => {
    try {
      const fetched = await apiClient.fetchPodcasts();
      setPodcasts(fetched);
    } catch (err) {
      console.warn('Failed to refresh podcasts:', err);
    }
  }, [apiClient]);

  const refreshLibrary = useCallback(async () => {
    setLoading(true);
    loadedAlbumLettersRef.current.clear();
    inFlightAlbumLettersRef.current.clear();
    loadedArtistLettersRef.current.clear();
    inFlightArtistLettersRef.current.clear();
    try {
      const results = await Promise.allSettled([
        apiClient.fetchAlbums(),
        apiClient.fetchArtists(),
        apiClient.fetchPlaylists(),
        apiClient.fetchAudiobooks(),
        apiClient.fetchPodcasts(),
      ]);
      if (results[0].status === 'fulfilled') setAlbums(results[0].value);
      if (results[1].status === 'fulfilled') setArtists(results[1].value);
      if (results[2].status === 'fulfilled') setPlaylists(results[2].value);
      if (results[3].status === 'fulfilled') setAudiobooks(results[3].value);
      if (results[4].status === 'fulfilled') setPodcasts(results[4].value);
    } catch (err) {
      console.warn('Failed to refresh library:', err);
    } finally {
      setLoading(false);
    }
  }, [apiClient]);

  const loadAlbumsByLetter = useCallback(
    async (letter: string) => {
      const normalized = letter.trim().toUpperCase();
      if (!normalized || loadedAlbumLettersRef.current.has(normalized) || inFlightAlbumLettersRef.current.has(normalized)) {
        return;
      }
      inFlightAlbumLettersRef.current.add(normalized);
      setLoadingAlbumLetter(normalized);
      try {
        const fetched = await apiClient.fetchAlbums(normalized);
        loadedAlbumLettersRef.current.add(normalized);
        if (fetched.length > 0) {
          setAlbums((prev) => {
            const byId = new Map(prev.map((a) => [a.id, a]));
            for (const album of fetched) {
              byId.set(album.id, album);
            }
            return Array.from(byId.values());
          });
        }
      } catch (err) {
        console.warn(`Failed to load albums for letter ${normalized}:`, err);
      } finally {
        inFlightAlbumLettersRef.current.delete(normalized);
        setLoadingAlbumLetter((curr) => (curr === normalized ? null : curr));
      }
    },
    [apiClient]
  );

  const loadArtistsByLetter = useCallback(
    async (letter: string) => {
      const normalized = letter.trim().toUpperCase();
      if (!normalized || loadedArtistLettersRef.current.has(normalized) || inFlightArtistLettersRef.current.has(normalized)) {
        return;
      }
      inFlightArtistLettersRef.current.add(normalized);
      setLoadingArtistLetter(normalized);
      try {
        const fetched = await apiClient.fetchArtists(normalized);
        loadedArtistLettersRef.current.add(normalized);
        if (fetched.length > 0) {
          setArtists((prev) => {
            const byId = new Map(prev.map((a) => [a.id, a]));
            for (const artist of fetched) {
              byId.set(artist.id, artist);
            }
            return Array.from(byId.values());
          });
        }
      } catch (err) {
        console.warn(`Failed to load artists for letter ${normalized}:`, err);
      } finally {
        inFlightArtistLettersRef.current.delete(normalized);
        setLoadingArtistLetter((curr) => (curr === normalized ? null : curr));
      }
    },
    [apiClient]
  );

  useEffect(() => {
    refreshLibrary();
  }, [refreshLibrary]);

  const testConnection = useCallback(
    async (url: string, id: string) => {
      return apiClient.testConnection(url, id);
    },
    [apiClient]
  );

  return (
    <ServerContext.Provider
      value={{
        config,
        updateConfig,
        apiClient,
        albums,
        artists,
        playlists,
        audiobooks,
        podcasts,
        loading,
        loadingAlbumLetter,
        loadingArtistLetter,
        refreshLibrary,
        refreshPlaylists,
        refreshAudiobooks,
        refreshPodcasts,
        loadAlbumsByLetter,
        loadArtistsByLetter,
        testConnection,
      }}
    >
      {children}
    </ServerContext.Provider>
  );
};

export const useServer = () => {
  const context = useContext(ServerContext);
  if (!context) {
    throw new Error('useServer must be used within a ServerProvider');
  }
  return context;
};
