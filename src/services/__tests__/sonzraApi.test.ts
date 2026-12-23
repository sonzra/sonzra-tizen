import { describe, it, expect, vi, afterEach } from 'vitest';
import { SonzraApiClient } from '../sonzraApi';

describe('SonzraApiClient Media & Token URLs', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });
  it('appends token query param to audio and artwork URLs when authToken is present', () => {
    const client = new SonzraApiClient({
      serverUrl: 'http://192.168.31.10:3000',
      serverConnectionId: '11',
      authToken: 'test-secret-token-123',
      demoMode: false,
    });

    const artworkUrl = client.getArtworkUrl('item-456');
    expect(artworkUrl).toBe(
      'http://192.168.31.10:3000/server_connections/11/artwork/item-456?token=test-secret-token-123'
    );

    const audioUrl = client.getAudioUrl({
      id: 'track-789',
      title: 'Test Track',
      artist: 'Test Artist',
      album: 'Test Album',
      duration: 200,
    });
    expect(audioUrl).toBe(
      'http://192.168.31.10:3000/server_connections/11/audio/track-789?token=test-secret-token-123'
    );
  });

  it('preserves existing query parameters when appending token', () => {
    const client = new SonzraApiClient({
      serverUrl: 'http://192.168.31.10:3000',
      serverConnectionId: '11',
      authToken: 'test-token',
      demoMode: false,
    });

    const fallbackWithParam = client.getArtworkUrl('item-456', '/server_connections/11/artwork/item-456?tag=abc');
    expect(fallbackWithParam).toBe(
      'http://192.168.31.10:3000/server_connections/11/artwork/item-456?tag=abc&token=test-token'
    );
  });

  it('does not append token when demoMode is active', () => {
    const client = new SonzraApiClient({
      serverUrl: 'http://192.168.31.10:3000',
      serverConnectionId: '11',
      authToken: 'test-token',
      demoMode: true,
    });

    const artworkUrl = client.getArtworkUrl('item-456');
    expect(artworkUrl).toBe('./sonzra-mark.svg');
  });

  it('fetches synchronized lyrics from server endpoint', async () => {
    const mockFetch = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        available: true,
        synchronized: true,
        lines: [
          { text: 'First line of lyrics', start: 0.5 },
          { text: 'Second line of lyrics', start: 4.2 },
        ],
      }),
    } as any);

    const client = new SonzraApiClient({
      serverUrl: 'http://192.168.31.10:3000',
      serverConnectionId: '11',
      authToken: 'test-token',
      demoMode: false,
    });

    const lyrics = await client.fetchLyrics('track-100');
    expect(mockFetch).toHaveBeenCalledWith(
      'http://192.168.31.10:3000/server_connections/11/lyrics/track-100',
      expect.objectContaining({
        headers: expect.objectContaining({
          Authorization: 'Bearer test-token',
          Accept: 'application/json',
        }),
      })
    );
    expect(lyrics.available).toBe(true);
    expect(lyrics.synchronized).toBe(true);
    expect(lyrics.lines).toHaveLength(2);
    expect(lyrics.lines[0]).toEqual({ text: 'First line of lyrics', start: 0.5 });
  });

  it('correctly parses raw LRC timestamped lyrics string', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      headers: { get: () => 'application/json' },
      json: async () => ({
        lyrics: '[00:04.50] Into the cosmic expanse\n[00:12.00] Echoes of a distant sun\n[01:05.25] Reaching for eternity',
      }),
    } as any);

    const client = new SonzraApiClient({
      serverUrl: 'http://192.168.31.10:3000',
      serverConnectionId: '11',
      authToken: 'test-token',
      demoMode: false,
    });

    const lyrics = await client.fetchLyrics('track-lrc');
    expect(lyrics.available).toBe(true);
    expect(lyrics.synchronized).toBe(true);
    expect(lyrics.lines).toHaveLength(3);
    expect(lyrics.lines[0]).toEqual({ text: 'Into the cosmic expanse', start: 4.5 });
    expect(lyrics.lines[1]).toEqual({ text: 'Echoes of a distant sun', start: 12 });
    expect(lyrics.lines[2]).toEqual({ text: 'Reaching for eternity', start: 65.25 });
  });

  it('correctly parses plain text non-synchronized lyrics', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      headers: { get: () => 'application/json' },
      json: async () => ({
        plainLyrics: 'Just an ordinary day\nWalking down the quiet avenue\nNo timestamps here',
      }),
    } as any);

    const client = new SonzraApiClient({
      serverUrl: 'http://192.168.31.10:3000',
      serverConnectionId: '11',
      authToken: 'test-token',
      demoMode: false,
    });

    const lyrics = await client.fetchLyrics('track-plain');
    expect(lyrics.available).toBe(true);
    expect(lyrics.synchronized).toBe(false);
    expect(lyrics.lines).toHaveLength(3);
    expect(lyrics.lines[0]).toEqual({ text: 'Just an ordinary day', start: null });
    expect(lyrics.lines[1]).toEqual({ text: 'Walking down the quiet avenue', start: null });
  });

  it('handles lyrics 404 or network error gracefully', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: false,
      status: 404,
    } as any);

    const client = new SonzraApiClient({
      serverUrl: 'http://192.168.31.10:3000',
      serverConnectionId: '11',
      authToken: 'test-token',
      demoMode: false,
    });

    const lyrics = await client.fetchLyrics('track-not-found');
    expect(lyrics.available).toBe(false);
    expect(lyrics.synchronized).toBe(false);
    expect(lyrics.lines).toEqual([]);
  });

  it('toggles favorite on server endpoint via PATCH', async () => {
    const mockFetch = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({ favorite: true }),
    } as any);

    const client = new SonzraApiClient({
      serverUrl: 'http://192.168.31.10:3000',
      serverConnectionId: '11',
      authToken: 'test-token',
      demoMode: false,
    });

    const result = await client.toggleFavorite('track-123', true);
    expect(mockFetch).toHaveBeenCalledWith(
      'http://192.168.31.10:3000/server_connections/11/favorites/track-123',
      expect.objectContaining({
        method: 'PATCH',
        headers: expect.objectContaining({
          'Content-Type': 'application/json',
          Authorization: 'Bearer test-token',
        }),
        body: JSON.stringify({ favorite: true }),
      })
    );
    expect(result).toBe(true);
  });

  it('prefers /api/v1/library endpoints for playlists, audiobooks, and podcasts when authToken is set', async () => {
    const mockFetch = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => [],
    } as any);

    const client = new SonzraApiClient({
      serverUrl: 'http://192.168.31.10:3000',
      serverConnectionId: '11',
      authToken: 'jwt-token',
      demoMode: false,
    });

    await client.fetchPlaylists();
    await client.fetchAudiobooks();
    await client.fetchPodcasts();

    expect(mockFetch).toHaveBeenNthCalledWith(
      1,
      'http://192.168.31.10:3000/api/v1/library/playlists',
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: 'Bearer jwt-token' }),
      })
    );
    expect(mockFetch).toHaveBeenNthCalledWith(
      2,
      'http://192.168.31.10:3000/api/v1/library/audiobooks',
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: 'Bearer jwt-token' }),
      })
    );
    expect(mockFetch).toHaveBeenNthCalledWith(
      3,
      'http://192.168.31.10:3000/api/v1/library/podcasts',
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: 'Bearer jwt-token' }),
      })
    );
  });

  it('falls back to /server_connections/:id endpoints when authToken is absent', async () => {
    const mockFetch = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => [],
    } as any);

    const client = new SonzraApiClient({
      serverUrl: 'http://192.168.31.10:3000',
      serverConnectionId: '11',
      demoMode: false,
    });

    await client.fetchPlaylists();
    await client.fetchAudiobooks();
    await client.fetchPodcasts();

    expect(mockFetch).toHaveBeenNthCalledWith(
      1,
      'http://192.168.31.10:3000/server_connections/11/playlists',
      expect.any(Object)
    );
    expect(mockFetch).toHaveBeenNthCalledWith(
      2,
      'http://192.168.31.10:3000/server_connections/11/audiobooks',
      expect.any(Object)
    );
    expect(mockFetch).toHaveBeenNthCalledWith(
      3,
      'http://192.168.31.10:3000/server_connections/11/podcasts',
      expect.any(Object)
    );
  });
});
