import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { PGlite } from "@electric-sql/pglite";

const ownerA = "11111111-1111-4111-8111-111111111111";
const ownerB = "22222222-2222-4222-8222-222222222222";

test("session reservations enforce access, cooldown, daily limits and owner isolation", async (t) => {
  const db = new PGlite();
  try {
    await db.exec(`
      create role anon;
      create role authenticated;
      create schema auth;
      create table auth.users (id uuid primary key);
      create function auth.uid() returns uuid language sql stable as
        $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      grant usage on schema auth to authenticated, anon;
      insert into auth.users values ('${ownerA}'), ('${ownerB}');
    `);
    const migration = await readFile(
      new URL(
        "../supabase/migrations/202611190001_demo_sessions.sql",
        import.meta.url,
      ),
      "utf8",
    );
    await db.exec(migration);

    async function asUser(id) {
      await db.exec("reset role");
      await db.query("select set_config('request.jwt.claim.sub', $1, false)", [
        id,
      ]);
      await db.exec("set role authenticated");
    }
    async function reserve() {
      const { rows } = await db.query(
        "select * from public.reserve_tryon_demo_session()",
      );
      return rows[0];
    }

    await t.test("anonymous requests cannot reserve sessions", async () => {
      await db.exec("set role anon");
      await assert.rejects(reserve(), /permission denied/);
    });

    await t.test(
      "a first authenticated reservation has the configured duration",
      async () => {
        await asUser(ownerA);
        const row = await reserve();
        assert.equal(row.allowed, true);
        assert.equal(row.max_seconds, 30);
        assert.equal(row.token_ttl, 15);
        assert.ok(row.session_id);
      },
    );

    await t.test(
      "immediate repeat and concurrent requests share one cooldown",
      async () => {
        const results = await Promise.all([reserve(), reserve()]);
        assert.ok(
          results.every((row) => row.allowed === false && row.retry_after > 0),
        );
        const { rows } = await db.query(
          "select count(*)::int as count from public.tryon_demo_sessions",
        );
        assert.equal(rows[0].count, 1);
      },
    );

    await t.test(
      "owners cannot change the budget or insert their own reservations",
      async () => {
        await assert.rejects(
          db.exec(
            "update public.tryon_demo_limits set daily_reserved_seconds = 99999",
          ),
          /permission denied/,
        );
        await assert.rejects(
          db.query(
            "insert into public.tryon_demo_sessions (owner_id, reserved_seconds, lease_until) values ($1, 30, now())",
            [ownerA],
          ),
          /permission denied/,
        );
      },
    );

    await t.test(
      "another owner has an independent allowance and isolated rows",
      async () => {
        await asUser(ownerB);
        const { rows: before } = await db.query(
          "select id from public.tryon_demo_sessions",
        );
        assert.equal(before.length, 0);
        assert.equal((await reserve()).allowed, true);
        const { rows } = await db.query(
          "select distinct owner_id from public.tryon_demo_sessions",
        );
        assert.deepEqual(
          rows.map((row) => row.owner_id),
          [ownerB],
        );
      },
    );

    await t.test(
      "the full configured daily budget is available and the next request is denied",
      async () => {
        for (let i = 1; i < 20; i++) {
          await db.exec("reset role");
          await db.query(
            "update public.tryon_demo_sessions set lease_until = now() - interval '1 second' where owner_id = $1",
            [ownerA],
          );
          await asUser(ownerA);
          assert.equal((await reserve()).allowed, true);
        }
        await db.exec("reset role");
        await db.query(
          "update public.tryon_demo_sessions set lease_until = now() - interval '1 second' where owner_id = $1",
          [ownerA],
        );
        await asUser(ownerA);
        const row = await reserve();
        assert.equal(row.allowed, false);
        assert.match(row.message, /daily demo allowance/);
        assert.ok(row.retry_after > 0);
        const { rows } = await db.query(
          "select sum(reserved_seconds)::int as total from public.tryon_demo_sessions",
        );
        assert.equal(rows[0].total, 600);
      },
    );

    await t.test(
      "old reservations stop consuming the next UTC day's allowance",
      async () => {
        await db.exec("reset role");
        await db.query(
          "update public.tryon_demo_sessions set reserved_at = now() - interval '2 days', lease_until = now() - interval '2 days' where owner_id = $1",
          [ownerA],
        );
        await asUser(ownerA);
        assert.equal((await reserve()).allowed, true);
      },
    );

    await t.test(
      "an authenticated request with no user id is rejected",
      async () => {
        await asUser("");
        await assert.rejects(reserve(), /Authentication required/);
      },
    );
  } finally {
    await db.close();
  }
});
