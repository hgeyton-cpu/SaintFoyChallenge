// backend.js: the shared board on the GitHub Pages site, kept in Supabase.
// Inside the Claude artifact, the Claude database answers the same calls, so this file does nothing there.
(function () {
  "use strict";
  if (window.claude && window.claude.use) return;

  // The project's address and publishable key. The key is meant to be public: the database's row-level
  // security decides what each visitor may read and write (see supabase/board.sql).
  const SUPABASE_URL = "https://dhfzrjyivwgklekcwogv.supabase.co";
  const SUPABASE_KEY = "sb_publishable_PYZXHQknmzUWMob1RNMn8g__iK5e1QL";

  // The client is loaded once, the first time the page needs it.
  let client = null;
  function supa() {
    if (!client) {
      client = import("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm")
        .then((m) => m.createClient(SUPABASE_URL, SUPABASE_KEY));
    }
    return client;
  }

  // A row becomes the document the page already reads: uid, name, runs, bars and updated.
  function documentOf(row) {
    const data = {
      uid: row.user_id,
      name: row.name,
      runs: row.runs || {},
      bars: row.bars || {},
      updated: Number(row.updated) || 0
    };
    return { data: () => data };
  }

  // Reads the whole board and passes it to the page the way a database snapshot would.
  async function readBoard(table, show) {
    const c = await supa();
    const { data, error } = await c.from(table).select("user_id, name, runs, bars, updated");
    if (error) throw error;
    show({ docs: data.map(documentOf), metadata: { fromCache: false } });
  }

  const db = {
    collection(table) {
      return {
        onSnapshot(show, onError) {
          readBoard(table, show).catch(onError);
          // Live: a change anywhere on the board reads it again.
          supa().then((c) => {
            c.channel("live-" + table)
              .on("postgres_changes", { event: "*", schema: "public", table }, () => {
                readBoard(table, show).catch(onError);
              })
              .subscribe();
          }).catch(onError);
          return () => {};
        }
      };
    },
    doc(path) {
      // The path is "board/<skier id>". Each skier can write only their own row; the database enforces it.
      const [table, uid] = path.split("/");
      return {
        async set(data) {
          const c = await supa();
          const { error } = await c.from(table).upsert(
            { user_id: uid, name: data.name, runs: data.runs, bars: data.bars, updated: data.updated },
            { onConflict: "user_id" }
          );
          if (error) throw error;
        }
      };
    }
  };

  // The two things the page asks of the artifact: who the visitor is, and the database.
  window.claude = {
    use: async (name) => {
      if (name === "db") return db;
      if (name === "user") {
        return {
          id: async () => {
            const c = await supa();
            const { data } = await c.auth.getSession();
            if (data.session) return data.session.user.id;
            // First visit in this browser: an anonymous sign-in gives it a skier id.
            const { data: signed, error } = await c.auth.signInAnonymously();
            if (error) throw error;
            return signed.user.id;
          }
        };
      }
      return null;
    }
  };
})();
