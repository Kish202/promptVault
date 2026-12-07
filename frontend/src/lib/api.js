const TOKEN_KEY = 'fairshare_token';

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

async function request(path, { method = 'GET', body } = {}) {
  const token = tokenStore.get();
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`/api${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const data = await res.json().catch(() => ({}));

  if (res.status === 401 && token) {
    tokenStore.clear();
    window.dispatchEvent(new Event('auth:expired'));
  }
  if (!res.ok) {
    const message = Array.isArray(data.message) ? data.message.join(', ') : data.message;
    throw new Error(message || `Request failed (${res.status})`);
  }
  return data;
}

const post = (path, body) => request(path, { method: 'POST', body });

export const api = {
  login: (body) => post('/auth/login', body),
  register: (body) => post('/auth/register', body),
  me: () => request('/auth/me'),

  dashboard: () => request('/dashboard'),

  groups: () => request('/groups'),
  categories: () => request('/groups/categories'),
  createGroup: (body) => post('/groups', body),
  group: (id) => request(`/groups/${id}`),
  addMember: (id, email) => post(`/groups/${id}/members`, { email }),
  activity: (id) => request(`/groups/${id}/activity`),
  balances: (id) => request(`/groups/${id}/balances`),
  addExpense: (id, body) => post(`/groups/${id}/expenses`, body),
  deleteExpense: (id, expenseId) => request(`/groups/${id}/expenses/${expenseId}`, { method: 'DELETE' }),
  settle: (id, body) => post(`/groups/${id}/settlements`, body),

  bills: () => request('/subscriptions'),
  billInsights: () => request('/subscriptions/insights'),
  billMeta: () => request('/subscriptions/meta'),
  createBill: (body) => post('/subscriptions', body),
  updateBill: (id, body) => request(`/subscriptions/${id}`, { method: 'PATCH', body }),
  deleteBill: (id) => request(`/subscriptions/${id}`, { method: 'DELETE' }),
  payBill: (id) => post(`/subscriptions/${id}/pay`),

  loans: () => request('/loans'),
  loanSummary: () => request('/loans/summary'),
  createLoan: (body) => post('/loans', body),
  repayLoan: (id, body) => post(`/loans/${id}/repay`, body),
  deleteLoan: (id) => request(`/loans/${id}`, { method: 'DELETE' }),

  notifications: () => request('/notifications'),
  readNotification: (id) => request(`/notifications/${id}/read`, { method: 'PATCH' }),
  readAllNotifications: () => request('/notifications/read-all', { method: 'PATCH' }),
};
