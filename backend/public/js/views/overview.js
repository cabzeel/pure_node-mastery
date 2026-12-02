// views/overview.js — Overview page: route status probes and stats.
import { api, many } from '../api.js';
import { ROUTES } from '../config.js';
import { h } from '../dom.js';
import { isDev, state } from '../state.js';
import { fmtDur, workoutStats } from '../workouts.js';

export function overviewView() {
  const stats = h('div', { class: 'grid stats' });
  const checks = h('section', { class: 'card' }, h('h3', {}, 'Backend route status'), h('p', { class: 'muted' }, 'Live GET probes. Write routes (POST/PUT/DELETE) are not probed so nothing gets changed.'));
  const root = h('div', { class: 'stack' },
    h('div', { class: 'page-head' }, h('div', {}, h('h1', {}, `Welcome${state.me?.name ? `, ${state.me.name.split(' ')[0]}` : ''}`), h('p', { class: 'muted' }, 'Every action here is a real request to your Node server. Open "API log" (bottom right) to watch them.'))),
    stats, isDev() && checks); // route probes are for Timchia only

  const probes = [['Profile', ROUTES.profile], ['Feed', ROUTES.posts], ['Workouts', ROUTES.workouts]];
  Promise.allSettled(probes.map(([, p]) => api('GET', p))).then((res) => {
    res.forEach((r, i) => {
      const [name, path] = probes[i];
      const state = r.status === 'fulfilled' ? ['live', ''] : r.reason.missing ? ['coming soon', 'off'] : ['error', 'err'];
      checks.append(h('div', { class: 'check' }, h('span', {}, `${name} `, h('code', {}, `GET ${path}`)), h('span', { class: `pill ${state[1]}` }, state[0])));
    });
    const stat = (label, val) => h('div', { class: 'card stat' }, h('b', {}, val), h('span', { class: 'muted' }, label));
    const posts = res[1].status === 'fulfilled' ? many(res[1].value) : null;
    const wk = res[2].status === 'fulfilled' ? many(res[2].value) : null;
    const ws = wk ? workoutStats(wk) : null;
    stats.append(
      stat('Posts in feed', posts ? posts.length : '–'),
      stat('Workouts logged', wk ? wk.length : '–'),
      stat('Sessions this week', ws ? ws.sessions : '–'),
      stat('Day streak', ws ? ws.streak : '–'),
      // every unit gets its own tile and only appears when there is real data: kg, reps, time and km are never added together
      ...(ws ? [
        ws.sets > 0 && stat('Sets this week', ws.sets),
        ws.minutes > 0 && stat('Training time', `${ws.minutes.toLocaleString()} min`),
        ws.volume > 0 && stat('Lifting volume', `${Math.round(ws.volume).toLocaleString()} kg`),
        ws.bodyReps > 0 && stat('Bodyweight reps', ws.bodyReps.toLocaleString()),
        ws.seconds > 0 && stat('Hold time', fmtDur(ws.seconds)),
        ws.km > 0 && stat('Distance', `${Math.round(ws.km * 10) / 10} km`),
      ].filter(Boolean) : []));
    if (ws && ws.exercises.length)
      stats.after(h('section', { class: 'card' }, h('h3', {}, 'This week by exercise'),
        ws.exercises.map((e) => h('div', { class: 'check' }, h('strong', {}, e.name), h('span', { class: 'muted' },
          [`${e.sets} set${e.sets === 1 ? '' : 's'}`,
            e.measure === 'reps' && `${e.reps} reps`,
            e.measure === 'reps' && e.best > 0 && `top ${e.best} kg`,
            e.measure === 'reps' && e.volume > 0 && `${Math.round(e.volume).toLocaleString()} kg volume`,
            e.measure === 'time' && `${fmtDur(e.seconds)} total · best ${fmtDur(e.best)}`,
            e.measure === 'distance' && `${Math.round(e.km * 10) / 10} km`].filter(Boolean).join(' · '))))));
  });
  return root;
}
