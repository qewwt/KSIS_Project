/**
 * Главный модуль клиентского приложения.
 * Навигация, список заметок, полноэкранный rich-text редактор.
 */
document.addEventListener('DOMContentLoaded', () => {

    // ===== Элементы DOM =====
    const $header         = document.getElementById('header');
    const $pageLogin      = document.getElementById('page-login');
    const $pageRegister   = document.getElementById('page-register');
    const $pageNotes      = document.getElementById('page-notes');
    const $pageEditor     = document.getElementById('page-editor');
    const $userDisplay    = document.getElementById('user-display');
    const $notesContainer = document.getElementById('notes-container');
    const $searchInput    = document.getElementById('search-input');
    const $groupCheck     = document.getElementById('group-by-category');
    const $categoryList   = document.getElementById('category-list');
    const $confirmOverlay = document.getElementById('confirm-overlay');

    const $editorTitle    = document.getElementById('editor-title');
    const $editorContent  = document.getElementById('editor-content');
    const $editorCategory = document.getElementById('editor-category');
    const $editorSave     = document.getElementById('editor-save');
    const $editorBack     = document.getElementById('editor-back');
    const $saveStatus     = document.getElementById('editor-save-status');

    let currentUser = null;
    let categories = [];
    let activeCategory = 'all';
    let deleteNoteId = null;
    let searchTimeout = null;
    let editingNoteId = null;

    // ===== Навигация =====
    function showPage(page) {
        [$pageLogin, $pageRegister, $pageNotes, $pageEditor].forEach(p => p.classList.add('hidden'));
        page.classList.remove('hidden');
        $header.classList.toggle('hidden', page !== $pageNotes);
    }

    // ===== Авторизация =====
    async function checkAuth() {
        const res = await API.me();
        if (res.ok) {
            currentUser = res.data.user;
            $userDisplay.textContent = currentUser;
            showPage($pageNotes);
            await loadCategories();
            await loadNotes();
        } else {
            showPage($pageLogin);
        }
    }

    document.getElementById('go-register').addEventListener('click', e => { e.preventDefault(); showPage($pageRegister); });
    document.getElementById('go-login').addEventListener('click', e => { e.preventDefault(); showPage($pageLogin); });

    document.getElementById('form-login').addEventListener('submit', async e => {
        e.preventDefault();
        const errEl = document.getElementById('login-error');
        errEl.classList.add('hidden');
        const res = await API.login(
            document.getElementById('login-username').value.trim(),
            document.getElementById('login-password').value
        );
        if (res.ok) {
            currentUser = res.data.user;
            $userDisplay.textContent = currentUser;
            showPage($pageNotes);
            await loadCategories();
            await loadNotes();
        } else {
            errEl.textContent = res.data.error || 'Ошибка входа';
            errEl.classList.remove('hidden');
        }
    });

    document.getElementById('form-register').addEventListener('submit', async e => {
        e.preventDefault();
        const errEl = document.getElementById('register-error');
        errEl.classList.add('hidden');
        const res = await API.register(
            document.getElementById('reg-username').value.trim(),
            document.getElementById('reg-password').value
        );
        if (res.ok) {
            currentUser = res.data.user;
            $userDisplay.textContent = currentUser;
            showPage($pageNotes);
            await loadCategories();
            await loadNotes();
        } else {
            errEl.textContent = res.data.error || 'Ошибка регистрации';
            errEl.classList.remove('hidden');
        }
    });

    document.getElementById('btn-logout').addEventListener('click', async () => {
        await API.logout();
        currentUser = null;
        showPage($pageLogin);
    });

    // ===== Категории =====
    async function loadCategories() {
        const res = await API.getCategories();
        if (!res.ok) return;
        categories = res.data.categories || [];
        renderCategories();
        renderEditorCategorySelect();
    }

    function renderCategories() {
        $categoryList.innerHTML = '<li class="category-item' +
            (activeCategory === 'all' ? ' active' : '') + '" data-id="all">Все заметки</li>';
        categories.forEach(cat => {
            const li = document.createElement('li');
            li.className = 'category-item' + (activeCategory == cat.id ? ' active' : '');
            li.dataset.id = cat.id;
            li.innerHTML = `<span>${esc(cat.name)}</span>
                <span class="cat-actions">
                    <button class="cat-btn cat-rename" title="Переименовать">✏️</button>
                    <button class="cat-btn cat-delete" title="Удалить">🗑️</button>
                </span>`;
            $categoryList.appendChild(li);
        });
    }

    function renderEditorCategorySelect() {
        $editorCategory.innerHTML = '<option value="">Без категории</option>';
        categories.forEach(cat => {
            const opt = document.createElement('option');
            opt.value = cat.id;
            opt.textContent = cat.name;
            $editorCategory.appendChild(opt);
        });
    }

    $categoryList.addEventListener('click', async e => {
        const li = e.target.closest('.category-item');
        if (!li) return;
        if (e.target.closest('.cat-rename')) {
            const cat = categories.find(c => c.id == li.dataset.id);
            if (!cat) return;
            const newName = prompt('Новое название:', cat.name);
            if (newName && newName.trim()) {
                await API.updateCategory(li.dataset.id, newName.trim());
                await loadCategories(); await loadNotes();
            }
            return;
        }
        if (e.target.closest('.cat-delete')) {
            if (confirm('Удалить категорию?')) {
                await API.deleteCategory(li.dataset.id);
                if (activeCategory == li.dataset.id) activeCategory = 'all';
                await loadCategories(); await loadNotes();
            }
            return;
        }
        activeCategory = li.dataset.id === 'all' ? 'all' : parseInt(li.dataset.id);
        renderCategories(); await loadNotes();
    });

    document.getElementById('btn-add-category').addEventListener('click', async () => {
        const input = document.getElementById('new-category-name');
        const name = input.value.trim();
        if (!name) return;
        const res = await API.createCategory(name);
        if (res.ok) { input.value = ''; await loadCategories(); }
        else alert(res.data.error || 'Ошибка');
    });
    document.getElementById('new-category-name').addEventListener('keydown', e => {
        if (e.key === 'Enter') { e.preventDefault(); document.getElementById('btn-add-category').click(); }
    });

    // ===== Заметки =====
    async function loadNotes() {
        const params = {};
        const search = $searchInput.value.trim();
        if (search) params.q = search;
        if (activeCategory !== 'all') params.category_id = activeCategory;
        if ($groupCheck.checked) params.group_by = 'category';
        const res = await API.getNotes(params);
        if (!res.ok) { $notesContainer.innerHTML = '<p class="empty-msg">Ошибка загрузки</p>'; return; }
        if (res.data.grouped) renderGrouped(res.data.grouped);
        else renderNotes(res.data.notes || []);
    }

    function renderNotes(notes) {
        if (!notes.length) { $notesContainer.innerHTML = '<p class="empty-msg">Заметок пока нет. Создайте первую!</p>'; return; }
        $notesContainer.innerHTML = '<div class="notes-grid">' + notes.map(noteCardHtml).join('') + '</div>';
    }

    function renderGrouped(grouped) {
        const keys = Object.keys(grouped);
        if (!keys.length) { $notesContainer.innerHTML = '<p class="empty-msg">Заметок пока нет.</p>'; return; }
        let html = '';
        keys.forEach(name => {
            html += `<div class="group-section"><div class="group-title">${esc(name)}</div>
                <div class="notes-grid">${grouped[name].map(noteCardHtml).join('')}</div></div>`;
        });
        $notesContainer.innerHTML = html;
    }

    function getPreview(html) {
        const d = document.createElement('div'); d.innerHTML = html || '';
        return (d.textContent || '').substring(0, 200);
    }

    function noteCardHtml(n) {
        return `<div class="note-card" data-id="${n.id}">
            <div class="note-card-actions">
                <button class="note-action-btn edit" title="Редактировать">✏️</button>
                <button class="note-action-btn delete" title="Удалить">🗑️</button>
            </div>
            <div class="note-card-title">${esc(n.title)}</div>
            <div class="note-card-text">${esc(getPreview(n.text))}</div>
            <div class="note-card-meta"><span>${n.updated_at}</span>
                ${n.category_name ? '<span class="note-card-category">' + esc(n.category_name) + '</span>' : ''}
            </div></div>`;
    }

    $searchInput.addEventListener('input', () => { clearTimeout(searchTimeout); searchTimeout = setTimeout(loadNotes, 300); });
    $groupCheck.addEventListener('change', loadNotes);

    $notesContainer.addEventListener('click', e => {
        const card = e.target.closest('.note-card');
        if (!card) return;
        const id = parseInt(card.dataset.id);
        if (e.target.closest('.note-action-btn.delete')) { deleteNoteId = id; $confirmOverlay.classList.remove('hidden'); return; }
        openEditor(id);
    });

    document.getElementById('btn-new-note').addEventListener('click', () => openEditor(null));
    document.getElementById('confirm-cancel').addEventListener('click', () => { $confirmOverlay.classList.add('hidden'); deleteNoteId = null; });
    document.getElementById('confirm-delete').addEventListener('click', async () => {
        if (deleteNoteId) { await API.deleteNote(deleteNoteId); deleteNoteId = null; $confirmOverlay.classList.add('hidden'); await loadNotes(); }
    });
    $confirmOverlay.addEventListener('click', e => { if (e.target === $confirmOverlay) { $confirmOverlay.classList.add('hidden'); deleteNoteId = null; } });

    // ===============================================================
    // ПОЛНОЭКРАННЫЙ РЕДАКТОР
    // ===============================================================

    async function openEditor(noteId) {
        editingNoteId = noteId;
        $editorTitle.value = '';
        $editorContent.innerHTML = '';
        $editorCategory.value = '';
        $saveStatus.textContent = '';
        renderEditorCategorySelect();

        if (noteId) {
            const res = await API.getNote(noteId);
            if (res.ok) {
                const note = res.data.note;
                $editorTitle.value = note.title;
                $editorContent.innerHTML = note.text || '';
                $editorCategory.value = note.category_id || '';
            }
        }
        showPage($pageEditor);
        $editorTitle.focus();
        // Перепривязываем чекбоксы после загрузки HTML
        rebindCheckboxes();
    }

    $editorBack.addEventListener('click', async () => { showPage($pageNotes); await loadNotes(); });
    $editorSave.addEventListener('click', saveNote);

    async function saveNote() {
        const title = $editorTitle.value.trim();
        if (!title) { $editorTitle.focus(); $saveStatus.textContent = 'Введите заголовок'; $saveStatus.style.color = '#ef4444'; return; }
        const text = $editorContent.innerHTML;
        const catId = $editorCategory.value ? parseInt($editorCategory.value) : null;
        let res;
        if (editingNoteId) res = await API.updateNote(editingNoteId, { title, text, category_id: catId });
        else res = await API.createNote({ title, text, category_id: catId });
        if (res.ok) {
            if (!editingNoteId && res.data.note) editingNoteId = res.data.note.id;
            $saveStatus.textContent = 'Сохранено ✓'; $saveStatus.style.color = '#22c55e';
            setTimeout(() => { $saveStatus.textContent = ''; }, 2000);
        } else { $saveStatus.textContent = res.data.error || 'Ошибка'; $saveStatus.style.color = '#ef4444'; }
    }

    document.addEventListener('keydown', e => {
        if ((e.ctrlKey || e.metaKey) && e.key === 's' && !$pageEditor.classList.contains('hidden')) { e.preventDefault(); saveNote(); }
    });

    // ===============================================================
    // ТУЛБАР
    // ===============================================================

    // Сохранение/восстановление выделения текста при клике по элементам тулбара
    let savedRange = null;
    function saveSelection() {
        const sel = window.getSelection();
        if (sel.rangeCount > 0) savedRange = sel.getRangeAt(0).cloneRange();
    }
    function restoreSelection() {
        if (savedRange) {
            const sel = window.getSelection();
            sel.removeAllRanges();
            sel.addRange(savedRange);
        }
    }

    document.querySelectorAll('.tb-btn[data-cmd]').forEach(btn => {
        btn.addEventListener('mousedown', e => {
            e.preventDefault();
            saveSelection();
        });
        btn.addEventListener('click', () => {
            restoreSelection();
            document.execCommand(btn.dataset.cmd, false, null);
            $editorContent.focus();
            updateToolbarState();
        });
    });

    // Тип текста (h1, h2, h3, p) — НЕ блокируем mousedown, иначе select не откроется
    const $blockType = document.getElementById('tb-block-type');
    $blockType.addEventListener('focus', saveSelection);
    $blockType.addEventListener('change', () => {
        restoreSelection();
        document.execCommand('formatBlock', false, '<' + $blockType.value + '>');
        $editorContent.focus();
    });

    // Размер шрифта
    const $fontSize = document.getElementById('tb-font-size');
    $fontSize.addEventListener('focus', saveSelection);
    $fontSize.addEventListener('change', () => {
        restoreSelection();
        if ($fontSize.value) document.execCommand('fontSize', false, $fontSize.value);
        $fontSize.value = '';
        $editorContent.focus();
    });

    // ===============================================================
    // ПАЛИТРА ЦВЕТОВ (стиль Word: split-кнопка + dropdown)
    // ===============================================================

    const PALETTE_COLORS = [
        // Ряд 1 — тёмные
        '#000000','#434343','#666666','#999999','#b7b7b7','#cccccc','#d9d9d9','#ffffff',
        // Ряд 2 — яркие
        '#ff0000','#ff9900','#ffff00','#00ff00','#00ffff','#0000ff','#9900ff','#ff00ff',
        // Ряд 3 — приглушённые
        '#f4cccc','#fce5cd','#fff2cc','#d9ead3','#d0e0e3','#cfe2f3','#d9d2e9','#ead1dc',
        // Ряд 4 — средние
        '#ea9999','#f9cb9c','#ffe599','#b6d7a8','#a2c4c9','#9fc5e8','#b4a7d6','#d5a6bd',
        // Ряд 5 — насыщенные
        '#e06666','#f6b26b','#ffd966','#93c47d','#76a5af','#6fa8dc','#8e7cc3','#c27ba0',
        // Ряд 6 — глубокие
        '#cc0000','#e69138','#f1c232','#6aa84f','#45818e','#3d85c6','#674ea7','#a64d79',
        // Ряд 7 — тёмные насыщенные
        '#990000','#b45f06','#bf9000','#38761d','#134f5c','#0b5394','#351c75','#741b47'
    ];

    let currentTextColor = '#000000';
    let currentBgColor = '#ffff00';

    // Создание палитры внутри dropdown-контейнера
    function buildPalette(container, type) {
        const noColorLabel = type === 'text' ? 'Автоматический' : 'Без выделения';
        const resetColor = type === 'text' ? '#000000' : null;
        let html = `<button class="tb-palette-nocolor" data-color="${resetColor || ''}" data-type="${type}">`
            + `<span class="tb-palette-nocolor-box"></span> ${noColorLabel}</button>`;
        html += '<div class="tb-palette-label">Цвета темы</div><div class="tb-palette-grid">';
        PALETTE_COLORS.forEach(c => {
            html += `<button class="tb-palette-swatch" style="background:${c}" data-color="${c}" data-type="${type}" title="${c}"></button>`;
        });
        html += '</div>';
        container.innerHTML = html;
    }

    const $textPalette = document.getElementById('tb-text-palette');
    const $bgPalette   = document.getElementById('tb-bg-palette');
    buildPalette($textPalette, 'text');
    buildPalette($bgPalette, 'bg');

    // Открытие/закрытие палитры
    function closePalettes() {
        document.querySelectorAll('.tb-palette.open').forEach(p => p.classList.remove('open'));
    }

    function togglePalette(palette) {
        const isOpen = palette.classList.contains('open');
        closePalettes();
        if (!isOpen) palette.classList.add('open');
    }

    // Стрелочки открывают палитру
    document.getElementById('tb-text-color-arrow').addEventListener('mousedown', e => { e.preventDefault(); saveSelection(); });
    document.getElementById('tb-text-color-arrow').addEventListener('click', e => {
        e.stopPropagation();
        togglePalette($textPalette);
    });

    document.getElementById('tb-bg-color-arrow').addEventListener('mousedown', e => { e.preventDefault(); saveSelection(); });
    document.getElementById('tb-bg-color-arrow').addEventListener('click', e => {
        e.stopPropagation();
        togglePalette($bgPalette);
    });

    // Основная кнопка — применяет запомненный цвет
    const $textColorBtn = document.getElementById('tb-text-color-btn');
    const $bgColorBtn   = document.getElementById('tb-bg-color-btn');

    $textColorBtn.addEventListener('mousedown', e => { e.preventDefault(); saveSelection(); });
    $textColorBtn.addEventListener('click', () => {
        closePalettes();
        applyTextColor(currentTextColor);
    });

    $bgColorBtn.addEventListener('mousedown', e => { e.preventDefault(); saveSelection(); });
    $bgColorBtn.addEventListener('click', () => {
        closePalettes();
        applyBgColor(currentBgColor);
    });

    // Применение цветов
    function applyTextColor(color) {
        restoreSelection();
        document.execCommand('foreColor', false, color);
        $editorContent.focus();
    }

    function applyBgColor(color) {
        restoreSelection();
        if (color) {
            document.execCommand('hiliteColor', false, color);
        } else {
            document.execCommand('hiliteColor', false, 'transparent');
        }
        $editorContent.focus();
    }

    // Обновление индикатора цвета на кнопке
    function updateColorIndicator(type, color) {
        if (type === 'text') {
            currentTextColor = color || '#000000';
            $textColorBtn.querySelector('.tb-color-bar').style.background = currentTextColor;
        } else {
            currentBgColor = color || null;
            $bgColorBtn.querySelector('.tb-color-bar').style.background = color || 'transparent';
        }
    }

    // Обработчики кликов по квадратикам палитры
    function handlePaletteClick(e) {
        const swatch = e.target.closest('[data-color]');
        if (!swatch) return;
        e.preventDefault();
        e.stopPropagation();
        const color = swatch.dataset.color;
        const type  = swatch.dataset.type;

        if (type === 'text') {
            updateColorIndicator('text', color || '#000000');
            applyTextColor(currentTextColor);
        } else {
            updateColorIndicator('bg', color || null);
            applyBgColor(currentBgColor);
        }
        closePalettes();
    }

    // mousedown на палитре — не теряем выделение
    $textPalette.addEventListener('mousedown', e => e.preventDefault());
    $bgPalette.addEventListener('mousedown', e => e.preventDefault());
    $textPalette.addEventListener('click', handlePaletteClick);
    $bgPalette.addEventListener('click', handlePaletteClick);

    // Закрыть палитру при клике вне
    document.addEventListener('click', e => {
        if (!e.target.closest('.tb-split-color')) closePalettes();
    });

    document.getElementById('tb-hr').addEventListener('mousedown', e => e.preventDefault());
    document.getElementById('tb-hr').addEventListener('click', () => {
        document.execCommand('insertHorizontalRule'); $editorContent.focus();
    });

    // ===============================================================
    // ЧЕКЛИСТ — label/checkbox подход (без вложенного contenteditable)
    //
    // Каждый пункт чеклиста — это <label class="checklist-item">
    //   <input type="checkbox">
    //   <span class="checklist-text">текст</span>
    // </label>
    //
    // Пользователь печатает прямо в contenteditable, а Enter/Backspace
    // перехватываются на уровне editor-content.
    // ===============================================================

    document.getElementById('tb-checklist').addEventListener('mousedown', e => e.preventDefault());
    document.getElementById('tb-checklist').addEventListener('click', () => {
        // Вставляем HTML чеклиста через execCommand для корректной позиции
        const html = '<div class="checklist-item"><input type="checkbox"><span class="checklist-text">&#8203;</span></div>';
        document.execCommand('insertHTML', false, html);

        // Фокус в текст
        requestAnimationFrame(() => {
            const items = $editorContent.querySelectorAll('.checklist-item');
            const last = items[items.length - 1];
            if (last) {
                const span = last.querySelector('.checklist-text');
                if (span) setCursorEnd(span);
            }
            rebindCheckboxes();
        });
    });

    // Глобальный перехват Enter внутри checklist-item
    $editorContent.addEventListener('keydown', e => {
        const sel = window.getSelection();
        if (!sel.anchorNode) return;
        const node = sel.anchorNode.nodeType === 3 ? sel.anchorNode.parentElement : sel.anchorNode;
        const item = node ? node.closest('.checklist-item') : null;
        if (!item) return;

        if (e.key === 'Enter') {
            e.preventDefault();
            // Вставляем новый пункт после текущего
            const newItem = document.createElement('div');
            newItem.className = 'checklist-item';
            newItem.innerHTML = '<input type="checkbox"><span class="checklist-text">&#8203;</span>';
            item.after(newItem);
            rebindCheckboxes();
            const span = newItem.querySelector('.checklist-text');
            if (span) setCursorStart(span);
        }

        if (e.key === 'Backspace') {
            const span = item.querySelector('.checklist-text');
            const text = span ? span.textContent.replace(/\u200B/g, '') : '';
            if (text === '') {
                e.preventDefault();
                const prev = item.previousElementSibling;
                item.remove();
                if (prev && prev.classList.contains('checklist-item')) {
                    const ps = prev.querySelector('.checklist-text');
                    if (ps) setCursorEnd(ps);
                } else {
                    $editorContent.focus();
                }
            }
        }
    });

    // Делегированный обработчик для чекбоксов
    $editorContent.addEventListener('change', e => {
        if (e.target.type === 'checkbox') {
            const item = e.target.closest('.checklist-item');
            if (item) item.classList.toggle('checked', e.target.checked);
        }
    });

    function rebindCheckboxes() {
        // Синхронизация класса .checked с состоянием чекбокса
        $editorContent.querySelectorAll('.checklist-item').forEach(item => {
            const cb = item.querySelector('input[type="checkbox"]');
            if (cb) item.classList.toggle('checked', cb.checked);
        });
    }

    function setCursorEnd(el) {
        el.focus();
        const r = document.createRange();
        r.selectNodeContents(el);
        r.collapse(false);
        const s = window.getSelection();
        s.removeAllRanges(); s.addRange(r);
    }

    function setCursorStart(el) {
        el.focus();
        const r = document.createRange();
        r.selectNodeContents(el);
        r.collapse(true);
        const s = window.getSelection();
        s.removeAllRanges(); s.addRange(r);
    }

    // Состояние тулбара
    $editorContent.addEventListener('keyup', updateToolbarState);
    $editorContent.addEventListener('mouseup', updateToolbarState);

    function updateToolbarState() {
        document.querySelectorAll('.tb-btn[data-cmd]').forEach(btn => {
            const cmd = btn.dataset.cmd;
            try {
                if (['bold','italic','underline','strikeThrough','insertUnorderedList','insertOrderedList'].includes(cmd)) {
                    btn.classList.toggle('active', document.queryCommandState(cmd));
                }
            } catch(e) {}
        });
        try {
            const b = document.queryCommandValue('formatBlock');
            if (b) { const t = b.toLowerCase().replace(/[<>]/g, ''); $blockType.value = ['h1','h2','h3'].includes(t) ? t : 'p'; }
        } catch(e) {}
    }

    function esc(s) { const d = document.createElement('div'); d.textContent = s; return d.innerHTML; }

    checkAuth();
});
