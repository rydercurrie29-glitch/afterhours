const SUPABASE_URL = 'https://ettykskknkovtcpkkneq.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_BQ8-i3ubDP0Qr01-6zYWkA_h4tKuHfR';
const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

const authScreen = document.getElementById('authScreen');
const appShell = document.getElementById('appShell');
const authForm = document.getElementById('authForm');
const authTitle = document.getElementById('authTitle');
const authSubtitle = document.getElementById('authSubtitle');
const authEmail = document.getElementById('authEmail');
const authPassword = document.getElementById('authPassword');
const displayName = document.getElementById('displayName');
const displayNameLabel = document.getElementById('displayNameLabel');
const authSubmit = document.getElementById('authSubmit');
const authToggle = document.getElementById('authToggle');
const authMessage = document.getElementById('authMessage');
const feed = document.getElementById('feed');
const input = document.getElementById('postText');
const publishButton = document.getElementById('publishPost');
const charCount = document.getElementById('charCount');
const signOutButton = document.getElementById('signOutButton');
const maxLength = 280;

let isSignUp = false;
let currentUser = null;
let currentProfile = null;

function showMessage(message, isError = false) {
  authMessage.textContent = message;
  authMessage.classList.toggle('error', isError);
}

function setAuthMode(signUp) {
  isSignUp = signUp;
  authTitle.textContent = signUp ? 'Make yourself at home.' : 'Welcome back.';
  authSubtitle.textContent = signUp
    ? 'Create your account and find your people.'
    : 'Sign in to catch up with your people.';
  displayName.hidden = !signUp;
  displayNameLabel.hidden = !signUp;
  displayName.required = signUp;
  authPassword.autocomplete = signUp ? 'new-password' : 'current-password';
  authSubmit.textContent = signUp ? 'Create account' : 'Sign in';
  authToggle.textContent = signUp ? 'Already have an account? Sign in' : 'New here? Create an account';
  showMessage('');
}

authToggle.addEventListener('click', () => setAuthMode(!isSignUp));

authForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  authSubmit.disabled = true;
  authSubmit.textContent = isSignUp ? 'Creating account...' : 'Signing in...';
  showMessage('');

  const email = authEmail.value.trim();
  const password = authPassword.value;

  try {
    if (isSignUp) {
      const { data, error } = await supabaseClient.auth.signUp({
        email,
        password,
        options: { data: { display_name: displayName.value.trim() } }
      });
      if (error) throw error;

      if (data.session) {
        await loadApp(data.user);
      } else {
        showMessage('Account created! Check your email for a confirmation link, then come back and sign in.');
        setAuthMode(false);
      }
    } else {
      const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
      if (error) throw error;
      await loadApp(data.user);
    }
  } catch (error) {
    showMessage(error.message || 'Something went wrong. Please try again.', true);
  } finally {
    authSubmit.disabled = false;
    authSubmit.textContent = isSignUp ? 'Create account' : 'Sign in';
  }
});

function formatTime(value) {
  const date = new Date(value);
  return date.toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

function createPost(post) {
  const article = document.createElement('article');
  article.className = 'post-card';

  const header = document.createElement('div');
  header.className = 'post-header';

  const avatar = document.createElement('div');
  avatar.className = 'avatar avatar-purple';
  avatar.textContent = (currentProfile?.display_name || 'Y').charAt(0).toUpperCase();

  const author = document.createElement('div');
  author.className = 'post-author';
  const name = document.createElement('strong');
  name.textContent = currentProfile?.display_name || 'You';
  const time = document.createElement('small');
  time.textContent = formatTime(post.created_at);
  author.append(name, time);
  header.append(avatar, author);

  const body = document.createElement('p');
  body.className = 'post-body';
  body.textContent = post.content;

  article.append(header, body);
  feed.append(article);
}

async function loadPosts() {
  feed.replaceChildren();
  const { data, error } = await supabaseClient
    .from('posts')
    .select('id, author_id, content, created_at')
    .order('created_at', { ascending: false })
    .limit(50);

  if (error) {
    const message = document.createElement('p');
    message.className = 'empty-feed';
    message.textContent = 'Could not load your posts right now. Please refresh and try again.';
    feed.append(message);
    return;
  }

  if (!data.length) {
    const empty = document.createElement('div');
    empty.className = 'empty-feed';
    empty.textContent = 'Your feed is ready. Share your first thought above ✨';
    feed.append(empty);
    return;
  }

  data.forEach(createPost);
}

async function loadApp(user) {
  currentUser = user;
  const { data: profile } = await supabaseClient
    .from('profiles')
    .select('id, username, display_name')
    .eq('id', user.id)
    .maybeSingle();

  currentProfile = profile || { display_name: 'You', username: 'you' };
  const avatarLetter = (currentProfile.display_name || 'Y').charAt(0).toUpperCase();

  document.querySelectorAll('.sidebar-profile .avatar, .mobile-profile').forEach((element) => {
    element.textContent = avatarLetter;
  });
  const sidebarName = document.querySelector('.sidebar-profile strong');
  const sidebarUsername = document.querySelector('.sidebar-profile small');
  if (sidebarName) sidebarName.textContent = currentProfile.display_name;
  if (sidebarUsername) sidebarUsername.textContent = '@' + currentProfile.username;

  authScreen.hidden = true;
  appShell.hidden = false;
  await loadPosts();
}

signOutButton.addEventListener('click', async () => {
  signOutButton.disabled = true;
  const { error } = await supabaseClient.auth.signOut();
  signOutButton.disabled = false;
  if (error) {
    window.alert('Could not sign out. Please try again.');
  }
});

input.addEventListener('input', () => {
  const remaining = maxLength - input.value.length;
  charCount.textContent = remaining + ' characters left';
  charCount.style.color = remaining < 30 ? '#c26b7e' : '';
});

async function publishPost() {
  const text = input.value.trim();
  if (!text || !currentUser) {
    input.focus();
    return;
  }

  publishButton.disabled = true;
  publishButton.textContent = 'Posting...';

  const { error } = await supabaseClient.from('posts').insert({
    author_id: currentUser.id,
    content: text,
    visibility: 'private'
  });

  publishButton.disabled = false;
  publishButton.innerHTML = 'Post it <span>↗</span>';

  if (error) {
    window.alert('Your post could not be saved. Please try again.');
    return;
  }

  input.value = '';
  charCount.textContent = maxLength + ' characters left';
  charCount.style.color = '';
  await loadPosts();
}

publishButton.addEventListener('click', publishPost);
input.addEventListener('keydown', (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') publishPost();
});

supabaseClient.auth.getSession().then(({ data, error }) => {
  if (error) {
    showMessage('Could not check your session. Please refresh the page.', true);
    return;
  }
  if (data.session?.user) loadApp(data.session.user);
});

supabaseClient.auth.onAuthStateChange((event, session) => {
  if (event === 'SIGNED_IN' && session?.user) loadApp(session.user);
  if (event === 'SIGNED_OUT') {
    currentUser = null;
    currentProfile = null;
    appShell.hidden = true;
    authScreen.hidden = false;
    setAuthMode(false);
  }
});
