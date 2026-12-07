window.LifeLine = window.LifeLine || {};

LifeLine.toggleSidebar = (force) => {
  const sidebar = document.getElementById('app-sidebar');
  const backdrop = document.getElementById('sidebar-backdrop');
  if (!sidebar || !backdrop) return;
  const open = force !== undefined ? force : !sidebar.classList.contains('open');
  sidebar.classList.toggle('open', open);
  backdrop.classList.toggle('open', open);
};

LifeLine.confirmLogout = () => {
  LifeLine.confirmDialog({
    title: 'Log Out of LifeLine?',
    message: 'You will be signed out of your current session.',
    confirmText: 'Log Out',
    onConfirm: async () => {
      try {
        await LifeLine.api('/logout', 'POST');
      } catch {
        // Token cleared locally regardless
      }
      LifeLine.setToken(null);
      LifeLine.state.user = null;
      LifeLine.state.unread = 0;
      LifeLine.toast('Logged out safely.', 'info');
      LifeLine.navigate('home');
    }
  });
};

LifeLine.navigate = async (route) => {
  LifeLine.state.route = route;
  const targetHash = `#/${route}`;
  if (window.location.hash !== targetHash) {
    window.location.hash = targetHash;
  }
  await LifeLine.render();
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

LifeLine.render = async () => {
  const route = LifeLine.state.route || 'home';
  const u = LifeLine.state.user;

  if (route === 'dashboard') {
    if (!u) return LifeLine.navigate('login');
    if (u.role === 'bank') return LifeLine.navigate('staff-dashboard');
    return LifeLine.userDash.render();
  }

  if (route === 'staff-dashboard') {
    if (!u) return LifeLine.navigate('staff-login');
    if (u.role !== 'bank') {
      LifeLine.toast('Access denied: Staff role required.', 'error');
      return LifeLine.navigate('dashboard');
    }
    return LifeLine.staffDash.render();
  }

  if (route === 'login') return LifeLine.auth.renderDonorLogin();
  if (route === 'staff-login') return LifeLine.auth.renderStaffLogin();
  if (route === 'register') return LifeLine.auth.renderRegister();

  return LifeLine.landing.render();
};

LifeLine.syncUnreadNotifications = async () => {
  if (!LifeLine.state.user) return;
  try {
    const data = await LifeLine.api('/notifications');
    const prev = LifeLine.state.unread;
    LifeLine.state.unread = data.unread || 0;
    if (LifeLine.state.unread > prev && prev !== undefined) {
      document.querySelectorAll('.badge-count').forEach((el) => {
        el.textContent = LifeLine.state.unread;
      });
    }
  } catch {
    // Ignore transient poll errors
  }
};

LifeLine.bootstrap = async () => {
  LifeLine.initTheme();

  if (LifeLine.getToken()) {
    try {
      LifeLine.state.user = await LifeLine.api('/me');
    } catch {
      LifeLine.setToken(null);
      LifeLine.state.user = null;
    }
  }

  LifeLine.locate();

  const rawHash = window.location.hash.replace(/^#\/?/, '');
  const validRoutes = ['home', 'login', 'staff-login', 'register', 'dashboard', 'staff-dashboard'];
  let initialRoute = validRoutes.includes(rawHash) ? rawHash : 'home';

  if (LifeLine.state.user && (initialRoute === 'login' || initialRoute === 'staff-login' || initialRoute === 'register')) {
    initialRoute = LifeLine.state.user.role === 'bank' ? 'staff-dashboard' : 'dashboard';
  }

  LifeLine.state.route = initialRoute;
  await LifeLine.render();

  window.addEventListener('hashchange', () => {
    const next = window.location.hash.replace(/^#\/?/, '');
    if (validRoutes.includes(next) && next !== LifeLine.state.route) {
      LifeLine.state.route = next;
      LifeLine.render();
    }
  });

  setInterval(LifeLine.syncUnreadNotifications, 20000);
};

document.addEventListener('DOMContentLoaded', LifeLine.bootstrap);
