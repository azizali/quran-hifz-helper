import { useCallback } from "react";
import { useStoredValue } from "../hooks/useStoredValue";
import { playlistsSchema } from "../savedData";
import { validItems, type Playlist } from "./playlists";

/** The user's own playlists, saved on this device, newest first. */
export function usePlaylists() {
  const [playlists, setPlaylists] = useStoredValue("playlists", playlistsSchema, []);

  const savePlaylist = useCallback(
    (playlist: Playlist) => {
      const clean: Playlist = { ...playlist, items: validItems(playlist.items), recommended: undefined };
      setPlaylists((current) => {
        const index = current.findIndex((p) => p.id === clean.id);
        if (index === -1) return [clean, ...current];
        const next = [...current];
        next[index] = clean;
        return next;
      });
      return clean;
    },
    [setPlaylists]
  );

  const deletePlaylist = useCallback(
    (id: string) => setPlaylists((current) => current.filter((p) => p.id !== id)),
    [setPlaylists]
  );

  return { playlists, savePlaylist, deletePlaylist };
}
