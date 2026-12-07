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
const postVisibility = document.getElementById('postVisibility');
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


async function submitSafetyReport({ reportedUserId = null, postId = null, subject = 'this content' }) {
  const reason = window.prompt('Why are you reporting ' + subject + '? Choose a reason: bullying, inappropriate content, spam, impersonation, or other.');
  if (!reason || !reason.trim()) return;
  const details = window.prompt('Add any details (optional). Keep it brief.') || '';
  const { error } = await supabaseClient.from('reports').insert({
    reporter_id: currentUser.id,
    reported_user_id: reportedUserId,
    post_id: postId,
    reason: reason.trim().slice(0, 80),
    details: details.trim().slice(0, 1000)
  });
  if (error) {
    window.alert('Your report could not be submitted. Please try again.');
    return;
  }
  window.alert('Report submitted. Thanks for helping keep AFTERHOURS safer.');
}

function createPost(post, authorProfile, interactions) {
  const article = document.createElement('article');
  article.className = 'post-card';

  const header = document.createElement('div');
  header.className = 'post-header';

  const authorName = authorProfile?.display_name || (post.author_id === currentUser.id ? currentProfile?.display_name : 'AFTERHOURS member') || 'Member';
  const avatar = document.createElement('div');
  avatar.className = 'avatar avatar-purple';
  avatar.textContent = authorName.charAt(0).toUpperCase();

  const author = document.createElement('div');
  author.className = 'post-author';
  const name = document.createElement('strong');
  name.textContent = authorName;
  const time = document.createElement('small');
  const handle = authorProfile?.username ? ' · @' + authorProfile.username : '';
  time.textContent = formatTime(post.created_at) + handle;
  author.append(name, time);
  header.append(avatar, author);

  const body = document.createElement('p');
  body.className = 'post-body';
  body.textContent = post.content;

  const actions = document.createElement('div');
  actions.className = 'post-actions';
  const postLikes = interactions.likes.filter((like) => like.post_id === post.id);
  const myLike = postLikes.some((like) => like.user_id === currentUser.id);
  const likeButton = makeElement('button', 'action-button' + (myLike ? ' liked' : ''), '♥ ' + postLikes.length + (myLike ? ' · Liked' : ' · Like'));
  likeButton.type = 'button';
  likeButton.setAttribute('aria-pressed', String(myLike));
  likeButton.addEventListener('click', async () => {
    likeButton.disabled = true;
    const result = myLike
      ? await supabaseClient.from('likes').delete().eq('post_id', post.id).eq('user_id', currentUser.id)
      : await supabaseClient.from('likes').insert({ post_id: post.id, user_id: currentUser.id });
    if (result.error) {
      likeButton.disabled = false;
      window.alert('Could not update your like. Please try again.');
      return;
    }
    await loadPosts();
  });

  const postComments = interactions.comments.filter((comment) => comment.post_id === post.id);
  const commentButton = makeElement('button', 'action-button', '💬 ' + postComments.length + ' · Comment');
  commentButton.type = 'button';
  if (post.author_id !== currentUser.id) {
    const reportPostButton = makeElement('button', 'action-button safety-action', '⚑ Report');
    reportPostButton.type = 'button';
    reportPostButton.addEventListener('click', () => submitSafetyReport({
      reportedUserId: post.author_id,
      postId: post.id,
      subject: 'this post'
    }));
    actions.append(likeButton, commentButton, reportPostButton);
  } else {
    actions.append(likeButton, commentButton);
  }

  const commentPanel = makeElement('div', 'comments-panel');
  commentPanel.hidden = true;
  const commentList = makeElement('div', 'comment-list');
  if (!postComments.length) {
    commentList.append(makeElement('p', 'comment-empty', 'No comments yet. Start the conversation!'));
  } else {
    postComments.forEach((comment) => {
      const profile = interactions.profiles.get(comment.author_id);
      const commentCard = makeElement('div', 'comment-item');
      const commentAuthor = makeElement('strong', '', profile?.display_name || 'AFTERHOURS member');
      const commentText = makeElement('p', '', comment.content);
      const commentTime = makeElement('small', '', formatTime(comment.created_at));
      commentCard.append(commentAuthor, commentText, commentTime);
      commentList.append(commentCard);
    });
  }

  const commentForm = makeElement('form', 'comment-form');
  const commentInput = document.createElement('textarea');
  commentInput.maxLength = 500;
  commentInput.rows = 2;
  commentInput.required = true;
  commentInput.placeholder = 'Write a comment...';
  const commentSubmit = makeElement('button', 'small-action-button', 'Send');
  commentSubmit.type = 'submit';
  commentForm.append(commentInput, commentSubmit);
  commentForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const content = commentInput.value.trim();
    if (!content) return;
    commentSubmit.disabled = true;
    commentSubmit.textContent = 'Sending...';
    const { error } = await supabaseClient.from('comments').insert({
      post_id: post.id,
      author_id: currentUser.id,
      content
    });
    if (error) {
      commentSubmit.disabled = false;
      commentSubmit.textContent = 'Send';
      window.alert('Could not add your comment. Please try again.');
      return;
    }
    await loadPosts();
  });

  commentPanel.append(commentList, commentForm);
  commentButton.addEventListener('click', () => {
    commentPanel.hidden = !commentPanel.hidden;
    if (!commentPanel.hidden) commentInput.focus();
  });

  article.append(header, body, actions, commentPanel);
  feed.append(article);
}

async function loadPosts() {
  feed.replaceChildren();
  const { data, error } = await supabaseClient
    .from('posts')
    .select('id, author_id, content, visibility, created_at')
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

  const postIds = data.map((post) => post.id);
  const [likesResult, commentsResult] = await Promise.all([
    supabaseClient.from('likes').select('post_id, user_id').in('post_id', postIds),
    supabaseClient.from('comments').select('id, post_id, author_id, content, created_at').in('post_id', postIds).order('created_at', { ascending: true })
  ]);
  if (likesResult.error || commentsResult.error) {
    const message = document.createElement('p');
    message.className = 'empty-feed';
    message.textContent = 'Posts loaded, but interactions could not be loaded. Please refresh.';
    feed.append(message);
    return;
  }

  const authorIds = [...new Set([
    ...data.map((post) => post.author_id),
    ...(commentsResult.data || []).map((comment) => comment.author_id)
  ])];
  const { data: profiles, error: profileError } = await supabaseClient
    .from('profiles')
    .select('id, username, display_name')
    .in('id', authorIds);
  const profileMap = new Map((profileError ? [] : profiles || []).map((profile) => [profile.id, profile]));
  const interactions = {
    likes: likesResult.data || [],
    comments: commentsResult.data || [],
    profiles: profileMap
  };
  data.forEach((post) => createPost(post, profileMap.get(post.author_id), interactions));
}

async function loadApp(user) {
  currentUser = user;
  const { data: profile } = await supabaseClient
    .from('profiles')
    .select('id, username, display_name, bio, discoverable, is_private')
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
  await loadNotifications();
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
    visibility: postVisibility?.value === 'friends' ? 'friends' : 'private'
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


// AFTERHOURS page navigation and social features
const mainContent = document.querySelector('.main-content');
const navLinks = document.querySelectorAll('.main-nav .nav-link');
const topbar = document.querySelector('.topbar');
const homeSections = Array.from(mainContent.children).filter((node) => node !== topbar);
const secondaryView = document.createElement('section');
secondaryView.id = 'secondaryView';
secondaryView.className = 'panel secondary-view';
secondaryView.hidden = true;
mainContent.append(secondaryView);

function makeElement(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

const notificationsButton = makeElement('button', 'notifications-button', '🔔 Notifications');
notificationsButton.type = 'button';
notificationsButton.setAttribute('aria-expanded', 'false');
notificationsButton.setAttribute('aria-label', 'Open notifications');
const notificationCountBadge = makeElement('span', 'notification-count', '0');
notificationCountBadge.hidden = true;
notificationsButton.append(notificationCountBadge);
const notificationsPanel = makeElement('section', 'notifications-panel');
notificationsPanel.hidden = true;
notificationsPanel.setAttribute('aria-label', 'Notifications');
const notificationsPanelHeader = makeElement('div', 'notifications-panel-header');
notificationsPanelHeader.append(makeElement('strong', '', 'Notifications'));
const markAllReadButton = makeElement('button', 'mark-all-read', 'Mark all read');
markAllReadButton.type = 'button';
notificationsPanelHeader.append(markAllReadButton);
const notificationsList = makeElement('div', 'notifications-list');
notificationsPanel.append(notificationsPanelHeader, notificationsList);
topbar.insertBefore(notificationsButton, signOutButton);
topbar.append(notificationsPanel);

async function loadNotifications() {
  if (!currentUser) return;
  const { data, error } = await supabaseClient.from('notifications')
    .select('id, actor_id, notification_type, post_id, friend_request_id, created_at, read_at')
    .order('created_at', { ascending: false }).limit(30);
  if (error) {
    notificationsList.replaceChildren(makeElement('p', 'notification-empty', 'Notifications could not load. Please try again.'));
    return;
  }
  const items = data || [];
  const unread = items.filter((item) => !item.read_at).length;
  notificationCountBadge.textContent = unread > 99 ? '99+' : String(unread);
  notificationCountBadge.hidden = unread === 0;
  markAllReadButton.disabled = unread === 0;

  const actorIds = [...new Set(items.map((item) => item.actor_id).filter(Boolean))];
  let profiles = [];
  if (actorIds.length) {
    const result = await supabaseClient.from('profiles').select('id, display_name').in('id', actorIds);
    profiles = result.error ? [] : result.data || [];
  }
  const names = new Map(profiles.map((profile) => [profile.id, profile.display_name || 'AFTERHOURS member']));
  notificationsList.replaceChildren();
  if (!items.length) {
    notificationsList.append(makeElement('p', 'notification-empty', 'You’re all caught up. New activity will show up here.'));
    return;
  }
  const messages = {
    friend_request: 'sent you a friend request',
    friend_accepted: 'accepted your friend request',
    like: 'liked your post',
    comment: 'commented on your post'
  };
  items.forEach((item) => {
    const button = makeElement('button', 'notification-item' + (item.read_at ? '' : ' unread'));
    button.type = 'button';
    const copy = makeElement('span', 'notification-copy');
    copy.append(makeElement('strong', '', names.get(item.actor_id) || 'An AFTERHOURS member'));
    copy.append(document.createTextNode(' ' + (messages[item.notification_type] || 'interacted with you')));
    button.append(copy, makeElement('small', 'notification-time', formatTime(item.created_at)));
    button.addEventListener('click', async () => {
      if (!item.read_at) {
        const { error: updateError } = await supabaseClient.from('notifications')
          .update({ read_at: new Date().toISOString() }).eq('id', item.id);
        if (updateError) {
          window.alert('Could not mark this notification as read.');
          return;
        }
      }
      notificationsPanel.hidden = true;
      notificationsButton.setAttribute('aria-expanded', 'false');
      showPage(item.notification_type.startsWith('friend_') ? 'friends' : 'home');
      await loadNotifications();
    });
    notificationsList.append(button);
  });
}

notificationsButton.addEventListener('click', async () => {
  const opening = notificationsPanel.hidden;
  notificationsPanel.hidden = !opening;
  notificationsButton.setAttribute('aria-expanded', String(opening));
  if (opening) await loadNotifications();
});
markAllReadButton.addEventListener('click', async () => {
  markAllReadButton.disabled = true;
  const { error } = await supabaseClient.from('notifications')
    .update({ read_at: new Date().toISOString() })
    .eq('recipient_id', currentUser.id).is('read_at', null);
  if (error) {
    markAllReadButton.disabled = false;
    window.alert('Could not mark notifications as read. Please try again.');
    return;
  }
  await loadNotifications();
});

function makeSection(title) {
  const section = makeElement('section', 'social-section');
  section.append(makeElement('h3', 'social-section-title', title));
  return section;
}

function makePersonCard(profile, subtitle) {
  const card = makeElement('div', 'person-card');
  const avatar = makeElement('div', 'avatar avatar-purple', (profile.display_name || '?').charAt(0).toUpperCase());
  const details = makeElement('button', 'person-details person-profile-link');
  details.type = 'button';
  details.append(
    makeElement('strong', '', profile.display_name || 'AFTERHOURS member'),
    makeElement('small', '', '@' + profile.username)
  );
  if (subtitle) details.append(makeElement('small', 'person-subtitle', subtitle));
  details.addEventListener('click', () => renderMemberProfile(profile));
  card.append(avatar, details);
  return card;
}

async function renderMemberProfile(profile) {
  secondaryView.replaceChildren();
  const back = makeElement('button', 'secondary-button profile-back-button', '← Back');
  back.type = 'button';
  back.addEventListener('click', () => showPage('trending'));
  const avatar = makeElement('div', 'profile-large-avatar', (profile.display_name || '?').charAt(0).toUpperCase());
  const heading = makeElement('h2', '', profile.display_name || 'AFTERHOURS member');
  const handle = makeElement('p', 'profile-handle', '@' + profile.username);
  const privacy = makeElement('p', 'profile-privacy', '🔒 Posts are private unless shared with friends');
  const note = makeElement('p', 'view-note', 'This member chose to make their profile discoverable. You can send a friend request to connect.');
  const actions = makeElement('div', 'profile-member-actions');
  const status = makeElement('p', 'setting-status', 'Loading connection status...');
  secondaryView.append(back, avatar, heading, handle, privacy, note, actions, status);

  try {
    const friendData = await loadFriendData();
    const relationship = friendData.requests.find((request) =>
      (request.sender_id === currentUser.id && request.receiver_id === profile.id) ||
      (request.sender_id === profile.id && request.receiver_id === currentUser.id)
    );
    const button = makeElement('button', 'primary-button', 'Add friend');
    button.type = 'button';
    if (relationship?.status === 'accepted') {
      button.textContent = 'Already friends ✓';
      button.disabled = true;
      status.textContent = 'You are connected on AFTERHOURS.';
      const messageButton = makeElement('button', 'primary-button', 'Message');
      messageButton.type = 'button';
      messageButton.addEventListener('click', () => renderConversation(profile));
      actions.append(messageButton);
    } else if (relationship?.status === 'pending' && relationship.sender_id === currentUser.id) {
      button.textContent = 'Request sent';
      button.disabled = true;
      status.textContent = 'Your friend request is waiting for a response.';
    } else if (relationship?.status === 'pending') {
      button.textContent = 'Request received';
      button.disabled = true;
      status.textContent = 'This member has already sent you a request. Check Friends to respond.';
    } else {
      status.textContent = 'You are not connected yet.';
      button.addEventListener('click', async () => {
        button.disabled = true;
        button.textContent = 'Sending...';
        const { error } = await supabaseClient.from('friend_requests').insert({
          sender_id: currentUser.id,
          receiver_id: profile.id
        });
        if (error) {
          button.disabled = false;
          button.textContent = 'Try again';
          status.textContent = 'Could not send the request. Please try again.';
          status.classList.add('error-text');
          return;
        }
        button.textContent = 'Request sent';
        status.textContent = 'Friend request sent!';
      });
    }
    actions.append(button);
    const safetyActions = makeElement('div', 'profile-safety-actions');
    const blockButton = makeElement('button', 'secondary-button safety-action', 'Block member');
    blockButton.type = 'button';
    blockButton.addEventListener('click', async () => {
      const confirmed = window.confirm('Block @' + profile.username + '? They will no longer be able to interact with you or see your friends-only posts.');
      if (!confirmed) return;
      blockButton.disabled = true;
      blockButton.textContent = 'Blocking...';
      const { error } = await supabaseClient.from('blocks').insert({
        blocker_id: currentUser.id,
        blocked_id: profile.id
      });
      if (error) {
        blockButton.disabled = false;
        blockButton.textContent = 'Block member';
        window.alert('Could not block this member. They may already be blocked.');
        return;
      }
      window.alert('Member blocked.');
      showPage('trending');
    });
    const reportMemberButton = makeElement('button', 'secondary-button safety-action', 'Report member');
    reportMemberButton.type = 'button';
    reportMemberButton.addEventListener('click', () => submitSafetyReport({
      reportedUserId: profile.id,
      subject: 'this member'
    }));
    safetyActions.append(blockButton, reportMemberButton);
    secondaryView.append(safetyActions);
  } catch (error) {
    status.textContent = 'Could not load connection status. Please try again.';
    status.classList.add('error-text');
  }
}

async function loadConversationMessages(profile, messageList, status) {
  status.textContent = 'Loading messages...';
  const pairFilter = `and(sender_id.eq.${currentUser.id},recipient_id.eq.${profile.id}),and(sender_id.eq.${profile.id},recipient_id.eq.${currentUser.id})`;
  const { data, error } = await supabaseClient
    .from('messages')
    .select('id, sender_id, recipient_id, content, created_at, read_at')
    .or(pairFilter)
    .order('created_at', { ascending: true })
    .limit(100);

  if (error) {
    status.textContent = 'Messages could not load. Make sure you are still friends, then try again.';
    status.classList.add('error-text');
    return;
  }

  const messages = data || [];
  const unreadIds = messages
    .filter((message) => message.recipient_id === currentUser.id && !message.read_at)
    .map((message) => message.id);
  if (unreadIds.length) {
    const { error: readError } = await supabaseClient
      .from('messages')
      .update({ read_at: new Date().toISOString() })
      .in('id', unreadIds)
      .eq('recipient_id', currentUser.id);
    if (readError) {
      status.textContent = 'Messages loaded, but read status could not be updated.';
    }
  }

  messageList.replaceChildren();
  if (!messages.length) {
    messageList.append(makeElement('p', 'message-empty', 'No messages yet. Say hello!'));
  } else {
    messages.forEach((message) => {
      const own = message.sender_id === currentUser.id;
      const bubble = makeElement('article', 'message-bubble' + (own ? ' own-message' : ''));
      bubble.append(
        makeElement('strong', 'message-sender', own ? 'You' : profile.display_name || 'Friend'),
        makeElement('p', 'message-copy', message.content),
        makeElement('small', 'message-time', formatTime(message.created_at))
      );
      messageList.append(bubble);
    });
  }
  status.textContent = 'Only you and this friend can see this conversation.';
  status.classList.remove('error-text');
  messageList.scrollTop = messageList.scrollHeight;
}

function renderConversation(profile) {
  secondaryView.replaceChildren();
  const back = makeElement('button', 'secondary-button profile-back-button', '← Back to Friends');
  back.type = 'button';
  back.addEventListener('click', () => showPage('friends'));

  const heading = makeElement('h2', '', 'Chat with ' + (profile.display_name || 'your friend'));
  const privacy = makeElement('p', 'message-privacy', '🔒 Friend-only conversation');
  const toolbar = makeElement('div', 'message-toolbar');
  const status = makeElement('p', 'setting-status', 'Loading messages...');
  const refresh = makeElement('button', 'secondary-button', 'Refresh');
  refresh.type = 'button';
  toolbar.append(status, refresh);
  const messageList = makeElement('div', 'message-list');
  const form = makeElement('form', 'message-form');
  const input = document.createElement('textarea');
  input.maxLength = 1000;
  input.rows = 2;
  input.required = true;
  input.placeholder = 'Write a message...';
  const send = makeElement('button', 'primary-button', 'Send');
  send.type = 'submit';
  form.append(input, send);
  secondaryView.append(back, heading, privacy, toolbar, messageList, form);

  refresh.addEventListener('click', () => loadConversationMessages(profile, messageList, status));
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const content = input.value.trim();
    if (!content) return;
    send.disabled = true;
    send.textContent = 'Sending...';
    const { error } = await supabaseClient.from('messages').insert({
      sender_id: currentUser.id,
      recipient_id: profile.id,
      content
    });
    send.disabled = false;
    send.textContent = 'Send';
    if (error) {
      status.textContent = 'Message could not be sent. You may no longer be connected.';
      status.classList.add('error-text');
      return;
    }
    input.value = '';
    await loadConversationMessages(profile, messageList, status);
  });

  loadConversationMessages(profile, messageList, status);
}

async function updateDiscoverability(checked, status) {
  status.textContent = 'Saving...';
  const { error } = await supabaseClient
    .from('profiles')
    .update({ discoverable: checked })
    .eq('id', currentUser.id);
  if (error) {
    status.textContent = 'Could not save that setting. Please try again.';
    status.classList.add('error-text');
    return;
  }
  currentProfile.discoverable = checked;
  status.textContent = checked
    ? 'Your username can now appear in member search. Your posts remain private.'
    : 'Your profile is hidden from member search.';
  status.classList.remove('error-text');
}

function renderProfilePage() {
  secondaryView.replaceChildren();
  const name = currentProfile?.display_name || 'Your profile';
  const username = currentProfile?.username || 'username';
  const avatar = makeElement('div', 'profile-large-avatar', name.charAt(0).toUpperCase());
  const heading = makeElement('h2', '', name);
  const handle = makeElement('p', 'profile-handle', '@' + username);
  const bioText = makeElement('p', 'profile-bio-preview', currentProfile?.bio || 'No bio yet. Add a little about yourself!');
  const privacy = makeElement('p', 'profile-privacy', '🔒 Your posts are private by default');

  const editSection = makeSection('Edit your profile');
  const form = makeElement('form', 'profile-edit-form');
  const nameLabel = makeElement('label', '', 'Display name');
  nameLabel.htmlFor = 'profileDisplayName';
  const nameInput = document.createElement('input');
  nameInput.id = 'profileDisplayName';
  nameInput.type = 'text';
  nameInput.maxLength = 30;
  nameInput.required = true;
  nameInput.value = currentProfile?.display_name || '';
  const bioLabel = makeElement('label', '', 'Bio');
  bioLabel.htmlFor = 'profileBio';
  const bioInput = document.createElement('textarea');
  bioInput.id = 'profileBio';
  bioInput.maxLength = 160;
  bioInput.rows = 3;
  bioInput.placeholder = 'A little about you...';
  bioInput.value = currentProfile?.bio || '';
  const saveButton = makeElement('button', 'primary-button', 'Save changes');
  saveButton.type = 'submit';
  const editStatus = makeElement('p', 'setting-status', 'Your display name and bio are visible on your profile.');
  form.append(nameLabel, nameInput, bioLabel, bioInput, saveButton, editStatus);
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const nextName = nameInput.value.trim();
    const nextBio = bioInput.value.trim();
    if (!nextName) {
      editStatus.textContent = 'Display name cannot be empty.';
      editStatus.classList.add('error-text');
      return;
    }
    saveButton.disabled = true;
    saveButton.textContent = 'Saving...';
    const { error } = await supabaseClient
      .from('profiles')
      .update({ display_name: nextName, bio: nextBio || null })
      .eq('id', currentUser.id);
    saveButton.disabled = false;
    saveButton.textContent = 'Save changes';
    if (error) {
      editStatus.textContent = 'Could not save your profile. Please try again.';
      editStatus.classList.add('error-text');
      return;
    }
    currentProfile.display_name = nextName;
    currentProfile.bio = nextBio;
    heading.textContent = nextName;
    avatar.textContent = nextName.charAt(0).toUpperCase();
    bioText.textContent = nextBio || 'No bio yet. Add a little about yourself!';
    const sidebarName = document.querySelector('.sidebar-profile strong');
    if (sidebarName) sidebarName.textContent = nextName;
    document.querySelectorAll('.sidebar-profile .avatar, .mobile-profile').forEach((element) => {
      element.textContent = nextName.charAt(0).toUpperCase();
    });
    editStatus.textContent = 'Profile updated! ✨';
    editStatus.classList.remove('error-text');
  });

  const discoverSection = makeSection('Profile discovery');
  const note = makeElement('p', 'view-note', 'Choose whether other members can find your profile by username.');
  const setting = makeElement('label', 'discoverability-setting');
  const toggle = document.createElement('input');
  toggle.type = 'checkbox';
  toggle.checked = Boolean(currentProfile?.discoverable);
  const settingText = makeElement('span', '', 'Let people find me by username');
  setting.append(toggle, settingText);
  const status = makeElement('p', 'setting-status', toggle.checked
    ? 'Your username can appear in member search. Your posts remain private.'
    : 'Your profile is hidden from member search.');
  toggle.addEventListener('change', async () => {
    toggle.disabled = true;
    await updateDiscoverability(toggle.checked, status);
    toggle.disabled = false;
  });
  discoverSection.append(note, setting, status);
  secondaryView.append(avatar, heading, handle, bioText, privacy, editSection, form, discoverSection);
}

async function loadFriendData() {
  const { data: requests, error } = await supabaseClient
    .from('friend_requests')
    .select('id, sender_id, receiver_id, status, created_at')
    .order('created_at', { ascending: false });
  if (error) throw error;

  const ids = [...new Set((requests || []).flatMap((request) => [request.sender_id, request.receiver_id]))]
    .filter((id) => id !== currentUser.id);
  let profiles = [];
  if (ids.length) {
    const result = await supabaseClient
      .from('profiles')
      .select('id, username, display_name')
      .in('id', ids);
    if (result.error) throw result.error;
    profiles = result.data || [];
  }
  return {
    requests: requests || [],
    profiles: new Map(profiles.map((profile) => [profile.id, profile]))
  };
}

function appendMemberCard(profile, results, friendData) {
  const card = makePersonCard(profile);
  const relationship = friendData.requests.find((request) =>
    (request.sender_id === currentUser.id && request.receiver_id === profile.id) ||
    (request.sender_id === profile.id && request.receiver_id === currentUser.id)
  );
  const button = makeElement('button', 'small-action-button');
  button.type = 'button';

  if (relationship?.status === 'accepted') {
    button.textContent = 'Friends ✓';
    button.disabled = true;
  } else if (relationship?.status === 'pending' && relationship.sender_id === currentUser.id) {
    button.textContent = 'Request sent';
    button.disabled = true;
  } else if (relationship?.status === 'pending') {
    button.textContent = 'Request received';
    button.disabled = true;
  } else {
    button.textContent = 'Add friend';
    button.addEventListener('click', async () => {
      button.disabled = true;
      button.textContent = 'Sending...';
      const { error: sendError } = await supabaseClient.from('friend_requests').insert({
        sender_id: currentUser.id,
        receiver_id: profile.id
      });
      if (sendError) {
        button.disabled = false;
        button.textContent = 'Try again';
        results.append(makeElement('p', 'error-text', sendError.message || 'Could not send request.'));
        return;
      }
      button.textContent = 'Request sent';
      button.disabled = true;
    });
  }
  card.append(button);
  results.append(card);
}

async function searchMembers(term, results, friendData) {
  results.replaceChildren();
  if (term.length < 3) {
    results.append(makeElement('p', 'view-note', 'Enter at least 3 characters of a username.'));
    return;
  }

  const { data, error } = await supabaseClient
    .from('profiles')
    .select('id, username, display_name')
    .eq('discoverable', true)
    .ilike('username', term + '%')
    .neq('id', currentUser.id)
    .limit(15);

  if (error) {
    results.append(makeElement('p', 'error-text', 'Search is unavailable right now. Please try again.'));
    return;
  }
  if (!data?.length) {
    results.append(makeElement('p', 'view-note', 'No discoverable profiles found. Check the username or try again later.'));
    return;
  }

  data.forEach((profile) => appendMemberCard(profile, results, friendData));
}

async function respondToFriendRequest(requestId, status, button) {
  button.disabled = true;
  button.textContent = status === 'accepted' ? 'Accepting...' : 'Declining...';
  const { error } = await supabaseClient
    .from('friend_requests')
    .update({ status })
    .eq('id', requestId)
    .eq('status', 'pending');
  if (error) {
    button.disabled = false;
    button.textContent = status === 'accepted' ? 'Accept' : 'Decline';
    window.alert(error.message || 'Could not update this request.');
    return;
  }
  await loadFriendsPage();
}

async function loadFriendsPage() {
  secondaryView.replaceChildren(makeElement('p', 'view-note', 'Loading your people...'));
  const searchSection = makeSection('Find people');
  const intro = makeElement('p', 'view-note', 'Search by username. Only members who choose to be discoverable appear here.');
  const form = makeElement('form', 'member-search-form');
  const searchInput = document.createElement('input');
  searchInput.type = 'search';
  searchInput.placeholder = 'Search username...';
  searchInput.minLength = 3;
  searchInput.maxLength = 24;
  searchInput.autocomplete = 'off';
  searchInput.setAttribute('aria-label', 'Search members by username');
  const searchButton = makeElement('button', 'primary-button', 'Search');
  searchButton.type = 'submit';
  const results = makeElement('div', 'people-list');
  form.append(searchInput, searchButton);
  searchSection.append(intro, form, results);

  secondaryView.replaceChildren(searchSection);
  let friendData;
  try {
    friendData = await loadFriendData();
  } catch (error) {
    secondaryView.append(makeElement('p', 'error-text', 'Could not load friend requests. Please refresh and try again.'));
    return;
  }

  const incoming = friendData.requests.filter((request) => request.receiver_id === currentUser.id && request.status === 'pending');
  const outgoing = friendData.requests.filter((request) => request.sender_id === currentUser.id && request.status === 'pending');
  const accepted = friendData.requests.filter((request) => request.status === 'accepted');

  const incomingSection = makeSection('Friend requests');
  if (!incoming.length) incomingSection.append(makeElement('p', 'view-note', 'No new friend requests.'));
  incoming.forEach((request) => {
    const profile = friendData.profiles.get(request.sender_id);
    if (!profile) return;
    const card = makePersonCard(profile, 'Wants to connect with you');
    const actions = makeElement('div', 'person-actions');
    const accept = makeElement('button', 'small-action-button', 'Accept');
    const decline = makeElement('button', 'small-action-button secondary-action', 'Decline');
    accept.type = decline.type = 'button';
    accept.addEventListener('click', () => respondToFriendRequest(request.id, 'accepted', accept));
    decline.addEventListener('click', () => respondToFriendRequest(request.id, 'declined', decline));
    actions.append(accept, decline);
    card.append(actions);
    incomingSection.append(card);
  });

  const outgoingSection = makeSection('Requests sent');
  if (!outgoing.length) outgoingSection.append(makeElement('p', 'view-note', 'You have no pending sent requests.'));
  outgoing.forEach((request) => {
    const profile = friendData.profiles.get(request.receiver_id);
    if (profile) outgoingSection.append(makePersonCard(profile, 'Request pending'));
  });

  const friendsSection = makeSection('Your friends');
  if (!accepted.length) friendsSection.append(makeElement('p', 'view-note', 'Your friends list will show up here when requests are accepted.'));
  accepted.forEach((request) => {
    const otherId = request.sender_id === currentUser.id ? request.receiver_id : request.sender_id;
    const profile = friendData.profiles.get(otherId);
    if (profile) {
      const card = makePersonCard(profile, 'Connected on AFTERHOURS');
      const messageButton = makeElement('button', 'small-action-button', 'Message');
      messageButton.type = 'button';
      messageButton.addEventListener('click', () => renderConversation(profile));
      card.append(messageButton);
      friendsSection.append(card);
    }
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const term = searchInput.value.trim().replace(/^@/, '').toLowerCase();
    await searchMembers(term, results, friendData);
  });

  secondaryView.append(incomingSection, outgoingSection, friendsSection);
}

async function loadExplorePage() {
  secondaryView.replaceChildren(makeElement('p', 'view-note', 'Loading discoverable members...'));
  const section = makeSection('Discover people');
  const intro = makeElement('p', 'view-note', 'Meet members who chose to be found. Only display names and usernames appear here — posts stay private.');
  const form = makeElement('form', 'member-search-form');
  const searchInput = document.createElement('input');
  searchInput.type = 'search';
  searchInput.placeholder = 'Search username...';
  searchInput.minLength = 3;
  searchInput.maxLength = 24;
  searchInput.autocomplete = 'off';
  searchInput.setAttribute('aria-label', 'Search discoverable members');
  const searchButton = makeElement('button', 'primary-button', 'Search');
  searchButton.type = 'submit';
  const results = makeElement('div', 'people-list');
  form.append(searchInput, searchButton);
  section.append(intro, form, results);
  secondaryView.replaceChildren(section);

  let friendData;
  try {
    friendData = await loadFriendData();
  } catch (error) {
    results.append(makeElement('p', 'error-text', 'Could not load your connections. Please refresh and try again.'));
    return;
  }

  const { data, error } = await supabaseClient
    .from('profiles')
    .select('id, username, display_name')
    .eq('discoverable', true)
    .neq('id', currentUser.id)
    .limit(12);

  if (error) {
    results.append(makeElement('p', 'error-text', 'Explore is unavailable right now. Please try again later.'));
  } else if (!data?.length) {
    results.append(makeElement('p', 'view-note', 'No one new to discover yet. Try again later!'));
  } else {
    data.forEach((profile) => appendMemberCard(profile, results, friendData));
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const term = searchInput.value.trim().replace(/^@/, '').toLowerCase();
    await searchMembers(term, results, friendData);
  });
}

function showPage(page) {
  navLinks.forEach((link) => {
    const active = link.getAttribute('href') === '#' + page;
    link.classList.toggle('active', active);
    if (active) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });

  const isHome = page === 'home';
  homeSections.forEach((section) => { section.hidden = !isHome; });
  secondaryView.hidden = isHome;

  if (isHome) {
    topbar.querySelector('h1').textContent = 'Your feed';
    return;
  }

  topbar.querySelector('h1').textContent =
    page === 'profile' ? 'Your profile' : page === 'friends' ? 'Friends' : 'Explore';

  if (page === 'profile') renderProfilePage();
  else if (page === 'friends') loadFriendsPage();
  else if (page === 'trending') loadExplorePage();
}

navLinks.forEach((link) => {
  link.addEventListener('click', (event) => {
    event.preventDefault();
    showPage(link.getAttribute('href').slice(1));
  });
});
