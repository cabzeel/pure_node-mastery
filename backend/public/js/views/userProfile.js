// views/userProfile.js — Profile layout used for your own page and everyone else's:
// picture, name, member badge, bio, then Posts / Workouts / Drafts (owner only) / Challenges, each fetched when opened.
import { api, many } from '../api.js';
import { h } from '../dom.js';
import { avatarOf, imageSrc, initialOf, makeImg } from '../helpers.js';
import { workoutCard } from '../workoutCard.js';
import { errorBox } from '../ui.js';

export const userRoute = (id) => `/api/users/${encodeURIComponent(id)}`;
// Backend contract (server decides what is visible; hidden posts/fields are never sent):
//   GET /api/users/:id            -> profile fields only (name, bio, createdAt, heightCm, weightKg, goal, fitnessLevel...)
//   GET /api/users/:id/posts      -> that user's PUBLIC posts
//   GET /api/users/:id/workouts   -> workouts the viewer may see
//   GET /api/users/:id/drafts     -> owner only (403 for anyone else)
//   GET /api/users/:id/challenges -> challenges that user joined

const CHIPS = [['heightCm', (v) => `${v} cm`], ['weightKg', (v) => `${v} kg`], ['goal', String], ['fitnessLevel', String], ['location', String]];
export const statsCard = (u) => h('div', { class: 'chips', id: 'stats' },
  CHIPS.filter(([k]) => u[k] != null && u[k] !== '').map(([k, f]) => h('span', { class: 'chip' }, f(u[k]))));

export const profileHero = (u, zone) => {
  const src = avatarOf(u);
  const year = u.createdAt && !Number.isNaN(+new Date(u.createdAt)) ? new Date(u.createdAt).getFullYear() : null;
  const btn = zone && h('button', { class: 'btn', type: 'button', onclick: () => {
    zone.hidden = !zone.hidden; btn.textContent = zone.hidden ? 'Edit profile' : 'Close editor';
    if (!zone.hidden) zone.scrollIntoView({ behavior: 'smooth' });
  } }, 'Edit profile');
  return h('section', { class: 'profile-hero' },
    h('div', { class: 'cover' }),
    h('div', { class: 'avatar xl' }, src ? h('img', { src, alt: '' }) : initialOf(u)),
    h('div', { class: 'hero-main' },
      h('div', { class: 'hero-top' },
        h('h1', {}, u.name || 'Athlete'),
        h('span', { class: 'member-badge' }, year ? `Member since ${year}` : 'Member'),
        btn),
      u.bio && h('p', { class: 'bio' }, u.bio)));
};

const emptyBox = (t, sub) => h('div', { class: 'empty' }, h('h3', {}, t), sub && h('p', { class: 'muted' }, sub));
const postTile = (p, draft) => {
  const img = imageSrc(p);
  return h('a', { class: `tile${draft ? ' is-draft' : ''}`, href: draft ? `#/edit-post/${p.id}` : `#/post/${p.id}` },
    img ? makeImg(img) : h('p', { class: 'tile-text' }, String(p.title || p.body || 'Post').slice(0, 120)),
    draft && h('span', { class: 'tile-flag' }, 'Draft'),
    !draft && h('span', { class: 'tile-stats' }, `♥ ${p.likesCount ?? p.likes ?? 0}`));
};
const challengeRow = (c) => h('a', { class: 'card chal', href: `#/challenge/${c.id}` },
  h('strong', {}, c.title ?? c.name ?? 'Challenge'), c.status && h('span', { class: 'pill' }, c.status));

const TABS = {
  posts: { label: 'Posts', path: '/posts', draw: (l) => l.length ? h('div', { class: 'tile-grid' }, l.map((p) => postTile(p))) : emptyBox('No public posts yet') },
  workouts: { label: 'Workouts', path: '/workouts', draw: (l) => l.length ? h('div', { class: 'stack' }, l.map((w) => workoutCard(w))) : emptyBox('No workouts to show') },
  drafts: { label: 'Drafts', path: '/drafts', mine: true, draw: (l) => h('div', { class: 'stack' }, h('p', { class: 'muted' }, 'Private. Only you can see your drafts.'), l.length ? h('div', { class: 'tile-grid' }, l.map((p) => postTile(p, true))) : emptyBox('No drafts')) },
  challenges: { label: 'Challenges', path: '/challenges', draw: (l) => l.length ? h('div', { class: 'stack-sm' }, l.map(challengeRow)) : emptyBox('No challenges joined yet') },
};

export function profileTabs(id, mine) {
  const keys = Object.keys(TABS).filter((k) => mine || !TABS[k].mine);
  const panel = h('div', { class: 'tab-panel' });
  const bar = h('nav', { class: 'tabs', role: 'tablist' });
  const cache = new Map();
  let token = 0;
  async function open(key) {
    const mine_ = ++token;
    [...bar.children].forEach((b) => b.classList.toggle('on', b.dataset.k === key));
    if (cache.has(key)) return panel.replaceChildren(cache.get(key));
    panel.replaceChildren(h('div', { class: 'card skeleton' }));
    try {
      const view = TABS[key].draw(many(await api('GET', userRoute(id) + TABS[key].path)));
      cache.set(key, view);
      if (mine_ === token) panel.replaceChildren(view);
    } catch (e) {
      if (mine_ === token) panel.replaceChildren(e.status === 403 ? emptyBox('Private') : errorBox(e, `GET ${userRoute(':id')}${TABS[key].path}`, () => open(key)));
    }
  }
  keys.forEach((k) => bar.append(h('button', { type: 'button', role: 'tab', 'data-k': k, class: 'tab', onclick: () => open(k) }, TABS[k].label)));
  open('posts');
  return h('section', { class: 'profile-tabs' }, bar, panel);
}

export function userProfileView(id) {
  const root = h('div', { class: 'stack' }, h('div', { class: 'skeleton card' }));
  (async () => {
    try {
      const d = await api('GET', userRoute(id));
      const u = d.data ?? d.user ?? d;
      root.replaceChildren(profileHero(u), statsCard(u), profileTabs(id, false));
    } catch (e) {
      root.replaceChildren(e.status === 404 ? emptyBox('Profile not found') : errorBox(e, `GET ${userRoute(':id')}`, () => location.reload()));
    }
  })();
  return root;
}
