/** Public interface. Other modules import from this file only. */
export { AuthContext, AuthGate, useToday, useUser } from './auth-context.jsx';
export { canUseBiometrics, deviceName, deviceSecret } from './passkeys.js';
export { PasskeySettings } from './components/passkey-settings.jsx';
export { newPasswordRule, passwordField } from './pages/auth-page.jsx';
