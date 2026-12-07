const feed = document.getElementById('feed');
const input = document.getElementById('postText');
const publishButton = document.getElementById('publishPost');
const charCount = document.getElementById('charCount');
const maxLength = 280;

const starterPosts = [
  {name:'Maya R.',initial:'M',avatar:'avatar-pink',time:'12 min ago',text:'tiny appreciation post for people who make ordinary days feel a little less ordinary 🫶',likes:12,comments:3},
  {name:'Jordan Lee',initial:'J',avatar:'avatar-blue',time:'28 min ago',text:'currently listening to the same 3 songs on repeat. no i will not be taking questions 🎧',likes:8,comments:2},
  {name:'Alex Morgan',initial:'A',avatar:'avatar-orange',time:'1 hr ago',text:'weekend plans: absolutely no plans. that is the plan.',likes:5,comments:1}
];

function createPost({name='You',initial='Y',avatar='avatar-purple',time='just now',text,likes=0,comments=0}) {
  const article = document.createElement('article');
  article.className = 'post-card';

  const header = document.createElement('div');
  header.className = 'post-header';
  const avatarEl = document.createElement('div');
  avatarEl.className = 'avatar ' + avatar;
  avatarEl.textContent = initial;
  const author = document.createElement('div');
  author.className = 'post-author';
  const authorName = document.createElement('strong');
  authorName.textContent = name;
  const timestamp = document.createElement('small');
  timestamp.textContent = time;
  author.append(authorName,timestamp);
  const menu = document.createElement('span');
  menu.className = 'post-menu';
  menu.textContent = '•••';
  header.append(avatarEl,author,menu);

  const body = document.createElement('p');
  body.className = 'post-body';
  body.textContent = text;

  const actions = document.createElement('div');
  actions.className = 'post-actions';
  const like = document.createElement('button');
  like.className = 'action-button';
  like.type = 'button';
  like.textContent = '♡ Like · ' + likes;
  like.setAttribute('aria-pressed','false');
  let liked = false;
  like.addEventListener('click',() => {
    liked = !liked;
    like.classList.toggle('liked',liked);
    like.setAttribute('aria-pressed',String(liked));
    like.textContent = (liked ? '♥ Unlike · ' : '♡ Like · ') + (likes + (liked ? 1 : 0));
  });
  const comment = document.createElement('button');
  comment.className = 'action-button';
  comment.type = 'button';
  comment.textContent = '◯ Comment · ' + comments;
  comment.addEventListener('click',() => {
    const reply = window.prompt('Write a comment');
    if (reply && reply.trim()) {
      comment.textContent = '◯ Comment · ' + (++comments);
    }
  });
  actions.append(like,comment);
  article.append(header,body,actions);
  feed.prepend(article);
}

starterPosts.slice().reverse().forEach(post => createPost(post));

input.addEventListener('input',() => {
  const remaining = maxLength - input.value.length;
  charCount.textContent = remaining + ' characters left';
  charCount.style.color = remaining < 30 ? '#c26b7e' : '';
});

function publishPost() {
  const text = input.value.trim();
  if (!text) {
    input.focus();
    return;
  }
  createPost({text, name:'You', initial:'Y', avatar:'avatar-purple'});
  input.value = '';
  charCount.textContent = maxLength + ' characters left';
  charCount.style.color = '';
}
publishButton.addEventListener('click',publishPost);
input.addEventListener('keydown',event => {
  if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') publishPost();
});
