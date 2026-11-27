import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import AuthPage from '../src/pages/AuthPage'
import { ApiError } from '../src/lib/api'

const login = vi.fn()
const register = vi.fn()
vi.mock('../src/lib/auth', () => ({ useAuth: () => ({ login, register }) }))

const setup = () => render(<MemoryRouter><AuthPage /></MemoryRouter>)

describe('AuthPage', () => {
  it('starts on sign in, with the button disabled until the form is filled', async () => {
    setup()
    expect(screen.getByRole('heading', { name: 'Sign in' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeDisabled()
    await userEvent.type(screen.getByLabelText('Email'), 'ada@example.com')
    await userEvent.type(screen.getByLabelText('Password'), 'secret-password')
    expect(screen.getByRole('button', { name: 'Sign in' })).toBeEnabled()
  })

  it('submits credentials and shows the server error message', async () => {
    login.mockRejectedValueOnce(new ApiError(401, 'Incorrect email or password.', 'bad_credentials'))
    setup()
    await userEvent.type(screen.getByLabelText('Email'), 'ada@example.com')
    await userEvent.type(screen.getByLabelText('Password'), 'wrong-password')
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(login).toHaveBeenCalledWith('ada@example.com', 'wrong-password')
    expect(await screen.findByRole('alert')).toHaveTextContent('Incorrect email or password.')
  })

  it('switches to registration, asks for a name, and enforces the password length', async () => {
    setup()
    await userEvent.click(screen.getByRole('button', { name: 'Create an account' }))
    expect(screen.getByRole('heading', { name: 'Create your account' })).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText('Name'), 'Ada')
    await userEvent.type(screen.getByLabelText('Email'), 'ada@example.com')
    await userEvent.type(screen.getByLabelText('Password'), 'short')
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }))
    expect(register).not.toHaveBeenCalled()
    expect(screen.getByRole('alert')).toHaveTextContent('at least 8 characters')
    await userEvent.type(screen.getByLabelText('Password'), 'er-and-longer')
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }))
    await waitFor(() => expect(register).toHaveBeenCalledWith('Ada', 'ada@example.com', 'short' + 'er-and-longer'))
  })
})
