import { describe, expect, it } from 'vitest';
import { agree, findLogin, looksLikeLogin } from './login-text.js';

const r = (username, password, fixed) => { const read = { username, email: '', password }; return { read, fixed: { ...read, ...fixed } }; };
describe('finding a login in text', () => {
  it.each([
    ['two boxes under a heading', 'Password Authentication\n| ravi_db_user |\nmade4715\nEdit Password', { username: 'ravi_db_user', email: '', password: 'made4715' }],
    ['labels above the boxes', 'Sign in\nUsername\nasha.quill\nPassword\nPlover!92\nForgot password?', { username: 'asha.quill', email: '', password: 'Plover!92' }],
    ['labels on the same line', 'User ID: app_admin\nPassword: pass word:1', { username: 'app_admin', email: '', password: 'pass word:1' }],
    ['an email in the name box', 'Username\nquill@example.com\nPassword\nmK7#tq2', { username: '', email: 'quill@example.com', password: 'mK7#tq2' }],
    ['only page text', 'Sign in\nForgot password?\nCreate account', { username: '', email: '', password: '' }],
  ])('%s', (_, text, wanted) => expect(findLogin(text)).toEqual(wanted));
});
describe('combining readings', () => {
  it('takes the most common value and says when readings differ', () => expect(agree([r('asha', 'xy9!'), r('asha', 'xy9!'), r('asna', 'xy9!')])).toEqual({ username: 'asha', email: '', password: 'xy9!', unsure: ['username'] }));
  it('uses a clear shape found at one size for the others', () => expect(agree([r('kavil303', 'p@ss', { username: 'kavi1303' }), r('kavil303', 'p@ss'), r('kavil303', 'p@ss')])).toMatchObject({ username: 'kavi1303', unsure: ['username'] }));
  it('never puts the password in the name', () => expect(agree([r('made4715', ''), r('ravi', 'made4715'), r('ravi', 'made4715')])).toMatchObject({ username: 'ravi', password: 'made4715' }));
});
describe('recognising a login', () => {
  it.each([['Password Authentication\nravi_db_user\nmade4715'], ['Fasswoid Authenucaton\nravi_db_user\nmade4715'], ['Sign in\nEmail address\nme@example.com\nPassword\n........']])('yes: %j', (t) => expect(looksLikeLogin(t)).toBe(true));
  it.each([['Zoom meeting invitation\nInterview with Zenith\nMeeting ID: 123 456\nPassword: 8x2kq'], ['CAFE AROMA\nTotal 240.00\nWi-Fi password: latte123'], ['Paneer curry\nOnion\nTomato'], ['Never share your password with anyone, says the bank in its yearly letter'], [''], [undefined]])('no: %j', (t) => expect(looksLikeLogin(t)).toBe(false));
});
