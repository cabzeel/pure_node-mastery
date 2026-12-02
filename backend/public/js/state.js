// state.js — Shared mutable state.
export const state = { me: null }; // the logged-in user, loaded once at boot (state.me)
// Dev tools (API log, route specs) are for the account named Timchia only. UI gate: the server must still guard anything sensitive.
export const DEV_USERS = ['timchia'];
export const isDev = () => DEV_USERS.includes(String(state.me?.username ?? state.me?.name ?? '').trim().toLowerCase());
