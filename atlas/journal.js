(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const dialog = $('comments-dialog');
  const form = $('comment-form');
  const message = $('comment-message');
  const name = $('comment-name');
  const list = $('comment-list');
  const more = $('more-comments');
  const like = $('like-trip');
  const feedback = $('comment-feedback');
  const dateFormat = new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
  });
  let liked = false;
  let busy = false;
  let requestId;
  let cursor;

  async function api(path = '', method = 'GET', body) {
    const response = await fetch('/api/journal' + path, {
      method, headers: { 'X-Journal': '1', 'Content-Type': 'application/json' },
      body: JSON.stringify(body), signal: AbortSignal.timeout(15000)
    });
    const data = response.headers.get('content-type')?.includes('application/json')
      ? await response.json() : null;
    if (!response.ok) throw new Error(data?.error || '请求失败，请重试。');
    return data;
  }

  function showLikes(data) {
    liked = data.liked;
    like.setAttribute('aria-pressed', String(liked));
    $('like-label').textContent = liked ? '已赞' : '点赞';
    $('like-count').textContent = data.likes;
  }

  function setCount(count) {
    $('comment-count').textContent = count;
    $('comment-total').textContent = '全部评论（' + count + '）';
  }

  async function loadSummary() {
    like.disabled = true;
    try {
      const summary = await api();
      showLikes(summary);
      setCount(summary.comments);
      $('like-feedback').textContent = '';
    } catch {
      $('like-feedback').textContent = '互动加载失败，点击点赞重试';
    } finally {
      like.disabled = false;
    }
  }
  const initial = loadSummary();

  like.addEventListener('click', async () => {
    if (!$('like-count').textContent) return loadSummary();
    like.disabled = true;
    try {
      showLikes(await api('/like', 'PUT', { liked: !liked }));
      $('like-feedback').textContent = '';
    } catch (error) {
      $('like-feedback').textContent = error instanceof TypeError ? '网络异常，请重试。' : error.message;
    } finally {
      like.disabled = false;
    }
  });

  function element(tag, text) {
    const node = document.createElement(tag);
    node.textContent = text;
    return node;
  }

  function renderComment(item) {
    const row = document.createElement('article');
    const heading = document.createElement('div');
    const time = element('time', dateFormat.format(new Date(item.createdAt)));
    time.dateTime = item.createdAt;
    heading.append(element('strong', item.nickname), time);
    if (item.mine) {
      const remove = element('button', '删除');
      const cancel = element('button', '取消');
      const confirm = element('button', '确认删除');
      remove.addEventListener('click', () => {
        if (busy) return;
        remove.replaceWith(cancel, confirm);
        cancel.focus();
      });
      cancel.addEventListener('click', () => {
        cancel.replaceWith(remove);
        confirm.remove();
        remove.focus();
      });
      confirm.addEventListener('click', () => {
        updateComments(async () => {
          await api('/comments/' + item.id, 'DELETE');
          row.remove();
          setCount(Math.max(0, Number($('comment-count').textContent) - 1));
          return '留言已删除。';
        });
      });
      heading.append(remove);
    }
    row.append(heading, element('p', item.message));
    return row;
  }

  function updateForm() {
    $('remaining').textContent = message.value.length + ' / 500';
    $('submit-comment').disabled = busy || !message.value.trim();
  }

  async function updateComments(change, append = false) {
    if (busy) return;
    busy = true;
    feedback.textContent = change ? '正在提交…' : '正在加载评论…';
    $('refresh-comments').disabled = more.disabled = true;
    updateForm();
    let success = '';
    try {
      await initial;
      if (change) success = await change();
      const data = await api('/comments' + (append ? '?before=' + cursor : ''));
      feedback.textContent = success;
      if (!append) list.replaceChildren();
      list.append(...data.items.map(renderComment));
      if (!data.comments) list.append(element('p', '还没有留言，来写下第一条吧。'));
      setCount(data.comments);
      cursor = data.items.at(-1)?.id;
      more.hidden = !data.more;
    } catch (error) {
      const detail = error instanceof TypeError || error.name === 'TimeoutError'
        ? '连接超时或网络异常，请重试。' : error.message;
      feedback.textContent = success ? success + '请刷新评论列表。' : detail;
    } finally {
      busy = false;
      $('refresh-comments').disabled = more.disabled = false;
      updateForm();
    }
  }

  form.addEventListener('input', () => {
    requestId = null;
    updateForm();
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (busy || !message.value.trim()) return;
    requestId ??= crypto.randomUUID().replaceAll('-', '');
    const payload = { nickname: name.value, message: message.value, requestId };
    updateComments(async () => {
      await api('/comments', 'POST', payload);
      if (requestId === payload.requestId) {
        message.value = '';
        requestId = null;
      }
      return '评论已发布。';
    });
  });

  $('show-comments').addEventListener('click', () => {
    dialog.showModal();
    dialog.scrollTop = 0;
    updateComments();
  });
  dialog.querySelector('.dialog-close').addEventListener('click', () => dialog.close());
  $('refresh-comments').addEventListener('click', () => updateComments());
  more.addEventListener('click', () => updateComments(null, true));
})();
