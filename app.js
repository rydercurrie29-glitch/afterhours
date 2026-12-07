const feed=document.getElementById('feed');
const input=document.getElementById('postText');
function addPost(text,name='You'){const article=document.createElement('article');article.className='post';const author=document.createElement('small');author.textContent=name+' · just now';const body=document.createElement('div');body.textContent=text;article.append(author,body);feed.prepend(article)}
document.getElementById('publishPost').addEventListener('click',()=>{const text=input.value.trim();if(!text)return;addPost(text);input.value='';});
addPost('tiny appreciation post for people who make ordinary days feel a little less ordinary 🫶','Maya R.');
addPost('currently listening to the same 3 songs on repeat. no i will not be taking questions 🎧','Jordan Lee');
addPost('What is one tiny thing that made your day better?','AFTERHOURS daily question');