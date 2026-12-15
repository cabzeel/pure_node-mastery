import React from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import App from './App.jsx';

function jsonResponse(payload, status = 200) {
  return { ok: status >= 200 && status < 300, status, headers: { get: () => 'application/json' }, json: async () => payload };
}

function installApiMock() {
  const calls = [];
  vi.stubGlobal('fetch', vi.fn(async (input, options = {}) => {
    const url = new URL(input, 'http://localhost');
    calls.push({ path: url.pathname, method: options.method || 'GET', body: options.body, headers: options.headers });
    if (url.pathname === '/api/login') return jsonResponse({ success: true, user: { id: 'user-1', name: 'Ari', email: 'ari@example.com', token: 'test-session' } });
    if (url.pathname === '/api/users/user-1') return jsonResponse({ success: true, user: { id: 'user-1', name: 'Ari', email: 'ari@example.com', imageUrl: 'uploads/default.webp', bio: '', heightCm: 0, weightKg: 0, goal: '', fitnessLevel: '' } });
    if (url.pathname === '/api/notifications/unread-count') return jsonResponse({ success: true, count: 0 });
    if (url.pathname === '/api/posts' && options.method === 'POST') return jsonResponse({ success: true, message: 'Post created successfully' });
    if (url.pathname === '/api/posts') return jsonResponse({ success: true, data: [], pagination: { limit: 20, offset: 0, total: 0, hasNextPage: false } });
    if (url.pathname === '/api/workouts' && options.method === 'POST') return jsonResponse({ success: true, message: 'workout created successfully' });
    if (url.pathname === '/api/workouts') return jsonResponse({ success: true, workouts: [] });
    if (url.pathname === '/api/logout') return jsonResponse({ success: true });
    return jsonResponse({ success: false, message: 'Not found' }, 404);
  }));
  return calls;
}

async function signIn() {
  render(<MemoryRouter initialEntries={['/login']}><App /></MemoryRouter>);
  fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'ari@example.com' } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'strong-password' } });
  fireEvent.click(screen.getByRole('button', { name: /sign in/i }));
  await screen.findByText('The feed.');
}

beforeEach(() => { sessionStorage.clear(); vi.unstubAllGlobals(); });

describe('ZFA primary journeys', () => {
  it('signs in and opens the protected community feed', async () => {
    const calls = installApiMock();
    await signIn();
    expect(calls.some(call => call.path === '/api/login' && call.method === 'POST')).toBe(true);
    expect(sessionStorage.getItem('zfa_token')).toBe('test-session');
    expect(screen.getByText('Your feed is quiet.')).toBeInTheDocument();
  });

  it('creates a post through the real API contract', async () => {
    const calls = installApiMock();
    await signIn();
    fireEvent.click(screen.getAllByRole('button', { name: /create post/i })[0]);
    fireEvent.change(screen.getByLabelText('Post title'), { target: { value: 'A training update' } });
    fireEvent.change(screen.getByLabelText('Your update'), { target: { value: 'Today I completed the session and recorded the work.' } });
    fireEvent.click(screen.getByRole('button', { name: /publish post/i }));
    await waitFor(() => expect(calls.some(call => call.path === '/api/posts' && call.method === 'POST')).toBe(true));
  });

  it('creates a workout using numeric duration and effort fields', async () => {
    const calls = installApiMock();
    await signIn();
    fireEvent.click(screen.getAllByRole('link', { name: /workouts/i })[0]);
    await screen.findByText('Your workouts.');
    fireEvent.click(screen.getAllByRole('button', { name: /log workout/i })[0]);
    fireEvent.change(screen.getByLabelText('Session name'), { target: { value: 'Upper body' } });
    fireEvent.change(screen.getByLabelText('Exercise 1 name'), { target: { value: 'Push-ups' } });
    fireEvent.change(screen.getByLabelText('Push-ups set 1 reps'), { target: { value: '12' } });
    fireEvent.change(screen.getByLabelText('Duration (minutes)'), { target: { value: '45' } });
    fireEvent.change(screen.getByLabelText('Workout effort'), { target: { value: '7' } });
    fireEvent.click(screen.getByRole('button', { name: /save workout/i }));
    await waitFor(() => expect(calls.some(call => call.path === '/api/workouts' && call.method === 'POST')).toBe(true));
    const createCall = calls.find(call => call.path === '/api/workouts' && call.method === 'POST');
    expect(JSON.parse(createCall.body).duration).toBe(45);
    expect(JSON.parse(createCall.body).effort).toBe(7);
    expect(JSON.parse(createCall.body).exercises[0].sets[0].reps).toBe(12);
  });
});
