// Acceptance scenarios against the real database rules and real Supabase Auth.
// Requires `supabase start` (local stack). Run: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { signIn, rpc, rpcError, uniq, client } from "./helpers.mjs";

const mail = (name) => `${name}.${uniq()}@exemplu.test`;

async function newUser(label, displayName) {
  const email = mail(label);
  const u = await signIn(email);
  await rpc(u.sb, "save_profile", { p_display_name: displayName });
  return { ...u, email, name: displayName };
}

async function invite(org, familyId, member) {
  const [inv] = await rpc(org.sb, "create_invitation", { p_family_id: familyId, p_email: member.email });
  return inv;
}

test("fresh family, invitations, privacy, Secret Santa, removal and undo", async (t) => {
  const ana = await newUser("ana", "Ana");
  const familyId = await rpc(ana.sb, "create_family", { p_name: "Familia Pop" });

  await t.test("a fresh family contains only its creator, as organizer", async () => {
    const members = await rpc(ana.sb, "family_members", { p_family_id: familyId });
    assert.equal(members.length, 1);
    assert.equal(members[0].display_name, "Ana");
    assert.equal(members[0].role, "organizer");
    assert.equal(members[0].is_me, true);
  });

  const bogdan = await newUser("bogdan", "Bogdan");
  const intrus = await newUser("intrus", "Intrus");
  let inv;

  await t.test("an invitation is created without any email provider and only its hash is stored", async () => {
    inv = await invite(ana, familyId, bogdan);
    assert.match(inv.token, /^[A-Za-z0-9_-]{43}$/);
    const hours = (new Date(inv.expires_at) - Date.now()) / 36e5;
    assert.ok(hours > 71.9 && hours <= 72);
    const { data, error } = await ana.sb.from("invitations").select("token_hash").limit(1);
    assert.ok(error, "token_hash must not be readable");
    assert.equal(data, null);
    const { data: rows } = await ana.sb.from("invitations").select("id,email").eq("family_id", familyId);
    assert.equal(rows.length, 1);
    assert.equal(rows[0].email, bogdan.email);
  });

  await t.test("anonymous preview shows the family but not the full address", async () => {
    const [p] = await rpc(client(), "invitation_preview", { p_token: inv.token });
    assert.equal(p.family_name, "Familia Pop");
    assert.equal(p.invited_by, "Ana");
    assert.equal(p.state, "pending");
    assert.ok(!p.email_hint.includes(bogdan.email.split("@")[0].slice(1)));
  });

  await t.test("a different email cannot accept the invitation", async () => {
    assert.equal(await rpcError(intrus.sb, "accept_invitation", { p_token: inv.token }), "invitation_wrong_email");
    assert.equal(await rpcError(intrus.sb, "family_members", { p_family_id: familyId }), "forbidden");
  });

  await t.test("the invited person sees it as pending, accepts, and accepting twice is harmless", async () => {
    const pending = await rpc(bogdan.sb, "my_invitations", {});
    assert.equal(pending.length, 1);
    assert.equal(pending[0].family_name, "Familia Pop");
    assert.equal(await rpc(bogdan.sb, "accept_invitation", { p_token: inv.token }), familyId);
    assert.equal(await rpc(bogdan.sb, "accept_invitation", { p_token: inv.token }), familyId);
    assert.equal(await rpc(bogdan.sb, "accept_invitation_by_id", { p_invitation_id: inv.invitation_id }), familyId);
    assert.equal((await rpc(bogdan.sb, "my_invitations", {})).length, 0);
  });

  await t.test("the new member appears in the family list for the organizer", async () => {
    const members = await rpc(ana.sb, "family_members", { p_family_id: familyId });
    assert.deepEqual(members.map((m) => m.display_name).sort(), ["Ana", "Bogdan"]);
  });

  await t.test("revoked invitations cannot be used", async () => {
    const carmen = await newUser("carmen-rev", "Carmen");
    const i = await invite(ana, familyId, carmen);
    await rpc(ana.sb, "revoke_invitation", { p_invitation_id: i.invitation_id });
    assert.equal(await rpcError(carmen.sb, "accept_invitation", { p_token: i.token }), "invitation_revoked");
    assert.equal(await rpcError(bogdan.sb, "create_invitation", { p_family_id: familyId, p_email: carmen.email }), "forbidden");
  });

  const carmen = await newUser("carmen", "Carmen");
  await rpc(carmen.sb, "accept_invitation", { p_token: (await invite(ana, familyId, carmen)).token });

  let giftId;
  await t.test("gifts: owner creates, edits with version check, archives and restores", async () => {
    const { data, error } = await bogdan.sb.from("gifts")
      .insert({ family_id: familyId, owner_id: bogdan.user.id, title: "Căști", url: "https://exemplu.ro/casti", price: 199.9, currency: "RON" })
      .select().single();
    assert.ifError(error);
    giftId = data.id;
    assert.equal(data.version, 1);
    const ok = await bogdan.sb.from("gifts").update({ note: "negre" }).eq("id", giftId).eq("version", 1).select();
    assert.equal(ok.data.length, 1);
    assert.equal(ok.data[0].version, 2);
    const stale = await bogdan.sb.from("gifts").update({ note: "albe" }).eq("id", giftId).eq("version", 1).select();
    assert.equal(stale.data.length, 0, "stale update must not overwrite");
    const other = await ana.sb.from("gifts").update({ title: "hack" }).eq("id", giftId).select();
    assert.equal(other.data.length, 0, "others cannot edit");
    const forged = await ana.sb.from("gifts").insert({ family_id: familyId, owner_id: bogdan.user.id, title: "x" });
    assert.ok(forged.error, "cannot create gifts for someone else");
  });

  await t.test("reservations stay hidden from the recipient, organizer included", async () => {
    const rid = await rpc(ana.sb, "reserve_gift", { p_gift_id: giftId, p_occasion: "craciun" });
    assert.equal(await rpcError(carmen.sb, "reserve_gift", { p_gift_id: giftId }), "already_reserved");
    assert.equal(await rpcError(bogdan.sb, "reserve_gift", { p_gift_id: giftId }), "own_gift");

    // Owner: no reservation rows, no status in any endpoint.
    const { data: own } = await bogdan.sb.from("reservations").select("*");
    assert.equal(own.length, 0);
    assert.equal(await rpcError(bogdan.sb, "member_gifts", { p_family_id: familyId, p_owner_id: bogdan.user.id }), "use_own_list");
    const { data: ownGift } = await bogdan.sb.from("gifts").select("*").eq("id", giftId).single();
    assert.ok(!("reserved" in ownGift) && !("availability" in ownGift));

    // Others see "reserved" without the buyer.
    const forCarmen = await rpc(carmen.sb, "member_gifts", { p_family_id: familyId, p_owner_id: bogdan.user.id });
    assert.equal(forCarmen[0].availability, "reserved");
    assert.ok(!JSON.stringify(forCarmen).includes(ana.user.id));
    const { data: carmenRows } = await carmen.sb.from("reservations").select("*");
    assert.equal(carmenRows.length, 0);

    // Buyer sees their own.
    const forAna = await rpc(ana.sb, "member_gifts", { p_family_id: familyId, p_owner_id: bogdan.user.id });
    assert.equal(forAna[0].availability, "reserved_by_me");
    await rpc(ana.sb, "set_reservation_status", { p_reservation_id: rid, p_status: "purchased" });
    const mine = await rpc(ana.sb, "my_reservations", { p_family_id: familyId });
    assert.equal(mine.length, 1);
    assert.equal(mine[0].status, "purchased");
    assert.equal(await rpcError(carmen.sb, "set_reservation_status", { p_reservation_id: rid, p_status: "cancelled" }), "reservation_not_found");
    await rpc(ana.sb, "set_reservation_status", { p_reservation_id: rid, p_status: "cancelled" });
    const again = await rpc(carmen.sb, "member_gifts", { p_family_id: familyId, p_owner_id: bogdan.user.id });
    assert.equal(again[0].availability, "available");
  });

  await t.test("simultaneous reservations: exactly one wins", async () => {
    const results = await Promise.all([ana, carmen].map((u) => u.sb.rpc("reserve_gift", { p_gift_id: giftId })));
    const wins = results.filter((r) => !r.error);
    assert.equal(wins.length, 1);
    assert.equal(results.find((r) => r.error).error.message, "already_reserved");
  });

  await t.test("Secret Santa: draw once, everyone sees only their own recipient", async () => {
    assert.equal(
      await rpcError(ana.sb, "create_santa_exchange", { p_family_id: familyId, p_name: "Crăciun", p_event_date: "2026-12-24", p_budget: 150, p_currency: "RON", p_participants: [ana.user.id, bogdan.user.id] }),
      "need_three_participants",
    );
    assert.equal(
      await rpcError(ana.sb, "create_santa_exchange", { p_family_id: familyId, p_name: "Crăciun", p_event_date: "2026-12-24", p_budget: 150, p_currency: "RON", p_participants: [ana.user.id, bogdan.user.id, intrus.user.id] }),
      "participant_not_member",
    );
    const people = [ana, bogdan, carmen];
    const eid = await rpc(ana.sb, "create_santa_exchange", {
      p_family_id: familyId, p_name: "Crăciun în familie", p_event_date: "2026-12-24", p_budget: 150, p_currency: "RON",
      p_participants: people.map((p) => p.user.id),
    });
    assert.equal(await rpcError(bogdan.sb, "draw_santa_exchange", { p_exchange_id: eid }), "forbidden");
    assert.equal(await rpcError(bogdan.sb, "my_santa_recipient", { p_exchange_id: eid }), "not_drawn");
    await rpc(ana.sb, "draw_santa_exchange", { p_exchange_id: eid });
    assert.equal(await rpcError(ana.sb, "draw_santa_exchange", { p_exchange_id: eid }), "already_drawn");

    const { data: direct, error } = await ana.sb.from("santa_assignments").select("*");
    assert.ok(error || direct.length === 0, "assignments are never readable directly");

    const receivers = [];
    for (const p of people) {
      const rows = await rpc(p.sb, "my_santa_recipient", { p_exchange_id: eid });
      assert.equal(rows.length, 1, "exactly one recipient visible");
      assert.notEqual(rows[0].receiver_id, p.user.id, "nobody draws themselves");
      receivers.push(rows[0].receiver_id);
    }
    assert.equal(new Set(receivers).size, 3, "everyone receives exactly once");
    assert.equal(await rpcError(intrus.sb, "my_santa_recipient", { p_exchange_id: eid }), "forbidden");
    const list = await rpc(ana.sb, "santa_exchanges_for", { p_family_id: familyId });
    assert.ok(!JSON.stringify(list).includes("receiver"));
  });

  await t.test("resetting the family keeps the organizer, persists, and other families are untouched", async () => {
    // Another family that Bogdan also belongs to must be unaffected.
    const other = await newUser("dan", "Dan");
    const otherFamily = await rpc(other.sb, "create_family", { p_name: "Familia Dan" });
    await rpc(bogdan.sb, "accept_invitation", { p_token: (await invite(other, otherFamily, bogdan)).token });
    await bogdan.sb.from("gifts").insert({ family_id: otherFamily, owner_id: bogdan.user.id, title: "Carte" });

    const pendingInv = await invite(ana, familyId, { email: mail("nou") });
    const { data: anaGift } = await ana.sb.from("gifts").insert({ family_id: familyId, owner_id: ana.user.id, title: "Fular" }).select().single();

    const removalId = await rpc(ana.sb, "reset_family_to_me", { p_family_id: familyId });
    assert.ok(removalId);
    const members = await rpc(ana.sb, "family_members", { p_family_id: familyId });
    assert.deepEqual(members.map((m) => m.display_name), ["Ana"]);
    const { data: anaGifts } = await ana.sb.from("gifts").select("id").eq("family_id", familyId).eq("owner_id", ana.user.id);
    assert.deepEqual(anaGifts.map((g) => g.id), [anaGift.id], "organizer's gifts are kept");

    assert.equal(await rpcError(bogdan.sb, "family_members", { p_family_id: familyId }), "forbidden");
    assert.equal(await rpcError(bogdan.sb, "accept_invitation", { p_token: inv.token }), "invitation_used");
    const { data: inv2 } = await ana.sb.from("invitations").select("revoked_at").eq("id", pendingInv.invitation_id).single();
    assert.ok(inv2.revoked_at, "old invitation links are revoked");

    // Persists across a brand-new sign-in.
    const fresh = await signIn(ana.email);
    assert.equal((await rpc(fresh.sb, "family_members", { p_family_id: familyId })).length, 1);
    const relog = await signIn(bogdan.email);
    assert.equal(await rpcError(relog.sb, "family_members", { p_family_id: familyId }), "forbidden");
    assert.equal((await rpc(relog.sb, "my_invitations", {})).length, 0);

    // Bogdan's other family is untouched.
    const otherMembers = await rpc(other.sb, "family_members", { p_family_id: otherFamily });
    assert.deepEqual(otherMembers.map((m) => m.display_name).sort(), ["Bogdan", "Dan"]);
    assert.equal(otherMembers.find((m) => m.display_name === "Bogdan").gift_count, 1);

    // Undo restores the removed people once, but never someone who rejoined differently since.
    const carmenBack = await invite(ana, familyId, carmen);
    await rpc(carmen.sb, "accept_invitation", { p_token: carmenBack.token });
    const restored = await rpc(ana.sb, "undo_family_removal", { p_removal_id: removalId });
    assert.equal(restored, 1, "only Bogdan comes back; Carmen had already rejoined");
    assert.equal(await rpcError(ana.sb, "undo_family_removal", { p_removal_id: removalId }), "already_undone");
    const after = await rpc(ana.sb, "family_members", { p_family_id: familyId });
    assert.deepEqual(after.map((m) => m.display_name).sort(), ["Ana", "Bogdan", "Carmen"]);
    assert.equal(await rpcError(bogdan.sb, "remove_family_members", { p_family_id: familyId, p_user_ids: [carmen.user.id] }), "forbidden");
  });
});

test("unverified or anonymous callers get nothing", async () => {
  const anon = client();
  assert.ok((await anon.from("families").select("*")).data?.length === 0 || (await anon.from("families").select("*")).error);
  assert.ok(await rpcError(anon, "create_family", { p_name: "x" }));
  assert.ok(await rpcError(anon, "my_invitations", {}));
  const [p] = await rpc(anon, "invitation_preview", { p_token: "nu-exista" });
  assert.equal(p.state, "invalid");
});

test("onboarding requires a confirmed name before creating or joining a family", async () => {
  const u = await signIn(`fara.nume.${uniq()}@exemplu.test`);
  assert.equal(await rpcError(u.sb, "create_family", { p_name: "Familia" }), "profile_required");
  assert.equal(await rpcError(u.sb, "save_profile", { p_display_name: "   " }), "invalid_name");
});
