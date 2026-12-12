// people.js — Who is this id?
//
// The server sends authors, commenters, notification actors and "shared by" as an ID only: no name, no picture.
// This file turns an id into { id, name, avatar } with ONE request to GET /api/users/:id and keeps the answer for the session.
//
//   whoIs(id, hint?)                  -> Promise<person>. The same id asked twice is one request. Never rejects.
//   withPerson(id, hint, apply)       -> calls apply(person) at once with the best guess, and again when the lookup finishes
//   personAvatar(id, hint, onPerson)  -> an avatar <span> that fills itself in; onPerson(person) lets the caller update a name next to it
//   remember(user)                    -> teach the cache a user you already hold (the logged-in user)
//
// hint = { name, avatar } read from the payload (see authorHint in helpers.js). A payload that still carries BOTH is used as it is
// and nothing is requested, so an older response shape keeps working without extra traffic.
// person.loading is true only for the first, provisional answer. A deleted account answers { name: 'Deleted user', gone: true }.
import { api, one } from './api.js';
import { ROUTES } from './config.js';
import { h } from './dom.js';
import { avatarOf } from './helpers.js';

const RETRY_MS = 30_000; // after a failed lookup, wait this long before asking again
const MAX_PARALLEL = 6; // a feed of 20 different authors must not fire 20 requests at once

const done = new Map(); // id -> person that is final (found, or deleted)
const flying = new Map(); // id -> the lookup in progress
const failed = new Map(); // id -> when the last lookup failed

const key = (id) => String(id);
const noId = (id) => id == null || id === '';
const toPerson = (id, u) => ({ id: key(id), name: String(u.name || u.username || '').trim() || 'Member', avatar: avatarOf(u) });
// What to show when we cannot (yet) say who it is. While loading the name is empty so callers can draw a neutral "…".
const unknown = (id, hint = {}, loading = false) => ({
  id: noId(id) ? '' : key(id),
  name: hint.name || (loading ? '' : 'Someone'),
  avatar: hint.avatar || '',
  loading,
});
const fromHint = (id, hint) => (hint?.name && hint?.avatar ? { id: noId(id) ? '' : key(id), name: hint.name, avatar: hint.avatar } : null);

/* ---- a small queue so lookups run a few at a time ---- */
let active = 0;
const waiting = [];
const pump = () => {
  while (active < MAX_PARALLEL && waiting.length) {
    active++;
    waiting.shift()();
  }
};
const slot = () => new Promise((go) => (waiting.push(go), pump()));
const release = () => {
  active--;
  pump();
};

async function lookup(id) {
  await slot();
  try {
    const u = one(await api('GET', ROUTES.user(id), undefined, { quiet: true }), 'user'); // quiet: keeps these out of the API log
    const p = toPerson(id, u);
    done.set(key(id), p);
    return p;
  } catch (e) {
    if (e.status === 404 && !e.missing) {
      const gone = { id: key(id), name: 'Deleted user', avatar: '', gone: true }; // the account no longer exists: that will not change
      done.set(key(id), gone);
      return gone;
    }
    failed.set(key(id), Date.now()); // server down, 403, route missing...: show a neutral name and try again later
    return null;
  } finally {
    release();
    flying.delete(key(id));
  }
}

export const peek = (id) => (noId(id) ? null : (done.get(key(id)) ?? null));

export function remember(u) {
  const id = u?.id ?? u?._id;
  if (noId(id)) return;
  done.set(key(id), toPerson(id, u));
  failed.delete(key(id));
}

export async function whoIs(id, hint = {}) {
  if (noId(id)) return unknown(id, hint);
  const k = key(id);
  const known = done.get(k) ?? fromHint(id, hint);
  if (known) return known;
  const last = failed.get(k);
  if (last && Date.now() - last < RETRY_MS) return unknown(id, hint);
  if (!flying.has(k)) flying.set(k, lookup(id));
  return (await flying.get(k)) ?? unknown(id, hint);
}

export function withPerson(id, hint, apply) {
  if (noId(id)) return apply(unknown(id, hint));
  const known = peek(id) ?? fromHint(id, hint);
  if (known) return apply(known);
  apply(unknown(id, hint, true));
  whoIs(id, hint).then(apply, () => {});
}

const letter = (name) => (String(name || '').trim()[0] || '?').toUpperCase();
export function personAvatar(id, hint, onPerson) {
  const node = h('span', { class: 'avatar sm' });
  withPerson(id, hint, (p) => {
    node.replaceChildren(p.avatar ? h('img', { src: p.avatar, alt: '', onerror: (e) => e.target.replaceWith(letter(p.name)) }) : letter(p.name));
    onPerson?.(p);
  });
  return node;
}
