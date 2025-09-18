
    // --- Utilities ---
    const $ = sel => document.querySelector(sel);
    const qs = sel => Array.from(document.querySelectorAll(sel));

    // --- Storage ---
    const STORAGE_KEY = 'smart-todo-v1';
    function load(){ try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]') } catch(e){ return [] } }
    function save(tasks){ localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks)); }

    // --- App state ---
    let tasks = load();
    let filter = 'all';

    // --- DOM ---
    const listEl = $('#list');
    const addForm = $('#addForm');
    const newTaskInput = $('#newTask');
    const priorityInput = $('#priority');
    const dueDateInput = $('#dueDate');
    const countEl = $('#count');

    // --- Render ---
    function render(){
      listEl.innerHTML = '';
      const visible = tasks.filter(t => {
        if(filter === 'all') return true;
        if(filter === 'active') return !t.done;
        if(filter === 'completed') return t.done;
      });

      visible.forEach((t, idx) => {
        const tpl = document.getElementById('taskTpl');
        const node = tpl.content.firstElementChild.cloneNode(true);
        node.dataset.id = t.id;
        const chk = node.querySelector('.checkbox');
        const title = node.querySelector('.title');
        const pr = node.querySelector('.priority');
        const due = node.querySelector('.due');

        title.textContent = t.text;
        title.setAttribute('aria-label', 'Task: '+t.text);
        pr.textContent = t.priority === 'high' ? 'High' : t.priority === 'medium' ? 'Medium' : 'Low';
        due.textContent = t.due ? new Date(t.due).toLocaleDateString() : '';

        if(t.done) node.classList.add('completed');
        if(t.priority === 'high') pr.style.borderLeft = '4px solid var(--danger)';
        if(t.priority === 'medium') pr.style.borderLeft = '4px solid var(--accent)';
        if(t.priority === 'low') pr.style.borderLeft = '4px solid rgba(255,255,255,0.03)';

        // checkbox click
        chk.addEventListener('click', () => toggleDone(t.id));
        chk.addEventListener('keydown', e => { if(e.key==='Enter' || e.key===' ') { e.preventDefault(); toggleDone(t.id) } });

        // edit / delete
        node.querySelector('.deleteBtn').addEventListener('click', () => { removeTask(t.id); });
        node.querySelector('.editBtn').addEventListener('click', () => { startEdit(node, t.id) });

        // editable by double click
        title.addEventListener('dblclick', () => startEdit(node, t.id));

        // keyboard: Enter while focused on title -> save
        title.addEventListener('keydown', (e) => {
          if(e.key === 'Enter'){
            e.preventDefault(); finishEdit(node, t.id);
            title.blur();
          }
        });

        // drag handlers
        node.addEventListener('dragstart', dragStart);
        node.addEventListener('dragend', dragEnd);
        node.addEventListener('dragover', dragOver);
        node.addEventListener('drop', drop);

        listEl.appendChild(node);
      });

      countEl.textContent = tasks.length;
      save(tasks);
    }

    // --- Task actions ---
    function addTask(text, priority='medium', due=''){ if(!text || !text.trim()) return; const t = { id: Date.now().toString(36)+Math.random().toString(36).slice(2,6), text:text.trim(), priority, due, done:false }; tasks.unshift(t); render(); }
    function removeTask(id){ tasks = tasks.filter(t => t.id !== id); render(); }
    function toggleDone(id){ tasks = tasks.map(t => t.id === id ? {...t, done: !t.done} : t); render(); }

    function startEdit(node, id){ const title = node.querySelector('.title'); title.contentEditable = 'true'; title.focus(); // place cursor at end
      const range = document.createRange(); range.selectNodeContents(title); range.collapse(false); const sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(range);
    }
    function finishEdit(node, id){ const title = node.querySelector('.title'); const text = title.textContent.trim(); if(!text){ removeTask(id); return; } tasks = tasks.map(t => t.id === id ? {...t, text} : t); title.contentEditable = 'false'; render(); }

    // --- Filters ---
    qs('.filters button').forEach(btn => btn.addEventListener('click', ()=>{
      qs('.filters button').forEach(b=>b.classList.remove('active'));
      btn.classList.add('active'); filter = btn.dataset.filter; render();
    }));

    // --- Form submit ---
    addForm.addEventListener('submit', e => {
      e.preventDefault(); addTask(newTaskInput.value, priorityInput.value, dueDateInput.value); newTaskInput.value=''; dueDateInput.value=''; newTaskInput.focus();
    });

    // --- Clear completed ---
    $('#clearCompleted').addEventListener('click', ()=>{ tasks = tasks.filter(t => !t.done); render(); });

    // --- Export / Import ---
    $('#exportBtn').addEventListener('click', ()=>{
      const data = JSON.stringify(tasks, null, 2);
      const blob = new Blob([data], {type:'application/json'});
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url; a.download = 'tasks.json'; a.click(); URL.revokeObjectURL(url);
    });
    $('#importBtn').addEventListener('click', ()=>$('#fileInput').click());
    $('#fileInput').addEventListener('change', (e)=>{
      const f = e.target.files[0]; if(!f) return; const reader = new FileReader(); reader.onload = () => {
        try{ const data = JSON.parse(reader.result); if(Array.isArray(data)){ tasks = data; render(); } else alert('Invalid file'); } catch(err){ alert('Could not parse JSON') }
      }; reader.readAsText(f);
    });

    // --- Drag & drop reordering ---
    let dragId = null;
    function dragStart(e){ this.classList.add('dragging'); dragId = this.dataset.id; e.dataTransfer?.setData('text/plain', dragId); }
    function dragEnd(){ this.classList.remove('dragging'); dragId = null; }
    function dragOver(e){ e.preventDefault(); const target = e.currentTarget; const after = getDragAfterElement(e.clientY, target); if(after==null) target.parentNode.appendChild(document.querySelector(`[data-id="${dragId}"]`)); else target.parentNode.insertBefore(document.querySelector(`[data-id="${dragId}"]`), after); }
    function drop(e){ e.preventDefault(); // update tasks order based on DOM
      const ids = Array.from(listEl.children).map(li=>li.dataset.id);
      tasks = ids.map(id => tasks.find(t=>t.id===id)).filter(Boolean);
      save(tasks);
    }

    function getDragAfterElement(y, element){ const draggableElements = [...listEl.querySelectorAll('.task:not(.dragging)')]; for(const child of draggableElements){ const box = child.getBoundingClientRect(); if(y < box.top + box.height/2) return child; } return null; }

    // --- Helpers to remove whitespace, seed sample items if empty ---
    if(tasks.length===0){ tasks = [ {id:'s1', text:'Welcome — try adding tasks!', priority:'medium', due:'', done:false }, {id:'s2', text:'Double-click a task to edit', priority:'low', due:'', done:false } ]; save(tasks); }

    // --- Keyboard shortcuts ---
    document.addEventListener('keydown', (e)=>{
      if((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k'){ e.preventDefault(); newTaskInput.focus(); }
      if(e.key === 'Escape') { newTaskInput.value=''; newTaskInput.blur(); }
    });

    // initial render
    render();
