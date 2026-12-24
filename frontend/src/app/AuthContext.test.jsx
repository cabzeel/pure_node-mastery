import React from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../api.js', () => ({
  api: vi.fn()
}));

import { AuthProvider, useAuth } from './AuthContext.jsx';

function AuthState() {
  const { user, ready } = useAuth();
  return <div>{ready ? (user?.name || 'Signed out') : 'Loading'}</div>;
}

describe('AuthProvider cross-tab synchronization', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('adopts a login created in another tab and clears it when that tab logs out', async () => {
    render(
      <AuthProvider>
        <AuthState />
      </AuthProvider>
    );

    await screen.findByText('Signed out');

    const user = { id: 'user-1', name: 'Ari', email: 'ari@example.com' };

    act(() => {
      localStorage.setItem('zfa_token', 'shared-token');
      localStorage.setItem('zfa_user', JSON.stringify(user));
      window.dispatchEvent(new StorageEvent('storage', {
        key: 'zfa_user',
        newValue: JSON.stringify(user)
      }));
    });

    await screen.findByText('Ari');

    act(() => {
      localStorage.removeItem('zfa_token');
      localStorage.removeItem('zfa_user');
      window.dispatchEvent(new StorageEvent('storage', {
        key: 'zfa_token',
        oldValue: 'shared-token',
        newValue: null
      }));
    });

    await waitFor(() => expect(screen.getByText('Signed out')).toBeInTheDocument());
  });
});
