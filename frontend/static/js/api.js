/**
 * Модуль API — обёртка над fetch для работы с REST API сервера.
 * Все запросы к серверу проходят через эти функции.
 */
const API = {
    /**
     * Базовый метод HTTP-запроса.
     * @param {string} url - URL эндпоинта
     * @param {string} method - HTTP-метод
     * @param {object|null} body - тело запроса (JSON)
     * @returns {Promise<{ok: boolean, status: number, data: object}>}
     */
    async request(url, method = 'GET', body = null) {
        const options = {
            method,
            headers: { 'Content-Type': 'application/json' },
            credentials: 'same-origin'
        };
        if (body) {
            options.body = JSON.stringify(body);
        }
        try {
            const response = await fetch(url, options);
            const data = await response.json();
            return { ok: response.ok, status: response.status, data };
        } catch (err) {
            return { ok: false, status: 0, data: { error: 'Ошибка сети' } };
        }
    },

    // ===== Авторизация =====
    register(username, password) {
        return this.request('/api/register', 'POST', { username, password });
    },
    login(username, password) {
        return this.request('/api/login', 'POST', { username, password });
    },
    logout() {
        return this.request('/api/logout', 'POST');
    },
    me() {
        return this.request('/api/me');
    },

    // ===== Заметки =====
    getNotes(params = {}) {
        const query = new URLSearchParams(params).toString();
        return this.request('/api/notes' + (query ? '?' + query : ''));
    },
    getNote(id) {
        return this.request('/api/notes/' + id);
    },
    createNote(data) {
        return this.request('/api/notes', 'POST', data);
    },
    updateNote(id, data) {
        return this.request('/api/notes/' + id, 'PUT', data);
    },
    deleteNote(id) {
        return this.request('/api/notes/' + id, 'DELETE');
    },

    // ===== Категории =====
    getCategories() {
        return this.request('/api/categories');
    },
    createCategory(name) {
        return this.request('/api/categories', 'POST', { name });
    },
    updateCategory(id, name) {
        return this.request('/api/categories/' + id, 'PUT', { name });
    },
    deleteCategory(id) {
        return this.request('/api/categories/' + id, 'DELETE');
    }
};
