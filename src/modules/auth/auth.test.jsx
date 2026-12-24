import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { mockApi, renderApp } from '../../test/render.jsx';
import { AuthPage } from './pages/auth-page.jsx';

describe('login', () => {
  it('asks for a mobile number instead of an email and sends it as ten digits', async () => {
    const user = { id: 'u1' };
    const calls = mockApi({ 'GET /auth/status': { registrationOpen: false }, 'POST /auth/login': { user } });
    const onSignedIn = vi.fn();
    renderApp(<AuthPage onSignedIn={onSignedIn} />);
    const phone = await screen.findByLabelText('Mobile number');
    expect(screen.queryByLabelText('Email')).toBeNull();
    await userEvent.type(phone, 'me@example.com');
    await userEvent.type(screen.getByLabelText('Password'), 'a long password');
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));
    expect(await screen.findByText('Enter a valid 10-digit mobile number')).toBeTruthy();
    expect(onSignedIn).not.toHaveBeenCalled();
    await userEvent.clear(phone);
    await userEvent.type(phone, '+91 98765 43210');
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));
    await vi.waitFor(() => expect(onSignedIn).toHaveBeenCalledWith(user));
    expect(calls.at(-1).body).toEqual({ phone: '9876543210', password: 'a long password' });
  });
});
